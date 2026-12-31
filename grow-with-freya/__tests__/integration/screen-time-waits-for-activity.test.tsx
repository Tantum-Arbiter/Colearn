import React from 'react';
import { act, render, type RenderAPI } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import * as StoreReview from 'expo-store-review';
import { ALL_STORIES } from '@/data/stories';
import ScreenTimeService, { type ScreenTimeWarning } from '@/services/screen-time-service';
import { useAppStore } from '@/store/app-store';

const mockBook = { id: '' };
const mockPagesHidden: boolean[] = [];

jest.unmock('@/contexts/story-transition-context');
jest.unmock('@/store/app-store');

jest.mock('expo-router', () => ({
  DarkTheme: {},
  DefaultTheme: {},
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/services/i18n', () => ({ __esModule: true, default: { language: 'en', t: (key: string) => key } }));
jest.mock('@/services/notification-service', () => ({
  __esModule: true,
  default: { getInstance: () => ({ sendScreenTimeWarning: jest.fn() }) },
}));
jest.mock('@/services/reminder-service', () => ({ reminderService: {} }));
jest.mock('@/services/subscription-service', () => ({ initialize: jest.fn(), identifySignedInAccount: jest.fn() }));
jest.mock('@/services/sentry-service', () => ({ updateSentryConsent: jest.fn() }));
jest.mock('@/services/analytics-service', () => ({ AnalyticsService: { initialize: jest.fn(), destroy: jest.fn() } }));
jest.mock('@/services/child-sync-service', () => ({ ChildSyncService: { startAutoSync: () => () => undefined } }));
jest.mock('@/services/api-client', () => ({ ApiClient: {} }));
jest.mock('@/services/batch-sync-service', () => ({ BatchSyncService: {} }));
jest.mock('@/services/cache-manager', () => ({ CacheManager: {} }));
jest.mock('@/services/story-loader', () => ({ StoryLoader: {} }));
jest.mock('@/services/version-manager', () => ({ VersionManager: {} }));
jest.mock('@/services/image-preloader', () => ({
  preloadCriticalImages: jest.fn().mockResolvedValue(undefined),
  preloadSecondaryImages: jest.fn().mockResolvedValue(undefined),
  preloadStoryImages: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/hooks/use-background-music', () => ({
  useBackgroundMusic: () => ({ fadeIn: jest.fn(), isLoaded: false, isPlaying: false }),
}));
jest.mock('@/hooks/use-e2e-links', () => ({ useE2eLinks: () => undefined }));
jest.mock('@/hooks/use-performance-run', () => ({ usePerformanceRun: () => undefined }));
jest.mock('@/contexts/global-sound-context', () => ({
  GlobalSoundProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/contexts/owl-guide-context', () => ({
  OwlGuideProvider: ({ children }: { children: React.ReactNode }) => children,
  useOwlGuide: () => ({ activeGuide: null, shouldShowGuide: () => false }),
}));
jest.mock('@/contexts/island-voyage-context', () => ({
  IslandVoyageProvider: ({ children }: { children: React.ReactNode }) => children,
  useIslandVoyageController: () => ({ phase: 'home', settleHome: () => undefined, comeBack: () => undefined, depart: () => undefined }),
}));
jest.mock('@/contexts/page-window-context', () => ({
  PageWindowProvider: ({ covered, children }: { covered: boolean; children: React.ReactNode }) => {
    mockPagesHidden.push(covered);
    return children;
  },
}));
jest.mock('@/components/ui/document-title', () => ({ DocumentTitle: () => null }));
jest.mock('@/components/ui/enhanced-page-transition', () => {
  const { Fragment } = jest.requireActual('react');
  return {
    EnhancedPageTransition: ({ pages }: { pages: Record<string, React.ReactNode> }) =>
      Object.entries(pages).map(([key, page]) => <Fragment key={key}>{page}</Fragment>),
  };
});
jest.mock('@/components/child-ui/journey-bar-slot', () => ({
  JourneyBarProvider: ({ children }: { children: React.ReactNode }) => children,
  JourneyBarOutlet: () => null,
}));
jest.mock('@/components/owl-guide/owl-guide-layer', () => ({
  OwlGuideLayer: () => null,
  OwlGuideLayerProvider: ({ children }: { children: React.ReactNode }) => children,
  guidePages: (pages: unknown) => pages,
}));
jest.mock('@/components/island/voyage-layer', () => ({ VoyageLayer: () => null }));
jest.mock('@/components/splash-screen', () => ({ AppSplashScreen: () => null }));
jest.mock('@/components/onboarding/onboarding-flow', () => ({ OnboardingFlow: () => null }));
jest.mock('@/components/auth/login-screen', () => ({ LoginScreen: () => null }));
jest.mock('@/components/auth/auth-overlay', () => ({ AuthOverlay: () => null }));
jest.mock('@/components/startup-loading-screen', () => ({ StartupLoadingScreen: () => null }));
jest.mock('@/components/sandbox/sandbox-layer', () => ({ SandboxLayer: () => null }));
jest.mock('@/components/sandbox/sandbox-screen', () => ({ SandboxScreen: () => null }));
jest.mock('@/components/account/account-screen', () => ({ AccountScreen: () => null }));
jest.mock('@/components/stories/simple-story-screen', () => ({ SimpleStoryScreen: () => null }));

jest.mock('@/components/main-menu', () => {
  const { Pressable } = jest.requireActual('react-native');
  const card = { x: 20, y: 200, width: 120, height: 160 };
  return {
    MainMenu: ({ onNavigate, onOpenStoryCard }: { onNavigate: (page: string) => void; onOpenStoryCard: (id: string, from: typeof card) => void }) => (
      <>
        <Pressable testID="menu-practise" onPress={() => onNavigate('practise')} />
        <Pressable testID="menu-freeplay" onPress={() => onNavigate('freeplay')} />
        <Pressable testID="menu-account" onPress={() => onNavigate('account')} />
        <Pressable testID="menu-continue-book" onPress={() => onOpenStoryCard(mockBook.id, card)} />
      </>
    ),
  };
});
jest.mock('@/components/island/island-scene', () => {
  const { Pressable } = jest.requireActual('react-native');
  const card = { x: 20, y: 200, width: 120, height: 160 };
  return {
    IslandScene: ({ onStartActivity, onPreviewActivity }: { onStartActivity: (launch: unknown) => void; onPreviewActivity: (launch: unknown, from: typeof card) => void }) => (
      <>
        <Pressable testID="island-story" onPress={() => onStartActivity({ kind: 'story', storyId: mockBook.id, mode: 'read' })} />
        <Pressable testID="island-story-card" onPress={() => onPreviewActivity({ kind: 'story', storyId: mockBook.id, mode: 'read' }, card)} />
        <Pressable testID="island-music" onPress={() => onStartActivity({ kind: 'music' })} />
        <Pressable testID="island-game" onPress={() => onStartActivity({ kind: 'game', packId: 'wombat-picnic', missionId: null })} />
      </>
    ),
  };
});
jest.mock('@/components/stories/story-book-reader', () => {
  const { Pressable } = jest.requireActual('react-native');
  const { useStoryTransition } = jest.requireActual('@/contexts/story-transition-context');
  return {
    StoryBookReader: ({ onExit }: { onExit: () => void }) => {
      const { startExitAnimation, returnToModeSelection } = useStoryTransition();
      return (
        <>
          <Pressable testID="reader-exit" onPress={() => { startExitAnimation(onExit, 1); }} />
          <Pressable testID="reader-back-to-card" onPress={() => returnToModeSelection(() => undefined, 1)} />
        </>
      );
    },
  };
});
jest.mock('@/components/music/practise-screen', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PractiseScreen: ({ onBack }: { onBack: () => void }) => <Pressable testID="practise-exit" onPress={onBack} /> };
});
jest.mock('@/components/music/freeplay-screen', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { FreeplayScreen: ({ onBack }: { onBack: () => void }) => <Pressable testID="freeplay-exit" onPress={onBack} /> };
});
jest.mock('@/components/experience/experience-page', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { ExperiencePage: ({ onDone }: { onDone: () => void }) => <Pressable testID="game-exit" onPress={onDone} /> };
});

jest.mock('@/hooks/use-accessibility', () => ({
  useAccessibility: () => ({ scaledFontSize: (size: number) => size, scaledButtonSize: (size: number) => size, isTablet: true }),
}));
jest.mock('@/hooks/use-turn-to-landscape', () => ({ waitForWindowToSettle: jest.fn(() => Promise.resolve()) }));
jest.mock('@/components/owl-guide', () => ({ OwlGuide: () => null }));
jest.mock('@/components/owl-guide/use-guide-lift', () => ({ useGuideLift: () => ({ style: {} }) }));
jest.mock('@/components/stories/story-card-sheet', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    MODE_OPTIONS: [],
    StoryCardSheet: ({ onClose }: { onClose: () => void }) => <Pressable testID="story-card-close" onPress={onClose} />,
  };
});
jest.mock('@/components/stories/rotate-prompt-overlay', () => ({ RotatePromptOverlay: () => null }));

Object.assign(jest.requireMock('react-native-reanimated'), {
  configureReanimatedLogger: jest.fn(),
  ReanimatedLogLevel: { warn: 1 },
});
const { default: RootLayout } = jest.requireActual<typeof import('@/app/_layout')>('@/app/_layout');

const APPROACHING: ScreenTimeWarning = { type: 'approaching_limit', remainingTime: 300, message: 'Five minutes left' };
const REACHED: ScreenTimeWarning = { type: 'limit_reached', remainingTime: 0, message: 'Time is up' };
const NEXT_CHECK_MS = 30_000;
const OWL = 'screen-time-owl-alert';
const RATING_DELAY_MS = 1_500;

describe('the screen-time owl waits for the family to finish', () => {
  let checkForWarnings: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 7, 13, 10, 0, 0) });
    mockBook.id = ALL_STORIES[0].id;
    mockPagesHidden.length = 0;
    jest.mocked(StoreReview.requestReview).mockClear();
    jest.mocked(StoreReview.isAvailableAsync).mockResolvedValue(true);
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 1180, height: 820, scale: 2, fontScale: 1 });
    checkForWarnings = jest.spyOn(ScreenTimeService.getInstance(), 'checkForWarnings').mockResolvedValue(null);
    useAppStore.setState({
      ...useAppStore.getInitialState(),
      hasHydrated: true,
      isAppReady: true,
      hasCompletedOnboarding: true,
      isGuestMode: true,
      screenTimeEnabled: true,
      childAgeInMonths: 36,
    });
  });

  afterEach(async () => {
    await ScreenTimeService.getInstance().endSession();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const pass = (ms: number) => act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

  const openApp = async () => {
    const app = render(<RootLayout />);
    await pass(100);
    return app;
  };

  const shows = (app: RenderAPI, testID: string) => app.UNSAFE_root.findAll((node) => node.props.testID === testID).length > 0;

  const says = (app: RenderAPI, words: string) => app.UNSAFE_root.findAll((node) => node.props.body === words).length > 0;

  const press = async (app: RenderAPI, testID: string) => {
    const [target] = app.UNSAFE_root.findAll((node) => node.props.testID === testID && typeof node.props.onPress === 'function');
    act(() => {
      target.props.onPress();
    });
    await pass(200);
  };

  const comesDue = async (warning: ScreenTimeWarning) => {
    checkForWarnings.mockResolvedValueOnce(warning);
    await pass(NEXT_CHECK_MS);
  };

  it('speaks at once on the home page', async () => {
    const app = await openApp();

    await comesDue(REACHED);

    expect(shows(app, OWL)).toBe(true);
  });

  it.each([
    ['a story started on the island', 'island-story', 'reader-exit'],
    ['a song started on the island', 'island-music', 'practise-exit'],
    ['a game started on the island', 'island-game', 'game-exit'],
    ['a song started from the menu', 'menu-practise', 'practise-exit'],
    ['free play started from the menu', 'menu-freeplay', 'freeplay-exit'],
  ])('stays away during %s and comes when it is over', async (_activity, start, exit) => {
    const app = await openApp();
    await press(app, start);

    await comesDue(REACHED);
    const during = shows(app, OWL);
    await press(app, exit);

    expect(during).toBe(false);
    expect(shows(app, OWL)).toBe(true);
  });

  it.each([
    ['practise', 'menu-practise', 'practise-exit'],
    ['free play', 'menu-freeplay', 'freeplay-exit'],
  ])('speaks at once on the home page after coming back from %s', async (_page, start, exit) => {
    const app = await openApp();
    await press(app, start);
    await press(app, exit);

    await comesDue(REACHED);

    expect(shows(app, OWL)).toBe(true);
  });

  it('stays away from the moment a book starts to open', async () => {
    const app = await openApp();
    await pass(NEXT_CHECK_MS - 200);
    checkForWarnings.mockResolvedValueOnce(REACHED);

    await press(app, 'menu-continue-book');
    const opening = { due: checkForWarnings.mock.calls.length, reader: shows(app, 'reader-exit'), owl: shows(app, OWL) };
    await pass(10_000);
    const reading = { reader: shows(app, 'reader-exit'), owl: shows(app, OWL) };
    await press(app, 'reader-exit');
    const closing = { reader: shows(app, 'reader-exit'), owl: shows(app, OWL) };
    await pass(10_000);

    expect(opening).toEqual({ due: 1, reader: false, owl: false });
    expect(reading).toEqual({ reader: true, owl: false });
    expect(closing).toEqual({ reader: true, owl: false });
    expect(shows(app, 'reader-exit')).toBe(false);
    expect(shows(app, OWL)).toBe(true);
  });

  it('waits for the book to close when the reader goes back to its story card', async () => {
    const app = await openApp();
    await press(app, 'menu-continue-book');
    await pass(10_000);
    await comesDue(REACHED);

    await press(app, 'reader-back-to-card');
    const closing = { reader: shows(app, 'reader-exit'), owl: shows(app, OWL) };
    await pass(10_000);

    expect(closing).toEqual({ reader: false, owl: false });
    expect(shows(app, 'story-card-close')).toBe(true);
    expect(shows(app, OWL)).toBe(true);
  });

  it.each([
    ['later the same day', new Date(2026, 7, 13, 23, 59, 0), true],
    ['the next morning', new Date(2026, 7, 14, 8, 0, 0), false],
  ])('a warning held in a story left open until %s', async (_when, closedAt, expected) => {
    const app = await openApp();
    await press(app, 'island-story');
    await comesDue(REACHED);

    jest.setSystemTime(closedAt);
    await press(app, 'reader-exit');

    expect(shows(app, 'reader-exit')).toBe(false);
    expect(shows(app, OWL)).toBe(expected);
  });

  it('may speak over a story card that is only being looked at', async () => {
    const app = await openApp();
    await press(app, 'island-story-card');

    await comesDue(REACHED);

    expect(shows(app, 'story-card-close')).toBe(true);
    expect(shows(app, OWL)).toBe(true);
  });

  it('brings only the latest news when both come due in one story', async () => {
    const app = await openApp();
    await press(app, 'island-story');

    await comesDue(APPROACHING);
    await comesDue(REACHED);
    await press(app, 'reader-exit');
    await pass(5_000);

    expect(says(app, REACHED.message)).toBe(true);
    expect(says(app, APPROACHING.message)).toBe(false);
  });

  it('keeps the pages in view from the moment a book starts to close', async () => {
    const app = await openApp();
    await press(app, 'menu-continue-book');
    await pass(10_000);
    const whileReading = mockPagesHidden.at(-1);
    await press(app, 'reader-exit');
    mockPagesHidden.length = 0;

    await pass(10_000);

    expect(whileReading).toBe(true);
    expect(shows(app, 'reader-exit')).toBe(false);
    expect(mockPagesHidden.length).toBeGreaterThan(0);
    expect(mockPagesHidden).not.toContain(true);
  });

  describe('asking for a rating after a book', () => {
    const readBefore = (totalStoriesRead: number, lastRatingPromptBookCount = 0) =>
      act(() => useAppStore.setState({ totalStoriesRead, lastRatingPromptBookCount }));

    it.each([
      ['two books for the first time', 2, 0, 1],
      ['one book', 1, 0, 0],
      ['three more since it last asked', 5, 2, 1],
      ['two more since it last asked', 4, 2, 0],
    ])('after %s', async (_history, total, last, asked) => {
      const app = await openApp();
      await press(app, 'island-story');
      readBefore(total, last);

      await press(app, 'reader-exit');
      await pass(RATING_DELAY_MS);

      expect(StoreReview.requestReview).toHaveBeenCalledTimes(asked);
      expect(useAppStore.getState().lastRatingPromptBookCount).toBe(asked ? total : last);
    });

    it.each([
      ['held back until the book closed', async (app: RenderAPI) => {
        await comesDue(REACHED);
        await press(app, 'reader-exit');
      }],
      ['due just after the book closed', async (app: RenderAPI) => {
        await pass(NEXT_CHECK_MS - 1_000);
        checkForWarnings.mockResolvedValueOnce(REACHED);
        await press(app, 'reader-exit');
        expect(shows(app, OWL)).toBe(false);
        await pass(1_000);
      }],
    ])('leaves it for another book when the owl has news %s', async (_when, close) => {
      const app = await openApp();
      await press(app, 'island-story');
      readBefore(2);

      await close(app);
      await pass(RATING_DELAY_MS);

      expect(shows(app, OWL)).toBe(true);
      expect(StoreReview.requestReview).not.toHaveBeenCalled();
      expect(useAppStore.getState().lastRatingPromptBookCount).toBe(0);
    });

    it('asks after the next book once the owl has been sent away', async () => {
      const app = await openApp();
      await press(app, 'island-story');
      readBefore(2);
      await comesDue(REACHED);
      await press(app, 'reader-exit');
      await pass(RATING_DELAY_MS);
      const [owl] = app.UNSAFE_root.findAll((node) => typeof node.props.onDismiss === 'function' && node.props.visible === true);
      act(() => owl.props.onDismiss());

      await press(app, 'island-story');
      await press(app, 'reader-exit');
      await pass(RATING_DELAY_MS);

      expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
    });
  });
});
