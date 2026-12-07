// The pack checker keeps a served pack honest the way lib/expand keeps a story concept
// honest: every reference a manifest makes (layers, states, zones, sounds, reactions,
// stage goals) must resolve, and the files it names must exist on disk.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const { packProblems } = require('./pack-check');

const CONCEPTS_DIR = path.join(__dirname, '..', 'concepts');
const PACK_DIR = path.join(CONCEPTS_DIR, 'popular-games', 'packs', 'five-little-ducks');
const manifest = () => JSON.parse(fs.readFileSync(path.join(PACK_DIR, 'pack.json'), 'utf8'));

for (const concept of fs.readdirSync(CONCEPTS_DIR).sort()) {
  const packsDir = path.join(CONCEPTS_DIR, concept, 'packs');
  if (!fs.existsSync(packsDir)) continue;
  const names = fs.readdirSync(packsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const name of names) {
    test(`the ${concept}/${name} pack is clean`, () => {
      const dir = path.join(packsDir, name);
      assert.deepStrictEqual(packProblems(JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')), dir), []);
    });
  }
}

test('a missing file on disk is named', () => {
  const broken = manifest();
  broken.art.tablet.layers[0].file = 'art/tablet/never-painted.webp';
  const problems = packProblems(broken, PACK_DIR);
  assert.ok(problems.some((problem) => problem.includes('never-painted.webp')), problems.join('; '));
});

const BREAKS = [
  ['a state pointing at no layer', (pack) => { pack.objects[0].layerByState.idle = 'no-such-layer'; }, 'no-such-layer'],
  ['an initial state the object has not got', (pack) => { pack.objects[0].initial = 'sideways'; }, 'sideways'],
  ['a placeable with no start frame', (pack) => { delete pack.art.tablet.starts['duck-3']; }, 'duck-3'],
  ['a placeable aimed at an unknown zone', (pack) => { pack.objects.at(-1).placeable.zones = ['the-moon']; }, 'the-moon'],
  ['a zone with no frame in the art', (pack) => { delete pack.art.phone.zones['over-the-hill']; }, 'over-the-hill'],
  ['a rule playing an unknown sound', (pack) => { pack.rules.push({ when: { tap: 'mama' }, then: [{ play: 'kazoo' }] }); }, 'kazoo'],
  ['a rule setting an unknown object', (pack) => { pack.rules.push({ when: { tap: 'mama' }, then: [{ set: 'nobody', state: 'idle' }] }); }, 'nobody'],
  ['a rule setting a state the object has not got', (pack) => { pack.rules.push({ when: { tap: 'mama' }, then: [{ set: 'mama', state: 'flying' }] }); }, 'flying'],
  ['a rule reacting with an unknown reaction', (pack) => { pack.missions[0].rules.push({ when: { stageMet: true }, then: [{ react: 'confetti' }] }); }, 'confetti'],
  ['a rule tapping an unknown object', (pack) => { pack.rules.push({ when: { tap: 'the-cat' }, then: [{ play: 'pop' }] }); }, 'the-cat'],
  ['a drop rule on an unknown zone', (pack) => { pack.rules.push({ when: { dropInto: { zone: 'the-moon' } }, then: [{ play: 'pop' }] }); }, 'the-moon'],
  ['a host that is not an object', (pack) => { pack.host.objectId = 'the-fox'; }, 'the-fox'],
  ['a reaction with an unknown sound', (pack) => { pack.host.reactions.quack.sound = 'kazoo'; }, 'kazoo'],
  ['a missing age band', (pack) => { delete pack.missions[0].byAge['2-4']; }, '2-4'],
  ['a stage goal no pieces can meet', (pack) => { pack.missions[0].byAge['2-4'].stages[0].goal = { duckling: 9 }; }, 'duckling'],
  ['a stage goal of an unknown kind', (pack) => { pack.missions[0].byAge['2-4'].stages[0].goal = { dragon: 1 }; }, 'dragon'],
  ['stage goals that go backwards', (pack) => { pack.missions[0].byAge['2-4'].stages[1].goal = { duckling: 1 }; pack.missions[0].byAge['2-4'].stages[0].goal = { duckling: 2 }; }, 'backwards'],
];

for (const [name, sabotage, fingerprint] of BREAKS) {
  test(`caught: ${name}`, () => {
    const broken = manifest();
    sabotage(broken);
    const problems = packProblems(broken, PACK_DIR);
    assert.ok(problems.length > 0, 'nothing was caught');
    assert.ok(problems.some((problem) => problem.includes(fingerprint)), problems.join('; '));
  });
}
