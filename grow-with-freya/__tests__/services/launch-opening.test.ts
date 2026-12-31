import AsyncStorage from '@react-native-async-storage/async-storage';
import { chooseOpening, openingPlayed, rememberFullOpening } from '@/services/launch-opening';

const getItem = AsyncStorage.getItem as jest.Mock;
const setItem = AsyncStorage.setItem as jest.Mock;
const saved = new Map<string, string>();

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('which opening to play', () => {
  beforeEach(() => {
    saved.clear();
    getItem.mockReset().mockImplementation(async (key: string) => saved.get(key) ?? null);
    setItem.mockReset().mockImplementation(async (key: string, value: string) => void saved.set(key, value));
  });

  it('is the full one on a new install', async () => {
    expect(await chooseOpening(at(31, 9))).toBe('full');
  });

  it.each<[string, Date, Date, 'full' | 'quick']>([
    ['later the same day', at(30, 7), at(30, 19), 'quick'],
    ['a minute before midnight', at(30, 0, 1), at(30, 23, 59), 'quick'],
    ['a minute after midnight', at(30, 23, 59), at(31, 0, 0), 'full'],
    ['the next morning', at(30, 19), at(31, 7), 'full'],
    ['after the clock has been put back a day', at(31, 9), at(30, 9), 'full'],
  ])('%s, after the full one has played', async (_when, played, now, expected) => {
    await rememberFullOpening(played);

    expect(await chooseOpening(now)).toBe(expected);
  });

  it('goes by the day where the family is, not by the day in London', async () => {
    const inTokyo = (hourInLondon: number) =>
      Object.assign(new Date(Date.UTC(2026, 11, 30, hourInLondon)), { getDate: () => 31 });

    await rememberFullOpening(inTokyo(22));

    expect(await chooseOpening(inTokyo(23))).toBe('quick');
    expect([...saved.values()]).toEqual(['2026-12-31']);
  });

  it.each(['', 'null', 'yesterday', '2026-12'])('is the full one when the note of the day reads "%s"', async (note) => {
    await rememberFullOpening(at(30, 9));
    saved.forEach((_value, key) => saved.set(key, note));

    expect(await chooseOpening(at(30, 10))).toBe('full');
  });

  it('is the full one when the note cannot be read', async () => {
    getItem.mockRejectedValue(new Error('storage'));

    expect(await chooseOpening(at(30, 10))).toBe('full');
  });

  it('is the full one when the note takes too long, rather than waiting on it', async () => {
    jest.useFakeTimers();
    getItem.mockReturnValue(new Promise(() => undefined));
    const chosen = chooseOpening(at(30, 10));

    await jest.advanceTimersByTimeAsync(400);
    jest.useRealTimers();

    expect(await chosen).toBe('full');
  });

  it('says which one it chose, for a performance recording to note', async () => {
    await chooseOpening(at(30, 9));
    const first = openingPlayed();
    await rememberFullOpening(at(30, 9));
    await chooseOpening(at(30, 10));

    expect([first, openingPlayed()]).toEqual(['full', 'quick']);
  });

  it('leaves no timer behind once it has chosen', async () => {
    jest.useFakeTimers();

    await chooseOpening(at(30, 10));
    const left = jest.getTimerCount();
    jest.useRealTimers();

    expect(left).toBe(0);
  });

  it('carries on when the day cannot be noted', async () => {
    setItem.mockRejectedValue(new Error('storage full'));

    await expect(rememberFullOpening(at(30, 9))).resolves.toBeUndefined();
  });
});
