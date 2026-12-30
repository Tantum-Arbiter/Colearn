/**
 * Tests for StoryCardSheet -- the compact card that floats over the shelf when
 * a tile is tapped, with the cover on top, the ways to read beneath, and a
 * carousel of the other books to swipe between.
 *
 * Key behaviours tested:
 * 1. The tapped story's title, meta and theme chips render
 * 2. Every book on the shelf gets a card, in order
 * 3. Choosing a way to read opens the book with that mode
 * 4. Swiping to a neighbour reports the new story; settling on the same card does not
 * 5. Close and favourite callbacks fire
 * 6. Record is offered as a button like the other ways to read
 * 7. A book the child is part-way through shows how far, and offers to carry on
 * 8. The ways to read are pinned at the card's foot, below its body, and never scroll out of view
 * 10. A book's description shows whole: no description runs longer than Wombat's, so none needs See more
 * 9. The cover of the card in front turns through the book's pages; its neighbours wait on their covers
 */

import React from 'react';
import { render, act, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';
import { withTiming } from 'react-native-reanimated';
import { STORY_PAGE_PREVIEW } from '@/constants/story-page-preview';
import { StoryCardSheet } from '@/components/stories/story-card-sheet';
import { StoryDownloadService } from '@/services/story-download-service';
import { STORY_CARD, storyCardLayout } from '@/constants/story-card';
import { Story } from '@/types/story';

jest.mock('@/services/story-download-service', () => ({
  StoryDownloadService: {
    isDownloaded: jest.fn(),
  },
}));

const mockIsDownloaded = StoryDownloadService.isDownloaded as jest.Mock;

function findByText(root: any, text: string) {
  return root.findAll((node: any) =>
    Array.isArray(node.children) &&
    node.children.some((child: unknown) => typeof child === 'string' && (child as string).includes(text))
  );
}

function pressByTestId(root: any, testID: string) {
  const matches = root.findAll((node: any) => node.props?.testID === testID && typeof node.props?.onPress === 'function');
  expect(matches.length).toBeGreaterThan(0);
  act(() => {
    matches[0].props.onPress();
  });
}

function pressByLabel(root: any, label: string) {
  const matches = root.findAll(
    (node: any) => node.props?.accessibilityLabel === label && typeof node.props?.onPress === 'function'
  );
  expect(matches.length).toBeGreaterThan(0);
  act(() => {
    matches[0].props.onPress();
  });
}

function settleCarouselAt(root: any, offsetX: number) {
  const carousel = root.findAll((node: any) => node.props?.testID === 'story-card-carousel' && typeof node.props?.onMomentumScrollEnd === 'function');
  expect(carousel.length).toBeGreaterThan(0);
  act(() => {
    carousel[0].props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: offsetX, y: 0 } } });
  });
}

const makeStory = (id: string, title: string): Story => ({
  id,
  title,
  category: 'bedtime',
  isAvailable: true,
  ageRange: '2-5',
  pageCount: 8,
  description: `${title} is a gentle story.`,
  tags: ['bedtime', 'emotions'],
  pages: [
    { id: `${id}-p0`, pageNumber: 0, text: 'cover', type: 'cover' },
    { id: `${id}-p1`, pageNumber: 1, text: 'page', interactionType: 'music_challenge' },
  ],
});

const stories = [makeStory('wombat', 'Snuggle Little Wombat'), makeStory('owl', 'Little Owl Listens'), makeStory('fox', 'Fox and the Moon')];
const layout = storyCardLayout({ width: 402, height: 874 }, false);

const defaultProps = {
  stories,
  initialIndex: 0,
  layout,
  isFavorite: false,
  onStoryChange: jest.fn(),
  onChooseMode: jest.fn(),
  onClose: jest.fn(),
  onToggleFavorite: jest.fn(),
};

describe('StoryCardSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsDownloaded.mockResolvedValue(false);
  });

  it('should render the tapped story with its meta and theme chips', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    expect(findByText(UNSAFE_root, 'Snuggle Little Wombat').length).toBeGreaterThan(0);
    expect(findByText(UNSAFE_root, 'storyDetail.pages').length).toBeGreaterThan(0);
    expect(findByText(UNSAFE_root, 'storyDetail.minutes')).toHaveLength(0);
    expect(findByText(UNSAFE_root, 'storyDetail.ages').length).toBeGreaterThan(0);
    expect(findByText(UNSAFE_root, 'storyDetail.interactive').length).toBeGreaterThan(0);
    expect(findByText(UNSAFE_root, 'stories.filterTags.bedtime').length).toBeGreaterThan(0);
  });

  describe('a book the child is part-way through', () => {
    const underway = { wombat: { pageIndex: 3, totalPages: 9 } };

    it('should carry no progress bar: the ringed page in the strip already says where they are', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} progress={underway} />);

      expect(UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-progress')).toHaveLength(0);
      expect(UNSAFE_root.findAll((node: any) => node.props?.accessibilityRole === 'progressbar')).toHaveLength(0);
      expect(findByText(UNSAFE_root, 'home.pagePosition')).toHaveLength(0);
    });

    it('should offer to carry on where they left off, rather than start again', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} progress={underway} />);

      const underTest = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-mode-read');

      expect(findByText(UNSAFE_root, 'storyDetail.continueReading').length).toBeGreaterThan(0);
      expect(underTest[0].props.accessibilityLabel).toBe('storyDetail.continueReading');
    });

    it('should still open the book the same way, so carrying on is the same act as reading', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} progress={underway} />);

      pressByTestId(UNSAFE_root, 'story-card-mode-read');

      expect(defaultProps.onChooseMode).toHaveBeenCalledWith('read');
    });

    it('should offer to read together for a book not yet started', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

      expect(findByText(UNSAFE_root, 'storyDetail.readTogether').length).toBeGreaterThan(0);
    });
  });

  it('should slide sideways only along the shelf and a book\'s pages, and keep its body still and quiet', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} progress={{ wombat: { pageIndex: 3, totalPages: 9 } }} />);

    const sideways = UNSAFE_root
      .findAll((node: any) => node.props?.horizontal === true)
      .map((node: any) => node.props.testID);
    const body = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-body')[0];

    expect(Array.from(new Set(sideways))).toEqual(['story-card-carousel', 'story-card-page-strip']);
    expect(body.props.bounces).toBe(false);
    expect(body.props.showsVerticalScrollIndicator).toBe(false);
  });

  it('should pin the ways to read below the body, outside it, so they never scroll out of view', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    const card = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-wombat')[0];
    const body = card.findAll((node: any) => node.props?.testID === 'story-card-body')[0];
    const ids = card.findAll((node: any) => typeof node.props?.testID === 'string').map((node: any) => node.props.testID);

    expect(body.findAll((node: any) => node.props?.testID === 'story-card-actions')).toHaveLength(0);
    expect(card.findAll((node: any) => node.props?.testID === 'story-card-actions').length).toBeGreaterThan(0);
    expect(ids.indexOf('story-card-actions')).toBeGreaterThan(ids.lastIndexOf('story-card-page-strip'));
    expect(StyleSheet.flatten(body.props.style).flex).toBe(1);
  });

  it('should lay out the pages with no heading above them', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    const pages = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-pages')[0];

    expect(findByText(UNSAFE_root, 'storyDetail.pickPage')).toHaveLength(0);
    expect(findByText(pages, 'Start from a page')).toHaveLength(0);
    expect(pages.findAll((node: any) => node.props?.testID === 'story-card-page-strip').length).toBeGreaterThan(0);
  });

  it('should show the whole description, with no See more, and keep the page strip', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    const description = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-description')[0];

    expect(description.props.children).toBe('Snuggle Little Wombat is a gentle story.');
    expect(description.props.numberOfLines).toBeUndefined();
    expect(UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-description-toggle')).toHaveLength(0);
    expect(UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-pages').length).toBeGreaterThan(0);
  });

  it('should lay out a card for every book on the shelf, in order', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    const cards = UNSAFE_root.findAll((node: any) => typeof node.props?.testID === 'string' && /^story-card-(wombat|owl|fox)$/.test(node.props.testID));
    const ids = Array.from(new Set(cards.map((node: any) => node.props.testID)));

    expect(ids).toEqual(['story-card-wombat', 'story-card-owl', 'story-card-fox']);
  });

  it.each([
    ['read'],
    ['narrate'],
    ['record'],
  ])('should open the book in %s when that way to read is chosen', (mode) => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    pressByTestId(UNSAFE_root, `story-card-mode-${mode}`);

    expect(defaultProps.onChooseMode).toHaveBeenCalledWith(mode);
  });

  it('should report the neighbour when the carousel settles on it', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    settleCarouselAt(UNSAFE_root, layout.step);

    expect(defaultProps.onStoryChange).toHaveBeenCalledWith(stories[1], 1);
  });

  it('should say nothing when the carousel settles back on the same card', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    settleCarouselAt(UNSAFE_root, 12);

    expect(defaultProps.onStoryChange).not.toHaveBeenCalled();
  });

  it('should start on the tapped book even when it is not the first on the shelf', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} initialIndex={2} />);

    settleCarouselAt(UNSAFE_root, layout.step);

    expect(defaultProps.onStoryChange).toHaveBeenCalledWith(stories[1], 1);
  });

  it('should call onClose from the close button', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    pressByLabel(UNSAFE_root, 'common.back');

    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('should name its close button for the device journeys, one per card, and close from it', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    const closes = UNSAFE_root.findAll(
      (node: any) => node.props?.testID === 'story-card-close' && typeof node.props?.onPress === 'function'
    );

    expect(closes.length).toBeGreaterThan(0);
    expect(closes.every((node: any) => node.props.accessibilityLabel === 'common.back')).toBe(true);
    pressByTestId(UNSAFE_root, 'story-card-close');
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('should call onToggleFavorite from the heart', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    pressByLabel(UNSAFE_root, 'storyDetail.favourite');

    expect(defaultProps.onToggleFavorite).toHaveBeenCalled();
  });

  it('should show the offline row when the story is saved', async () => {
    mockIsDownloaded.mockResolvedValue(true);

    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);

    await waitFor(() => {
      expect(findByText(UNSAFE_root, 'storyDetail.savedOffline').length).toBeGreaterThan(0);
    });
  });

  it('should offer Record as a button like Play Along, not a bare line of text', async () => {
    // The defect this pins: Record was a borderless row beneath a divider,
    // which read as a footnote rather than a third way to read -- and on a
    // phone it sat low enough to be cut off by the card's bottom edge.
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);
    await waitFor(() => expect(mockIsDownloaded).toHaveBeenCalled());
    const button = (testID: string) =>
      StyleSheet.flatten(
        UNSAFE_root.findAll((node: any) => node.props?.testID === testID && typeof node.props?.onPress === 'function')[0].props.style
      );

    const underTest = button('story-card-mode-record');
    const playAlong = button('story-card-mode-narrate');

    expect(underTest.backgroundColor).toBe(playAlong.backgroundColor);
    expect(underTest.borderWidth).toBe(playAlong.borderWidth);
    expect(underTest.borderRadius).toBe(playAlong.borderRadius);
  });

  describe('the pages to start from', () => {
    const LONG: Story = {
      ...makeStory('long', 'The Long Night'),
      pages: Array.from({ length: 9 }, (_, index) => ({
        id: `long-p${index}`,
        pageNumber: index,
        text: index === 0 ? 'cover' : `page ${index}`,
        ...(index === 0 ? { type: 'cover' as const } : {}),
        backgroundImage: `file:///long-${index}.webp`,
      })),
    };

    function unique(ids: string[]): string[] {
      return ids.filter((id, index) => ids.indexOf(id) === index);
    }

    function pagesOf(root: any) {
      return root.findAll(
        (node: any) => /^story-card-page-\d+$/.test(String(node.props?.testID)) && typeof node.props?.onPress === 'function'
      );
    }

    function picked(root: any) {
      return unique(pagesOf(root).filter((node: any) => node.props.accessibilityState?.selected).map((node: any) => node.props.testID));
    }

    it("should lay out the book's pages past its cover, each with its picture", () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} />);

      const pages = pagesOf(UNSAFE_root);
      const pictures = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-page-image-3');

      expect(unique(pages.map((node: any) => node.props.testID))).toEqual(
        [1, 2, 3, 4, 5, 6, 7, 8].map((index) => `story-card-page-${index}`)
      );
      expect(pictures[0].props.source).toEqual({ uri: 'file:///long-3.webp' });
    });

    it('should start on the page the child left off at', () => {
      const { UNSAFE_root } = render(
        <StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 4, totalPages: 9 } }} />
      );

      expect(picked(UNSAFE_root)).toEqual(['story-card-page-4']);
    });

    it('should start on the first page of a book not yet begun', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} />);

      expect(picked(UNSAFE_root)).toEqual(['story-card-page-1']);
    });

    it('should pick a page when it is tapped, pass it on, and offer to read from there', () => {
      const onPickPage = jest.fn();
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} onPickPage={onPickPage} />);

      pressByTestId(UNSAFE_root, 'story-card-page-6');

      expect(onPickPage).toHaveBeenCalledWith('long', 6);
      expect(Haptics.selectionAsync).toHaveBeenCalled();
      expect(picked(UNSAFE_root)).toEqual(['story-card-page-6']);
      expect(findByText(UNSAFE_root, 'storyDetail.readFromPage (page:6)').length).toBeGreaterThan(0);
    });

    it('should keep the usual way in while the page it started on is still the one picked', () => {
      const { UNSAFE_root } = render(
        <StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 4, totalPages: 9 } }} />
      );

      expect(findByText(UNSAFE_root, 'storyDetail.continueReading').length).toBeGreaterThan(0);
      expect(findByText(UNSAFE_root, 'storyDetail.readFromPage')).toHaveLength(0);
    });

    it('should start on the last page when the saved place runs past the book', () => {
      const { UNSAFE_root } = render(
        <StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 14, totalPages: 15 } }} />
      );

      expect(picked(UNSAFE_root)).toEqual(['story-card-page-8']);
    });

    it.each([
      ['the first book', 0, ['b0', 'b1']],
      ['a book in the middle', 2, ['b1', 'b2', 'b3']],
      ['the last book', 4, ['b3', 'b4']],
    ])(
      'should lay out the pages on the book in front and its neighbours either side, so a swipe lands on them ready: %s',
      (_label, initialIndex, ready) => {
        const shelf = ['b0', 'b1', 'b2', 'b3', 'b4'].map((id) => ({ ...LONG, id }));
        const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} initialIndex={initialIndex} />);

        const withPages = shelf
          .map((book) => book.id)
          .filter((id) =>
            UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-${id}`)[0]
              .findAll((node: any) => node.props?.testID === 'story-card-pages').length > 0
          );

        expect(withPages).toEqual(ready);
      }
    );

    it('should lay out the pages on the new neighbours once the carousel settles on another book', () => {
      const shelf = ['b0', 'b1', 'b2', 'b3', 'b4'].map((id) => ({ ...LONG, id }));
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} initialIndex={0} />);
      const hasPages = (id: string) =>
        UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-${id}`)[0]
          .findAll((node: any) => node.props?.testID === 'story-card-pages').length > 0;

      settleCarouselAt(UNSAFE_root, layout.step * 1);

      expect(['b0', 'b1', 'b2', 'b3', 'b4'].filter(hasPages)).toEqual(['b0', 'b1', 'b2']);
    });

    it('should hand only the book in front its pages ref, so the tour rings the right strip', () => {
      const pagesRef = { current: null };
      const shelf = ['b0', 'b1', 'b2'].map((id) => ({ ...LONG, id }));
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} initialIndex={1} pagesRef={pagesRef} />);

      const strips = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-pages' && node.props?.collapsable === false);
      const holders = shelf.filter((book) =>
        UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-${book.id}`)[0]
          .findAll((node: any) => node.props?.testID === 'story-card-pages' && node.props?.collapsable === false)
          .some((node: any) => node.props?.ref === pagesRef)
      );

      expect(strips.length).toBeGreaterThan(0);
      expect(holders.map((book) => book.id)).toEqual(['b1']);
    });

    it('should hand the tour the strip of the book in front, in a host that can be measured', () => {
      const pagesRef = React.createRef<any>();
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG, { ...LONG, id: 'other' }]} pagesRef={pagesRef} />);

      const cards = UNSAFE_root.findAll((node: any) => node.props?.pagesRef !== undefined && node.props?.story !== undefined);
      const strip = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-pages' && node.props?.style !== undefined)[0];

      expect(cards.filter((node: any) => node.props.pagesRef === pagesRef).map((node: any) => node.props.story.id)).toEqual(['long']);
      expect(strip.props.collapsable).toBe(false);
    });

    it('should ring the picked page in a thick gold with a glow, far plainer than the rest', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 2, totalPages: 9 } }} />);

      const thumbOf = (index: number) =>
        StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-thumb-${index}` && node.props.style)[0].props.style);
      const chosen = thumbOf(2);
      const other = thumbOf(3);

      expect(chosen.borderColor).toBe(STORY_CARD.pages.picked.colour);
      expect(chosen.borderWidth).toBeGreaterThanOrEqual(3);
      expect(chosen.borderWidth).toBeGreaterThan(other.borderWidth);
      expect(chosen.shadowColor).toBe(STORY_CARD.pages.picked.colour);
      expect(chosen.shadowOpacity).toBeGreaterThan(0.5);
      expect(chosen.shadowRadius).toBeGreaterThanOrEqual(6);
      expect(other.shadowOpacity ?? 0).toBe(0);
    });

    it('should keep each picture inside its ring, its corners rounded within it, picked or not', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 2, totalPages: 9 } }} />);

      for (const index of [2, 3]) {
        const thumb = StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-thumb-${index}` && node.props.style)[0].props.style);
        const clip = StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-clip-${index}` && node.props.style)[0].props.style);
        const image = StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-image-${index}` && node.props.style)[0].props.style);

        expect(clip.overflow).toBe('hidden');
        expect(clip.borderRadius).toBe(thumb.borderRadius - thumb.borderWidth);
        expect(image.width).toBe(thumb.width - 2 * thumb.borderWidth);
        expect(image.height).toBe(thumb.height - 2 * thumb.borderWidth);
      }
    });

    it('should draw bigger pages on a tablet, each picture still inside its ring, the strip opening at the picked page', () => {
      const accessibility = require('@/hooks/use-accessibility');
      const phone = accessibility.useAccessibility();
      jest.spyOn(accessibility, 'useAccessibility').mockReturnValue({ ...phone, isTablet: true });
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 5, totalPages: 9 } }} />);
      const { tablet } = STORY_CARD.pages;

      for (const index of [4, 5]) {
        const thumb = StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-thumb-${index}` && node.props.style)[0].props.style);
        const image = StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-image-${index}` && node.props.style)[0].props.style);
        expect(thumb.width).toBe(tablet.thumbWidth);
        expect(thumb.height).toBe(tablet.thumbHeight);
        expect(image.width).toBe(thumb.width - 2 * thumb.borderWidth);
        expect(image.height).toBe(thumb.height - 2 * thumb.borderWidth);
      }
      const strip = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-page-strip' && node.props.contentOffset)[0];
      expect(strip.props.contentOffset.x).toBe(3 * (tablet.thumbWidth + STORY_CARD.pages.gap));
      jest.restoreAllMocks();
    });

    it('should keep the phone\'s pages on a phone', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 2, totalPages: 9 } }} />);

      const thumb = StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-page-thumb-3' && node.props.style)[0].props.style);
      expect(thumb.width).toBe(STORY_CARD.pages.thumbWidth);
      expect(thumb.height).toBe(STORY_CARD.pages.thumbHeight);
    });

    it('should set the picked page\'s number in a gold pill, the others as plain numbers', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 2, totalPages: 9 } }} />);

      const badgeOf = (index: number) =>
        StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-number-${index}` && node.props.style)[0].props.style);
      const numberOf = (index: number) =>
        StyleSheet.flatten(
          UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-number-${index}`)[0]
            .findAll((node: any) => node.props.children === String(index) || node.props.children === index)[0].props.style
        );

      expect(badgeOf(2).backgroundColor).toBe(STORY_CARD.pages.picked.colour);
      expect(badgeOf(3).backgroundColor ?? 'transparent').toBe('transparent');
      expect(numberOf(2).color).toBe(STORY_CARD.pages.picked.ink);
      expect(numberOf(3).color).not.toBe(STORY_CARD.pages.picked.ink);
    });

    it('should dim the pages not picked, so the picked one is the one the eye finds', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} progress={{ long: { pageIndex: 2, totalPages: 9 } }} />);

      const opacityOf = (index: number) =>
        StyleSheet.flatten(UNSAFE_root.findAll((node: any) => node.props?.testID === `story-card-page-thumb-${index}` && node.props.style)[0].props.style).opacity ?? 1;

      expect(opacityOf(2)).toBe(1);
      expect(opacityOf(3)).toBe(STORY_CARD.pages.picked.dim);
      expect(STORY_CARD.pages.picked.dim).toBeLessThan(0.8);
      expect(STORY_CARD.pages.picked.dim).toBeGreaterThan(0.4);
    });

    it('should leave the strip room above and below for the glow, so its edges do not cut it off', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} />);

      const strip = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-page-strip' && node.props.contentContainerStyle)[0];

      expect(StyleSheet.flatten(strip.props.contentContainerStyle).paddingVertical).toBeGreaterThanOrEqual(STORY_CARD.pages.picked.glow * 1.5);
    });

    it('should show no pages for a book that has none to show', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[{ ...LONG, pages: undefined }]} />);

      expect(pagesOf(UNSAFE_root)).toHaveLength(0);
      expect(UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-pages')).toHaveLength(0);
    });

    it('should listen for its body to fill, so it can bring the pages into view', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[LONG]} focusPages />);

      const body = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-body')[0];

      expect(typeof body.props.onContentSizeChange).toBe('function');
      expect(typeof body.props.onLayout).toBe('function');
    });
  });

  describe('the page preview on the cover', () => {
    const withPages = (id: string, title: string): Story => ({
      ...makeStory(id, title),
      coverImage: { uri: `test://${id}-cover` } as unknown as string,
      pages: [
        { id: `${id}-p1`, pageNumber: 1, text: 'page', backgroundImage: { uri: `test://${id}-p1` } as unknown as string },
        { id: `${id}-p2`, pageNumber: 2, text: 'page', backgroundImage: { uri: `test://${id}-p2` } as unknown as string },
      ],
    });
    const shelf = [withPages('wombat', 'Snuggle Little Wombat'), withPages('owl', 'Little Owl Listens')];
    const playingWithin = (root: any, storyId: string) => {
      const card = root.findAll((node: any) => node.props?.testID === `story-card-${storyId}`)[0];
      return card.findAll((node: any) => node.props?.testID === 'story-page-preview-playing');
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should turn the pages of the book in front and leave its neighbour on the cover', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} />);

      expect(playingWithin(UNSAFE_root, 'wombat').length).toBeGreaterThan(0);
      expect(playingWithin(UNSAFE_root, 'owl')).toHaveLength(0);
    });

    it('should hand the turning over to the book the carousel settles on', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} />);

      settleCarouselAt(UNSAFE_root, layout.step);

      expect(playingWithin(UNSAFE_root, 'wombat')).toHaveLength(0);
      expect(playingWithin(UNSAFE_root, 'owl').length).toBeGreaterThan(0);
    });

    it('should turn the cover to the page the child picked to start from, and turn no more until the card is opened again', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} />);
      const card = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-wombat')[0];
      const resting = () => {
        const bases = card.findAll((node: any) => node.props?.testID === 'story-page-preview-base' && node.props?.source !== undefined && node.props?.style !== undefined);
        return bases[bases.length - 1]?.props.source.uri;
      };

      pressByTestId(UNSAFE_root, 'story-card-page-1');

      expect(resting()).toBe('test://wombat-p2');
      expect(playingWithin(UNSAFE_root, 'wombat')).toHaveLength(0);
      expect(card.findAll((node: any) => node.props?.testID === 'story-page-preview-held').length).toBeGreaterThan(0);

      act(() => {
        jest.advanceTimersByTime(STORY_PAGE_PREVIEW.dwellMs * 3);
      });

      expect(resting()).toBe('test://wombat-p2');
      expect(playingWithin(UNSAFE_root, 'wombat')).toHaveLength(0);
      expect(card.findAll((node: any) => node.props?.testID === 'story-page-preview-still').length).toBeGreaterThan(0);
    });

    describe('while the cover turns to a page the child picked', () => {
      const book = (): Story => ({
        ...makeStory('wombat', 'Snuggle Little Wombat'),
        coverImage: { uri: 'test://wombat-cover' } as unknown as string,
        pages: [1, 2, 3, 4].map((n) => ({ id: `wombat-p${n}`, pageNumber: n, text: 'page', backgroundImage: { uri: `test://wombat-p${n}` } as unknown as string })),
      });
      const timing = withTiming as unknown as jest.Mock;
      const landAtOnce = timing.getMockImplementation();
      let land: (() => void) | null = null;
      const stallTurns = () => {
        timing.mockImplementation((value: number, _config: unknown, callback?: (finished: boolean) => void) => {
          land = callback ? () => callback(true) : null;
          return value;
        });
      };
      const pageButton = (root: any, pageIndex: number) =>
        root.findAll((node: any) => node.props?.testID === `story-card-page-${pageIndex}` && typeof node.props?.onPress === 'function')[0];
      const chosen = (root: any) =>
        [1, 2, 3].filter((pageIndex) => pageButton(root, pageIndex).props.accessibilityState?.selected === true);

      afterEach(() => {
        timing.mockImplementation(landAtOnce);
        land = null;
      });

      it('should ignore a tap on another page, without a buzz, until the turn has landed, then take it', () => {
        const onPickPage = jest.fn();
        const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[book()]} onPickPage={onPickPage} />);
        stallTurns();
        pressByTestId(UNSAFE_root, 'story-card-page-1');
        const selection = Haptics.selectionAsync as jest.Mock;
        selection.mockClear();

        pressByTestId(UNSAFE_root, 'story-card-page-3');

        expect(chosen(UNSAFE_root)).toEqual([1]);
        expect(onPickPage).toHaveBeenCalledTimes(1);
        expect(selection).not.toHaveBeenCalled();

        act(() => land!());
        pressByTestId(UNSAFE_root, 'story-card-page-3');

        expect(chosen(UNSAFE_root)).toEqual([3]);
        expect(onPickPage).toHaveBeenLastCalledWith('wombat', 3);
        expect(selection).toHaveBeenCalledTimes(1);
      });

      it('should mark the pages unavailable to a screen reader while the turn runs, and available again once it lands', () => {
        const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[book()]} />);
        expect([1, 2, 3].every((pageIndex) => pageButton(UNSAFE_root, pageIndex).props.disabled !== true)).toBe(true);
        stallTurns();

        pressByTestId(UNSAFE_root, 'story-card-page-2');

        expect([1, 2, 3].every((pageIndex) => pageButton(UNSAFE_root, pageIndex).props.disabled === true)).toBe(true);
        expect([1, 2, 3].every((pageIndex) => pageButton(UNSAFE_root, pageIndex).props.accessibilityState.disabled === true)).toBe(true);
        act(() => land!());
        expect([1, 2, 3].every((pageIndex) => pageButton(UNSAFE_root, pageIndex).props.disabled === false)).toBe(true);
        expect([1, 2, 3].every((pageIndex) => pageButton(UNSAFE_root, pageIndex).props.accessibilityState.disabled === false)).toBe(true);
      });

      it('should leave the pages free while the cover turns by itself', () => {
        const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[book()]} />);
        stallTurns();
        act(() => {
          jest.advanceTimersByTime(STORY_PAGE_PREVIEW.dwellMs);
        });

        pressByTestId(UNSAFE_root, 'story-card-page-3');

        expect(chosen(UNSAFE_root)).toEqual([3]);
      });

      it('should not lock the pages when the picked page is already showing, since nothing turns', () => {
        const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={[book()]} />);
        pressByTestId(UNSAFE_root, 'story-card-page-2');
        stallTurns();

        pressByTestId(UNSAFE_root, 'story-card-page-2');
        pressByTestId(UNSAFE_root, 'story-card-page-3');

        expect(chosen(UNSAFE_root)).toEqual([3]);
      });
    });

    it('should start turning again from the cover once the card is opened afresh', () => {
      const first = render(<StoryCardSheet {...defaultProps} stories={shelf} />);
      pressByTestId(first.UNSAFE_root, 'story-card-page-1');
      first.unmount();

      const again = render(<StoryCardSheet {...defaultProps} stories={shelf} />);

      expect(playingWithin(again.UNSAFE_root, 'wombat').length).toBeGreaterThan(0);
      expect(again.UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-page-preview-held')).toHaveLength(0);
    });

    it('should size the preview to the cover it sits in', () => {
      const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} stories={shelf} />);

      const underTest = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-page-preview-playing')[0];
      const style = StyleSheet.flatten(underTest.props.style);

      expect(style.width).toBe(layout.width);
      expect(style.height).toBe(layout.coverHeight);
    });
  });
});

describe('what a story card costs to draw', () => {
  it('shades the cover without drawing the shade in software, and lets touches through it', () => {
    const { UNSAFE_root } = render(<StoryCardSheet {...defaultProps} />);
    const shades = UNSAFE_root.findAll((node: any) => node.props?.testID === 'story-card-cover-shade' && (StyleSheet.flatten(node.props.style) as any).experimental_backgroundImage);

    expect(shades.length).toBeGreaterThan(0);
    shades.forEach((shade: any) => {
      const style: any = StyleSheet.flatten(shade.props.style);
      expect(style.experimental_backgroundImage[0].colorStops.map((stop: any) => Math.round(parseFloat(stop.positions[0])))).toEqual([0, 55, 85, 100]);
      expect(style.pointerEvents).toBe('none');
    });
  });
});
