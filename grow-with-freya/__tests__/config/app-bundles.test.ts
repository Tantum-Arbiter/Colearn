/**
 * Every push builds the JavaScript the iPhone and Android apps ship with, not a
 * browser version nobody uses. The check script fails unless both came out as
 * Hermes bytecode with their pictures and sounds, and the pipeline must keep
 * asking for both.
 */

import { spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';

const APP = join(__dirname, '..', '..');
const REPO = join(APP, '..');
const CHECK = join(REPO, '.github', 'scripts', 'app-bundles.py');
const HERMES = Buffer.from('c61fbc03c103191f', 'hex');

type Platform = 'ios' | 'android';
type Bundle = { path?: string; bytes?: Buffer | null; assets?: { path: string; ext: string }[]; lost?: string[] };

const picture = { path: 'assets/abc', ext: 'png' };
const hermes = (size = 2_000_000) => Buffer.concat([HERMES, Buffer.alloc(size - HERMES.length, 1)]);

function check(bundles: Partial<Record<Platform, Bundle>> | string | null) {
  const dir = mkdtempSync(join(tmpdir(), 'app-bundles-'));
  const summary = join(dir, 'summary.md');
  const out = join(dir, 'dist');
  mkdirSync(out);
  writeFileSync(summary, '');

  if (typeof bundles === 'string') {
    writeFileSync(join(out, 'metadata.json'), bundles);
  } else if (bundles) {
    const fileMetadata: Record<string, unknown> = {};
    for (const [platform, bundle] of Object.entries(bundles)) {
      const { path = `_expo/static/js/${platform}/entry.hbc`, bytes = hermes(), assets = [picture], lost = [] } = bundle;
      fileMetadata[platform] = { bundle: path, assets };
      if (bytes) {
        mkdirSync(dirname(join(out, path)), { recursive: true });
        writeFileSync(join(out, path), bytes);
      }
      for (const asset of assets.filter(({ path: asset }) => !lost.includes(asset))) {
        mkdirSync(dirname(join(out, asset.path)), { recursive: true });
        writeFileSync(join(out, asset.path), 'art');
      }
    }
    writeFileSync(join(out, 'metadata.json'), JSON.stringify({ version: 0, bundler: 'metro', fileMetadata }));
  }

  const run = spawnSync('python3', [CHECK, out], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}`, summary: readFileSync(summary, 'utf8') };
}

describe('the bundle check', () => {
  it('passes when both apps came out, and puts their sizes on the run summary', () => {
    const run = check({ ios: { bytes: hermes(2_000_000) }, android: { bytes: hermes(3_500_000) } });

    expect(run.output).not.toContain('Traceback');
    expect(run.status).toBe(0);
    expect(run.summary).toContain('| iPhone and iPad | 2.0 MB | 1 |');
    expect(run.summary).toContain('| Android | 3.5 MB | 1 |');
  });

  it.each<[string, Parameters<typeof check>[0], string]>([
    ['nothing was exported', null, 'metadata.json'],
    ['the export index is not JSON', '{"version":', 'metadata.json'],
    ['the export index is not an object', '[]', 'metadata.json'],
    ['the iPhone app is missing', { android: {} }, 'iPhone and iPad: not exported'],
    ['the Android app is missing', { ios: {} }, 'Android: not exported'],
    ['the bundle is listed but not there', { ios: { bytes: null }, android: {} }, 'iPhone and iPad: its bundle is missing'],
    ['the bundle is empty', { ios: {}, android: { bytes: Buffer.alloc(0) } }, 'Android: its bundle is not Hermes bytecode'],
    ['the bundle is plain JavaScript', { ios: { bytes: Buffer.from('var a = 1;') }, android: {} }, 'iPhone and iPad: its bundle is not Hermes bytecode'],
    ['no pictures or sounds came with it', { ios: { assets: [] }, android: {} }, 'iPhone and iPad: no pictures or sounds'],
    ['one picture of several is not there', { ios: { assets: [picture, { path: 'assets/lost', ext: 'png' }], lost: ['assets/lost'] }, android: {} }, 'iPhone and iPad: 1 of its 2 pictures and sounds are missing'],
    ['the index lists no apps', '{"fileMetadata":null}', 'metadata.json'],
    ['the index lists the apps some other way', '{"fileMetadata":[]}', 'metadata.json'],
    ['an app is listed without its bundle', '{"fileMetadata":{"ios":{"assets":[]}}}', 'iPhone and iPad: its entry in metadata.json could not be read'],
    ['an app is listed without its pictures', '{"fileMetadata":{"ios":{"bundle":"x"}}}', 'iPhone and iPad: its entry in metadata.json could not be read'],
    ['a picture is listed some other way', '{"fileMetadata":{"android":{"bundle":"x","assets":["a"]}}}', 'Android: its entry in metadata.json could not be read'],
  ])('fails when %s', (_case, bundles, reason) => {
    const run = check(bundles);

    expect(run.output).not.toContain('Traceback');
    expect(run.output).toContain(reason);
    expect(run.summary).toContain(reason);
    expect(run.status).toBe(1);
  });

  it('names every app that is wrong, not only the first', () => {
    const run = check({});

    expect(run.output).toContain('iPhone and iPad: not exported');
    expect(run.output).toContain('Android: not exported');
  });
});

describe('the pipeline', () => {
  const pipeline = readFileSync(join(REPO, '.github', 'workflows', 'grow-with-freya-ci-cd.yml'), 'utf8');
  const job = (name: string) => pipeline.match(new RegExp(`^  ${name}:\\n(?:(?: {4}.*)?\\n)+`, 'm'))?.[0] ?? '';
  const scripts = (JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts;

  it('checks the Expo versions, builds both apps, then checks what came out', () => {
    const commands = [...job('build-bundles').matchAll(/^ {8}run: (.+)$/gm)].map((match) => match[1]);

    expect(commands).toEqual([
      'npm ci --legacy-peer-deps',
      'npx expo-doctor',
      'npm run build:bundles',
      'python3 ../.github/scripts/app-bundles.py dist',
    ]);
    expect(job('build-bundles')).not.toMatch(/continue-on-error|^ +(?:- )?if:/m);
  });

  it('builds the iPhone and Android apps, and no browser version', () => {
    expect(scripts['build:bundles']).toBe('expo export --platform ios --platform android');
    expect(Object.values(scripts).filter((script) => /export --platform web|build:web/.test(script))).toEqual([]);
    expect(pipeline).not.toMatch(/platform web|build-web|lighthouse|lhci/i);
  });

  it('is not ready to release unless the bundles were built', () => {
    const summary = job('deployment-summary');

    expect(summary).toMatch(/needs: \[.*\bbuild-bundles\b.*\]/);
    expect(summary).toContain('BUNDLES: ${{ needs.build-bundles.result }}');
    expect(summary).toContain('if [ "$TESTS" = success ] && [ "$TYPES" = success ] && [ "$BUNDLES" = success ] \\\n');
  });

  it('runs when the check itself changes', () => {
    expect(pipeline.match(/- '\.github\/scripts\/app-bundles\.py'/g)).toHaveLength(2);
  });
});
