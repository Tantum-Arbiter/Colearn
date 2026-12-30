import fs from 'fs';
import path from 'path';

const MODULE = path.join(__dirname, '../../modules/device-performance');

function sources(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? sources(full) : [full];
  });
}

describe('the device-performance module', () => {
  it('leans on nothing from this app, so another app can take the folder as it is', () => {
    const imported = sources(MODULE)
      .filter((file) => /\.tsx?$/.test(file))
      .flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)].map((match) => match[1]));

    const outside = [...new Set(imported.filter((name) => !name.startsWith('./')))].sort();

    expect(outside).toEqual(['expo', 'react']);
  });

  it('never opens a network connection', () => {
    const network = /fetch\(|XMLHttpRequest|URLSession|HttpURLConnection|OkHttp|WebSocket/;

    const talking = sources(MODULE).filter((file) => network.test(fs.readFileSync(file, 'utf8')));

    expect(talking).toEqual([]);
  });
});
