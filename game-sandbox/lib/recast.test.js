const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { learningChallenges } = require('./colearn');
const { loadCatalogue, validateLearningChallenges } = learningChallenges();
const { expandConcept } = require('./expand');
const { gamesForPage, recast, applyTrials, slotAt } = require('./recast');

const catalogue = loadCatalogue();

const spot = (id, x) => ({ id, label: id, hotspot: { position: { x, y: 0.6 }, size: { width: 0.13, height: 0.16 } } });
const card = (id) => ({ id, label: `the ${id}`, image: `art/card-${id}.webp` });

const cakes = () => ({
  mechanicId: 'M01',
  skillId: 'math.count-to-3',
  advanceOnComplete: true,
  copy: { instruction: { '2-4': { en: 'Count the cakes.' } } },
  items: [
    { ...spot('first-cake', 0.2), outcome: { stateAfter: { image: 'art/lit.webp', position: { x: 0.2, y: 0.6 }, size: { width: 0.1, height: 0.1 } } } },
    spot('second-cake', 0.4),
    spot('third-cake', 0.6),
  ],
});

const teapot = () => ({
  mechanicId: 'L06',
  target: 'teapot',
  copy: { instruction: { '2-4': { en: 'Tap the teapot.' } } },
  items: [{ ...card('teapot'), outcome: { tips: ['Find a teapot at home.'] } }, card('cup'), card('jar')],
  byAge: { '1-2': { items: ['teapot', 'cup'] } },
});

const concept = () => ({
  id: 'tea',
  title: 'Tea',
  pages: [
    { image: 'art/one.webp', text: 'One.' },
    { image: 'art/two.webp', text: 'Two.', challenge: teapot() },
    { image: 'art/three.webp', text: 'Three.', challenge: cakes() },
  ],
});

const game = (shelf, id) => shelf.subjects.flatMap((subject) => subject.games).find((each) => each.id === id);

describe('gamesForPage: every catalogue game, shelved by subject, with whether it fits the page', () => {
  test('the subjects come in the catalogue`s own order, each with its label and every one of its games', () => {
    const shelf = gamesForPage(cakes(), catalogue);

    assert.deepEqual(shelf.subjects.map((subject) => subject.id), Object.keys(catalogue.domains));
    assert.equal(shelf.subjects.find((subject) => subject.id === 'maths').label, catalogue.domains.maths.label);
    assert.equal(shelf.subjects.reduce((total, subject) => total + subject.games.length, 0), Object.keys(catalogue.mechanics).length);
    assert.ok(shelf.subjects.find((subject) => subject.id === 'maths').games.every((each) => catalogue.mechanics[each.id].domain === 'maths'));
  });

  test('games within a subject run in catalogue number order, M2 before M10', () => {
    const maths = gamesForPage(cakes(), catalogue).subjects.find((subject) => subject.id === 'maths').games.map((each) => each.id);

    assert.ok(maths.indexOf('M02') < maths.indexOf('M10'));
    assert.equal(maths[0], 'M01');
  });

  test('names the game the page plays now', () => {
    assert.equal(gamesForPage(cakes(), catalogue).current, 'M01');
    assert.equal(gamesForPage(undefined, catalogue).current, null);
  });

  test('each game carries what the picker shows: name, family and how it feels', () => {
    const count = game(gamesForPage(cakes(), catalogue), 'M01');

    assert.deepEqual(Object.keys(count).sort(), ['family', 'feel', 'fits', 'id', 'name', 'note', 'reason']);
    assert.equal(count.name, catalogue.mechanics.M01.name);
    assert.equal(count.family, 'tap_scene');
  });

  const cases = [
    ['a tap game on a page of tap spots fits', cakes(), 'M07', true, null],
    ['a card game on a page of cards fits', teapot(), 'E01', true, null],
    ['a card game on a page of tap spots asks for cards', cakes(), 'L06', false, 'Needs picture cards; this page has tap spots'],
    ['a tap game on a page of cards asks for tap spots', teapot(), 'M07', false, 'Needs tap spots on the painting; this page has cards. Mark spots with Measure'],
    ['a page with no game has nothing to reuse', undefined, 'M07', false, 'This page has no cards or tap spots yet. Mark spots with Measure'],
    ['a game that needs more than the page has says how many', { ...cakes(), items: cakes().items.slice(0, 2) }, 'M01', false, 'Needs at least 3; this page has 2'],
    ['a sequence game on a page of cards fits', teapot(), 'L04', true, null],
    ['a sequence game on a page of tap spots asks for cards', cakes(), 'M04', false, 'Needs picture cards; this page has tap spots'],
    ['a sequence game that needs more cards says how many', { ...teapot(), items: teapot().items.slice(0, 2) }, 'M06', false, 'Needs at least 3; this page has 2'],
    ['a family that reuses neither cards nor spots says so', cakes(), 'U02', false, 'Cannot be built from cards or tap spots'],
  ];
  for (const [name, challenge, id, fits, reason] of cases) {
    test(name, () => {
      const found = game(gamesForPage(challenge, catalogue), id);
      assert.equal(found.fits, fits);
      assert.equal(found.reason, reason);
    });
  }

  test('a page with both is read as whichever it has more of', () => {
    const mixed = { ...teapot(), items: [spot('lone-spot', 0.5), ...teapot().items] };

    assert.equal(game(gamesForPage(mixed, catalogue), 'E01').fits, true);
    assert.equal(game(gamesForPage(mixed, catalogue), 'M08').fits, false);
    assert.deepEqual(recast(mixed, 'E01', catalogue).items.map((item) => item.id), ['teapot', 'cup', 'jar']);
  });

  test('a game that takes fewer items than the page has fits, and says how many it uses', () => {
    const shelf = gamesForPage(cakes(), catalogue);

    assert.equal(game(shelf, 'M07').note, "Uses 1 of this page's 3 tap spots");
    assert.equal(game(gamesForPage(teapot(), catalogue), 'M03').note, "Uses 2 of this page's 3 cards");
    assert.equal(game(shelf, 'M08').note, null);
  });
});

describe('recast: the page`s own cards or spots, played as another game', () => {
  test('keeps every item, with its own outcome, and takes the new game`s identity', () => {
    const recast8 = recast(cakes(), 'M08', catalogue);

    assert.equal(recast8.mechanicId, 'M08');
    assert.deepEqual(recast8.items, cakes().items);
    assert.equal(recast(cakes(), 'M07', catalogue).skillId, catalogue.mechanics.M07.skills[0]);
    assert.equal('skillId' in recast8, false);
  });

  test('a game that takes fewer items keeps the target, then the others in page order', () => {
    assert.deepEqual(recast(cakes(), 'M07', catalogue).items.map((item) => item.id), ['first-cake']);
    assert.deepEqual(recast({ ...teapot(), target: 'jar' }, 'M03', catalogue).items.map((item) => item.id), ['teapot', 'jar']);
  });

  test('an age rung naming an item that was left out loses it; one left with none goes back to the whole set', () => {
    const rungs = { '1-2': { items: ['jar'] }, '2-4': { items: ['teapot', 'jar'] } };

    assert.deepEqual(recast({ ...teapot(), byAge: rungs }, 'M03', catalogue).byAge, { '2-4': { items: ['teapot'] } });
  });

  test('stands the game`s name in for its words until they are written', () => {
    const { copy } = recast(cakes(), 'M07', catalogue);

    assert.equal(copy.instruction, catalogue.mechanics.M07.name);
    assert.equal(copy.title, catalogue.mechanics.M07.name);
    assert.equal(copy.parentPrompt, catalogue.mechanics.M07.feel);
    assert.deepEqual(copy.hints, [catalogue.mechanics.M07.name]);
    assert.equal(copy.successLine, "That's it.");
  });

  test('a guided game keeps the page`s target when it is still one of the items', () => {
    assert.equal(recast(teapot(), 'L02', catalogue).target, 'teapot');
  });

  test('a guided game on a page with no target asks for the first item', () => {
    assert.equal(recast(cakes(), 'M07', catalogue).target, 'first-cake');
  });

  test('a game that asks for every item has no target', () => {
    assert.equal(recast({ ...cakes(), mechanicId: 'M07', target: 'second-cake' }, 'M01', catalogue).target, '');
  });

  test('turning the page by itself stays only with a game that asks for every item', () => {
    assert.equal(recast(cakes(), 'C04', catalogue).advanceOnComplete, true);
    assert.equal('advanceOnComplete' in recast(cakes(), 'M07', catalogue), false);
  });

  test('a picture for the whole game stays, except beside a page that turns by itself', () => {
    const after = { image: 'art/after.webp', position: { x: 0, y: 0 }, size: { width: 1, height: 1 } };
    const both = { ...cakes(), stateAfter: after };

    assert.deepEqual(recast({ ...cakes(), advanceOnComplete: undefined, stateAfter: after }, 'M08', catalogue).stateAfter, after);
    assert.equal('stateAfter' in recast(both, 'C04', catalogue), false);
  });

  test('keeps the age rungs, which name the same items', () => {
    assert.deepEqual(recast(teapot(), 'E01', catalogue).byAge, teapot().byAge);
  });

  test('picking the game the page already plays gives the page back as written', () => {
    assert.deepEqual(recast(teapot(), 'L06', catalogue), teapot());
  });

  test('refuses a game that does not fit, and one the catalogue does not have', () => {
    assert.throws(() => recast(cakes(), 'L06', catalogue), /Needs picture cards/);
    assert.throws(() => recast(cakes(), 'Z99', catalogue), /No game Z99/);
  });

  test('a sequence game lays a row of slots across the picture`s safe zone for cards that have none', () => {
    const ordered = recast(teapot(), 'L04', catalogue);

    assert.equal(ordered.mechanicId, 'L04');
    assert.equal(ordered.skillId, 'lang.retell-order');
    assert.equal(ordered.target, 'teapot');
    assert.deepEqual(ordered.items.map((item) => item.id), ['teapot', 'cup', 'jar']);
    assert.deepEqual(ordered.items.map((item) => item.hotspot), [
      { position: { x: 0.28, y: 0.42 }, size: { width: 0.11, height: 0.14 } },
      { position: { x: 0.445, y: 0.42 }, size: { width: 0.11, height: 0.14 } },
      { position: { x: 0.61, y: 0.42 }, size: { width: 0.11, height: 0.14 } },
    ]);
    assert.ok(ordered.items.every((item) => item.image));
  });

  test('two cards take the row`s ends; a lone slot would sit in the middle', () => {
    const pair = { ...teapot(), items: teapot().items.slice(0, 2) };

    const built = recast(pair, 'L05', catalogue);

    assert.deepEqual(built.items.map((item) => item.hotspot.position.x), [0.28, 0.61]);
    assert.equal(slotAt(0, 1).position.x, 0.445);
  });

  test('a card that already owns a slot keeps it', () => {
    const placed = { ...teapot(), items: teapot().items.map((item, index) => (index === 0 ? { ...item, hotspot: { position: { x: 0.5, y: 0.3 }, size: { width: 0.12, height: 0.12 } } } : item)) };

    const built = recast(placed, 'L04', catalogue);

    assert.deepEqual(built.items[0].hotspot, { position: { x: 0.5, y: 0.3 }, size: { width: 0.12, height: 0.12 } });
    assert.equal(built.items[1].hotspot.position.y, 0.42);
  });

  test('a sequence game writes its own age rungs: the youngest taps one card home, the others place by hand', () => {
    const built = recast(teapot(), 'L04', catalogue);

    assert.deepEqual(built.byAge, {
      '1-2': { gesture: 'tap', items: ['teapot'] },
      '2-4': { gesture: 'tap-place', items: ['teapot', 'cup', 'jar'] },
      '4+': { gesture: 'tap-place', items: ['teapot', 'cup', 'jar'] },
    });
  });

  test('only a sequence game invents slots; a card game`s items stay slotless', () => {
    assert.ok(recast(teapot(), 'E01', catalogue).items.every((item) => item.hotspot === undefined));
  });

  test('an open sequence game names no target and still lays its slots', () => {
    const built = recast(teapot(), 'C05', catalogue);

    assert.equal(built.target, '');
    assert.ok(built.items.every((item) => item.hotspot));
  });

  test('every playable recast passes the app`s own challenge validator', () => {
    for (const [base, ids] of [[cakes(), ['M07', 'M08', 'C04', 'S07', 'E05']], [teapot(), ['L02', 'E01', 'M03', 'S04', 'U03', 'L04', 'L05', 'C05', 'M06']]]) {
      for (const id of ids) {
        const page = { image: 'art/x.webp', text: 'x', challenge: recast(base, id, catalogue) };
        const { story } = expandConcept({ id: 'v', title: 'V', pages: [{ image: 'art/a.webp' }, page, { image: 'art/b.webp' }] }, { baseUrl: 'http://h/f', version: 1, catalogue });
        const { errors } = validateLearningChallenges(story, catalogue, { languages: ['en'] });
        assert.deepEqual(errors, [], `${id} on ${base.mechanicId}`);
      }
    }
  });
});

describe('applyTrials: games being tried replace the written ones without touching the file`s copy', () => {
  test('replaces only the tried page`s game', () => {
    const tried = applyTrials(concept(), { 3: 'M07' }, catalogue);

    assert.equal(tried.pages[2].challenge.mechanicId, 'M07');
    assert.deepEqual(tried.pages[1], concept().pages[1]);
  });

  test('leaves the concept it was given alone', () => {
    const original = concept();
    applyTrials(original, { 3: 'M07' }, catalogue);

    assert.deepEqual(original, concept());
  });

  test('no trials gives the concept back as it is', () => {
    assert.deepEqual(applyTrials(concept(), {}, catalogue), concept());
  });

  test('a trial for a page that is gone or no longer fits is dropped, not fatal', () => {
    const tried = applyTrials(concept(), { 9: 'M07', 3: 'L06' }, catalogue);

    assert.deepEqual(tried, concept());
  });
});
