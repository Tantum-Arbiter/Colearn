import { shelfView, type GamesPayload } from '@/components/sandbox/game-shelf';

const game = (id: string, family: string, fits = true, reason: string | null = null, note: string | null = null) => ({ id, name: `game ${id}`, family, feel: `feel ${id}`, fits, reason, note });

const payload = (over: Partial<GamesPayload> = {}): GamesPayload => ({
  page: 3,
  current: 'M01',
  trying: null,
  subjects: [
    { id: 'maths', label: 'quantities', games: [game('M01', 'tap_scene'), game('M04', 'sequence', false, 'Cannot be built from cards or tap spots'), game('M07', 'tap_scene', true, null, 'Uses 1 of 3')] },
    { id: 'language', label: 'words', games: [game('L06', 'choose', false, 'Needs picture cards; this page has tap spots')] },
    { id: 'music', label: 'sound', games: [] },
  ],
  ...over,
});

const playable = (family: string) => family === 'choose' || family === 'tap_scene';

describe('shelfView: what the picker shows for each game', () => {
  it.each([
    ['a built engine on a page it fits plays', 'M07', 'plays', 'Uses 1 of 3'],
    ['a game whose engine is not built says so before anything else', 'M04', 'no-engine', 'No engine in the app yet'],
    ['a built engine that does not fit gives the server`s reason', 'L06', 'unfit', 'Needs picture cards; this page has tap spots'],
    ['a game that fits with nothing to add says how it feels', 'M01', 'plays', 'feel M01'],
  ])('%s', (_name, id, status, line) => {
    const found = shelfView(payload(), playable).subjects.flatMap((subject) => subject.games).find((each) => each.id === id);

    expect(found?.status).toBe(status);
    expect(found?.line).toBe(line);
  });

  it('counts the games each subject can play on this page', () => {
    expect(shelfView(payload(), playable).subjects.map((subject) => [subject.id, subject.playable])).toEqual([
      ['maths', 2],
      ['language', 0],
      ['music', 0],
    ]);
  });

  it('marks the game the page plays as written, and the one being tried', () => {
    const tried = shelfView(payload({ trying: 'M07' }), playable).subjects[0].games;

    expect(tried.map((each) => [each.id, each.written, each.trying])).toEqual([
      ['M01', true, false],
      ['M04', false, false],
      ['M07', false, true],
    ]);
  });

  it.each([
    ['the subject of the game being tried', payload({ trying: 'L06', current: 'M01' }), 'language'],
    ['the subject of the written game when nothing is tried', payload(), 'maths'],
    ['the first subject when the page has no game', payload({ current: null }), 'maths'],
    ['the first subject when the game is in none of them', payload({ current: 'Z99' }), 'maths'],
  ])('opens on %s', (_name, given, subject) => {
    expect(shelfView(given, playable).openOn).toBe(subject);
  });
});
