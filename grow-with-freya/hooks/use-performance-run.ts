import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Linking from 'expo-linking';
import { PERFORMANCE_SCENARIOS } from '@/constants/performance-scenarios';
import { openingPlayed } from '@/services/launch-opening';
import {
  createPerfRecorder,
  nativePerformance,
  parsePerfLink,
  runPerfScenario,
  usePerfCommand,
  type PerfRecorder,
  type PerfScenarioRun,
} from '@/modules/device-performance';

const MINUTE_MS = 60_000;

export interface PerformanceRunOptions {
  allowed: boolean;
  ready: boolean;
  screen: string;
  actions: {
    open: (page: string) => boolean;
    depart: () => boolean;
    comeBack: () => boolean;
    read: (storyId: string) => boolean;
  };
}

export function usePerformanceRun({ allowed, ready, screen, actions }: PerformanceRunOptions): void {
  const launchMs = useRef<number | null>(null);
  const launchKind = useRef<string | null>(null);
  const recorder = useRef<PerfRecorder | null>(null);
  const screenRef = useRef(screen);

  usePerfCommand('open', (page) => actions.open(page ?? 'main'));
  usePerfCommand('depart', actions.depart);
  usePerfCommand('come-back', actions.comeBack);
  usePerfCommand('read', (storyId) => storyId !== undefined && actions.read(storyId));

  useEffect(() => {
    screenRef.current = screen;
    recorder.current?.setScreen(screen);
  }, [screen]);

  useEffect(() => {
    if (!allowed || !ready) return undefined;

    const native = nativePerformance();
    if (!native) return undefined;
    const ageMs = native.processAgeMs();
    if (launchMs.current === null && ageMs !== null) {
      launchMs.current = Math.round(ageMs);
      launchKind.current = openingPlayed();
    }

    let live = true;
    let leftTheScreen = false;
    let run: PerfScenarioRun | null = null;

    const begin = async (url: string | null) => {
      const request = url ? parsePerfLink(url) : null;
      const scenario = request && Object.hasOwn(PERFORMANCE_SCENARIOS, request.scenario) ? PERFORMANCE_SCENARIOS[request.scenario] : null;
      if (!live || recorder.current || !request || !scenario) return;

      const session = createPerfRecorder(native);
      recorder.current = session;
      leftTheScreen = false;
      session.setScreen(screenRef.current);
      await session.start({ ...request, release: !__DEV__, launchMs: launchMs.current, launchKind: launchKind.current });
      if (live && !leftTheScreen) {
        run = runPerfScenario({ steps: scenario.steps, durationMs: request.minutes * MINUTE_MS, onEvent: session.event });
      }
      await session.stop(run ? await run.done : 'cancelled');
      run = null;
      recorder.current = null;
    };

    void Linking.getInitialURL().then(begin).catch(() => undefined);
    const links = Linking.addEventListener('url', (event) => void begin(event.url));
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      leftTheScreen = true;
      run?.cancel();
    });

    return () => {
      live = false;
      run?.cancel();
      links.remove();
      appState.remove();
    };
  }, [allowed, ready]);
}
