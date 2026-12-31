import ScreenTimeService, {
  SCREEN_TIME_LIMITS,
  localDateKey,
} from '../../services/screen-time-service';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

describe('ScreenTimeService', () => {
  let screenTimeService: ScreenTimeService;

  beforeEach(async () => {
    // ScreenTimeService is a singleton, so an open session or a fake clock
    // left behind by one test would otherwise bleed into the next.
    jest.useRealTimers();
    screenTimeService = ScreenTimeService.getInstance();

    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);

    await screenTimeService.endSession();
    screenTimeService.resetWarningDate();

    jest.clearAllMocks();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  });

  describe('getDailyLimit', () => {
    it('should return 15 minutes for children 18-24 months', () => {
      expect(screenTimeService.getDailyLimit(18)).toBe(SCREEN_TIME_LIMITS.MONTHS_18_24);
      expect(screenTimeService.getDailyLimit(23)).toBe(SCREEN_TIME_LIMITS.MONTHS_18_24);
    });

    it('should return 60 minutes for children 2-6 years', () => {
      expect(screenTimeService.getDailyLimit(24)).toBe(SCREEN_TIME_LIMITS.YEARS_2_6);
      expect(screenTimeService.getDailyLimit(36)).toBe(SCREEN_TIME_LIMITS.YEARS_2_6);
      expect(screenTimeService.getDailyLimit(71)).toBe(SCREEN_TIME_LIMITS.YEARS_2_6);
    });

    it('should return 120 minutes for children 6+ years', () => {
      expect(screenTimeService.getDailyLimit(72)).toBe(SCREEN_TIME_LIMITS.YEARS_6_PLUS);
      expect(screenTimeService.getDailyLimit(84)).toBe(SCREEN_TIME_LIMITS.YEARS_6_PLUS);
    });
  });

  describe('session management', () => {
    it('should start a session successfully', async () => {
      await screenTimeService.startSession('story');
      
      const duration = screenTimeService.getCurrentSessionDuration();
      expect(duration).toBeGreaterThanOrEqual(0);
    });

    it('should end a session and save it', async () => {
      await screenTimeService.startSession('story');
      
      // Wait a bit to ensure some duration
      await new Promise(resolve => setTimeout(resolve, 100));
      
      await screenTimeService.endSession();
      
      expect(AsyncStorage.setItem).toHaveBeenCalled();
      expect(screenTimeService.getCurrentSessionDuration()).toBe(0);
    });

    it('should handle multiple sessions correctly', async () => {
      // Start first session
      await screenTimeService.startSession('story');
      await new Promise(resolve => setTimeout(resolve, 50));
      await screenTimeService.endSession();

      // Start second session
      await screenTimeService.startSession('music');
      await new Promise(resolve => setTimeout(resolve, 50));
      await screenTimeService.endSession();

      // Should have called setItem twice (once for each session)
      expect(AsyncStorage.setItem).toHaveBeenCalledTimes(2);
    });
  });

  describe('long-running session checkpointing', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('splits an open session across a day boundary instead of dumping it all on the start day', async () => {
      const underTest = screenTimeService;
      let store: string | null = null;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_key: string, value: string) => {
        store = value;
      });

      // local wall-clock, not an ISO Z-string: the day boundary under test
      // is the device's own midnight, whatever timezone the test runs in
      jest.useFakeTimers({ now: new Date(2026, 7, 1, 23, 50, 0) });

      await underTest.startSession('story');
      // 30 minutes foreground, crossing midnight, with no background/foreground
      // transition in between -the scenario that used to attribute the whole
      // span to a single calendar day.
      await jest.advanceTimersByTimeAsync(30 * 60 * 1000);
      await underTest.endSession();

      const totals = await underTest.getDailyTotals(3);
      const byDate = Object.fromEntries(totals.map(t => [t.date, t.seconds]));

      expect(byDate['2026-08-01']).toBe(10 * 60);
      expect(byDate['2026-08-02']).toBe(20 * 60);
    });

    it('re-derives day totals from startTime/endTime for a legacy record saved before checkpointing existed', async () => {
      const underTest = screenTimeService;

      // Shape of a pre-fix record: real startTime/endTime spanning several
      // days, but duration and date both pinned to the day it started -the
      // exact corruption a long-open session used to write to storage.
      const legacySession = {
        id: 'legacy-1',
        startTime: new Date(2026, 7, 1, 22, 0, 0).getTime(),
        endTime: new Date(2026, 7, 3, 2, 0, 0).getTime(),
        duration: 28 * 60 * 60,
        activity: 'story' as const,
        date: '2026-08-01',
      };
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify([legacySession]));

      jest.useFakeTimers({ now: new Date(2026, 7, 11, 12, 0, 0) });

      const totals = await underTest.getDailyTotals(30);
      const byDate = Object.fromEntries(totals.map(t => [t.date, t.seconds]));

      expect(byDate['2026-08-01']).toBe(2 * 60 * 60);
      expect(byDate['2026-08-02']).toBe(24 * 60 * 60);
      expect(byDate['2026-08-03']).toBe(2 * 60 * 60);
    });
  });

  describe('today usage ceiling', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('caps today\'s usage at the time actually elapsed since midnight, even if the open session never got checkpointed', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date(2026, 7, 11, 8, 0, 0) });

      await underTest.startSession('story');

      // Jump the clock forward 51 hours WITHOUT advancing timers, so no
      // checkpoint tick ever fires -the scenario a long-lived dev/foreground
      // session can hit despite the 30s checkpoint interval.
      jest.setSystemTime(new Date(2026, 7, 13, 11, 0, 0));

      const usage = await underTest.getTodayUsage();

      // "today" is 2026-08-13; only 11 hours of it have actually elapsed.
      expect(usage).toBe(11 * 60 * 60);
    });

    it('caps today\'s usage when the inflation comes from persisted records rather than the live session', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date(2026, 7, 13, 11, 0, 0) });

      // A legacy record whose stored date says today and whose duration is a
      // physically impossible 51h -the shape behind the 51h35m ring. No live
      // session is open, so capping only the live portion cannot help here.
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify([
          {
            id: 'legacy-today',
            startTime: new Date(2026, 7, 11, 8, 0, 0).getTime(),
            endTime: new Date(2026, 7, 13, 11, 0, 0).getTime(),
            duration: 51 * 60 * 60,
            activity: 'story' as const,
            date: '2026-08-13',
          },
        ])
      );

      const usage = await underTest.getTodayUsage();

      expect(usage).toBeLessThanOrEqual(11 * 60 * 60);
    });
  });

  describe('behaviour across sessions', () => {
    let store: string | null;

    beforeEach(() => {
      store = null;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_k: string, v: string) => {
        store = v;
      });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('accumulates repeated start/stop cycles into one day total', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T09:00:00.000Z') });

      for (let i = 0; i < 3; i++) {
        await underTest.startSession('story');
        await jest.advanceTimersByTimeAsync(5 * 60 * 1000);
        await underTest.endSession();
        await jest.advanceTimersByTimeAsync(60 * 1000);
      }

      const totals = await underTest.getDailyTotals(1);

      expect(totals[0].date).toBe('2026-08-13');
      expect(totals[0].seconds).toBe(15 * 60);
    });

    // getDailyTotals reads persisted sessions only -never the in-memory
    // session -so it is exactly the view that survives an app restart.
    it('keeps checkpointed time when the app dies mid-session, losing at most one checkpoint interval', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T09:00:00.000Z') });

      await underTest.startSession('story');
      // 10 minutes of use, checkpointed every 30s along the way, with no
      // endSession() -the app is killed outright.
      await jest.advanceTimersByTimeAsync(10 * 60 * 1000);

      const totals = await underTest.getDailyTotals(1);

      expect(totals[0].seconds).toBeGreaterThanOrEqual(10 * 60 - 30);
      expect(totals[0].seconds).toBeLessThanOrEqual(10 * 60);
    });

    it('carries a session that spans midnight onto both days after a restart', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date(2026, 7, 13, 23, 40, 0) });

      await underTest.startSession('story');
      await jest.advanceTimersByTimeAsync(40 * 60 * 1000);
      await underTest.endSession();

      const totals = await underTest.getDailyTotals(2);
      const byDate = Object.fromEntries(totals.map(t => [t.date, t.seconds]));

      expect(byDate['2026-08-13']).toBe(20 * 60);
      expect(byDate['2026-08-14']).toBe(20 * 60);
    });

    // the defect this pins: keyed by UTC, a device at 00:33 local (BST) still
    // called the day "yesterday" -- an evening of use showed as 8h of *today*
    // and the ring stayed red past midnight
    it('rolls the day over at the device\'s own midnight', async () => {
      const underTest = screenTimeService;
      // an evening session, 16:00 to 23:50 local yesterday
      jest.useFakeTimers({ now: new Date(2026, 7, 24, 16, 0, 0) });
      await underTest.startSession('story');
      await jest.advanceTimersByTimeAsync((7 * 60 + 50) * 60 * 1000);
      await underTest.endSession();

      // 00:33 local, new day
      jest.setSystemTime(new Date(2026, 7, 25, 0, 33, 0));

      // yesterday's evening contributes nothing to today...
      await expect(underTest.getTodayUsage()).resolves.toBe(0);

      // ...and the trend's last bar is the new local day, carrying nothing,
      // with the whole evening still credited to the day it happened on
      const totals = await underTest.getDailyTotals(2);
      expect(totals[1].date).toBe('2026-08-25');
      expect(totals[1].seconds).toBe(0);
      expect(totals[0].date).toBe('2026-08-24');
      expect(totals[0].seconds).toBe((7 * 60 + 50) * 60);
    });

    it('does not report negative usage when the device clock jumps backwards', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T12:00:00.000Z') });

      await underTest.startSession('story');
      // NTP correction / manual clock change pulling time backwards
      jest.setSystemTime(new Date('2026-08-13T11:00:00.000Z'));

      expect(underTest.getCurrentSessionDuration()).toBe(0);
      // nothing persisted and the live span is discarded, so today reads zero
      // rather than the -3600s the raw subtraction would have produced
      await expect(underTest.getTodayUsage()).resolves.toBe(0);
    });
  });

  describe('resetAllUsage', () => {
    it('clears every persisted session, not just today\'s, so daily totals return to zero', async () => {
      const underTest = screenTimeService;
      let store: string | null = JSON.stringify([
        { id: 'a', startTime: 1, endTime: 2, duration: 300, activity: 'story' as const, date: '2026-07-01' },
        { id: 'b', startTime: 1, endTime: 2, duration: 300, activity: 'story' as const, date: '2026-08-10' },
      ]);
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.removeItem as jest.Mock).mockImplementation(async () => {
        store = null;
      });

      await underTest.resetAllUsage();

      expect(AsyncStorage.removeItem).toHaveBeenCalledWith('screen_time_sessions');

      const totals = await underTest.getDailyTotals(60);
      expect(totals.every(t => t.seconds === 0)).toBe(true);
    });
  });

  describe('warning system', () => {
    // pinned mid-morning so a session fixture can never straddle a local
    // midnight and have part of its span fall outside "today"
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date('2026-08-13T10:00:00.000Z') });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should warn when approaching limit for 18-24 months', async () => {
      // Mock existing usage close to limit (10 minutes used, 5 minutes remaining for 15 min limit)
      const mockSessions = [
        {
          id: 'test-1',
          startTime: Date.now() - 600000, // 10 minutes ago
          endTime: Date.now(), // duration must match the span it covers
          duration: 600, // 10 minutes in seconds (close to 15 min limit)
          activity: 'story' as const,
          date: new Date().toISOString().split('T')[0],
        }
      ];

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockSessions));

      // Reset warning date to allow warning to be shown
      screenTimeService.resetWarningDate();

      const warning = await screenTimeService.checkForWarnings(20); // 18-24 months, 15 min limit

      expect(warning).toBeTruthy();
      expect(warning?.type).toBe('approaching_limit');
    });



    it('should warn when limit is reached', async () => {
      // Mock existing usage at limit
      const mockSessions = [
        {
          id: 'test-1',
          startTime: Date.now() - 900000, // 15 minutes ago
          endTime: Date.now(),
          duration: 900, // 15 minutes in seconds
          activity: 'story' as const,
          date: new Date().toISOString().split('T')[0],
        }
      ];
      
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockSessions));

      // Reset warning date to allow warning to be shown
      screenTimeService.resetWarningDate();

      const warning = await screenTimeService.checkForWarnings(20); // 18-24 months, 15 min limit
      
      expect(warning).toBeTruthy();
      expect(warning?.type).toBe('limit_reached');
    });
  });

  describe('statistics', () => {
    // Pinned mid-morning. Today's usage is clamped to the time actually
    // elapsed since local midnight, so a fixture built from `Date.now()`
    // fails whenever the suite happens to run in the small hours -- ten
    // minutes of sessions cannot fit into the two minutes since midnight.
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 7, 13, 10, 0, 0) });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should calculate today usage correctly', async () => {
      const today = localDateKey();
      const mockSessions = [
        {
          id: 'test-1',
          startTime: Date.now() - 600000,
          endTime: Date.now() - 300000,
          duration: 300, // 5 minutes
          activity: 'story' as const,
          date: today,
        },
        {
          id: 'test-2',
          startTime: Date.now() - 300000,
          endTime: Date.now(),
          duration: 300, // 5 minutes
          activity: 'emotions' as const,
          date: today,
        }
      ];
      
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockSessions));
      
      const usage = await screenTimeService.getTodayUsage();
      expect(usage).toBe(600); // 10 minutes total
    });

    it('should generate screen time stats', async () => {
      const mockSessions = [
        {
          id: 'test-1',
          startTime: Date.now() - 86400000, // Yesterday
          endTime: Date.now() - 86400000 + 300000,
          duration: 300,
          activity: 'story' as const,
          date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
        }
      ];
      
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockSessions));
      
      const stats = await screenTimeService.getScreenTimeStats();
      
      expect(stats).toHaveProperty('todayUsage');
      expect(stats).toHaveProperty('weeklyUsage');
      expect(stats).toHaveProperty('dailyAverages');
      expect(stats).toHaveProperty('recommendedSchedule');
      expect(Array.isArray(stats.weeklyUsage)).toBe(true);
      expect(Array.isArray(stats.recommendedSchedule)).toBe(true);
    });
  });

  describe('warning callbacks', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('notifies registered listeners from the monitor tick', async () => {
      const underTest = screenTimeService;
      const listener = jest.fn();
      underTest.onWarning(listener);
      jest.useFakeTimers({ now: new Date('2026-08-13T10:00:00.000Z') });

      // 15m limit for a 20-month-old, and 14m already banked today
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify([
          {
            id: 'banked',
            startTime: new Date('2026-08-13T09:46:00.000Z').getTime(),
            endTime: new Date('2026-08-13T10:00:00.000Z').getTime(),
            duration: 14 * 60,
            activity: 'story' as const,
            date: '2026-08-13',
          },
        ])
      );

      await underTest.startSession('story', 20);
      await jest.advanceTimersByTimeAsync(30_000);

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ type: expect.any(String) })
      );

      underTest.removeWarningCallback(listener);
      const callsAfterRemoval = listener.mock.calls.length;
      underTest.resetWarningDate();
      await jest.advanceTimersByTimeAsync(30_000);

      expect(listener).toHaveBeenCalledTimes(callsAfterRemoval);
    });

    it('only warns once per day', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T10:00:00.000Z') });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify([
          {
            id: 'over',
            startTime: new Date('2026-08-13T09:00:00.000Z').getTime(),
            endTime: new Date('2026-08-13T10:00:00.000Z').getTime(),
            duration: 60 * 60,
            activity: 'story' as const,
            date: '2026-08-13',
          },
        ])
      );

      await expect(underTest.checkForWarnings(20)).resolves.toBeTruthy();
      await expect(underTest.checkForWarnings(20)).resolves.toBeNull();
    });
  });

  describe('a child age that changes while a session is open', () => {
    let underTest: ScreenTimeService;

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 7, 13, 10, 0, 0) });
      underTest = new (ScreenTimeService as unknown as { new (): ScreenTimeService })();
      jest.spyOn(underTest, 'getTodayUsage').mockResolvedValue(20 * 60);
    });

    afterEach(async () => {
      await underTest.endSession();
      jest.useRealTimers();
    });

    it.each([
      { from: 24, to: 20, warned: ['limit_reached'] },
      { from: 20, to: 24, warned: [] },
      { from: 24, to: 36, warned: [] },
    ])('checks against the age of $to months once it moves from $from', async ({ from, to, warned }) => {
      const heard: string[] = [];
      underTest.onWarning((warning) => heard.push(warning.type));
      await underTest.startSession('story', from);

      underTest.updateChildAge(to);
      await jest.advanceTimersByTimeAsync(30_000);

      expect(heard).toEqual(warned);
    });
  });

  describe('one warning of each kind a day', () => {
    let underTest: ScreenTimeService;
    const LIMIT_SECONDS = SCREEN_TIME_LIMITS.MONTHS_18_24;
    const AGE_IN_MONTHS = 20;

    const spendToday = (seconds: number) => {
      const endTime = Date.now();
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify([
          {
            id: 'today',
            startTime: endTime - seconds * 1000,
            endTime,
            duration: seconds,
            activity: 'story' as const,
            date: localDateKey(endTime),
          },
        ])
      );
    };

    const warningTypeAt = async (seconds: number) => {
      spendToday(seconds);
      return (await underTest.checkForWarnings(AGE_IN_MONTHS))?.type ?? null;
    };

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 7, 13, 10, 0, 0) });
      underTest = screenTimeService;
      underTest.resetWarningDate();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it.each([
      ['one second before the last five minutes', LIMIT_SECONDS - 301, null],
      ['with exactly five minutes left', LIMIT_SECONDS - 300, 'approaching_limit'],
      ['with one second left', LIMIT_SECONDS - 1, 'approaching_limit'],
      ['exactly at the limit', LIMIT_SECONDS, 'limit_reached'],
      ['past the limit', LIMIT_SECONDS + 60, 'limit_reached'],
    ])('%s (%s seconds used) the warning is %s', async (_when, seconds, expected) => {
      expect(await warningTypeAt(seconds)).toBe(expected);
    });

    it('says the limit is reached on the same day it said it was near', async () => {
      const heard = [await warningTypeAt(LIMIT_SECONDS - 300), await warningTypeAt(LIMIT_SECONDS)];

      expect(heard).toEqual(['approaching_limit', 'limit_reached']);
    });

    it('says each of them only once in a day', async () => {
      await warningTypeAt(LIMIT_SECONDS - 300);
      const nearAgain = await warningTypeAt(LIMIT_SECONDS - 200);
      await warningTypeAt(LIMIT_SECONDS);
      const reachedAgain = await warningTypeAt(LIMIT_SECONDS + 30);

      expect([nearAgain, reachedAgain]).toEqual([null, null]);
    });

    it('says both again the next day', async () => {
      await warningTypeAt(LIMIT_SECONDS - 300);
      await warningTypeAt(LIMIT_SECONDS);
      jest.setSystemTime(new Date(2026, 7, 14, 10, 0, 0));

      const heard = [await warningTypeAt(LIMIT_SECONDS - 300), await warningTypeAt(LIMIT_SECONDS)];

      expect(heard).toEqual(['approaching_limit', 'limit_reached']);
    });

    it('says both again once the day has been reset', async () => {
      await warningTypeAt(LIMIT_SECONDS - 300);
      await warningTypeAt(LIMIT_SECONDS);
      underTest.resetWarningDate();

      const heard = [await warningTypeAt(LIMIT_SECONDS - 300), await warningTypeAt(LIMIT_SECONDS)];

      expect(heard).toEqual(['approaching_limit', 'limit_reached']);
    });

    it('does not repeat itself when the phone cannot save that the day has been reset', async () => {
      await warningTypeAt(LIMIT_SECONDS);
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('disk full'));

      await underTest.checkAndResetDailyData();

      expect(await warningTypeAt(LIMIT_SECONDS + 60)).toBeNull();
    });

    it('sends both to a listener as the minutes run out in one sitting', async () => {
      const heard: string[] = [];
      const listener = (warning: { type: string }) => heard.push(warning.type);
      spendToday(LIMIT_SECONDS - 310);
      let stored = (await AsyncStorage.getItem('screen_time_sessions')) as string;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => stored);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_key: string, value: string) => {
        stored = value;
      });
      underTest.onWarning(listener);

      await underTest.startSession('story', AGE_IN_MONTHS);
      await jest.advanceTimersByTimeAsync(7 * 60_000);
      underTest.removeWarningCallback(listener);
      await underTest.endSession();

      expect(heard).toEqual(['approaching_limit', 'limit_reached']);
    });
  });

  describe('session replacement', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('closes the previous session when a new one starts', async () => {
      const underTest = screenTimeService;
      let store: string | null = null;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_k: string, v: string) => {
        store = v;
      });
      jest.useFakeTimers({ now: new Date('2026-08-13T09:00:00.000Z') });

      await underTest.startSession('story');
      jest.setSystemTime(new Date('2026-08-13T09:05:00.000Z'));
      await underTest.startSession('music');

      const persisted = JSON.parse(store ?? '[]');
      expect(persisted).toHaveLength(1);
      expect(persisted[0]).toMatchObject({ activity: 'story', duration: 5 * 60 });
    });
  });

  describe('resetTodayUsage', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('removes only today, leaving earlier days intact', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T10:00:00.000Z') });
      let store: string | null = JSON.stringify([
        { id: 'old', startTime: 1, endTime: 2, duration: 300, activity: 'story' as const, date: '2026-08-12' },
        { id: 'today', startTime: 1, endTime: 2, duration: 300, activity: 'story' as const, date: '2026-08-13' },
      ]);
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_k: string, v: string) => {
        store = v;
      });

      await underTest.resetTodayUsage();

      expect(JSON.parse(store ?? '[]')).toEqual([
        expect.objectContaining({ id: 'old' }),
      ]);
    });

    it('restarts an open session from now, so today reads zero again', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T09:00:00.000Z') });
      let store: string | null = null;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_k: string, v: string) => {
        store = v;
      });

      await underTest.startSession('story');
      jest.setSystemTime(new Date('2026-08-13T09:20:00.000Z'));

      await underTest.resetTodayUsage();

      expect(underTest.getCurrentSessionDuration()).toBe(0);
      await expect(underTest.getTodayUsage()).resolves.toBe(0);
    });
  });

  describe('after a parent resets usage', () => {
    const resets = [
      { name: 'today', reset: (service: ScreenTimeService) => service.resetTodayUsage() },
      { name: 'all history', reset: (service: ScreenTimeService) => service.resetAllUsage() },
    ];
    const ages = [
      { months: 20, limit: SCREEN_TIME_LIMITS.MONTHS_18_24 },
      { months: 36, limit: SCREEN_TIME_LIMITS.YEARS_2_6 },
      { months: 80, limit: SCREEN_TIME_LIMITS.YEARS_6_PLUS },
    ];
    let store: string | null;
    let heard: string[];
    const hear = (warning: { type: string }) => heard.push(warning.type);

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 7, 13, 9, 0) });
      store = null;
      heard = [];
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_key: string, value: string) => {
        store = value;
      });
      (AsyncStorage.removeItem as jest.Mock).mockImplementation(async () => {
        store = null;
      });
      screenTimeService.onWarning(hear);
    });

    afterEach(async () => {
      screenTimeService.removeWarningCallback(hear);
      await screenTimeService.endSession();
      jest.useRealTimers();
    });

    for (const { name, reset } of resets) {
      for (const { months, limit } of ages) {
        it(`${name}: a child of ${months} months hears both warnings again, each at the right time`, async () => {
          await screenTimeService.startSession('story', months);
          await jest.advanceTimersByTimeAsync((limit + 60) * 1000);
          expect(heard).toEqual(['approaching_limit', 'limit_reached']);

          await reset(screenTimeService);
          heard = [];

          await jest.advanceTimersByTimeAsync((limit - 5 * 60 - 30) * 1000);
          expect(heard).toEqual([]);
          await jest.advanceTimersByTimeAsync(60 * 1000);
          expect(heard).toEqual(['approaching_limit']);
          await jest.advanceTimersByTimeAsync((4 * 60 - 30) * 1000);
          expect(heard).toEqual(['approaching_limit']);
          await jest.advanceTimersByTimeAsync(90 * 1000);
          expect(heard).toEqual(['approaching_limit', 'limit_reached']);
        });
      }

      it(`${name}: time is saved as it goes again, so closing the app suddenly loses at most half a minute`, async () => {
        await screenTimeService.startSession('story', 36);
        await jest.advanceTimersByTimeAsync(2 * 60 * 1000);

        await reset(screenTimeService);
        await jest.advanceTimersByTimeAsync(3 * 60 * 1000);

        const saved = JSON.parse(store ?? '[]') as { duration: number }[];
        expect(saved.reduce((total, session) => total + session.duration, 0)).toBe(3 * 60);
      });

      it(`${name}: resetting twice still leaves one check running, not two`, async () => {
        await screenTimeService.startSession('story', 36);
        await reset(screenTimeService);
        await reset(screenTimeService);

        expect(jest.getTimerCount()).toBe(1);
      });

      it(`${name}: nothing starts by itself when no session is open`, async () => {
        await reset(screenTimeService);

        expect(jest.getTimerCount()).toBe(0);
        expect(screenTimeService.getCurrentSessionDuration()).toBe(0);
      });
    }
  });

  describe('checkAndResetDailyData', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it('stamps the new day the first time it runs', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T10:00:00.000Z') });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('2026-08-12');

      await underTest.checkAndResetDailyData();

      expect(AsyncStorage.setItem).toHaveBeenCalledWith('last_daily_reset_date', '2026-08-13');
    });

    it('does nothing when it has already run today', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T10:00:00.000Z') });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('2026-08-13');

      await underTest.checkAndResetDailyData();

      expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(
        'last_daily_reset_date',
        expect.anything()
      );
    });

    it('swallows storage failures rather than breaking the caller', async () => {
      const underTest = screenTimeService;
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('disk gone'));

      await expect(underTest.checkAndResetDailyData()).resolves.toBeUndefined();
    });
  });

  describe('storage failures', () => {
    it('treats unreadable session data as no sessions', async () => {
      const underTest = screenTimeService;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('{ not json');

      const totals = await underTest.getDailyTotals(3);

      expect(totals.every(t => t.seconds === 0)).toBe(true);
    });

    it('does not throw when a session cannot be written', async () => {
      const underTest = screenTimeService;
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('disk full'));

      await underTest.startSession('story');

      await expect(underTest.endSession()).resolves.toBeUndefined();
    });

    it('rethrows when clearing all usage fails', async () => {
      const underTest = screenTimeService;
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValue(new Error('disk gone'));

      await expect(underTest.resetAllUsage()).rejects.toThrow('disk gone');
    });

    it('rethrows when clearing today fails', async () => {
      const underTest = screenTimeService;
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('disk gone'));

      await expect(underTest.resetTodayUsage()).rejects.toThrow('disk gone');
    });

    it('restarts an open session after clearing all usage', async () => {
      const underTest = screenTimeService;
      jest.useFakeTimers({ now: new Date('2026-08-13T09:00:00.000Z') });
      let store: string | null = null;
      (AsyncStorage.getItem as jest.Mock).mockImplementation(async () => store);
      (AsyncStorage.setItem as jest.Mock).mockImplementation(async (_k: string, v: string) => {
        store = v;
      });
      (AsyncStorage.removeItem as jest.Mock).mockImplementation(async () => {
        store = null;
      });

      await underTest.startSession('music');
      jest.setSystemTime(new Date('2026-08-13T09:30:00.000Z'));

      await underTest.resetAllUsage();

      // the session keeps running, but its clock restarts from the reset
      expect(underTest.getCurrentSessionDuration()).toBe(0);
      jest.setSystemTime(new Date('2026-08-13T09:35:00.000Z'));
      expect(underTest.getCurrentSessionDuration()).toBe(5 * 60);

      jest.useRealTimers();
    });
  });
});
