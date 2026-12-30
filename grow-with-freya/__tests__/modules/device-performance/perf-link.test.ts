import { parsePerfLink } from '@/modules/device-performance/src/link';

describe('parsePerfLink', () => {
  it('reads the scenario, the minutes and the session id', () => {
    expect(parsePerfLink('growwithfreya://?perf=app-tour&perfMinutes=30&perfId=iphone11-a1')).toEqual({
      scenario: 'app-tour',
      minutes: 30,
      sessionId: 'iphone11-a1',
    });
  });

  it.each([
    ['no perf flag', 'growwithfreya://?e2e=1'],
    ['an empty scenario', 'growwithfreya://?perf=&perfId=a'],
    ['no query', 'growwithfreya://'],
    ['a web address', 'https://earlyroots.co.uk/?perf=app-tour&perfId=a'],
    ['no session id', 'growwithfreya://?perf=app-tour'],
    ['a session id that climbs out of the folder', 'growwithfreya://?perf=app-tour&perfId=../../x'],
    ['a session id one character too long', `growwithfreya://?perf=app-tour&perfId=${'a'.repeat(65)}`],
  ])('ignores %s', (_, link) => {
    expect(parsePerfLink(link)).toBeNull();
  });

  it('accepts a session id at the length limit', () => {
    expect(parsePerfLink(`growwithfreya://?perf=app-tour&perfId=${'a'.repeat(64)}`)?.sessionId).toHaveLength(64);
  });

  it.each([
    ['missing', '', 5],
    ['not a number', '&perfMinutes=soon', 5],
    ['zero', '&perfMinutes=0', 5],
    ['negative', '&perfMinutes=-1', 5],
    ['a fraction', '&perfMinutes=0.5', 0.5],
    ['the longest allowed', '&perfMinutes=180', 180],
    ['past the longest allowed', '&perfMinutes=181', 180],
  ])('settles the minutes when they are %s', (_, query, minutes) => {
    expect(parsePerfLink(`growwithfreya://?perf=app-tour&perfId=a${query}`)?.minutes).toBe(minutes);
  });
});
