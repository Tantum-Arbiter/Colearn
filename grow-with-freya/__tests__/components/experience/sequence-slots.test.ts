import {
  MODEL_AFTER,
  dealOrder,
  fitIn,
  groupsFor,
  modelledSlot,
  moveCard,
  startingSequence,
  tapCard,
  tapSlot,
  trayBeside,
  type SequenceState,
} from '@/components/experience/engines/place/sequence-slots';

const ORDER = ['seed', 'water', 'flower'] as const;
const GROUPS = [...ORDER] as const;

function withState(overrides: Partial<SequenceState> = {}): SequenceState {
  return { ...startingSequence(ORDER.length), ...overrides };
}

describe('startingSequence: an empty slot per card', () => {
  it.each([
    [0, []],
    [1, [null]],
    [3, [null, null, null]],
  ])('%p cards start with %p', (count, placed) => {
    expect(startingSequence(count)).toEqual({ placed, selected: null, repairs: 0 });
  });

  it('a negative count starts with no slots rather than throwing', () => {
    expect(startingSequence(-2).placed).toEqual([]);
  });
});

describe('dealOrder: the tray never gives the answer away', () => {
  it('deals every card exactly once', () => {
    const dealt = dealOrder(ORDER, 'gwf-013-3-challenge');

    expect([...dealt].sort()).toEqual([...ORDER].sort());
  });

  it('deals the same hand for the same challenge every time', () => {
    expect(dealOrder(ORDER, 'gwf-013-3-challenge')).toEqual(dealOrder(ORDER, 'gwf-013-3-challenge'));
  });

  it('never deals two or more cards in the solved order, whatever the seed', () => {
    for (const seed of ['a', 'b', 'c', 'gwf-013-3-challenge', 'x-9', '']) {
      expect(dealOrder(ORDER, seed)).not.toEqual([...ORDER]);
      expect(dealOrder(['one', 'two'], seed)).not.toEqual(['one', 'two']);
    }
  });

  it.each([
    [[], []],
    [['only'], ['only']],
  ])('%p stays as it is', (ids, dealt) => {
    expect(dealOrder(ids, 'any')).toEqual(dealt);
  });

  it('different challenges deal different hands, so the seed is heard', () => {
    const hands = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((seed) => dealOrder(ORDER, seed).join(',')));

    expect(hands.size).toBeGreaterThan(1);
  });
});

describe('groupsFor: the adapter is a data switch', () => {
  const steps = [
    { id: 'm-1', label: 'm' },
    { id: 'o-1', label: 'o' },
    { id: 'o-2', label: 'o' },
    { id: 'n-1', label: 'n' },
  ];

  it('order_slots tells every card apart', () => {
    expect(groupsFor('order_slots', steps)).toEqual(['m-1', 'o-1', 'o-2', 'n-1']);
  });

  it('grapheme_tiles lets twin letters stand in for each other', () => {
    expect(groupsFor('grapheme_tiles', steps)).toEqual(['m', 'o', 'o', 'n']);
  });

  it.each(['pattern_create', 'beat_composer', 'anything_else'])('%s tells cards apart like order_slots', (adapter) => {
    expect(groupsFor(adapter, steps)).toEqual(['m-1', 'o-1', 'o-2', 'n-1']);
  });
});

describe('tapCard: picking a card up', () => {
  it('selects an unplaced card', () => {
    const { state, event } = tapCard(withState(), ORDER, GROUPS, 'water', false, true);

    expect(state.selected).toBe('water');
    expect(event).toBeNull();
  });

  it('tapping the selected card again puts it down', () => {
    const { state, event } = tapCard(withState({ selected: 'water' }), ORDER, GROUPS, 'water', false, true);

    expect(state.selected).toBeNull();
    expect(event).toBeNull();
  });

  it('tapping another card moves the selection', () => {
    const { state } = tapCard(withState({ selected: 'water' }), ORDER, GROUPS, 'seed', false, true);

    expect(state.selected).toBe('seed');
  });

  it('a card not in this band changes nothing', () => {
    const before = withState();

    const { state, event } = tapCard(before, ORDER, GROUPS, 'moon', false, true);

    expect(state).toEqual(before);
    expect(event).toBeNull();
  });

  it('a placed card is lifted back into the hand, freeing its slot', () => {
    const before = withState({ placed: ['seed', null, null] });

    const { state, event } = tapCard(before, ORDER, GROUPS, 'seed', false, true);

    expect(state).toEqual({ placed: [null, null, null], selected: 'seed', repairs: 0 });
    expect(event).toBeNull();
  });
});

describe('tapCard: the youngest band taps once and the card goes home', () => {
  it('a guided card goes straight to its matching slot', () => {
    const { state, event } = tapCard(withState(), ORDER, GROUPS, 'water', true, true);

    expect(state.placed).toEqual([null, 'water', null]);
    expect(event).toEqual({ type: 'counted', id: 'water', count: 1 });
  });

  it('an open card goes to the first free slot', () => {
    const { state, event } = tapCard(withState({ placed: ['flower', null, null] }), ORDER, GROUPS, 'water', true, false);

    expect(state.placed).toEqual(['flower', 'water', null]);
    expect(event).toEqual({ type: 'counted', id: 'water', count: 2 });
  });

  it('the last card completes instead of counting', () => {
    const { state, event } = tapCard(withState({ placed: ['seed', 'water', null] }), ORDER, GROUPS, 'flower', true, true);

    expect(state.placed).toEqual(['seed', 'water', 'flower']);
    expect(event).toEqual({ type: 'complete', choice: '' });
  });

  it('a placed card stays put in the tap-once band', () => {
    const before = withState({ placed: ['seed', null, null] });

    const { state, event } = tapCard(before, ORDER, GROUPS, 'seed', true, true);

    expect(state).toEqual(before);
    expect(event).toBeNull();
  });

  it('a band of one card completes on its only tap', () => {
    const { event } = tapCard(startingSequence(1), ['seed'], ['seed'], 'seed', true, true);

    expect(event).toEqual({ type: 'complete', choice: '' });
  });
});

describe('tapSlot: order matters', () => {
  it('the selected card lands in its own slot and is counted', () => {
    const { state, event } = tapSlot(withState({ selected: 'water' }), ORDER, GROUPS, 1, true);

    expect(state).toEqual({ placed: [null, 'water', null], selected: null, repairs: 0 });
    expect(event).toEqual({ type: 'counted', id: 'water', count: 1 });
  });

  it('a wrong slot repairs: the card is kept in hand, nothing is placed, and the try is remembered', () => {
    const { state, event } = tapSlot(withState({ selected: 'water' }), ORDER, GROUPS, 0, true);

    expect(state).toEqual({ placed: [null, null, null], selected: 'water', repairs: 1 });
    expect(event).toEqual({ type: 'repair', id: 'water' });
  });

  it('a twin letter is welcome in either of its slots', () => {
    const word = ['o-1', 'o-2'];
    const twins = ['o', 'o'];

    const { state, event } = tapSlot({ placed: [null, null], selected: 'o-1', repairs: 0 }, word, twins, 1, true);

    expect(state.placed).toEqual([null, 'o-1']);
    expect(event).toEqual({ type: 'counted', id: 'o-1', count: 1 });
  });

  it('an open challenge accepts whichever free slot is tapped', () => {
    const { state, event } = tapSlot(withState({ selected: 'water' }), ORDER, GROUPS, 0, false);

    expect(state.placed).toEqual(['water', null, null]);
    expect(event).toEqual({ type: 'counted', id: 'water', count: 1 });
  });

  it('the last placement completes instead of counting', () => {
    const nearly = withState({ placed: ['seed', 'water', null], selected: 'flower' });

    const { state, event } = tapSlot(nearly, ORDER, GROUPS, 2, true);

    expect(state.placed).toEqual(['seed', 'water', 'flower']);
    expect(event).toEqual({ type: 'complete', choice: '' });
  });

  it.each([
    ['nothing in hand', withState(), 1],
    ['a filled slot', withState({ placed: ['seed', null, null], selected: 'water' }), 0],
    ['a slot below the row', withState({ selected: 'water' }), -1],
    ['a slot past the row', withState({ selected: 'water' }), 3],
  ])('tapping %s changes nothing', (_name, before, slot) => {
    const { state, event } = tapSlot(before, ORDER, GROUPS, slot, true);

    expect(state).toEqual(before);
    expect(event).toBeNull();
  });
});

describe('moveCard: a placed card can still move earlier or later', () => {
  it('an open card moves later into a free slot', () => {
    const before = withState({ placed: ['water', null, null] });

    const { state, event } = moveCard(before, ORDER, GROUPS, 'water', 1, false);

    expect(state.placed).toEqual([null, 'water', null]);
    expect(event).toBeNull();
  });

  it('an open card moving onto a neighbour swaps with it', () => {
    const before = withState({ placed: ['water', 'seed', null] });

    const { state } = moveCard(before, ORDER, GROUPS, 'seed', -1, false);

    expect(state.placed).toEqual(['seed', 'water', null]);
  });

  it('a guided move to the wrong slot repairs without moving anything', () => {
    const before = withState({ placed: ['seed', null, null] });

    const { state, event } = moveCard(before, ORDER, GROUPS, 'seed', 1, true);

    expect(state).toEqual({ ...before, repairs: 1 });
    expect(event).toEqual({ type: 'repair', id: 'seed' });
  });

  it('a guided twin letter may step into its twin`s free slot', () => {
    const word = ['o-1', 'o-2'];
    const twins = ['o', 'o'];

    const { state, event } = moveCard({ placed: ['o-1', null], selected: null, repairs: 0 }, word, twins, 'o-1', 1, true);

    expect(state.placed).toEqual([null, 'o-1']);
    expect(event).toBeNull();
  });

  it.each([
    ['a card still in the tray', withState(), 'water', 1],
    ['a move below the row', withState({ placed: ['seed', null, null] }), 'seed', -1],
    ['a move past the row', withState({ placed: [null, null, 'flower'] }), 'flower', 1],
    ['a card not in this band', withState({ placed: ['seed', null, null] }), 'moon', 1],
  ])('%s goes nowhere', (_name, before, id, direction) => {
    const { state, event } = moveCard(before, ORDER, GROUPS, id, direction as 1 | -1, false);

    expect(state).toEqual(before);
    expect(event).toBeNull();
  });
});

describe('modelledSlot: after repeated uncertainty the right slot is shown', () => {
  it.each([
    ['no card in hand', withState({ repairs: MODEL_AFTER }), null],
    ['a card in hand before any repair', withState({ selected: 'water' }), null],
    ['one repair short', withState({ selected: 'water', repairs: MODEL_AFTER - 1 }), null],
    ['enough repairs', withState({ selected: 'water', repairs: MODEL_AFTER }), 1],
    ['more than enough repairs', withState({ selected: 'flower', repairs: MODEL_AFTER + 3 }), 2],
  ])('%s models %p', (_name, state, slot) => {
    expect(modelledSlot(state, ORDER, GROUPS)).toBe(slot);
  });

  it('a twin letter models the first free twin slot', () => {
    const word = ['o-1', 'o-2'];
    const twins = ['o', 'o'];
    const state: SequenceState = { placed: ['o-2', null], selected: 'o-1', repairs: MODEL_AFTER };

    expect(modelledSlot(state, word, twins)).toBe(1);
  });

  it('a card from outside the order models nothing', () => {
    expect(modelledSlot(withState({ selected: 'moon', repairs: MODEL_AFTER }), ORDER, GROUPS)).toBeNull();
  });
});

describe('trayBeside: the cards keep clear of the slots', () => {
  const zone = { left: 230, top: 130, width: 750, height: 380 };

  it('slots across the middle push the tray into the roomier band above', () => {
    const slots = [{ left: 339, top: 344, width: 133, height: 127 }];

    expect(trayBeside(zone, slots, 12)).toEqual({ left: 230, top: 130, width: 750, height: 202 });
  });

  it('slots near the top push the tray below them', () => {
    const slots = [{ left: 339, top: 160, width: 133, height: 90 }];

    expect(trayBeside(zone, slots, 12)).toEqual({ left: 230, top: 262, width: 750, height: 248 });
  });

  it('the band spans every slot, not just the first', () => {
    const slots = [
      { left: 339, top: 160, width: 133, height: 90 },
      { left: 538, top: 150, width: 133, height: 330 },
    ];

    expect(trayBeside(zone, slots, 12)).toEqual({ left: 230, top: 492, width: 750, height: 18 });
  });

  it('slots outside the zone leave the tray as it is', () => {
    const slots = [{ left: 339, top: 640, width: 133, height: 90 }];

    expect(trayBeside(zone, slots, 12)).toEqual(zone);
  });

  it('no slots leave the tray as it is', () => {
    expect(trayBeside(zone, [], 12)).toEqual(zone);
  });

  it('slots filling the whole zone still leave a height of nothing rather than a negative one', () => {
    const slots = [{ left: 230, top: 120, width: 750, height: 400 }];

    expect(trayBeside(zone, slots, 12).height).toBe(0);
  });
});

describe('fitIn: a card settles inside its slot', () => {
  const slot = { left: 100, top: 50, width: 80, height: 60 };

  it.each([
    ['a wide card fits by width', { width: 160, height: 60 }, { left: 100, top: 65, width: 80, height: 30 }],
    ['a tall card fits by height', { width: 60, height: 120 }, { left: 125, top: 50, width: 30, height: 60 }],
    ['a small card grows to fill', { width: 40, height: 30 }, { left: 100, top: 50, width: 80, height: 60 }],
  ])('%s, centred', (_name, card, fitted) => {
    expect(fitIn(card, slot)).toEqual(fitted);
  });

  it('a card with no size yet takes the slot as it is', () => {
    expect(fitIn({ width: 0, height: 0 }, slot)).toEqual(slot);
  });
});
