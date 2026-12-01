import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SandboxLayer } from '@/components/sandbox/sandbox-layer';
import { SandboxScreen } from '@/components/sandbox/sandbox-screen';

jest.unmock('@/store/app-store');
const { useAppStore } = jest.requireActual<typeof import('@/store/app-store')>('@/store/app-store');

jest.mock('@/components/stories/story-book-reader', () => ({
  StoryBookReader: jest.fn(() => null),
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
