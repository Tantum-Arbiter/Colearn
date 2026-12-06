#!/usr/bin/env node
// Sandbox game server: serves one concept folder to the app's dev-only sandbox screen.
//
//   node serve.js <concept-name> [--port 8765]
//
// GET  /concept          the concept expanded to a reader-ready Story, with advisory warnings
// GET  /f/<path>         a file from the concept folder (no-store, so Reload always refetches)
// GET  /f/repo-art/<p>   read-only art from grow-with-freya/assets/stories, for reusing book art
// POST /measure          appends one JSON line to <concept>/measurements.jsonl
// GET  /games?page=N     every catalogue game by subject, and whether it fits page N's cards or spots
// GET  /packs            the concept's companion game packs (packs/<dir>/pack.json), played by the app's
//                        experience shell; each pack's art and sounds ride /f/packs/<dir>/...
// POST /try              {page, game}: plays page N as that game until stopped ({game: null}); the file is untouched
// POST /keep             {page, game}: writes the game being tried into concept.json (old file kept as concept.json.bak)

const fs = require('fs');
const http = require('http');
const path = require('path');
const { learningChallenges, storiesArtDir } = require('./lib/colearn');
const { expandConcept, conceptWarnings } = require('./lib/expand');
const { gamesForPage, recast, applyTrials } = require('./lib/recast');
const { safeJoin, contentTypeFor, lanAddress, readPick } = require('./lib/server-lib');

const CONCEPTS_DIR = path.join(__dirname, 'concepts');
const REPO_ART_DIR = storiesArtDir();
const APP_SCHEME = 'com.growwithfreya.app';

const [conceptName] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const portFlag = process.argv.indexOf('--port');
const port = portFlag === -1 ? 8765 : Number(process.argv[portFlag + 1]);

if (!conceptName) {
  const available = fs.existsSync(CONCEPTS_DIR) ? fs.readdirSync(CONCEPTS_DIR).join(', ') : '(none)';
  console.error(`Usage: node serve.js <concept-name> [--port 8765]\nConcepts: ${available}`);
  process.exit(2);
}

const conceptDir = path.join(CONCEPTS_DIR, conceptName);
if (!fs.existsSync(path.join(conceptDir, 'concept.json'))) {
  console.error(`No concept.json in ${conceptDir}`);
  process.exit(2);
}

const catalogue = learningChallenges().loadCatalogue();
const conceptFile = path.join(conceptDir, 'concept.json');
const MAX_BODY = 4096;

// Games being tried, by concept page number. Held here only, so a restart forgets them.
const trials = {};

function readConcept() {
  return JSON.parse(fs.readFileSync(conceptFile, 'utf8'));
}

function readBody(request, response, then) {
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
    if (body.length > MAX_BODY) request.destroy();
  });
  request.on('end', () => {
    try {
      then(body);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
  });
}

function newestChange(dir) {
  let newest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestChange(file) : Math.round(fs.statSync(file).mtimeMs));
  }
  return newest;
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(body);
}

function sendFile(response, file) {
  fs.readFile(file, (error, data) => {
    if (error) {
      sendJson(response, 404, { error: `not found: ${path.basename(file)}` });
      return;
    }
    response.writeHead(200, { 'Content-Type': contentTypeFor(file), 'Cache-Control': 'no-store' });
    response.end(data);
  });
}

function handleConcept(host, response) {
  let concept;
  try {
    concept = readConcept();
  } catch (error) {
    sendJson(response, 200, { story: null, warnings: [`concept.json did not parse: ${error.message}`], version: 0 });
    return;
  }
  const version = newestChange(conceptDir);
  const { story } = expandConcept(applyTrials(concept, trials, catalogue), { baseUrl: `http://${host}/f`, version, catalogue });
  sendJson(response, 200, { story, warnings: conceptWarnings(story, catalogue), version, trying: { ...trials } });
}

function handleGames(searchParams, response) {
  const concept = readConcept();
  const page = Number(searchParams.get('page'));
  const conceptPage = concept.pages?.[page - 1];
  if (!Number.isInteger(page) || !conceptPage) {
    sendJson(response, 404, { error: `no page ${searchParams.get('page')} in this concept` });
    return;
  }
  sendJson(response, 200, { page, trying: trials[page] ?? null, ...gamesForPage(conceptPage.challenge, catalogue) });
}

function handleTry(request, response) {
  readBody(request, response, (body) => {
    const concept = readConcept();
    const { page, game } = readPick(body, concept.pages?.length ?? 0);
    if (game === null || game === concept.pages[page - 1].challenge?.mechanicId) delete trials[page];
    else {
      recast(concept.pages[page - 1].challenge, game, catalogue);
      trials[page] = game;
    }
    console.log(`try      page ${page}: ${trials[page] ?? 'as written'}`);
    sendJson(response, 200, { page, trying: trials[page] ?? null });
  });
}

function handleKeep(request, response) {
  readBody(request, response, (body) => {
    const raw = fs.readFileSync(conceptFile, 'utf8');
    const concept = JSON.parse(raw);
    const { page, game } = readPick(body, concept.pages?.length ?? 0);
    if (game === null || trials[page] !== game) throw new Error(`page ${page} is not trying ${game}`);
    concept.pages[page - 1].challenge = recast(concept.pages[page - 1].challenge, game, catalogue);
    fs.writeFileSync(`${conceptFile}.bak`, raw);
    fs.writeFileSync(conceptFile, `${JSON.stringify(concept, null, 2)}\n`);
    delete trials[page];
    console.log(`keep     page ${page}: ${game} written to concept.json (was saved as concept.json.bak)`);
    sendJson(response, 200, { page, kept: game });
  });
}

function handleMeasure(request, response) {
  let body = '';
  request.on('data', (chunk) => { body += chunk; });
  request.on('end', () => {
    try {
      const measurement = JSON.parse(body);
      const line = JSON.stringify({ at: new Date().toISOString(), ...measurement });
      fs.appendFileSync(path.join(conceptDir, 'measurements.jsonl'), line + '\n');
      console.log(`measure  ${line}`);
      sendJson(response, 200, { ok: true });
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
  });
}

const server = http.createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url, `http://${request.headers.host}`);
  if (request.method === 'GET' && pathname === '/concept') {
    handleConcept(request.headers.host, response);
  } else if (request.method === 'GET' && pathname === '/games') {
    try {
      handleGames(searchParams, response);
    } catch (error) {
      sendJson(response, 500, { error: error.message });
    }
  } else if (request.method === 'GET' && pathname === '/packs') {
    const packsDir = path.join(conceptDir, 'packs');
    const dirs = fs.existsSync(packsDir)
      ? fs
          .readdirSync(packsDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(packsDir, entry.name, 'pack.json')))
          .map((entry) => entry.name)
          .sort()
      : [];
    if (dirs.length === 0) {
      sendJson(response, 404, { error: 'this concept has no packs' });
    } else {
      try {
        const packs = dirs.map((dir) => ({
          dir,
          manifest: JSON.parse(fs.readFileSync(path.join(packsDir, dir, 'pack.json'), 'utf8')),
          version: newestChange(path.join(packsDir, dir)),
        }));
        sendJson(response, 200, { packs });
      } catch (error) {
        sendJson(response, 500, { error: `a pack.json did not parse: ${error.message}` });
      }
    }
  } else if (request.method === 'POST' && pathname === '/try') {
    handleTry(request, response);
  } else if (request.method === 'POST' && pathname === '/keep') {
    handleKeep(request, response);
  } else if (request.method === 'POST' && pathname === '/measure') {
    handleMeasure(request, response);
  } else if (request.method === 'GET' && pathname.startsWith('/f/repo-art/')) {
    const file = safeJoin(REPO_ART_DIR, pathname.slice('/f/repo-art/'.length));
    if (file === null) sendJson(response, 400, { error: 'bad path' });
    else sendFile(response, file);
  } else if (request.method === 'GET' && pathname.startsWith('/f/')) {
    const file = safeJoin(conceptDir, pathname.slice('/f/'.length));
    if (file === null) sendJson(response, 400, { error: 'bad path' });
    else sendFile(response, file);
  } else {
    sendJson(response, 404, { error: 'unknown route' });
  }
});

server.listen(port, () => {
  const host = `${lanAddress()}:${port}`;
  const link = `${APP_SCHEME}://?e2e=1&sandbox=${encodeURIComponent(`http://${host}`)}&page=2`;
  console.log(`Sandbox concept "${conceptName}" on http://${host}`);
  console.log(`  concept json  http://${host}/concept`);
  console.log(`  seed link     ${link}`);
  console.log(`  simulator     xcrun simctl openurl booted "${link}"`);
});
