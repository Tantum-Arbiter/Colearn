import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import type { ScreenFrame } from '@/components/experience/engines/place/place-geometry';
import { pointToMaster, rectToMaster, type MasterPoint, type MasterRect } from './sandbox-math';

const DRAG_THRESHOLD = 8;

export interface MeasureOverlayProps {
  frame: ScreenFrame;
  onMeasure: (measurement: { kind: 'point'; point: MasterPoint } | { kind: 'rect'; rect: MasterRect }) => void;
  testID?: string;
}

/**
 * A dev-only layer that turns touches into master fractions — the space
 * concept.json hotspots and stateAfter patches are written in. A tap measures
 * a point; a drag measures a rectangle between its two corners.
 */
export function MeasureOverlay({ frame, onMeasure, testID = 'sandbox-measure' }: MeasureOverlayProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [last, setLast] = useState<string>('tap a spot, or drag a box');

  const grant = (event: GestureResponderEvent) => {
    start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };

  const release = (event: GestureResponderEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const to = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
    const dragged = Math.hypot(to.x - from.x, to.y - from.y) >= DRAG_THRESHOLD;
    if (dragged) {
      const rect = rectToMaster(from, to, frame);
      if (!rect) return;
      setLast(`position { x: ${rect.position.x}, y: ${rect.position.y} }  size { width: ${rect.size.width}, height: ${rect.size.height} }`);
      onMeasure({ kind: 'rect', rect });
    } else {
      const point = pointToMaster(to, frame);
      if (!point) return;
      setLast(`x: ${point.x}, y: ${point.y}`);
      onMeasure({ kind: 'point', point });
    }
  };

  return (
    <View
      testID={testID}
      style={[StyleSheet.absoluteFill, styles.above]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={grant}
      onResponderRelease={release}
    >
      <View style={styles.readout} pointerEvents="none">
        <Text style={styles.readoutText}>{last}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  above: { zIndex: 2090, elevation: 2090 },
  readout: {
    position: 'absolute',
    bottom: 64,
    alignSelf: 'center',
    backgroundColor: 'rgba(10, 16, 40, 0.85)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  readoutText: {
    color: '#ffffff',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
