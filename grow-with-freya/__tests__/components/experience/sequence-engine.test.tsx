import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { SEQUENCE_ENTRANCE_MS, SequenceEngine, type SequenceCard } from '@/components/experience/engines/place/sequence-engine';
import { MODEL_AFTER, dealOrder, type SequenceEvent } from '@/components/experience/engines/place/sequence-slots';
import { cardFrames } from '@/components/experience/engines/choose/choose-layout';

jest.mock('@/hooks/use-steady-shared-value', () => ({
  useSteadySharedValue: (initial: number) => require('react').useState({ value: initial })[0],
}));

const TRAY = { left: 236, top: 90, width: 371, height: 144 };

const CARDS: SequenceCard[] = [
  { id: 'seed', image: 'file:///seed.webp', label: 'the seed is planted' },
  { id: 'water', image: 'file:///water.webp', label: 'the seed is watered' },
  { id: 'flower', image: 'file:///flower.webp', label: 'the flower opens' },
];

const SLOTS = [
  { left: 100, top: 260, width: 90, height: 90 },
  { left: 220, top: 260, width: 90, height: 90 },
  { left: 340, top: 260, width: 90, height: 90 },
];

function renderEngine(overrides: Partial<React.ComponentProps<typeof SequenceEngine>> = {}) {
  const events: SequenceEvent[] = [];
  const props: React.ComponentProps<typeof SequenceEngine> = {
    cards: CARDS,
    slots: SLOTS,
    tray: TRAY,
    seed: 'gwf-013-3-challenge',
    adapter: 'order_slots',
    guided: true,
    sends: false,
    reduceMotion: false,
    paused: false,
    onEvent: (event) => events.push(event),
    ...overrides,
  };
  const view = render(<SequenceEngine {...props} />);
  const root = view.UNSAFE_root;
  const find = (testID: string) => root.findAll((node: ReactTestInstance) => node.props.testID === testID && typeof node.props.onPress === 'function');
  const has = (testID: string) => root.findAll((node: ReactTestInstance) => node.props.testID === testID).length > 0;
  const card = (id: string) => find(`sequence-card-${id}`)[0];
  const slot = (position: number) => find(`sequence-slot-${position}`)[0];
  return {
    ...view,
    root,
    events,
    card,
    slot,
    has,
    pressCard: (id: string) => fireEvent.press(card(id)),
    pressSlot: (position: number) => fireEvent.press(slot(position)),
    pressMove: (id: string, where: 'earlier' | 'later') => fireEvent.press(find(`sequence-card-${id}-${where}`)[0]),
  };
}

describe('SequenceEngine: the table is laid', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows a card per step, named for VoiceOver, and a numbered slot per position', () => {
    const { card, slot } = renderEngine();

    expect(card('seed').props.accessibilityLabel).toBe('the seed is planted');
    expect(card('water').props.accessibilityRole).toBe('button');
    expect(slot(1).props.accessibilityLabel).toBe('experience.sequenceSlot (position:1, count:3)');
    expect(slot(3).props.accessibilityLabel).toBe('experience.sequenceSlot (position:3, count:3)');
  });

  it('deals the cards across the tray in the dealt order, not the solved order', () => {
    const { root } = renderEngine();
    const dealt = dealOrder(CARDS.map((each) => each.id), 'gwf-013-3-challenge');
    const frames = cardFrames(3, TRAY);

    dealt.forEach((id, index) => {
      const piece = root.findAll((node: ReactTestInstance) => node.props.testID === `sequence-card-${id}-frame`)[0];
      expect(piece.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ left: frames[index].left, top: frames[index].top })]));
    });
  });

  it('puts each slot where the page says', () => {
    const { root } = renderEngine();

    const second = root.findAll((node: ReactTestInstance) => node.props.testID === 'sequence-slot-2-frame')[0];
    expect(second.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ left: 220, top: 260, width: 90, height: 90 })]));
  });

  it('tells the host the first action has been shown once the cards have arrived', () => {
    const { events } = renderEngine();

    expect(events).toEqual([]);
    act(() => jest.advanceTimersByTime(SEQUENCE_ENTRANCE_MS));

    expect(events).toEqual([{ type: 'first-action-shown' }]);
  });

  it('arrives at once under Reduce Motion', () => {
    const { events } = renderEngine({ reduceMotion: true });

    act(() => jest.advanceTimersByTime(0));

    expect(events).toEqual([{ type: 'first-action-shown' }]);
  });
});

describe('SequenceEngine: tap a card, then a position', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a tapped card is held, shown by a halo and to VoiceOver', () => {
    const { pressCard, card, has } = renderEngine();

    pressCard('water');

    expect(card('water').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(has('sequence-card-water-halo')).toBe(true);
  });

  it('its own slot takes the card: counted, and the slot ring gone', () => {
    const { pressCard, pressSlot, has, events } = renderEngine();
    expect(has('sequence-slot-2-ring')).toBe(true);

    pressCard('water');
    pressSlot(2);

    expect(events.filter((event) => event.type === 'counted')).toEqual([{ type: 'counted', id: 'water', count: 1 }]);
    expect(has('sequence-slot-2-ring')).toBe(false);
  });

  it('a placed card can be lifted back into the hand at any time', () => {
    const { pressCard, pressSlot, card, has } = renderEngine();

    pressCard('water');
    pressSlot(2);
    pressCard('water');

    expect(card('water').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(has('sequence-slot-2-ring')).toBe(true);
  });

  it('a wrong slot repairs: the card stays in hand and no slot takes it', () => {
    const { pressCard, pressSlot, card, has, events } = renderEngine();

    pressCard('water');
    pressSlot(1);

    expect(events.filter((event) => event.type === 'repair')).toEqual([{ type: 'repair', id: 'water' }]);
    expect(card('water').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(has('sequence-slot-1-ring')).toBe(true);
  });

  it('after repeated uncertainty the right slot is modelled for the card in hand', () => {
    const { pressCard, pressSlot, has } = renderEngine();

    pressCard('water');
    for (let attempt = 0; attempt < MODEL_AFTER; attempt += 1) pressSlot(1);

    expect(has('sequence-slot-2-model')).toBe(true);
    expect(has('sequence-slot-1-model')).toBe(false);
  });

  it('placing every card in order completes without a success sound or a wrong', () => {
    const { pressCard, pressSlot, events } = renderEngine();

    pressCard('seed');
    pressSlot(1);
    pressCard('water');
    pressSlot(2);
    pressCard('flower');
    pressSlot(3);

    expect(events.filter((event) => event.type !== 'first-action-shown')).toEqual([
      { type: 'counted', id: 'seed', count: 1 },
      { type: 'counted', id: 'water', count: 2 },
      { type: 'complete', choice: '' },
    ]);
  });

  it('an open challenge takes whichever free slot is tapped', () => {
    const { pressCard, pressSlot, events } = renderEngine({ guided: false, adapter: 'pattern_create' });

    pressCard('flower');
    pressSlot(1);

    expect(events.filter((event) => event.type === 'counted')).toEqual([{ type: 'counted', id: 'flower', count: 1 }]);
  });

  it('a twin letter is welcome in either of its slots', () => {
    const word: SequenceCard[] = [
      { id: 'o-1', image: 'file:///o.webp', label: 'o' },
      { id: 'o-2', image: 'file:///o.webp', label: 'o' },
    ];
    const { pressCard, pressSlot, events } = renderEngine({ cards: word, slots: SLOTS.slice(0, 2), adapter: 'grapheme_tiles' });

    pressCard('o-1');
    pressSlot(2);

    expect(events.filter((event) => event.type === 'counted')).toEqual([{ type: 'counted', id: 'o-1', count: 1 }]);
  });

  it('taps while paused do nothing', () => {
    const { pressCard, pressSlot, events, card } = renderEngine({ paused: true });

    pressCard('water');
    pressSlot(2);

    expect(card('water').props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
    expect(events.filter((event) => event.type !== 'first-action-shown')).toEqual([]);
  });
});

describe('SequenceEngine: move earlier, move later', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a card in the tray offers no move controls', () => {
    const { has } = renderEngine();

    expect(has('sequence-card-water-earlier')).toBe(false);
    expect(has('sequence-card-water-later')).toBe(false);
  });

  it('a placed card offers the moves that exist, named for VoiceOver', () => {
    const { pressCard, pressSlot, root, has } = renderEngine();

    pressCard('water');
    pressSlot(2);

    const earlier = root.findAll((node: ReactTestInstance) => node.props.testID === 'sequence-card-water-earlier' && typeof node.props.onPress === 'function')[0];
    expect(earlier.props.accessibilityLabel).toBe('experience.moveEarlier');
    expect(has('sequence-card-water-later')).toBe(true);
  });

  it('the first slot offers no earlier, the last no later', () => {
    const { pressCard, pressSlot, has } = renderEngine();

    pressCard('seed');
    pressSlot(1);
    pressCard('flower');
    pressSlot(3);

    expect(has('sequence-card-seed-earlier')).toBe(false);
    expect(has('sequence-card-seed-later')).toBe(true);
    expect(has('sequence-card-flower-earlier')).toBe(true);
    expect(has('sequence-card-flower-later')).toBe(false);
  });

  it('an open card steps into the free slot beside it', () => {
    const { pressCard, pressSlot, pressMove, has } = renderEngine({ guided: false, adapter: 'pattern_create' });

    pressCard('water');
    pressSlot(1);
    pressMove('water', 'later');

    expect(has('sequence-slot-1-ring')).toBe(true);
    expect(has('sequence-slot-2-ring')).toBe(false);
  });

  it('a guided move to the wrong slot repairs and nothing moves', () => {
    const { pressCard, pressSlot, pressMove, has, events } = renderEngine();

    pressCard('seed');
    pressSlot(1);
    pressMove('seed', 'later');

    expect(events.filter((event) => event.type === 'repair')).toEqual([{ type: 'repair', id: 'seed' }]);
    expect(has('sequence-slot-1-ring')).toBe(false);
    expect(has('sequence-slot-2-ring')).toBe(true);
  });
});

describe('SequenceEngine: the youngest band taps once', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('one card, one tap, and the story is re-enacted as complete', () => {
    const { pressCard, events } = renderEngine({ cards: [CARDS[0]], slots: [SLOTS[0]], sends: true });

    pressCard('seed');

    expect(events.filter((event) => event.type !== 'first-action-shown')).toEqual([{ type: 'complete', choice: '' }]);
  });

  it('after completing, every touch is done', () => {
    const { pressCard, card, events } = renderEngine({ cards: [CARDS[0]], slots: [SLOTS[0]], sends: true });

    pressCard('seed');
    pressCard('seed');

    expect(events.filter((event) => event.type === 'complete')).toHaveLength(1);
    expect(card('seed').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  });
});
