import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '../..');
const SOURCES = ['app', 'components', 'contexts', 'hooks', 'services', 'utils'];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '__tests__') return [];
    const path = join(dir, entry.name);

    return entry.isDirectory() ? files(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const modes = SOURCES.flatMap((dir) => files(join(ROOT, dir))).flatMap((path) =>
  [...readFileSync(path, 'utf8').matchAll(/shouldPlayInBackground:\s*(\w+)/g)].map((match) => match[1])
);

describe('sound while the app is off screen', () => {
  it('is turned off wherever the sound mode is set', () => {
    expect(modes.length).toBeGreaterThanOrEqual(5);
    expect(new Set(modes)).toEqual(new Set(['false']));
  });

  it('is not asked of the phone either', () => {
    const source = readFileSync(join(ROOT, 'app.config.js'), 'utf8').replace('export default', 'return');
    const { expo } = new Function('require', 'process', source)((path: string) => require(join(ROOT, path)), process);
    const audio = expo.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-audio');

    expect(audio[1]).toMatchObject({ enableBackgroundPlayback: false });
    expect(expo.ios?.infoPlist?.UIBackgroundModes ?? []).not.toContain('audio');
  });
});
