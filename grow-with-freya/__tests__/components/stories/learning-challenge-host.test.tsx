import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { ENTRANCE_MS, LEAVE_MS } from '@/components/experience/engines/choose/choose-engine';
import { CELEBRATION } from '@/components/experience/experience-shell';
import { LearningChallengeHost } from '@/components/stories/learning-challenge-host';
import type { ChallengeResult } from '@/components/stories/learning-challenge-host';
import { motionDuration } from '@/constants/child-ui-motion';
import type { LearningChallenge } from '@/types/story';

jest.mock('@/hooks/use-steady-shared-value', () => ({
  useSteadySharedValue: (initial: number) => require('react').useState({ value: initial })[0],
}));

const page11: LearningChallenge = JSON.parse(JSON.stringify(require('../../../../contract-fixtures/stories/little-fox-meets-a-friend.json'))).pages[10].learningChallenge;
const fox: LearningChallenge = {
  ...page11,
  items: page11.items.map(({ outcome: _own, ...item }) => item),
  stateAfter: { image: 'file:///after.webp', position: { x: 0, y: 0 }, size: { width: 1, height: 1 } },
};

const SCREEN = { width: 844, height: 390 };

function texts(node: ReactTestInstance): string[] {
  return node.children.flatMap((child) => (typeof child === 'string' ? [child] : texts(child)));
}

function renderHost(overrides: Partial<React.ComponentProps<typeof LearningChallengeHost>> = {}) {
  const outcomes: string[] = [];
  const handed: ChallengeResult[] = [];
  const view = render(
    <LearningChallengeHost
      challenge={fox}
      band="2-4"
      language="en"
      ageGroup="2-4"
      screen={SCREEN}
      isTablet={false}
      reduceMotion={false}
      onDone={(result) => {
        outcomes.push('completed');
        handed.push(result);
      }}
      {...overrides}
    />
  );
  const root = view.UNSAFE_root;
  const find = (testID: string) => root.findAll((node: ReactTestInstance) => node.props.testID === testID);
  const has = (testID: string) => find(testID).length > 0;
  const press = (testID: string) => fireEvent.press(root.findAll((node: ReactTestInstance) => node.props.testID === testID && typeof node.props.onPress === 'function')[0]);
  const prompt = () => texts(find('learning-challenge-prompt')[0]).join('');
  return { ...view, root, outcomes, handed, find, has, press, prompt };
}

describe('LearningChallengeHost: the intro', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('opens on the question itself, with the choices and nothing for the grown-up underneath', () => {
    const { has, prompt } = renderHost();

    expect(prompt()).toBe('What could Finn say softly?');
    expect(has('learning-challenge-grown-up')).toBe(false);
    expect(has('choose-card-say-hello')).toBe(true);
    expect(has('choose-card-ask-to-play')).toBe(true);
    expect(has('learning-phase-intro')).toBe(true);
  });

  it('keeps the same question while the child is choosing, however long they take', () => {
    const { prompt, has } = renderHost();

    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    expect(has('learning-phase-playing')).toBe(true);
    expect(prompt()).toBe('What could Finn say softly?');

    act(() => jest.advanceTimersByTime(60_000));
    expect(prompt()).toBe('What could Finn say softly?');
  });
});

describe('LearningChallengeHost: choosing', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a choice shows the story`s own result and leaves the after picture to the page turn', () => {
    const { press, prompt, has, outcomes } = renderHost();
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-ask-to-play'));

    expect(has('learning-phase-celebrating')).toBe(true);
    expect(prompt()).toBe('Gentle words helped Bramble feel safe.');
    expect(has('learning-challenge-after')).toBe(false);
    expect(outcomes).toEqual([]);

    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));

    expect(outcomes).toEqual(['completed']);
  });

  it('the veil over the page fades away with the cards once a choice is made, so the page turn starts from the page as it is', () => {
    const { press, find } = renderHost();
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    expect(find('learning-challenge-veil')).not.toHaveLength(0);
    expect(find('learning-challenge-veil')[0].props.exiting).toBeDefined();

    act(() => press('choose-card-ask-to-play'));

    expect(find('learning-challenge-veil')).toHaveLength(0);
  });

  it('keeps the chosen card in view, ringed, while the others dim', () => {
    const { press, root } = renderHost();
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-ask-to-play'));

    const chosen = root.findAll((node: ReactTestInstance) => node.props.testID === 'choose-card-ask-to-play' && typeof node.props.onPress === 'function')[0];
    const other = root.findAll((node: ReactTestInstance) => node.props.testID === 'choose-card-say-hello' && typeof node.props.onPress === 'function')[0];
    expect(chosen.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(other.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  });

  it('a choice with its own line shows that line, and its own after picture', () => {
    const withOutcomes = {
      ...fox,
      items: [
        { ...fox.items[0], outcome: { successLine: { '2-4': { en: 'A big hello can be a lot for a small hedgehog.' } } } },
        { ...fox.items[1], outcome: { stateAfter: { image: 'file:///after-wave.webp', position: { x: 0.3, y: 0.3 }, size: { width: 0.2, height: 0.2 } } } },
      ],
    };
    const { press, prompt, has, handed } = renderHost({ challenge: withOutcomes });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-hello'));

    expect(prompt()).toBe('A big hello can be a lot for a small hedgehog.');
    expect(has('learning-challenge-after')).toBe(false);
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));
    expect(handed.map((result) => result.after)).toEqual([fox.stateAfter]);
  });

  it('a choice with its own after picture shows that picture', () => {
    const withOutcomes = {
      ...fox,
      items: [fox.items[0], { ...fox.items[1], outcome: { stateAfter: { image: 'file:///after-wave.webp', position: { x: 0.3, y: 0.3 }, size: { width: 0.2, height: 0.2 } } } }],
    };
    const { press, prompt, has, handed } = renderHost({ challenge: withOutcomes });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-ask-to-play'));

    expect(prompt()).toBe('Gentle words helped Bramble feel safe.');
    expect(has('learning-challenge-after')).toBe(false);
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));
    expect(handed.map((result) => result.after?.image)).toEqual(['file:///after-wave.webp']);
  });

  it('the celebration says nothing of stars or scores', () => {
    const { press, root } = renderHost();
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-hello'));

    expect(texts(root).join(' ')).not.toMatch(/experience\.wellDone|star|score/i);
  });

  it('reports once, even after a late rerender', () => {
    const { press, outcomes, rerender } = renderHost();
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    act(() => press('choose-card-ask-to-play'));
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));

    rerender(<LearningChallengeHost challenge={fox} band="2-4" language="en" ageGroup="2-4" screen={SCREEN} isTablet={false} reduceMotion={false} onDone={() => outcomes.push('completed')} />);

    expect(outcomes).toEqual(['completed']);
  });
});

describe('LearningChallengeHost: a wrong pick', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const guided: LearningChallenge = {
    ...fox,
    target: 'ask-to-play',
    items: fox.items.map((item) => (item.id === 'say-hello' ? { ...item, outcome: { successLine: { '2-4': { en: 'Hello is for meeting. Asking is for playing.' } } } } : item)),
  };

  it.each([false, true])('explains the clue in that card`s own words and keeps the game open (Reduce Motion %p)', (reduceMotion) => {
    const { press, prompt, has, outcomes } = renderHost({ challenge: guided, reduceMotion });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-hello'));

    expect(prompt()).toBe('Hello is for meeting. Asking is for playing.');
    expect(has('learning-phase-playing')).toBe(true);
    act(() => jest.advanceTimersByTime(60_000));
    expect(prompt()).toBe('Hello is for meeting. Asking is for playing.');
    expect(outcomes).toEqual([]);
  });

  it('a wrong card with no words of its own gives the hints in turn, then starts them again', () => {
    const { press, prompt } = renderHost({ challenge: guided });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-ill-wait'));
    expect(prompt()).toBe('Finn wants Bramble to feel safe.');
    act(() => press('choose-card-say-ill-wait'));
    expect(prompt()).toBe('Tap something kind Finn could say.');
    act(() => press('choose-card-say-ill-wait'));
    expect(prompt()).toBe('Finn wants Bramble to feel safe.');
  });

  it('a card that explains itself does not use up a hint', () => {
    const { press, prompt } = renderHost({ challenge: guided });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-hello'));
    act(() => press('choose-card-say-ill-wait'));

    expect(prompt()).toBe('Finn wants Bramble to feel safe.');
  });

  it('with no words and no hints, asks the question again', () => {
    const { press, prompt } = renderHost({ challenge: { ...guided, copy: { ...guided.copy, hints: [] } } });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-ill-wait'));

    expect(prompt()).toBe('What could Finn say softly?');
  });

  it('the right pick after a wrong one celebrates as usual and completes', () => {
    const { press, prompt, has, outcomes } = renderHost({ challenge: guided });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-hello'));
    act(() => press('choose-card-ask-to-play'));

    expect(has('learning-phase-celebrating')).toBe(true);
    expect(prompt()).toBe('Gentle words helped Bramble feel safe.');
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));
    expect(outcomes).toEqual(['completed']);
  });
});

describe('LearningChallengeHost: no skipping', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('offers no skip, even when the challenge allows one', () => {
    const { has } = renderHost({ challenge: { ...fox, allowSkip: true } });

    expect(has('learning-challenge-skip')).toBe(false);
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    expect(has('learning-challenge-skip')).toBe(false);
  });
});

describe('LearningChallengeHost: the page art`s frame', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const screen = { width: 874, height: 402 };
  const art = { left: 0, top: -126.75, width: 874, height: 655.5 };

  it('lays the cards in the art`s safe zone, not the screen`s', () => {
    const { find } = renderHost({ screen, art });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    const frame = find('choose-card-say-hello-frame')[0];
    const flat = Object.assign({}, ...[frame.props.style].flat(Infinity).filter(Boolean));
    expect(flat.left).toBeGreaterThanOrEqual(874 * 0.28 - 0.01);
    expect(flat.top + flat.height).toBeLessThanOrEqual(-126.75 + 655.5 * 0.6 + 0.01);
    const trayTop = 8 + 48 + 12;
    expect(flat.top + flat.height / 2).toBeCloseTo((trayTop + (-126.75 + 655.5 * 0.6)) / 2);
    expect(flat.top + flat.height / 2).not.toBeCloseTo((trayTop + 402 * 0.6) / 2);
  });
});

describe('LearningChallengeHost: a choice that teaches', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const tips = ['Smile and wave gently.', 'Let her come to you.', 'Wait. There is no rush.'];
  const withTips: LearningChallenge = {
    ...fox,
    items: [fox.items[0], { ...fox.items[1], label: { en: 'Shy' }, outcome: { successLine: { '2-4': { en: 'When a friend feels shy, you can help:' } }, tips: tips.map((tip) => ({ '2-4': { en: tip } })) } }],
  };

  function chosen(overrides: Partial<React.ComponentProps<typeof LearningChallengeHost>> = {}) {
    const host = renderHost({ challenge: withTips, ...overrides });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    act(() => host.press('choose-card-ask-to-play'));
    return host;
  }

  it('puts the cards away and the band with them, showing no tips of its own', () => {
    const { has, root } = chosen();

    expect(root.findAll((node: ReactTestInstance) => Array.isArray(node.props.choices) && node.props.leaving === true).length).toBeGreaterThan(0);
    expect(has('learning-challenge-prompt')).toBe(false);
    expect(has('learning-challenge-tips')).toBe(false);
    expect(has('learning-challenge-continue')).toBe(false);
  });

  it('hands its picture, name, heading and things to do to the page once the cards have gone', () => {
    const { outcomes, handed } = chosen();

    act(() => jest.advanceTimersByTime(LEAVE_MS - 1));
    expect(outcomes).toEqual([]);
    act(() => jest.advanceTimersByTime(1));

    expect(outcomes).toEqual(['completed']);
    expect(handed).toEqual([{ tips: { picture: fox.items[1].image, label: 'Shy', heading: 'When a friend feels shy, you can help:', tips }, storyText: null, after: fox.stateAfter }]);
  });

  it('under Reduce Motion hands them over at once', () => {
    const { outcomes } = chosen({ reduceMotion: true });

    act(() => jest.advanceTimersByTime(0));

    expect(outcomes).toEqual(['completed']);
  });

  it('a choice with no tips of its own still resolves by itself and hands no tips over', () => {
    const { press, outcomes, handed } = renderHost({ challenge: withTips });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('choose-card-say-hello'));
    act(() => jest.advanceTimersByTime(LEAVE_MS));
    expect(outcomes).toEqual([]);
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));

    expect(outcomes).toEqual(['completed']);
    expect(handed).toEqual([{ tips: null, storyText: null, after: fox.stateAfter }]);
  });

  it('a choice with its own story text hands that over too, with tips or without', () => {
    const waved = { '2-4': { en: 'Finn waved.' } };
    const told = { '2-4': { en: 'Finn told her softly.' } };
    const withStory: LearningChallenge = {
      ...withTips,
      items: [{ ...withTips.items[0], outcome: { storyText: waved } }, { ...withTips.items[1], outcome: { ...withTips.items[1].outcome, storyText: told } }],
    };
    const plain = renderHost({ challenge: withStory });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    act(() => plain.press('choose-card-say-hello'));
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false)));
    const teaching = renderHost({ challenge: withStory });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    act(() => teaching.press('choose-card-ask-to-play'));
    act(() => jest.advanceTimersByTime(LEAVE_MS));

    expect(plain.handed).toEqual([{ tips: null, storyText: waved, after: fox.stateAfter }]);
    expect(teaching.handed.map((result) => result.storyText)).toEqual([told]);
  });
});

describe('LearningChallengeHost: the picture a choice leaves on the page', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const ownPage = { image: 'file:///asked-to-play.webp', position: { x: 0, y: 0 }, size: { width: 1, height: 1 } };

  function choose(challenge: LearningChallenge, card: string) {
    const host = renderHost({ challenge });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    act(() => host.press(card));
    act(() => jest.advanceTimersByTime(LEAVE_MS + motionDuration(CELEBRATION, false)));
    return host;
  }

  it('hands over the chosen choice`s own page, so it can stay on screen', () => {
    const own: LearningChallenge = { ...fox, items: [fox.items[0], { ...fox.items[1], outcome: { stateAfter: ownPage } }] };

    const { handed } = choose(own, 'choose-card-ask-to-play');

    expect(handed.map((result) => result.after)).toEqual([ownPage]);
  });

  it('a choice with no page of its own hands over the picture the whole challenge ends on', () => {
    const own: LearningChallenge = { ...fox, items: [fox.items[0], { ...fox.items[1], outcome: { stateAfter: ownPage } }] };

    const { handed } = choose(own, 'choose-card-say-hello');

    expect(handed.map((result) => result.after)).toEqual([fox.stateAfter]);
  });

  it('with no picture anywhere, hands over none', () => {
    const { handed } = choose({ ...fox, stateAfter: undefined }, 'choose-card-say-hello');

    expect(handed.map((result) => result.after)).toEqual([null]);
  });
});

describe('LearningChallengeHost: a scene played on the page itself', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const ART = { left: -40, top: 0, width: 924, height: 693 };
  const hooks: LearningChallenge = {
    ...fox,
    mechanicId: 'M01',
    family: 'tap_scene',
    adapter: 'multi_tap_count',
    assessmentMode: 'guided_observable',
    domain: 'maths',
    target: '',
    stateAfter: undefined,
    items: [
      { id: 'hook-1', label: { en: 'first hook' }, hotspot: { position: { x: 0.3, y: 0.3 }, size: { width: 0.1, height: 0.12 } } },
      { id: 'hook-2', label: { en: 'second hook' }, hotspot: { position: { x: 0.45, y: 0.3 }, size: { width: 0.1, height: 0.12 } } },
      { id: 'hook-3', label: { en: 'third hook' }, hotspot: { position: { x: 0.6, y: 0.3 }, size: { width: 0.1, height: 0.12 } } },
    ],
    byAge: {
      '1-2': { gesture: 'tap', items: ['hook-1', 'hook-2', 'hook-3'] },
      '2-4': { gesture: 'tap', items: ['hook-1', 'hook-2', 'hook-3'] },
      '4+': { gesture: 'tap', items: ['hook-1', 'hook-2', 'hook-3'] },
    },
  };

  it('puts a spot on each hotspot of the art, and no cards', () => {
    const { find, has } = renderHost({ challenge: hooks, art: ART });
    const placed = find('scene-spot-hook-2-frame')[0];

    expect(has('choose-engine')).toBe(false);
    expect(placed.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ left: -40 + 0.45 * 924, top: 0.3 * 693 })]));
  });

  it('counting every spot plays the story`s own result, then ends as completed', () => {
    const { press, prompt, has, outcomes } = renderHost({ challenge: hooks, art: ART });

    press('scene-spot-hook-1');
    press('scene-spot-hook-2');
    expect(has('learning-phase-celebrating')).toBe(false);
    press('scene-spot-hook-3');

    expect(has('learning-phase-celebrating')).toBe(true);
    expect(prompt()).toBe('Gentle words helped Bramble feel safe.');
    expect(has('scene-spot-hook-3-mark')).toBe(true);
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false) + 50));
    expect(outcomes).toEqual(['completed']);
  });

  it('a spot with its own line shows that line when found', () => {
    const find = {
      ...hooks,
      adapter: 'small_set_choice',
      mechanicId: 'M08',
      target: 'hook-2',
      items: hooks.items.map((item) => (item.id === 'hook-2' ? { ...item, outcome: { successLine: { '2-4': { en: 'Two lights!' } } } } : item)),
    };
    const { press, prompt } = renderHost({ challenge: find, art: ART });

    press('scene-spot-hook-2');

    expect(prompt()).toBe('Two lights!');
  });

  const findTwo: LearningChallenge = {
    ...hooks,
    adapter: 'small_set_choice',
    mechanicId: 'M08',
    target: 'hook-2',
    items: hooks.items.map((item) => (item.id === 'hook-1' ? { ...item, outcome: { successLine: { '2-4': { en: 'That hook holds one light. Look for two.' } } } } : item)),
  };

  it.each([false, true])('a wrong spot explains the clue in its own words and play goes on (Reduce Motion %p)', (reduceMotion) => {
    const { press, prompt, has, outcomes } = renderHost({ challenge: findTwo, art: ART, reduceMotion });

    press('scene-spot-hook-1');

    expect(prompt()).toBe('That hook holds one light. Look for two.');
    expect(has('learning-phase-celebrating')).toBe(false);
    act(() => jest.advanceTimersByTime(60_000));
    expect(outcomes).toEqual([]);
  });

  it('a wrong spot with no words of its own gives the hints in turn', () => {
    const { press, prompt } = renderHost({ challenge: findTwo, art: ART });

    press('scene-spot-hook-3');
    expect(prompt()).toBe('Finn wants Bramble to feel safe.');
    press('scene-spot-hook-3');
    expect(prompt()).toBe('Tap something kind Finn could say.');
  });

  it('a spot that explains itself does not use up a hint', () => {
    const { press, prompt } = renderHost({ challenge: findTwo, art: ART });

    press('scene-spot-hook-1');
    press('scene-spot-hook-3');

    expect(prompt()).toBe('Finn wants Bramble to feel safe.');
  });

  it('the right spot after a wrong one celebrates and completes', () => {
    const { press, has, outcomes } = renderHost({ challenge: findTwo, art: ART });

    press('scene-spot-hook-1');
    press('scene-spot-hook-2');

    expect(has('learning-phase-celebrating')).toBe(true);
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false) + 50));
    expect(outcomes).toEqual(['completed']);
  });

  it('counting a spot twice is not a wrong answer: the question stays', () => {
    const { press, prompt } = renderHost({ challenge: hooks, art: ART });

    press('scene-spot-hook-1');
    press('scene-spot-hook-1');

    expect(prompt()).toBe('What could Finn say softly?');
  });
});

describe('LearningChallengeHost: a scene whose spots each leave a picture', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const ART = { left: -40, top: 0, width: 924, height: 693 };
  const hooks: LearningChallenge = {
    ...fox,
    mechanicId: 'M01',
    family: 'tap_scene',
    adapter: 'multi_tap_count',
    assessmentMode: 'guided_observable',
    domain: 'maths',
    target: '',
    stateAfter: undefined,
    items: ['hook-1', 'hook-2', 'hook-3'].map((id, index) => ({
      id,
      label: { en: id },
      hotspot: { position: { x: 0.3 + index * 0.15, y: 0.3 }, size: { width: 0.1, height: 0.12 } },
      outcome: { stateAfter: { image: `file:///lanterns/${id}.webp`, position: { x: 0.28 + index * 0.15, y: 0.3 }, size: { width: 0.14, height: 0.2 } } },
    })),
    byAge: {
      '1-2': { gesture: 'tap', items: ['hook-1'] },
      '2-4': { gesture: 'tap', items: ['hook-1', 'hook-2', 'hook-3'] },
      '4+': { gesture: 'tap', items: ['hook-1', 'hook-2', 'hook-3'] },
    },
  };
  const pictures = (...ids: string[]) => ids.map((id) => hooks.items.find((item) => item.id === id)!.outcome!.stateAfter);
  const bare = (id: string): LearningChallenge => ({ ...hooks, items: hooks.items.map((item) => (item.id === id ? { id: item.id, label: item.label, hotspot: item.hotspot } : item)) });

  it('hands each spot`s picture to the page as it is counted, in the order tapped', () => {
    const onReveal = jest.fn();
    const { press } = renderHost({ challenge: hooks, art: ART, onReveal });
    expect(onReveal).not.toHaveBeenCalled();

    press('scene-spot-hook-3');
    expect(onReveal).toHaveBeenLastCalledWith(pictures('hook-3'));
    press('scene-spot-hook-1');
    expect(onReveal).toHaveBeenLastCalledWith(pictures('hook-3', 'hook-1'));
    press('scene-spot-hook-2');

    expect(onReveal).toHaveBeenLastCalledWith(pictures('hook-3', 'hook-1', 'hook-2'));
    expect(onReveal).toHaveBeenCalledTimes(3);
  });

  it('a counted spot tapped again hands nothing new', () => {
    const onReveal = jest.fn();
    const { press } = renderHost({ challenge: hooks, art: ART, onReveal });

    press('scene-spot-hook-1');
    press('scene-spot-hook-1');

    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('a spot with no picture of its own hands nothing, and the others still hand theirs', () => {
    const onReveal = jest.fn();
    const { press } = renderHost({ challenge: bare('hook-2'), art: ART, onReveal });

    press('scene-spot-hook-2');
    expect(onReveal).not.toHaveBeenCalled();
    press('scene-spot-hook-1');
    press('scene-spot-hook-3');

    expect(onReveal).toHaveBeenLastCalledWith(pictures('hook-1', 'hook-3'));
    expect(onReveal).toHaveBeenCalledTimes(2);
  });

  it('a band offered one spot is handed that one picture as the game completes', () => {
    const onReveal = jest.fn();
    const { press, has } = renderHost({ challenge: hooks, art: ART, onReveal, band: '1-2' });

    press('scene-spot-hook-1');

    expect(has('learning-phase-celebrating')).toBe(true);
    expect(onReveal.mock.calls).toEqual([[pictures('hook-1')]]);
  });

  it('takes the ring off a counted spot whose picture is on the page, and leaves it on one with none', () => {
    const { press, has } = renderHost({ challenge: bare('hook-2'), art: ART });

    press('scene-spot-hook-1');
    press('scene-spot-hook-2');

    expect(has('scene-spot-hook-1-ring')).toBe(false);
    expect(has('scene-spot-hook-2-ring')).toBe(true);
    expect(has('scene-spot-hook-3-ring')).toBe(true);
  });

  it('finding the one keeps its picture for the end of the game', () => {
    const onReveal = jest.fn();
    const find: LearningChallenge = { ...hooks, adapter: 'small_set_choice', mechanicId: 'M08', target: 'hook-2' };
    const { press, handed, has } = renderHost({ challenge: find, art: ART, onReveal });

    press('scene-spot-hook-2');
    expect(has('scene-spot-hook-2-ring')).toBe(true);
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false) + 50));

    expect(onReveal).not.toHaveBeenCalled();
    expect(handed[0].after).toEqual(pictures('hook-2')[0]);
  });

  describe('where the instruction sits', () => {
    const { StyleSheet } = require('react-native');
    const promptStyle = (art: { left: number; top: number; width: number; height: number }, challenge: LearningChallenge = hooks) => {
      const { find } = renderHost({ challenge, art });
      return StyleSheet.flatten(find('learning-challenge-prompt')[0].props.style);
    };

    it('stays at the top while the spots and their pictures are clear of it', () => {
      const style = promptStyle(ART);

      expect(style.top).toBe(8);
      expect(style.bottom).toBeUndefined();
    });

    it('moves to the bottom when it would lie over a spot', () => {
      const style = promptStyle({ ...ART, top: -180 });

      expect(style.top).toBeUndefined();
      expect(style.bottom).toBe(12);
    });

    it('moves to the bottom when it would lie over a picture a spot leaves, even with the spot itself clear', () => {
      const tall: LearningChallenge = { ...hooks, items: hooks.items.map((item) => ({ ...item, outcome: { stateAfter: { ...item.outcome!.stateAfter!, position: { x: item.outcome!.stateAfter!.position.x, y: 0.05 }, size: { width: 0.14, height: 0.4 } } } })) };

      expect(promptStyle(ART, hooks).top).toBe(8);
      expect(promptStyle(ART, tall).bottom).toBe(12);
    });

    it('allows for an instruction that runs to two lines when judging whether it would cover a spot', () => {
      const justBelowOneLine = { ...ART, top: 62 - 0.3 * ART.height };

      expect(promptStyle(justBelowOneLine).bottom).toBe(12);
    });

    it('keeps to the top when the bottom would cover them too', () => {
      const everywhere: LearningChallenge = { ...hooks, items: hooks.items.map((item) => ({ ...item, hotspot: { position: { x: item.hotspot!.position.x, y: 0.02 }, size: { width: 0.1, height: 0.9 } } })) };
      const style = promptStyle({ left: 0, top: 0, width: 844, height: 390 }, everywhere);

      expect(style.top).toBe(8);
      expect(style.bottom).toBeUndefined();
    });

    it('a choosing game keeps its question at the top', () => {
      const { find } = renderHost({ art: { ...ART, top: -180 } });

      expect(StyleSheet.flatten(find('learning-challenge-prompt')[0].props.style).top).toBe(8);
    });
  });

  it('a choosing game hands no pictures over while it is played, whatever its choices lead to', () => {
    const onReveal = jest.fn();
    const pictured: LearningChallenge = { ...fox, items: fox.items.map((item) => ({ ...item, outcome: { stateAfter: { image: `file:///outcomes/${item.id}.webp`, position: { x: 0, y: 0 }, size: { width: 1, height: 1 } } } })) };
    const { press } = renderHost({ challenge: pictured, onReveal });

    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    press(`choose-card-${pictured.items[0].id}`);
    act(() => jest.advanceTimersByTime(LEAVE_MS + motionDuration(CELEBRATION, false) + 50));

    expect(onReveal).not.toHaveBeenCalled();
  });

  it('plays without a page to hand its pictures to', () => {
    const { press, outcomes } = renderHost({ challenge: hooks, art: ART });

    press('scene-spot-hook-1');
    press('scene-spot-hook-2');
    press('scene-spot-hook-3');
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false) + 50));

    expect(outcomes).toEqual(['completed']);
  });
});

describe('LearningChallengeHost: a story put back in order on the page', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const ART = { left: -40, top: 0, width: 924, height: 693 };
  const steps = ['wakes', 'packs', 'sails'] as const;
  const story: LearningChallenge = {
    ...fox,
    challengeId: 'gwf-013-3-challenge',
    mechanicId: 'L04',
    family: 'sequence',
    adapter: 'order_slots',
    assessmentMode: 'guided_observable',
    domain: 'language',
    skillId: 'lang.retell-order',
    target: 'wakes',
    stateAfter: { image: 'file:///ordered.webp', position: { x: 0, y: 0 }, size: { width: 1, height: 1 } },
    items: steps.map((id, index) => ({
      id,
      label: { en: `the boat ${id}` },
      image: `file:///cards/${id}.webp`,
      hotspot: { position: { x: [0.3, 0.45, 0.6][index], y: 0.62 }, size: { width: 0.12, height: 0.16 } },
      outcome: { stateAfter: { image: `file:///placed/${id}.webp`, position: { x: [0.3, 0.45, 0.6][index], y: 0.62 }, size: { width: 0.12, height: 0.16 } } },
    })),
    byAge: {
      '1-2': { gesture: 'tap', items: ['wakes'] },
      '2-4': { gesture: 'tap-place', items: [...steps] },
      '4+': { gesture: 'tap-place', items: [...steps] },
    },
  };
  const pictures = (...ids: string[]) => ids.map((id) => story.items.find((item) => item.id === id)!.outcome!.stateAfter);

  it('lays the cards in the tray and a numbered slot on each hotspot, with no choosing tray and no scene spots', () => {
    const { has, find } = renderHost({ challenge: story, art: ART });

    expect(has('choose-engine')).toBe(false);
    expect(has('scene-engine')).toBe(false);
    expect(has('sequence-card-wakes')).toBe(true);
    expect(has('sequence-card-sails')).toBe(true);
    const slot = find('sequence-slot-2-frame')[0];
    expect(slot.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ left: -40 + 0.45 * 924, top: 0.62 * 693 })]));
  });

  it('each card placed in its own slot hands its picture to the page, in placement order', () => {
    const onReveal = jest.fn();
    const { press } = renderHost({ challenge: story, art: ART, onReveal });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('sequence-card-packs'));
    act(() => press('sequence-slot-2'));

    expect(onReveal).toHaveBeenLastCalledWith(pictures('packs'));

    act(() => press('sequence-card-wakes'));
    act(() => press('sequence-slot-1'));

    expect(onReveal).toHaveBeenLastCalledWith(pictures('packs', 'wakes'));
  });

  it('a wrong slot repairs without completing or handing a picture over', () => {
    const onReveal = jest.fn();
    const { press, has, outcomes } = renderHost({ challenge: story, art: ART, onReveal });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('sequence-card-sails'));
    act(() => press('sequence-slot-1'));

    expect(onReveal).not.toHaveBeenCalled();
    expect(has('learning-phase-celebrating')).toBe(false);
    expect(outcomes).toEqual([]);
  });

  it('placing the whole story in order celebrates with the story`s own line, then completes with its after picture', () => {
    const { press, prompt, has, outcomes, handed } = renderHost({ challenge: story, art: ART });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    act(() => press('sequence-card-wakes'));
    act(() => press('sequence-slot-1'));
    act(() => press('sequence-card-packs'));
    act(() => press('sequence-slot-2'));
    expect(has('learning-phase-celebrating')).toBe(false);
    act(() => press('sequence-card-sails'));
    act(() => press('sequence-slot-3'));

    expect(has('learning-phase-celebrating')).toBe(true);
    expect(prompt()).toBe('Gentle words helped Bramble feel safe.');
    act(() => jest.advanceTimersByTime(motionDuration(CELEBRATION, false) + 50));

    expect(outcomes).toEqual(['completed']);
    expect(handed).toEqual([{ tips: null, storyText: null, after: story.stateAfter }]);
  });

  it('deals the cards clear of the slot row, never over it', () => {
    const { StyleSheet } = require('react-native');
    const { root, find } = renderHost({ challenge: story, art: ART });

    const slotTop = Math.min(...[1, 2, 3].map((position) => StyleSheet.flatten(find(`sequence-slot-${position}-frame`)[0].props.style).top));
    const cards = root.findAll((node: ReactTestInstance) => typeof node.props.testID === 'string' && /^sequence-card-\w+-frame$/.test(node.props.testID));
    for (const card of cards) {
      const flat = StyleSheet.flatten(card.props.style);
      expect(flat.top + flat.height).toBeLessThanOrEqual(slotTop);
    }
  });

  it('the youngest band is handed one card that goes home on a single tap', () => {
    const { press, has, find } = renderHost({ challenge: story, art: ART, band: '1-2' });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    expect(has('sequence-card-packs')).toBe(false);
    expect(find('sequence-slot-2-frame')).toHaveLength(0);
    act(() => press('sequence-card-wakes'));

    expect(has('learning-phase-celebrating')).toBe(true);
  });
});

describe('LearningChallengeHost: cards on a tablet', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function card(find: (testID: string) => ReactTestInstance[]) {
    const frame = find('choose-card-say-hello-frame')[0];
    return Object.assign({}, ...[frame.props.style].flat(Infinity).filter(Boolean));
  }

  it('on its side, the cards are big and sit in the middle of the screen', () => {
    const screen = { width: 1210, height: 834 };
    const art = { left: 0, top: (834 - 1210 * 0.75) / 2, width: 1210, height: 1210 * 0.75 };
    const phoneSized = renderHost({ screen, art, isTablet: false });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    const before = card(phoneSized.find);
    phoneSized.unmount();

    const { find } = renderHost({ screen, art, isTablet: true });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    const after = card(find);
    expect(after.width).toBeGreaterThan(before.width * 1.35);
    expect(after.top + after.height / 2).toBeCloseTo(screen.height / 2);
  });

  it('upright, the cards keep the size they had from the cover-fit art, whatever frame the picture is shown in', () => {
    const screen = { width: 834, height: 1210 };
    const cover = { left: (834 - 1210 / 0.75) / 2, top: 0, width: 1210 / 0.75, height: 1210 };
    const whole = { left: 0, top: (1210 - 834 * 0.75) / 2, width: 834, height: 834 * 0.75 };
    const asBefore = renderHost({ screen, art: cover, isTablet: false });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));
    const before = card(asBefore.find);
    asBefore.unmount();

    const { find } = renderHost({ screen, art: whole, trayArt: cover, isTablet: true });
    act(() => jest.advanceTimersByTime(ENTRANCE_MS));

    expect(card(find)).toEqual(before);
  });
});

