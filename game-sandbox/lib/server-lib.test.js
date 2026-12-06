const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { safeJoin, contentTypeFor, lanAddress, readPick } = require('./server-lib');

describe('readPick takes a page and a catalogue game id from the app, and nothing else', () => {
  const ok = [
    ['a page and a game', '{"page":3,"game":"M07"}', { page: 3, game: 'M07' }],
    ['a page and no game, to stop trying', '{"page":3,"game":null}', { page: 3, game: null }],
    ['the first page', '{"page":1,"game":"L06"}', { page: 1, game: 'L06' }],
    ['the last page', '{"page":4,"game":"L06"}', { page: 4, game: 'L06' }],
  ];
  for (const [name, body, expected] of ok) {
    test(name, () => assert.deepEqual(readPick(body, 4), expected));
  }

  const refused = [
    ['not json', 'page=3', /not JSON/],
    ['page 0, the cover', '{"page":0,"game":"M07"}', /page/],
    ['a page past the end', '{"page":5,"game":"M07"}', /page/],
    ['a fractional page', '{"page":2.5,"game":"M07"}', /page/],
    ['a page given as text', '{"page":"3","game":"M07"}', /page/],
    ['no game field at all', '{"page":3}', /game/],
    ['a game id that is not a catalogue id', '{"page":3,"game":"../../x"}', /game/],
    ['a game given as an object', '{"page":3,"game":{"mechanicId":"M07"}}', /game/],
  ];
  for (const [name, body, message] of refused) {
    test(`refuses ${name}`, () => assert.throws(() => readPick(body, 4), message));
  }
});

describe('safeJoin keeps file requests inside their root', () => {
  const root = path.join(__dirname, 'fixtures');

  test('a plain relative path resolves under the root', () => {
    assert.equal(safeJoin(root, 'art/calm.webp'), path.join(root, 'art', 'calm.webp'));
  });

  test('traversal, absolute paths and encoded tricks come back null', () => {
    for (const wicked of ['../expand.js', 'art/../../expand.js', '/etc/hosts', '..%2Fexpand.js', 'art/..\\..\\expand.js']) {
      assert.equal(safeJoin(root, wicked), null, wicked);
    }
  });
});

describe('contentTypeFor serves the formats concept art uses', () => {
  test('known image and json types', () => {
    assert.equal(contentTypeFor('a.webp'), 'image/webp');
    assert.equal(contentTypeFor('b.png'), 'image/png');
    assert.equal(contentTypeFor('c.jpg'), 'image/jpeg');
    assert.equal(contentTypeFor('d.json'), 'application/json');
  });

  test('anything else is a plain byte stream', () => {
    assert.equal(contentTypeFor('e.xyz'), 'application/octet-stream');
  });
});

describe('lanAddress', () => {
  test('returns a dotted address or localhost, never undefined', () => {
    assert.match(lanAddress(), /^(\d+\.\d+\.\d+\.\d+|localhost)$/);
  });
});
