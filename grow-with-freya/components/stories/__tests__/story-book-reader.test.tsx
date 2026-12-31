import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { StoryBookReader } from '../story-book-reader';
import { Story } from '@/types/story';

// Mock all dependencies
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: any) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, props, children);
  },
}));

jest.mock('expo-screen-orientation', () => ({
  lockAsync: jest.fn(() => Promise.resolve()),
  unlockAsync: jest.fn(() => Promise.resolve()),
  addOrientationChangeListener: jest.fn(() => ({ remove: jest.fn() })),
  OrientationLock: {
    LANDSCAPE: 'LANDSCAPE',
    PORTRAIT_UP: 'PORTRAIT_UP',
  },
  Orientation: {
    LANDSCAPE_LEFT: 3,
    LANDSCAPE_RIGHT: 4,
    PORTRAIT_UP: 1,
    PORTRAIT_DOWN: 2,
  },
}));

jest.mock('../../../contexts/story-transition-context', () => ({
  useStoryTransition: () => ({
    isTransitioning: false,
    completeTransition: jest.fn(),
  }),
}));

jest.mock('@/hooks/use-accessibility', () => ({
  useAccessibility: () => ({
    scaledFontSize: (size: number) => size,
    scaledButtonSize: (size: number) => size,
    scaledPadding: (size: number) => size,
    textSizeScale: 1,
  }),
  TEXT_SIZE_OPTIONS: [
    { labelKey: 'common.small', value: 0.85 },
    { labelKey: 'common.default', value: 1.0 },
    { labelKey: 'common.large', value: 1.15 },
    { labelKey: 'common.extraLarge', value: 1.3 },
  ],
}));

jest.mock('@/hooks/use-parents-only-challenge', () => ({
  useParentsOnlyChallenge: () => ({
    isModalVisible: false,
    showModal: jest.fn(),
    hideModal: jest.fn(),
    verifyCode: jest.fn(() => true),
    currentCode: '1234',
  }),
}));

jest.mock('@/store/app-store', () => {
  const state = {
    setTextSizeScale: jest.fn(),
    markStoryAsRead: jest.fn(),
    recordReadingSession: jest.fn(),
    setStoryProgress: jest.fn(),
    markStoryCompleted: jest.fn(),
    storyProgress: {} as Record<string, { pageIndex: number; totalPages: number; updatedAt: string; completedCount: number }>,
    getEffectiveTier: () => 'premium' as const,
    subscriptionTier: 'premium' as const,
    devTierOverride: null,
  };
  const useAppStore = (selector?: (s: any) => any) => selector ? selector(state) : state;
  useAppStore.getState = () => state;
  return { useAppStore };
});

jest.mock('@/services/voice-recording-service', () => ({
  voiceRecordingService: {
    initialize: jest.fn(() => Promise.resolve()),
    getVoiceOversForStory: jest.fn(() => Promise.resolve([])),
    deleteVoiceOver: jest.fn(() => Promise.resolve()),
  },
  VoiceOver: {},
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

jest.mock('@/contexts/global-sound-context', () => ({
  useGlobalSound: () => ({
    volume: 0.5,
    setVolume: jest.fn(),
    playSound: jest.fn(),
    stopSound: jest.fn(),
  }),
}));

jest.mock('@/hooks/use-breath-detector', () => ({
  useBreathDetector: () => ({
    isListening: false,
    useFallback: true,
    micPermissionGranted: false,
    isPreparing: false,
    startListening: jest.fn(),
    stopListening: jest.fn(),
    ensurePlaybackMode: jest.fn(() => Promise.resolve()),
    isInPlaybackMode: jest.fn(() => true),
    setUseFallback: jest.fn(),
  }),
}));

jest.mock('@/components/ui/music-control', () => ({
  MusicControl: () => null,
}));

jest.mock('@/components/ui/audio-settings-panel', () => ({
  AudioSettings: () => null,
}));

jest.mock('@/components/ui/parents-only-modal', () => ({
  ParentsOnlyModal: () => null,
}));

// AuthenticatedImage removed - all images now load from local cache after batch sync

jest.mock('@/utils/logger', () => ({
  Logger: {
    create: () => ({
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    }),
  },
}));

jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockImage = ({ testID, ...props }: any) => {
    return React.createElement(View, { testID, ...props });
  };
  MockImage.prefetch = jest.fn(() => Promise.resolve());
  return { Image: MockImage };
});


// Define __DEV__ for tests
(global as any).__DEV__ = true;

// Mock story data
const mockStory: Story = {
  id: 'test-story',
  title: 'Test Story',
  category: 'bedtime',

  isAvailable: true,
  pages: [
    {
      id: 'cover',
      pageNumber: 0,
      text: 'Cover Page',
      backgroundImage: 'cover-bg.webp',
    },
    {
      id: 'page1',
      pageNumber: 1,
      text: 'Page 1 content',
      backgroundImage: 'page1-bg.webp',
    },
  ],
};

const mockStoryWithMusicChallenge: Story = {
  ...mockStory,
  pages: [
    ...(mockStory.pages || []),
    {
      id: 'music-page',
      pageNumber: 3,
      type: 'story',
      text: 'Play the tune!',
      backgroundImage: 'music-page.jpg',
      interactionType: 'music_challenge',
      musicChallenge: {
        enabled: true,
        instrumentId: 'flute',
        promptText: 'Play the flute!',
        requiredSequence: ['C', 'D', 'E'],
        successSongId: 'test-song',
        autoPlaySuccessSong: false,
        allowSkip: true,
        micRequired: false,
        fallbackAllowed: true,
        mode: 'guided',
        hintLevel: 'standard',
      },
    } as any,
  ],
};

function extractNodeText(node: any): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node.children)) {
    return node.children.map(extractNodeText).join('');
  }
  return '';
}

describe('StoryBookReader', () => {
  const mockOnExit = jest.fn();

  it('renders without crashing', () => {
    const result = render(<StoryBookReader story={mockStory} onExit={mockOnExit} />);
    expect(result).toBeTruthy();
    expect(() => result.toJSON()).not.toThrow();
  });

  it('renders with all required props', () => {
    const result = render(
      <StoryBookReader
        story={mockStory}
        onExit={mockOnExit}
      />
    );
    expect(result).toBeTruthy();
    expect(() => result.toJSON()).not.toThrow();
  });

  it('handles story without pages', () => {
    const storyWithoutPages = { ...mockStory, pages: undefined };
    const result = render(<StoryBookReader story={storyWithoutPages} onExit={mockOnExit} />);
    expect(result).toBeTruthy();
    expect(() => result.toJSON()).not.toThrow();
  });

  it('handles story with empty pages array', () => {
    const storyWithEmptyPages = { ...mockStory, pages: [] };
    const result = render(<StoryBookReader story={storyWithEmptyPages} onExit={mockOnExit} />);
    expect(result).toBeTruthy();
    expect(() => result.toJSON()).not.toThrow();
  });

  it('does not auto-open the instrument picker for stories with music challenges', () => {
    const { queryByTestId } = render(
      <StoryBookReader story={mockStoryWithMusicChallenge} onExit={mockOnExit} />
    );

    expect(queryByTestId('instrument-picker-overlay')).toBeNull();
  });

  it('does not show change instrument in the settings menu', () => {
    const { getByText, queryByTestId, UNSAFE_root } = render(
      <StoryBookReader story={mockStoryWithMusicChallenge} onExit={mockOnExit} />
    );

    const settingsButton = UNSAFE_root.findAll((node: any) => (
      typeof node.props?.onPress === 'function'
      && node.props?.testID === 'story-menu-button'
    ))[0];

    fireEvent.press(settingsButton);

    expect(extractNodeText(UNSAFE_root)).toContain('reader.pagePreview');
    expect(queryByTestId('menu-change-instrument')).toBeNull();
  });
});

describe('StoryBookReader reading progress', () => {
  const longStory: Story = {
    ...mockStory,
    pages: [0, 1, 2, 3, 4].map((n) => ({ id: `p${n}`, pageNumber: n, text: `Page ${n}` })),
  };

  beforeEach(() => {
    jest.requireMock('@/store/app-store').useAppStore.getState().storyProgress = {};
  });

  it('records where the child is up to once past the cover, for the shelf\'s Continue Reading row', () => {
    const { useAppStore } = jest.requireMock('@/store/app-store');
    const setStoryProgress = useAppStore.getState().setStoryProgress as jest.Mock;
    setStoryProgress.mockClear();

    render(<StoryBookReader story={mockStory} onExit={jest.fn()} skipCoverPage />);

    expect(setStoryProgress).toHaveBeenCalledWith(mockStory.id, 1, mockStory.pages!.length);
  });

  it('opens a book the child is part-way through where they left off', () => {
    const { useAppStore } = jest.requireMock('@/store/app-store');
    const state = useAppStore.getState();
    state.storyProgress = { [longStory.id]: { pageIndex: 3, totalPages: 5, updatedAt: '2026-09-05T09:00:00Z', completedCount: 0 } };
    const setStoryProgress = state.setStoryProgress as jest.Mock;
    setStoryProgress.mockClear();

    render(<StoryBookReader story={longStory} onExit={jest.fn()} skipCoverPage />);

    expect(setStoryProgress).toHaveBeenCalledWith(longStory.id, 3, 5);
  });

  it('opens a book with nothing saved at its first page', () => {
    const { useAppStore } = jest.requireMock('@/store/app-store');
    const setStoryProgress = useAppStore.getState().setStoryProgress as jest.Mock;
    setStoryProgress.mockClear();

    render(<StoryBookReader story={longStory} onExit={jest.fn()} skipCoverPage />);

    expect(setStoryProgress).toHaveBeenCalledWith(longStory.id, 1, 5);
  });
});

describe('StoryBookReader Scroll Indicators', () => {
  const mockOnExit = jest.fn();

  // Story with short text (1-2 lines) - should NOT show scroll indicator
  const shortTextStory: Story = {
    id: 'short-text-story',
    title: 'Short Text Story',
    category: 'bedtime',

    isAvailable: true,
    pages: [
      {
        id: 'cover',
        pageNumber: 0,
        text: 'Short Cover',
        backgroundImage: 'cover-bg.webp',
      },
      {
        id: 'page1',
        pageNumber: 1,
        text: 'Short text.',
        backgroundImage: 'page1-bg.webp',
      },
      {
        id: 'page2',
        pageNumber: 2,
        text: 'Also short.',
        backgroundImage: 'page2-bg.webp',
      },
    ],
  };

  // Story with long text (more than 2 lines) - should show scroll indicator
  const longTextStory: Story = {
    id: 'long-text-story',
    title: 'Long Text Story',
    category: 'bedtime',

    isAvailable: true,
    pages: [
      {
        id: 'cover',
        pageNumber: 0,
        text: 'Cover',
        backgroundImage: 'cover-bg.webp',
      },
      {
        id: 'page1',
        pageNumber: 1,
        text: 'This is a very long text that spans multiple lines. It should definitely be more than two lines when rendered on screen. We need to ensure that the scroll indicator appears when there is too much text to fit in the visible area of the text box.',
        backgroundImage: 'page1-bg.webp',
      },
      {
        id: 'page2',
        pageNumber: 2,
        text: 'Short page 2.',
        backgroundImage: 'page2-bg.webp',
      },
      {
        id: 'page3',
        pageNumber: 3,
        text: 'Another very long text that goes on and on. The quick brown fox jumps over the lazy dog. This text is meant to exceed two lines and trigger the scroll indicator to appear at the bottom of the text box.',
        backgroundImage: 'page3-bg.webp',
      },
    ],
  };

  // Story with mixed text lengths per page
  const mixedTextStory: Story = {
    id: 'mixed-text-story',
    title: 'Mixed Text Story',
    category: 'adventure',

    isAvailable: true,
    pages: [
      {
        id: 'cover',
        pageNumber: 0,
        text: 'Mixed Story',
        backgroundImage: 'cover-bg.webp',
      },
      {
        id: 'page1',
        pageNumber: 1,
        text: 'Very short.',
        backgroundImage: 'page1-bg.webp',
      },
      {
        id: 'page2',
        pageNumber: 2,
        text: 'This page has much longer text that should wrap to multiple lines and require scrolling to see all of the content. The scroll indicator should appear here.',
        backgroundImage: 'page2-bg.webp',
      },
      {
        id: 'page3',
        pageNumber: 3,
        text: 'Back to short.',
        backgroundImage: 'page3-bg.webp',
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders story with short text without scroll indicators initially', () => {
    const { queryByText } = render(
      <StoryBookReader story={shortTextStory} onExit={mockOnExit} />
    );
    // Scroll indicators use ↓ and ↑ arrows
    // Initially should not show scroll indicator for short text
    // Note: The indicator visibility depends on onTextLayout firing
    expect(queryByText('↓')).toBeNull();
    expect(queryByText('↑')).toBeNull();
  });

  it('renders story with long text', () => {
    const result = render(
      <StoryBookReader story={longTextStory} onExit={mockOnExit} />
    );
    expect(result).toBeTruthy();
  });

  it('renders mixed text story correctly', () => {
    const result = render(
      <StoryBookReader story={mixedTextStory} onExit={mockOnExit} />
    );
    expect(result).toBeTruthy();
  });

  it('has hidden measurement text for line counting', () => {
    const { UNSAFE_getAllByType } = render(
      <StoryBookReader story={longTextStory} onExit={mockOnExit} />
    );
    // There should be Text components in the render tree
    const textComponents = UNSAFE_getAllByType(require('react-native').Text);
    expect(textComponents.length).toBeGreaterThan(0);
  });

  it('renders with skipCoverPage prop', () => {
    const result = render(
      <StoryBookReader story={mixedTextStory} onExit={mockOnExit} skipCoverPage={true} />
    );
    expect(result).toBeTruthy();
  });

  it('scroll indicator state defaults to hidden', () => {
    // When there's no text overflow, scroll indicators should not be shown
    const { queryByText } = render(
      <StoryBookReader story={shortTextStory} onExit={mockOnExit} skipCoverPage={true} />
    );
    // Neither up nor down arrow should be visible for short text
    expect(queryByText('↑')).toBeNull();
    expect(queryByText('↓')).toBeNull();
  });

  it('resets scroll state on story load', () => {
    // On initial load, scroll should be at top (no up arrow)
    const { queryByText } = render(
      <StoryBookReader story={mixedTextStory} onExit={mockOnExit} skipCoverPage={true} />
    );
    // Up arrow should not be visible on initial load
    expect(queryByText('↑')).toBeNull();
  });
});

describe('StoryBookReader Text Rendering with Newlines', () => {
  const mockOnExit = jest.fn();

  it('renders text with newlines correctly', () => {
    // Story with text containing newline characters
    const storyWithNewlines: Story = {
      id: 'newline-story',
      title: 'Newline Story',
      category: 'bedtime',

      isAvailable: true,
      pages: [
        {
          id: 'cover',
          pageNumber: 0,
          text: 'Cover Title\n\nSubtitle',
          backgroundImage: 'cover-bg.webp',
        },
        {
          id: 'page1',
          pageNumber: 1,
          text: 'First sentence.\nSecond sentence.\nThird sentence.',
          backgroundImage: 'page1-bg.webp',
        },
      ],
    };

    const result = render(
      <StoryBookReader story={storyWithNewlines} onExit={mockOnExit} skipCoverPage={true} />
    );
    expect(result).toBeTruthy();
    // Verify that the component renders without crashing
    expect(() => result.toJSON()).not.toThrow();
  });

  it('renders text with localized newlines correctly', () => {
    // Story with localized text containing newline characters
    const storyWithLocalizedNewlines: Story = {
      id: 'localized-newline-story',
      title: 'Localized Newline Story',
      category: 'bedtime',

      isAvailable: true,
      pages: [
        {
          id: 'page1',
          pageNumber: 1,
          text: 'English text.\nMore English.',
          localizedText: {
            '4-6': {
              en: 'English text.\nMore English.',
              pl: 'Tekst polski.\nWięcej polskiego.',
              es: 'Texto español.\nMás español.',
            },
          },
          backgroundImage: 'page1-bg.webp',
        },
      ],
    };

    const result = render(
      <StoryBookReader story={storyWithLocalizedNewlines} onExit={mockOnExit} skipCoverPage={true} />
    );
    expect(result).toBeTruthy();
    expect(() => result.toJSON()).not.toThrow();
  });
});


describe('StoryBookReader music challenge backdrop', () => {
  const count = (view: any, testID: string) =>
    view.UNSAFE_queryAllByProps({ testID }).length;


  it('a music page offers the Play pill in place of Begin Playing, and it still starts the song', async () => {
    const view = render(
      <StoryBookReader story={mockStoryWithMusicChallenge} onExit={jest.fn()} skipCoverPage />
    );
    const press = (testID: string) => {
      const nodes = view.UNSAFE_queryAllByProps({ testID });
      if (nodes.length === 0) throw new Error(`nothing to press for ${testID}`);
      act(() => { fireEvent.press(nodes[0]); });
    };
    press('confirm-instrument-selection-button');
    press('right-touch-area');
    await waitFor(() => expect(count(view, 'begin-music-challenge-button')).toBeGreaterThan(0));

    const button = view.UNSAFE_root.findAll((node: any) => node.props.testID === 'begin-music-challenge-button' && typeof node.props.onPress === 'function')[0];
    expect(extractNodeText(button)).toContain('reader.play');
    expect(extractNodeText(view.UNSAFE_root)).not.toContain('Begin Playing');
    expect(button.findAll((node: any) => node.props.testID === 'play-pill-icon').length).toBeGreaterThan(0);
    const pill = view.UNSAFE_root.findAll((node: any) => node.props.testID === 'begin-music-challenge-button' && typeof node.props.slideFrom === 'number')[0];
    expect(pill.props.slideFrom).toBeGreaterThanOrEqual(pill.props.height);

    press('begin-music-challenge-button');
    await waitFor(() => expect(count(view, 'ready-to-play-button')).toBeGreaterThan(0));
    view.unmount();
  });

  it('closing the book slides the Play pill away with the other top controls', async () => {
    const view = render(
      <StoryBookReader story={mockStoryWithMusicChallenge} onExit={jest.fn()} skipCoverPage />
    );
    const press = (testID: string) => {
      const nodes = view.UNSAFE_queryAllByProps({ testID });
      if (nodes.length === 0) throw new Error(`nothing to press for ${testID}`);
      act(() => { fireEvent.press(nodes[0]); });
    };
    press('confirm-instrument-selection-button');
    press('right-touch-area');
    await waitFor(() => expect(count(view, 'begin-music-challenge-button')).toBeGreaterThan(0));
    const styleChain = (node: any): unknown[] => {
      const found: unknown[] = [];
      for (let at = node; at; at = at.parent) if (Array.isArray(at.props?.style)) found.push(...at.props.style);
      return found;
    };
    const exitCorner = (() => {
      let at: any = view.UNSAFE_root.findAll((node: any) => node.props.testID === 'story-exit-button')[0];
      while (at && !(Array.isArray(at.props?.style) && at.props.style.length >= 3)) at = at.parent;
      return at.props.style[at.props.style.length - 1];
    })();
    const pill = view.UNSAFE_root.findAll((node: any) => node.props.testID === 'begin-music-challenge-button' && typeof node.props.slideFrom === 'number')[0];

    expect(styleChain(pill)).toContain(exitCorner);
    view.unmount();
  });

  it('stands the sheet and the instrument on one night meadow, put there once', async () => {
    const view = render(
      <StoryBookReader story={mockStoryWithMusicChallenge} onExit={jest.fn()} skipCoverPage />
    );
    const press = (testID: string) => {
      const nodes = view.UNSAFE_queryAllByProps({ testID });
      if (nodes.length === 0) throw new Error(`nothing to press for ${testID}`);
      act(() => { fireEvent.press(nodes[0]); });
    };
    press('confirm-instrument-selection-button');
    press('right-touch-area');
    await waitFor(() => expect(count(view, 'begin-music-challenge-button')).toBeGreaterThan(0));

    press('begin-music-challenge-button');
    await waitFor(() => expect(count(view, 'ready-to-play-button')).toBeGreaterThan(0));

    // Two copies while the sheet is up: the sheet's own, which is what hides
    // the instrument behind it, over the one the challenge stands on. They are
    // the same picture, so the handover shows no change.
    expect(count(view, 'music-challenge-backdrop')).toBe(1);
    expect(count(view, 'music-backdrop')).toBe(2);
    expect(count(view, 'scene-background')).toBe(0);

    press('ready-to-play-button');

    expect(count(view, 'music-challenge-backdrop')).toBe(1);
    expect(count(view, 'music-backdrop')).toBe(1);
    expect(count(view, 'scene-background')).toBe(0);
  });


  it('stands the page controls down while the sheet is up, rather than doubling its back arrow', async () => {
    const view = render(
      <StoryBookReader story={mockStoryWithMusicChallenge} onExit={jest.fn()} skipCoverPage />
    );
    const press = (testID: string) => {
      const nodes = view.UNSAFE_queryAllByProps({ testID });
      if (nodes.length === 0) throw new Error(`nothing to press for ${testID}`);
      act(() => { fireEvent.press(nodes[0]); });
    };
    press('confirm-instrument-selection-button');
    press('right-touch-area');
    await waitFor(() => expect(count(view, 'begin-music-challenge-button')).toBeGreaterThan(0));
    expect(count(view, 'story-exit-button')).toBeGreaterThan(0);

    press('begin-music-challenge-button');
    await waitFor(() => expect(count(view, 'ready-to-play-button')).toBeGreaterThan(0));

    expect(count(view, 'story-exit-button')).toBe(0);
    expect(count(view, 'music-sheet-close-button')).toBeGreaterThan(0);
  });
});
