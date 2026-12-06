const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { learningChallenges } = require('./colearn');
const { loadCatalogue } = learningChallenges();
const { expandConcept, conceptWarnings } = require('./expand');

const catalogue = loadCatalogue();
const BASE = 'http://192.168.1.20:8765/f';

const countConcept = () => ({
  title: 'Demo: lantern hooks',
  pages: [
    { image: 'art/calm.webp', text: 'A quiet walk by the stream.' },
    {
      image: 'art/hooks.webp',
      text: 'Three empty hooks wait by the path.',
      challenge: {
        mechanicId: 'M01',
        instruction: 'Tap each hook',
        items: [
          { id: 'hook-1', label: 'first hook', hotspot: { position: { x: 0.2, y: 0.5 }, size: { width: 0.1, height: 0.12 } } },
          { id: 'hook-2', label: 'second hook', hotspot: { position: { x: 0.45, y: 0.5 }, size: { width: 0.1, height: 0.12 } } },
          { id: 'hook-3', label: 'third hook', hotspot: { position: { x: 0.7, y: 0.5 }, size: { width: 0.1, height: 0.12 } } },
        ],
        advanceOnComplete: true,
      },
    },
    { image: 'art/lit.webp', text: 'Every lantern glows.' },
  ],
});

const expand = (concept) => expandConcept(concept, { baseUrl: BASE, version: 7, catalogue });

describe('expandConcept fills the learning-challenge contract from a short concept', () => {
  test('the story carries reader-ready pages with cover fit and rewritten image urls', () => {
    const { story } = expand(countConcept());

    assert.equal(story.id, 'demo-lantern-hooks');
    assert.equal(story.displayFit, 'cover');
    assert.equal(story.isAvailable, true);
    assert.equal(story.pageCount, 4);
    assert.equal(story.pages.length, 4);
    assert.deepEqual([story.pages[0].pageNumber, story.pages[0].type, story.pages[0].backgroundImage], [0, 'cover', `${BASE}/art/calm.webp?v=7`]);
    assert.equal(story.coverImage, `${BASE}/art/calm.webp?v=7`);
    assert.equal(story.pages[1].id, 'demo-lantern-hooks-1');
    assert.equal(story.pages[1].pageNumber, 1);
    assert.equal(story.pages[1].backgroundImage, `${BASE}/art/calm.webp?v=7`);
    assert.equal(story.pages[1].interactionType, undefined);
    assert.equal(story.pages[2].interactionType, 'learning_challenge');
  });

  test('page text is replicated across the three reading groups in english', () => {
    const { story } = expand(countConcept());

    for (const group of ['1-2', '2-4', '4-6']) {
      assert.equal(story.pages[1].localizedText[group].en, 'A quiet walk by the stream.');
    }
  });

  test('the catalogue supplies family, adapter, assessment, audio and domain from the mechanic id', () => {
    const { story } = expand(countConcept());
    const challenge = story.pages[2].learningChallenge;

    assert.equal(challenge.family, 'tap_scene');
    assert.equal(challenge.adapter, 'multi_tap_count');
    assert.equal(challenge.assessmentMode, 'guided_observable');
    assert.equal(challenge.audioDependent, false);
    assert.equal(challenge.domain, 'maths');
  });

  test('defaults satisfy the contract: ids, skip, bands, copy in every group', () => {
    const { story } = expand(countConcept());
    const challenge = story.pages[2].learningChallenge;

    assert.equal(challenge.challengeId, 'demo-lantern-hooks-2-challenge');
    assert.equal(challenge.allowSkip, true);
    assert.equal(challenge.isMusicGate, false);
    assert.equal(challenge.advanceOnComplete, true);
    assert.equal(challenge.target, '');
    for (const band of ['1-2', '2-4', '4+']) {
      assert.equal(challenge.byAge[band].gesture, 'tap');
      assert.deepEqual(challenge.byAge[band].items, ['hook-1', 'hook-2', 'hook-3']);
    }
    for (const field of ['title', 'setupLine', 'instruction', 'successLine', 'onSkip', 'parentPrompt']) {
      for (const group of ['1-2', '2-4', '4-6']) {
        assert.ok(challenge.copy[field][group].en.length > 0, `${field} ${group}`);
      }
    }
    assert.ok(challenge.copy.hints.length >= 1);
    assert.equal(challenge.items[0].label.en, 'first hook');
  });

  test('a choose concept rewrites item and outcome pictures and keeps authored tips', () => {
    const { story } = expand({
      title: 'Comfort choice',
      pages: [
        { image: 'art/one.webp', text: 'One.' },
        {
          image: 'art/sad.webp',
          text: 'Mo feels small and quiet.',
          challenge: {
            mechanicId: 'E06',
            instruction: 'How should we help Mo?',
            items: [
              { id: 'hug', label: 'A gentle hug', image: 'art/hug.webp', outcome: { successLine: 'Mo leans in.', tips: ['Ask first', 'Squeeze softly'], stateAfter: { image: 'art/hug-after.webp', position: { x: 0.1, y: 0.1 }, size: { width: 0.3, height: 0.3 } } } },
              { id: 'sit', label: 'Sit nearby', image: 'art/sit.webp', outcome: { successLine: 'Mo likes the company.' } },
            ],
          },
        },
        { image: 'art/three.webp', text: 'Three.' },
      ],
    });
    const challenge = story.pages[2].learningChallenge;

    assert.equal(challenge.family, 'choose');
    assert.equal(challenge.assessmentMode, 'exploratory_multiple_valid');
    assert.equal(challenge.items[0].image, `${BASE}/art/hug.webp?v=7`);
    assert.equal(challenge.items[0].outcome.stateAfter.image, `${BASE}/art/hug-after.webp?v=7`);
    assert.equal(challenge.items[0].outcome.successLine['2-4'].en, 'Mo leans in.');
    assert.deepEqual(challenge.items[0].outcome.tips.map((tip) => tip['2-4'].en), ['Ask first', 'Squeeze softly']);
  });

  test('anything explicit in the concept wins over a default', () => {
    const concept = countConcept();
    concept.category = 'nature';
    concept.pages[1].challenge.target = 'hook-2';
    concept.pages[1].challenge.adapter = 'difference_find';
    concept.pages[1].challenge.byAge = { '1-2': { gesture: 'tap', items: ['hook-1'] } };
    concept.pages[1].challenge.copy = { title: 'Spot the odd hook' };

    const { story } = expand(concept);
    const challenge = story.pages[2].learningChallenge;

    assert.equal(story.category, 'nature');
    assert.equal(challenge.target, 'hook-2');
    assert.equal(challenge.adapter, 'difference_find');
    assert.deepEqual(challenge.byAge['1-2'].items, ['hook-1']);
    assert.deepEqual(challenge.byAge['2-4'].items, ['hook-1', 'hook-2', 'hook-3']);
    assert.equal(challenge.copy.title['2-4'].en, 'Spot the odd hook');
    assert.equal(challenge.copy.instruction['2-4'].en, 'Tap each hook');
  });

  test('a guided mechanic with no authored target aims at its first item', () => {
    const concept = countConcept();
    concept.pages[1].challenge.mechanicId = 'M08';
    concept.pages[1].challenge.advanceOnComplete = undefined;
    concept.pages[1].challenge.items = concept.pages[1].challenge.items.slice(0, 2);

    const { story } = expand(concept);

    assert.equal(story.pages[2].learningChallenge.adapter, 'small_set_choice');
    assert.equal(story.pages[2].learningChallenge.target, 'hook-1');
  });

  test('an already-absolute image url is left alone', () => {
    const concept = countConcept();
    concept.pages[0].image = 'https://example.test/x.webp';

    const { story } = expand(concept);

    assert.equal(story.pages[1].backgroundImage, 'https://example.test/x.webp');
  });
});

describe('conceptWarnings reports but never blocks', () => {
  test('a clean concept has no warnings', () => {
    const { story } = expand(countConcept());

    assert.deepEqual(conceptWarnings(story, catalogue), []);
  });

  test('a hotspot off the picture and an unknown mechanic come back as warnings', () => {
    const concept = countConcept();
    concept.pages[1].challenge.mechanicId = 'M99';
    concept.pages[1].challenge.family = 'tap_scene';
    concept.pages[1].challenge.adapter = 'multi_tap_count';
    concept.pages[1].challenge.assessmentMode = 'guided_observable';
    concept.pages[1].challenge.domain = 'maths';
    concept.pages[1].challenge.items[0].hotspot.position.x = 0.95;

    const warnings = conceptWarnings(expand(concept).story, catalogue);

    assert.ok(warnings.some((warning) => warning.includes('M99')));
    assert.ok(warnings.some((warning) => warning.includes('hotspot')));
    assert.ok(!warnings.some((warning) => warning.includes('ageRange')));
  });
});

describe('every template and concept in the box expands clean', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const folder of ['templates', 'concepts']) {
    const base = path.join(__dirname, '..', folder);
    for (const entry of fs.readdirSync(base).sort()) {
      const file = folder === 'templates' ? path.join(base, entry) : path.join(base, entry, 'concept.json');
      if (!file.endsWith('.json') || !fs.existsSync(file)) continue;
      test(`${folder}/${entry}`, () => {
        const concept = JSON.parse(fs.readFileSync(file, 'utf8'));
        const pacing = /adjacent|same 3-page window|first or last page|carries \d+ challenges/;

        const { story } = expand(concept);

        const warnings = conceptWarnings(story, catalogue).filter((warning) => folder === 'templates' || !pacing.test(warning));
        assert.deepEqual(warnings, []);
      });
    }
  }
});
