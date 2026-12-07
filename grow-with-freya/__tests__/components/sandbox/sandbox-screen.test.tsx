import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { RAIL_WIDTH } from '@/components/sandbox/game-picker';
import { SandboxLayer } from '@/components/sandbox/sandbox-layer';
import { SandboxScreen } from '@/components/sandbox/sandbox-screen';

jest.unmock('@/store/app-store');
const { useAppStore } = jest.requireActual<typeof import('@/store/app-store')>('@/store/app-store');

jest.mock('@/components/stories/story-book-reader', () => ({
  StoryBookReader: jest.fn(() => null),
}));

// The pack player (ExperienceShell) is rendered for real, so it borrows the same stubs as its own test.
jest.mock('@/hooks/use-steady-shared-value', () => ({
  useSteadySharedValue: (initial: number) => require('react').useState({ value: initial })[0],
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/contexts/global-sound-context', () => ({
  useGlobalSound: () => ({ isMuted: true, toggleMute: jest.fn() }),
}));
jest.mock('@/hooks/use-ambient-animation', () => ({
  useSettledAfterTransition: (active: boolean) => active,
}));
jest.mock('@/services/screen-time-service', () => ({
  __esModule: true,
  default: { getInstance: () => ({ onWarning: jest.fn(), removeWarningCallback: jest.fn() }) },
}));

const { StoryBookReader } = jest.requireMock('@/components/stories/story-book-reader') as {
  StoryBookReader: jest.Mock;
};

const REQUEST = { url: 'http://192.168.1.20:8765', page: 2 };

const payload = (over: object = {}) => ({
  story: {
    id: 'demo',
    title: 'Demo',
    category: 'learning',
    isAvailable: true,
    displayFit: 'cover',
    pageCount: 3,
    pages: [
      { id: 'demo-cover', pageNumber: 0, type: 'cover', text: 'Demo', backgroundImage: 'http://x/1.webp' },
      { id: 'demo-1', pageNumber: 1, text: 'One', backgroundImage: 'http://x/1.webp' },
      {
        id: 'demo-2',
        pageNumber: 2,
        text: 'Two',
        backgroundImage: 'http://x/2.webp',
        interactionType: 'learning_challenge',
        learningChallenge: { family: 'choose' },
      },
    ],
  },
  warnings: [],
  version: 3,
  ...over,
});

function respondWith(body: object) {
  (global.fetch as jest.Mock).mockResolvedValue({ json: () => Promise.resolve(body) });
}

async function settle() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('SandboxScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn() as jest.Mock;
  });

  it('fetches the concept and mounts the real reader on the seeded page', async () => {
    respondWith(payload());

    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    expect(global.fetch).toHaveBeenCalledWith('http://192.168.1.20:8765/concept');
    const props = StoryBookReader.mock.calls.at(-1)?.[0];
    expect(props.story.id).toBe('demo');
    expect(props.startPageIndex).toBe(2);
    expect(props.skipCoverPage).toBe(true);
    expect(screen.UNSAFE_root.findAllByProps({ testID: 'sandbox-waiting' })).toHaveLength(0);
  });

  it('shows the trouble and tries again on request', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('refused'));
    respondWith(payload());

    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    expect(StoryBookReader).not.toHaveBeenCalled();
    const tryAgain = screen.UNSAFE_root.findAllByProps({ testID: 'sandbox-try-again' })[0];
    await act(async () => {
      fireEvent.press(tryAgain);
    });
    await settle();

    expect(StoryBookReader).toHaveBeenCalled();
  });

  it('reload remounts the reader so edited art and json are fetched again', async () => {
    respondWith(payload());
    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();
    const firstKey = StoryBookReader.mock.calls.length;

    const reload = screen.UNSAFE_root.findAllByProps({ testID: 'sandbox-reload' })[0];
    await act(async () => {
      fireEvent.press(reload);
    });
    await settle();

    expect((global.fetch as jest.Mock).mock.calls.filter(([url]) => url === 'http://192.168.1.20:8765/concept')).toHaveLength(2);
    expect(StoryBookReader.mock.calls.length).toBeGreaterThan(firstKey);
  });

  it('counts server warnings together with families that have no engine yet', async () => {
    respondWith(
      payload({
        warnings: ['page 2: something the validator noticed'],
        story: {
          ...payload().story,
          pages: [
            payload().story.pages[0],
            payload().story.pages[1],
            { ...payload().story.pages[2], learningChallenge: { family: 'trace_draw' } },
          ],
        },
      })
    );

    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    const badge = screen.UNSAFE_root.findAllByProps({ testID: 'sandbox-warnings-toggle' })[0];
    await act(async () => {
      fireEvent.press(badge);
    });

    const panelTexts = JSON.stringify(screen.toJSON());
    expect(panelTexts).toContain('something the validator noticed');
    expect(panelTexts).toContain('no engine yet');
  });

  it('cycles the child age so every byAge rung can be played', async () => {
    respondWith(payload());
    act(() => {
      useAppStore.setState({ childAgeInMonths: 18 });
    });
    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    const band = screen.UNSAFE_root.findAllByProps({ testID: 'sandbox-band' })[0];
    await act(async () => {
      fireEvent.press(band);
    });

    expect(useAppStore.getState().childAgeInMonths).toBe(36);
  });
});

describe('SandboxScreen: the game picker', () => {
  const games = (over: object = {}) => ({
    page: 2,
    current: 'L06',
    trying: null,
    subjects: [
      {
        id: 'maths',
        label: 'quantities, patterns, shape and measure',
        games: [
          { id: 'M03', name: 'More, fewer or same', family: 'choose', feel: 'Compare two groups.', fits: true, reason: null, note: 'Uses 2 of this page`s 3 cards' },
          { id: 'M04', name: 'Pattern next', family: 'sequence', feel: 'What comes next.', fits: false, reason: 'Cannot be built from cards or tap spots', note: null },
          { id: 'M07', name: 'Number spot', family: 'tap_scene', feel: 'Find the number.', fits: false, reason: 'Needs tap spots on the painting; this page has cards. Mark spots with Measure', note: null },
        ],
      },
      {
        id: 'language',
        label: 'story meaning, vocabulary, sound play and early reading',
        games: [{ id: 'L06', name: 'Word to picture', family: 'choose', feel: 'Match the word.', fits: true, reason: null, note: null }],
      },
    ],
    ...over,
  });

  type Route = { json: object; ok?: boolean };
  let routes: Record<string, Route>;
  const posts = () => (global.fetch as jest.Mock).mock.calls.filter(([, init]) => init?.method === 'POST').map(([url, init]) => [url.replace(REQUEST.url, ''), JSON.parse(init.body)]);
  const fetched = (path: string) => (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === `${REQUEST.url}${path}`).length;
  const byId = (screen: ReturnType<typeof render>, testID: string) => screen.UNSAFE_root.findAll((node) => node.props.testID === testID && typeof node.props.onPress === 'function')[0];
  const has = (screen: ReturnType<typeof render>, testID: string) => screen.UNSAFE_root.findAll((node) => node.props.testID === testID).length > 0;
  const tap = async (screen: ReturnType<typeof render>, testID: string) => {
    await act(async () => {
      fireEvent.press(byId(screen, testID));
    });
    await settle();
  };
  const readerProps = () => StoryBookReader.mock.calls.at(-1)?.[0];

  async function open() {
    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();
    return screen;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    routes = {
      '/concept': { json: payload() },
      '/games?page=2': { json: games() },
      '/try': { json: { page: 2, trying: 'M03' } },
      '/keep': { json: { page: 2, kept: 'M03' } },
    };
    global.fetch = jest.fn((url: string) => {
      const route = routes[url.replace(REQUEST.url, '')];
      return Promise.resolve({ ok: route?.ok ?? true, json: () => Promise.resolve(route?.json ?? { error: 'unknown route' }) });
    }) as jest.Mock;
  });

  it('the games rail is open from the start, on the subject of the game the page plays', async () => {
    const screen = await open();

    expect(fetched('/games?page=2')).toBe(1);
    expect(has(screen, 'sandbox-game-picker')).toBe(true);
    expect(has(screen, 'sandbox-subject-maths')).toBe(true);
    expect(has(screen, 'sandbox-game-L06')).toBe(true);
    expect(has(screen, 'sandbox-game-M03')).toBe(false);
  });

  it('the Games chip tucks the rail away and brings it back', async () => {
    const screen = await open();

    await tap(screen, 'sandbox-games');
    expect(has(screen, 'sandbox-game-picker')).toBe(false);

    await tap(screen, 'sandbox-games');
    expect(has(screen, 'sandbox-game-picker')).toBe(true);
  });

  it('follows the page the reader is showing', async () => {
    routes['/games?page=1'] = { json: games({ page: 1 }) };
    const screen = await open();

    await act(async () => {
      readerProps().onPageChange(1);
    });
    await settle();

    expect(fetched('/games?page=1')).toBe(1);
  });

  it('another subject shows its own games', async () => {
    const screen = await open();

    await tap(screen, 'sandbox-subject-maths');

    expect(has(screen, 'sandbox-game-M03')).toBe(true);
    expect(has(screen, 'sandbox-game-L06')).toBe(false);
  });

  it('picking a game tries it on that page and reopens the book there with the game open, the rail staying beside it', async () => {
    const screen = await open();
    act(() => readerProps().onPageChange(2));
    await settle();
    await tap(screen, 'sandbox-subject-maths');
    routes['/games?page=2'] = { json: games({ trying: 'M03' }) };

    await tap(screen, 'sandbox-game-M03');

    expect(posts()).toEqual([['/try', { page: 2, game: 'M03' }]]);
    expect(fetched('/concept')).toBe(2);
    expect(readerProps().startPageIndex).toBe(2);
    expect(readerProps().openChallengeOnStart).toBe(true);
    expect(has(screen, 'sandbox-game-picker')).toBe(true);
    expect(fetched('/games?page=2')).toBe(2);
    expect(has(screen, 'sandbox-keep')).toBe(true);
  });

  it('the rail hugs the left edge, leaving the page in view beside it', async () => {
    const { StyleSheet } = require('react-native');
    const screen = await open();

    const rail = screen.UNSAFE_root.findAll((node) => node.props.testID === 'sandbox-game-picker')[0];
    const flat = StyleSheet.flatten(rail.props.style);
    expect(flat.left).toBe(0);
    expect(flat.top).toBe(0);
    expect(flat.bottom).toBe(0);
    expect(flat.width).toBe(RAIL_WIDTH);
    expect(flat.right).toBeUndefined();
  });

  it.each([['M04'], ['M07']])('a game that cannot play here (%s) cannot be picked', async (id) => {
    const screen = await open();
    await tap(screen, 'sandbox-subject-maths');

    expect(byId(screen, `sandbox-game-${id}`).props.disabled).toBe(true);
    expect(byId(screen, 'sandbox-game-M03').props.disabled).toBe(false);
  });

  it('a plain reload goes back to the page in view, without opening its game', async () => {
    const screen = await open();
    act(() => readerProps().onPageChange(1));

    await tap(screen, 'sandbox-reload');

    expect(readerProps().startPageIndex).toBe(1);
    expect(readerProps().openChallengeOnStart).toBe(false);
  });

  it('while a game is being tried, Keep writes it into the concept and the book reopens on it', async () => {
    routes['/games?page=2'] = { json: games({ trying: 'M03' }) };
    const screen = await open();

    await tap(screen, 'sandbox-keep');

    expect(posts()).toEqual([['/keep', { page: 2, game: 'M03' }]]);
    expect(fetched('/concept')).toBe(2);
    expect(readerProps().openChallengeOnStart).toBe(true);
  });

  it('while a game is being tried, Back to the written game stops trying it', async () => {
    routes['/games?page=2'] = { json: games({ trying: 'M03' }) };
    const screen = await open();

    await tap(screen, 'sandbox-stop-trying');

    expect(posts()).toEqual([['/try', { page: 2, game: null }]]);
    expect(fetched('/concept')).toBe(2);
  });

  it('offers no Keep while the page plays its written game', async () => {
    const screen = await open();

    expect(has(screen, 'sandbox-keep')).toBe(false);
    expect(has(screen, 'sandbox-stop-trying')).toBe(false);
  });

  it('on the cover it asks for a page instead of fetching games', async () => {
    const screen = await open();

    await act(async () => {
      readerProps().onPageChange(0);
    });
    await settle();

    expect((global.fetch as jest.Mock).mock.calls.filter(([url]) => String(url).includes('page=0'))).toHaveLength(0);
    expect(JSON.stringify(screen.toJSON())).toContain('Turn to a page');
  });

  it('shows what the server refused, and keeps the book as it was', async () => {
    routes['/try'] = { ok: false, json: { error: 'Needs picture cards; this page has tap spots' } };
    const screen = await open();
    await tap(screen, 'sandbox-subject-maths');

    await tap(screen, 'sandbox-game-M03');

    expect(JSON.stringify(screen.toJSON())).toContain('Needs picture cards; this page has tap spots');
    expect(fetched('/concept')).toBe(1);
    expect(has(screen, 'sandbox-game-picker')).toBe(true);
  });

  it('Measure records the page in view, not the page the link opened on', async () => {
    const { MeasureOverlay } = require('@/components/sandbox/measure-overlay');
    const screen = await open();
    act(() => readerProps().onPageChange(1));
    await tap(screen, 'sandbox-measure-toggle');

    act(() => screen.UNSAFE_getByType(MeasureOverlay).props.onMeasure({ kind: 'point', x: 0.5, y: 0.5 }));

    expect(posts()).toEqual([['/measure', { page: 1, kind: 'point', x: 0.5, y: 0.5 }]]);
  });

  it('Close puts the picker away', async () => {
    const screen = await open();

    await tap(screen, 'sandbox-games-close');

    expect(has(screen, 'sandbox-game-picker')).toBe(false);
  });
});

describe('SandboxLayer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn() as jest.Mock;
    respondWith(payload());
  });

  it('renders nothing without a request, and nothing when the door is shut', () => {
    act(() => {
      useAppStore.setState({ sandboxRequest: null });
    });
    expect(render(<SandboxLayer allowed={true} />).toJSON()).toBeNull();

    act(() => {
      useAppStore.setState({ sandboxRequest: REQUEST });
    });
    expect(render(<SandboxLayer allowed={false} />).toJSON()).toBeNull();
  });

  it('mounts the sandbox for an allowed build and leaves it on exit', async () => {
    act(() => {
      useAppStore.setState({ sandboxRequest: REQUEST });
    });

    const screen = render(<SandboxLayer allowed={true} />);
    await settle();
    expect(screen.UNSAFE_root.findAllByProps({ testID: 'sandbox-screen' }).length).toBeGreaterThan(0);

    const props = StoryBookReader.mock.calls.at(-1)?.[0];
    act(() => {
      props.onExit();
    });

    expect(useAppStore.getState().sandboxRequest).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });
});

describe('SandboxScreen: a pack on the server', () => {
  const band = { gesture: 'tap', stages: [{ goal: { duck: 1 }, promptKey: 'Tap the little duck!' }] };
  const art = (width: number, height: number) => ({
    width,
    height,
    sky: '#101536',
    layers: [
      { id: 'mama', file: 'art/mama.webp', frame: { x: 10, y: 10, w: 50, h: 50 }, z: 2 },
      { id: 'duck', file: 'art/duck.webp', frame: { x: 0, y: 0, w: 30, h: 30 }, z: 3 },
    ],
    starts: { 'duck-1': { x: 100, y: 100, w: 30, h: 30 } },
    zones: { hill: { x: 200, y: 40, w: 80, h: 40 } },
  });
  const manifest = {
    id: 'pond-pack',
    version: 1,
    checksum: '',
    engine: 'place',
    world: 'pond',
    minAppVersion: '0.0.0',
    cover: 'cover.webp',
    art: { phone: art(390, 844), tablet: art(1180, 820) },
    host: { objectId: 'mama', reactions: { cheer: { move: 'cheer', ms: 300 } } },
    objects: [
      { id: 'mama', layerByState: { idle: 'mama' }, initial: 'idle' },
      { id: 'duck-1', kind: 'duck', layerByState: { idle: 'duck' }, initial: 'idle', placeable: { zones: ['hill'] } },
    ],
    zones: [{ id: 'hill', accepts: ['duck'], capacity: 1 }],
    rules: [],
    missions: [
      {
        id: 'song',
        titleKey: 'Five little ducks',
        aimKey: 'Count them',
        promptKey: 'Off they swim',
        grownUpKey: 'Sing along',
        byAge: { '1-2': band, '2-4': band, '4+': band },
        rules: [{ when: { missionMet: true }, then: [{ complete: true }] }],
        bridgeActivityId: 'counting',
        minutes: [2, 4],
      },
    ],
    sounds: {},
    keys: [],
  };

  function respondByRoute(packs: object | null) {
    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.endsWith('/packs')) {
        if (packs === null) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ error: 'this concept has no packs' }) });
        return Promise.resolve({ ok: true, json: () => Promise.resolve(packs) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(payload()) });
    });
  }

  function pressOne(root: import('react-test-renderer').ReactTestInstance, testID: string): void {
    const found = root.findAll((node) => node.props.testID === testID && typeof node.props.onPress === 'function');
    fireEvent.press(found[0]);
  }

  function has(root: import('react-test-renderer').ReactTestInstance, testID: string): boolean {
    return root.findAll((node) => node.props.testID === testID).length > 0;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn() as jest.Mock;
  });

  it('offers no Packs chip when the server has none — a 404 and an empty list alike', async () => {
    respondByRoute(null);
    const refused = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    expect(global.fetch).toHaveBeenCalledWith('http://192.168.1.20:8765/packs');
    expect(has(refused.UNSAFE_root, 'sandbox-pack')).toBe(false);
    refused.unmount();

    respondByRoute({ packs: [] });
    const empty = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    expect(has(empty.UNSAFE_root, 'sandbox-pack')).toBe(false);
  });

  it('served packs earn a Packs chip; picking one plays it through the shell, every file off the server', async () => {
    respondByRoute({ packs: [{ dir: 'pond', manifest, version: 7 }] });

    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();

    expect(has(screen.UNSAFE_root, 'sandbox-pack')).toBe(true);
    expect(has(screen.UNSAFE_root, 'sandbox-pack-list')).toBe(false);
    expect(has(screen.UNSAFE_root, 'experience-shell')).toBe(false);
    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();

    expect(has(screen.UNSAFE_root, 'sandbox-pack-list')).toBe(true);
    pressOne(screen.UNSAFE_root, 'sandbox-pack-row-pond-pack');
    await settle();

    expect(has(screen.UNSAFE_root, 'sandbox-pack-list')).toBe(false);
    expect(has(screen.UNSAFE_root, 'experience-shell')).toBe(true);
    expect(has(screen.UNSAFE_root, 'place-engine')).toBe(true);
    const ducks = screen.UNSAFE_root.findAll((node) => node.props.testID === 'place-item-duck-1');
    expect(ducks.length).toBeGreaterThan(0);
    const uris = screen.UNSAFE_root.findAll((node) => node.props.source?.uri !== undefined).map((node) => node.props.source.uri as string);
    expect(uris).toContain('http://192.168.1.20:8765/f/packs/pond/art/mama.webp');
  });

  it('with two packs on the server, each row plays its own', async () => {
    const meadow = { ...manifest, id: 'meadow-pack', missions: [{ ...manifest.missions[0], titleKey: 'Over the meadow' }] };
    respondByRoute({ packs: [{ dir: 'pond', manifest, version: 7 }, { dir: 'meadow', manifest: meadow, version: 9 }] });

    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();
    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();

    expect(has(screen.UNSAFE_root, 'sandbox-pack-row-pond-pack')).toBe(true);
    pressOne(screen.UNSAFE_root, 'sandbox-pack-row-meadow-pack');
    await settle();

    expect(has(screen.UNSAFE_root, 'experience-shell')).toBe(true);
    const uris = screen.UNSAFE_root.findAll((node) => node.props.source?.uri !== undefined).map((node) => node.props.source.uri as string);
    expect(uris).toContain('http://192.168.1.20:8765/f/packs/meadow/art/mama.webp');
    expect(uris.some((uri) => uri.includes('/f/packs/pond/'))).toBe(false);
  });

  it('the shell back button and the chip itself both put the storybook back, and the chip re-toggles the list', async () => {
    respondByRoute({ packs: [{ dir: 'pond', manifest, version: 7 }] });

    const screen = render(<SandboxScreen request={REQUEST} onExit={jest.fn()} />);
    await settle();
    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();
    pressOne(screen.UNSAFE_root, 'sandbox-pack-row-pond-pack');
    await settle();
    pressOne(screen.UNSAFE_root, 'experience-back');
    await settle();

    expect(has(screen.UNSAFE_root, 'experience-shell')).toBe(false);

    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();
    pressOne(screen.UNSAFE_root, 'sandbox-pack-row-pond-pack');
    await settle();
    expect(has(screen.UNSAFE_root, 'experience-shell')).toBe(true);
    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();
    expect(has(screen.UNSAFE_root, 'experience-shell')).toBe(false);

    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();
    expect(has(screen.UNSAFE_root, 'sandbox-pack-list')).toBe(true);
    pressOne(screen.UNSAFE_root, 'sandbox-pack');
    await settle();
    expect(has(screen.UNSAFE_root, 'sandbox-pack-list')).toBe(false);
  });
});
