import React, { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppStore } from '@/store/app-store';
import { SandboxScreen } from './sandbox-screen';

export interface SandboxLayerProps {
  allowed: boolean;
}

/**
 * Mounts the game sandbox over everything when a seed link asked for it.
 * The store field is transient (never persisted) and only an allowed build
 * ever sets it, so a shipped app renders nothing here.
 */
export function SandboxLayer({ allowed }: SandboxLayerProps) {
  const request = useAppStore((state) => state.sandboxRequest);
  const setSandboxRequest = useAppStore((state) => state.setSandboxRequest);
  const exit = useCallback(() => setSandboxRequest(null), [setSandboxRequest]);

  if (!allowed || !request) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.above]} testID="sandbox-layer">
      <SandboxScreen request={request} onExit={exit} />
    </View>
  );
}

const styles = StyleSheet.create({
  above: { zIndex: 3000, elevation: 3000 },
});
