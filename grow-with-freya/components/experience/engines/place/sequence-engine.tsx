import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { RADIUS_CARD, SPACE_1 } from '@/components/child-ui/tokens';
import { pictureSource } from '@/components/experience/engines/choose/choose-engine';
import { cardFrames } from '@/components/experience/engines/choose/choose-layout';
import { Fonts } from '@/constants/theme';
import { useSteadySharedValue } from '@/hooks/use-steady-shared-value';
import type { ScreenFrame } from './place-geometry';
import {
  dealOrder,
  fitIn,
  groupsFor,
  modelledSlot,
  moveCard,
  startingSequence,
  tapCard,
  tapSlot,
  type SequenceEvent,
  type SequenceStep,
} from './sequence-slots';

export interface SequenceCard {
  id: string;
  image: string | number;
  label: string;
}

export interface SequenceEngineProps {
  cards: SequenceCard[];
  slots: ScreenFrame[];
  tray: ScreenFrame;
  seed: string;
  adapter: string;
  guided: boolean;
  sends: boolean;
  reduceMotion: boolean;
  paused: boolean;
  onEvent: (event: SequenceEvent) => void;
  testID?: string;
}

export const SEQUENCE_ENTRANCE_MS = 900;
export const SEQUENCE_STAGGER_MS = 140;
export const SEQUENCE_PLACE_MS = 380;
export const SEQUENCE_WOBBLE_MS = 360;
export const REENACT_STEP_MS = 360;
const REENACT_PULSE_MS = 180;
const RING = 3;
const MOVE_SIZE = 34;

interface SlotProps {
  position: number;
  count: number;
  frame: ScreenFrame;
  filled: boolean;
  modelled: boolean;
  reduceMotion: boolean;
  onPress: (slot: number) => void;
}

const SequenceSlot = memo(function SequenceSlot({ position, count, frame, filled, modelled, reduceMotion, onPress }: SlotProps) {
  const { t } = useTranslation();
  const arrival = useSteadySharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      arrival.value = 1;
      return;
    }
    arrival.value = withTiming(1, { duration: SEQUENCE_ENTRANCE_MS, easing: Easing.out(Easing.cubic) });
  }, [arrival, reduceMotion]);

  const style = useAnimatedStyle(() => ({ opacity: arrival.value }));
  const press = useCallback(() => onPress(position - 1), [onPress, position]);

  return (
    <Animated.View testID={`sequence-slot-${position}-frame`} style={[styles.piece, frame, style]}>
      <Pressable
        testID={`sequence-slot-${position}`}
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={t('experience.sequenceSlot', { position, count })}
        accessibilityState={{ selected: filled }}
        style={StyleSheet.absoluteFill}
      >
        {filled ? null : (
          <View testID={`sequence-slot-${position}-ring`} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring]}>
            <Text style={styles.number} accessible={false} allowFontScaling={false}>
              {position}
            </Text>
          </View>
        )}
        {modelled ? <View testID={`sequence-slot-${position}-model`} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.model]} /> : null}
      </Pressable>
    </Animated.View>
  );
});

interface PieceProps {
  card: SequenceCard;
  start: ScreenFrame;
  placed: ScreenFrame | null;
  order: number;
  celebrate: number;
  selected: boolean;
  enabled: boolean;
  wobble: number;
  reduceMotion: boolean;
  onPress: (id: string) => void;
}

const SequencePiece = memo(function SequencePiece({ card, start, placed, order, celebrate, selected, enabled, wobble, reduceMotion, onPress }: PieceProps) {
  const arrival = useSteadySharedValue(reduceMotion ? 1 : 0);
  const shake = useSteadySharedValue(0);
  const tx = useSteadySharedValue(0);
  const ty = useSteadySharedValue(0);
  const grow = useSteadySharedValue(1);
  const pulse = useSteadySharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      arrival.value = 1;
      return;
    }
    arrival.value = withDelay(order * SEQUENCE_STAGGER_MS, withTiming(1, { duration: SEQUENCE_ENTRANCE_MS - SEQUENCE_STAGGER_MS, easing: Easing.out(Easing.cubic) }));
  }, [arrival, order, reduceMotion]);

  useEffect(() => {
    if (wobble === 0 || reduceMotion) return;
    shake.value = withSequence(withTiming(-6, { duration: SEQUENCE_WOBBLE_MS / 4 }), withTiming(6, { duration: SEQUENCE_WOBBLE_MS / 4 }), withTiming(-3, { duration: SEQUENCE_WOBBLE_MS / 4 }), withTiming(0, { duration: SEQUENCE_WOBBLE_MS / 4 }));
  }, [wobble, shake, reduceMotion]);

  useEffect(() => {
    const timing = { duration: reduceMotion ? 0 : SEQUENCE_PLACE_MS, easing: Easing.out(Easing.cubic) };
    tx.value = withTiming(placed ? placed.left - start.left : 0, timing);
    ty.value = withTiming(placed ? placed.top - start.top : 0, timing);
    grow.value = withTiming(placed && start.width > 0 ? placed.width / start.width : 1, timing);
  }, [placed, start.left, start.top, start.width, reduceMotion, tx, ty, grow]);

  useEffect(() => {
    if (celebrate < 0 || reduceMotion) return;
    pulse.value = withDelay(celebrate * REENACT_STEP_MS, withSequence(withTiming(1.12, { duration: REENACT_PULSE_MS }), withTiming(1, { duration: REENACT_PULSE_MS })));
  }, [celebrate, pulse, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: arrival.value,
    transform: [{ translateX: tx.value + shake.value }, { translateY: ty.value }, { scale: grow.value * pulse.value }],
  }));

  const press = useCallback(() => onPress(card.id), [onPress, card.id]);

  return (
    <Animated.View testID={`sequence-card-${card.id}-frame`} style={[styles.piece, start, style]}>
      <Pressable
        testID={`sequence-card-${card.id}`}
        onPress={press}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityLabel={card.label}
        accessibilityState={{ selected, disabled: !enabled }}
        style={[styles.face, selected ? styles.faceSelected : null]}
      >
        {selected ? <View testID={`sequence-card-${card.id}-halo`} pointerEvents="none" style={styles.halo} /> : null}
        <Image source={pictureSource(card.image)} style={styles.picture} contentFit="contain" transition={0} accessible={false} />
      </Pressable>
    </Animated.View>
  );
});

export const SequenceEngine = memo(function SequenceEngine({
  cards,
  slots,
  tray,
  seed,
  adapter,
  guided,
  sends,
  reduceMotion,
  paused,
  onEvent,
  testID = 'sequence-engine',
}: SequenceEngineProps) {
  const { t } = useTranslation();
  const order = useMemo(() => cards.map((card) => card.id), [cards]);
  const groups = useMemo(() => groupsFor(adapter, cards), [adapter, cards]);
  const dealt = useMemo(() => dealOrder(order, seed), [order, seed]);
  const [state, setState] = useState(() => startingSequence(order.length));
  const [wobbles, setWobbles] = useState<Record<string, number>>({});
  const frames = cardFrames(dealt.length, tray);
  const done = order.length > 0 && state.placed.every((held) => held !== null);
  const enabled = !paused && !done;
  const modelled = modelledSlot(state, order, groups);

  useEffect(() => {
    const timer = setTimeout(() => onEvent({ type: 'first-action-shown' }), reduceMotion ? 0 : SEQUENCE_ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, [onEvent, reduceMotion]);

  const act = useCallback(
    (step: SequenceStep) => {
      const { event } = step;
      if (event?.type === 'repair') {
        const shaken = event.id;
        setWobbles((current) => ({ ...current, [shaken]: (current[shaken] ?? 0) + 1 }));
      }
      setState(step.state);
      if (event) onEvent(event);
    },
    [onEvent]
  );

  const handleCard = useCallback(
    (id: string) => {
      if (!enabled) return;
      act(tapCard(state, order, groups, id, sends, guided));
    },
    [enabled, act, state, order, groups, sends, guided]
  );

  const handleSlot = useCallback(
    (slot: number) => {
      if (!enabled) return;
      act(tapSlot(state, order, groups, slot, guided));
    },
    [enabled, act, state, order, groups, guided]
  );

  const handleMove = useCallback(
    (id: string, direction: -1 | 1) => {
      if (!enabled) return;
      act(moveCard(state, order, groups, id, direction, guided));
    },
    [enabled, act, state, order, groups, guided]
  );

  return (
    <View testID={testID} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {slots.map((frame, index) => (
        <SequenceSlot
          key={`slot-${index + 1}`}
          position={index + 1}
          count={slots.length}
          frame={frame}
          filled={state.placed[index] !== null}
          modelled={modelled === index}
          reduceMotion={reduceMotion}
          onPress={handleSlot}
        />
      ))}
      {cards.map((card) => {
        const slot = state.placed.indexOf(card.id);
        const start = frames[dealt.indexOf(card.id)];
        if (!start) return null;
        return (
          <SequencePiece
            key={card.id}
            card={card}
            start={start}
            placed={slot >= 0 && slots[slot] ? fitIn(start, slots[slot]) : null}
            order={dealt.indexOf(card.id)}
            celebrate={done ? order.indexOf(card.id) : -1}
            selected={state.selected === card.id}
            enabled={enabled}
            wobble={wobbles[card.id] ?? 0}
            reduceMotion={reduceMotion}
            onPress={handleCard}
          />
        );
      })}
      {state.placed.map((held, index) => {
        if (held === null || done) return null;
        const frame = slots[index];
        return (
          <View key={`moves-${held}`} style={[styles.moves, { left: frame.left, top: frame.top + frame.height + SPACE_1, width: frame.width }]} pointerEvents="box-none">
            {index > 0 ? (
              <Pressable
                testID={`sequence-card-${held}-earlier`}
                onPress={() => handleMove(held, -1)}
                disabled={!enabled}
                accessibilityRole="button"
                accessibilityLabel={t('experience.moveEarlier')}
                style={styles.move}
              >
                <Text style={styles.moveText} accessible={false} allowFontScaling={false}>
                  ‹
                </Text>
              </Pressable>
            ) : (
              <View style={styles.moveGap} />
            )}
            {index < state.placed.length - 1 ? (
              <Pressable
                testID={`sequence-card-${held}-later`}
                onPress={() => handleMove(held, 1)}
                disabled={!enabled}
                accessibilityRole="button"
                accessibilityLabel={t('experience.moveLater')}
                style={styles.move}
              >
                <Text style={styles.moveText} accessible={false} allowFontScaling={false}>
                  ›
                </Text>
              </Pressable>
            ) : (
              <View style={styles.moveGap} />
            )}
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
  },
  ring: {
    borderWidth: RING,
    borderRadius: RADIUS_CARD,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 246, 227, 0.85)',
    backgroundColor: 'rgba(255, 246, 227, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  model: {
    borderWidth: RING + 1,
    borderRadius: RADIUS_CARD,
    borderColor: '#FFE14A',
    backgroundColor: 'rgba(255, 225, 74, 0.2)',
    shadowColor: '#FFE14A',
    shadowOpacity: 0.7,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  number: {
    fontFamily: Fonts.rounded,
    fontWeight: '800',
    fontSize: 22,
    color: 'rgba(255, 246, 227, 0.9)',
  },
  face: {
    flex: 1,
    borderRadius: RADIUS_CARD,
    borderWidth: RING,
    borderColor: 'rgba(255, 246, 227, 0.35)',
    backgroundColor: 'rgba(16, 22, 60, 0.82)',
    padding: SPACE_1,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  faceSelected: {
    borderColor: '#FFE14A',
    backgroundColor: 'rgba(16, 22, 60, 0.95)',
  },
  halo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 228, 120, 0.55)',
    transform: [{ scale: 1.3 }],
  },
  picture: {
    flex: 1,
    borderRadius: RADIUS_CARD - RING,
  },
  moves: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  move: {
    width: MOVE_SIZE,
    height: MOVE_SIZE,
    borderRadius: MOVE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 22, 60, 0.75)',
    borderWidth: 2,
    borderColor: 'rgba(255, 246, 227, 0.5)',
  },
  moveGap: {
    width: MOVE_SIZE,
    height: MOVE_SIZE,
  },
  moveText: {
    fontFamily: Fonts.rounded,
    fontWeight: '800',
    fontSize: 20,
    color: '#FFF6E3',
    marginTop: -2,
  },
});
