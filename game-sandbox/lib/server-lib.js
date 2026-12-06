const os = require('os');
const path = require('path');

const CONTENT_TYPES = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.json': 'application/json',
};

function safeJoin(root, requested) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(requested));
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\') || path.isAbsolute(decoded)) return null;
  const resolved = path.resolve(root, decoded);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

function contentTypeFor(file) {
  return CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
}

function lanAddress() {
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) return address.address;
    }
  }
  return 'localhost';
}

const GAME_ID = /^[A-Z][0-9]{2}$/;

/** The picker's request: a concept page (1 to pageCount) and a catalogue game id, or null to stop trying one. */
function readPick(body, pageCount) {
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error('the request is not JSON');
  }
  const { page, game } = parsed ?? {};
  if (!Number.isInteger(page) || page < 1 || page > pageCount) throw new Error(`no page ${JSON.stringify(page)} in this concept`);
  if (game !== null && !(typeof game === 'string' && GAME_ID.test(game))) throw new Error('game must be a catalogue id such as M07, or null');
  return { page, game };
}

module.exports = { safeJoin, contentTypeFor, lanAddress, readPick };
