import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { isFamilyPlayable } from '@/components/experience/engines';
import { bandFor } from '@/components/experience/experience-page';
import { ExperienceShell } from '@/components/experience/experience-shell';
import { challengeFocus, readerArtFrame } from '@/components/stories/page-frame';
import { StoryBookReader } from '@/components/stories/story-book-reader';
import { ageMonthsToRange } from '@/constants/age-range';
import { servedPack } from '@/services/pack-service';
import { useAppStore, type SandboxRequest } from '@/store/app-store';
import type { GamePack } from '@/types/game-pack';
import type { Story } from '@/types/story';
import { GamePicker } from './game-picker';
import { MeasureOverlay } from './measure-overlay';

const BAND_AGES = [18, 36, 60];

interface Fetched {
  story: Story | null;
  warnings: string[];
  version: number;
}

interface ServedPackRow {
  dir: string;
  manifest: GamePack;
}

export interface SandboxScreenProps {
  request: SandboxRequest;
  onExit: () => void;
}

function unbuiltFamilyWarnings(story: Story): string[] {
  return (story.pages ?? [])
    .filter((page) => page.learningChallenge && !isFamilyPlayable(page.learningChallenge.family))
    .map((page) => `page ${page.pageNumber}: family "${page.learningChallenge?.family}" has no engine yet, so it reads as a plain page`);
}

/**
 * The game sandbox: plays a concept served from the laptop through the real
 * reader and engines, so a mocked picture and a short JSON file become a
 * playable game in one reload. Reached only through a seed link, which only
 * a development or E2E build answers.
 */
export function SandboxScreen({ request, onExit }: SandboxScreenProps) {
  const { width, height } = useWindowDimensions();
  const [attempt, setAttempt] = useState(0);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [showWarnings, setShowWarnings] = useState(false);
  const [picking, setPicking] = useState(true);
  const [viewPage, setViewPage] = useState(request.page);
  const [opening, setOpening] = useState({ page: request.page, withGame: false });
  const [packs, setPacks] = useState<ServedPackRow[]>([]);
  const [packPicking, setPackPicking] = useState(false);
  const [playingPack, setPlayingPack] = useState<ServedPackRow | null>(null);
  const childAgeInMonths = useAppStore((state) => state.childAgeInMonths);
  const setChildAge = useAppStore((state) => state.setChildAge);

  useEffect(() => {
    let live = true;
    fetch(`${request.url}/concept`)
      .then((response) => response.json())
      .then((payload: Fetched) => {
        if (!live) return;
        if (!payload.story) setProblem((payload.warnings ?? []).join('\n') || 'The server sent no story.');
        else setFetched(payload);
      })
      .catch((error: Error) => {
        if (live) setProblem(`Could not reach ${request.url} — ${error.message}`);
      });
    return () => {
      live = false;
    };
  }, [request.url, attempt]);

  // A concept may bring companion game packs; the server 404s when it has none.
  useEffect(() => {
    let live = true;
    fetch(`${request.url}/packs`)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { packs?: ServedPackRow[] } | null) => {
        if (live) setPacks(payload?.packs ?? []);
      })
      .catch(() => {
        if (live) setPacks([]);
      });
    return () => {
      live = false;
    };
  }, [request.url, attempt]);

  const reloadAt = useCallback((page: number, withGame: boolean) => {
    setProblem(null);
    setOpening({ page, withGame });
    setAttempt((count) => count + 1);
  }, []);
  const reload = useCallback(() => reloadAt(viewPage, false), [reloadAt, viewPage]);
  const playApplied = useCallback((page: number) => reloadAt(page, true), [reloadAt]);
  const cycleBand = useCallback(() => {
    const next = BAND_AGES[(BAND_AGES.indexOf(childAgeInMonths) + 1) % BAND_AGES.length] ?? BAND_AGES[0];
    setChildAge(next);
  }, [childAgeInMonths, setChildAge]);
  const togglePacks = useCallback(() => {
    if (playingPack) setPlayingPack(null);
    else setPackPicking((on) => !on);
  }, [playingPack]);
  const playingSource = useMemo(
    () => (playingPack ? servedPack(playingPack.manifest, `${request.url}/f/packs/${playingPack.dir}`) : null),
    [playingPack, request.url]
  );

  const story = fetched?.story ?? null;
  const warnings = useMemo(
    () => (story ? [...(fetched?.warnings ?? []), ...unbuiltFamilyWarnings(story)] : fetched?.warnings ?? []),
    [fetched, story]
  );

  // pages[0] is the cover, so concept page N sits at index N (reading-progress.ts).
  const pageInView = story?.pages?.[viewPage];
  const isTablet = Math.min(width, height) >= 768;
  const measureFrame = useMemo(
    () => readerArtFrame({ width, height }, challengeFocus(pageInView?.learningChallenge), isTablet),
    [width, height, pageInView, isTablet]
  );

  const postMeasure = useCallback(
    (measurement: object) => {
      fetch(`${request.url}/measure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: viewPage, ...measurement }),
      }).catch(() => undefined);
    },
    [request.url, viewPage]
  );

  return (
    <View style={styles.fill} testID="sandbox-screen">
      {story ? (
        <StoryBookReader
          key={`sandbox-${fetched?.version ?? 0}-${attempt}`}
          story={story}
          skipCoverPage={true}
          skipInitialFadeIn={true}
          startPageIndex={Math.min(opening.page, (story.pages?.length ?? 2) - 1)}
          openChallengeOnStart={opening.withGame}
          onPageChange={setViewPage}
          onExit={onExit}
        />
      ) : (
        <View style={[styles.fill, styles.centre]} testID="sandbox-waiting">
          {problem ? (
            <>
              <Text style={styles.problem}>{problem}</Text>
              <Pressable style={styles.chip} onPress={reload} testID="sandbox-try-again">
                <Text style={styles.chipText}>Try again</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={onExit} testID="sandbox-leave">
                <Text style={styles.chipText}>Leave</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color="#ffffff" />
          )}
        </View>
      )}

      {measuring && story && <MeasureOverlay frame={measureFrame} onMeasure={postMeasure} />}

      {story && (
        <View style={styles.cluster} pointerEvents="box-none">
          <Pressable style={styles.chip} onPress={reload} testID="sandbox-reload">
            <Text style={styles.chipText}>Reload</Text>
          </Pressable>
          <Pressable style={[styles.chip, picking && styles.chipActive]} onPress={() => setPicking((on) => !on)} testID="sandbox-games">
            <Text style={styles.chipText}>Games</Text>
          </Pressable>
          {packs.length > 0 && (
            <Pressable style={[styles.chip, (packPicking || playingPack !== null) && styles.chipActive]} onPress={togglePacks} testID="sandbox-pack">
              <Text style={styles.chipText}>Packs</Text>
            </Pressable>
          )}
          {packPicking && (
            <View style={styles.packList} testID="sandbox-pack-list">
              {packs.map((row) => (
                <Pressable
                  key={row.dir}
                  style={styles.chip}
                  onPress={() => {
                    setPackPicking(false);
                    setPlayingPack(row);
                  }}
                  testID={`sandbox-pack-row-${row.manifest.id}`}
                >
                  <Text style={styles.chipText}>{row.manifest.missions[0]?.titleKey ?? row.manifest.id}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <Pressable
            style={[styles.chip, measuring && styles.chipActive]}
            onPress={() => setMeasuring((on) => !on)}
            testID="sandbox-measure-toggle"
          >
            <Text style={styles.chipText}>Measure</Text>
          </Pressable>
          <Pressable style={styles.chip} onPress={cycleBand} testID="sandbox-band">
            <Text style={styles.chipText}>{ageMonthsToRange(childAgeInMonths)}</Text>
          </Pressable>
          {warnings.length > 0 && (
            <Pressable
              style={[styles.chip, styles.chipWarning]}
              onPress={() => setShowWarnings((on) => !on)}
              testID="sandbox-warnings-toggle"
            >
              <Text style={styles.chipText}>{`⚠ ${warnings.length}`}</Text>
            </Pressable>
          )}
        </View>
      )}

      {picking && story && <GamePicker key={viewPage} url={request.url} page={viewPage} onApplied={playApplied} onClose={() => setPicking(false)} />}

      {playingPack && playingSource && (
        <GestureHandlerRootView style={styles.packLayer}>
          <ExperienceShell
            packId={playingPack.manifest.id}
            source={playingSource}
            missionId={playingPack.manifest.missions[0]?.id ?? null}
            band={bandFor(childAgeInMonths)}
            isActive
            onDone={() => setPlayingPack(null)}
          />
        </GestureHandlerRootView>
      )}

      {showWarnings && warnings.length > 0 && (
        <View style={styles.warningsPanel} testID="sandbox-warnings">
          <ScrollView>
            {warnings.map((warning, index) => (
              <Text key={index} style={styles.warningText}>{warning}</Text>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0a1028' },
  centre: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  problem: { color: '#ffd9d9', fontSize: 14, textAlign: 'center' },
  cluster: {
    position: 'absolute',
    top: 150,
    right: 10,
    alignItems: 'flex-end',
    gap: 8,
    // The reader's own root sits at zIndex 2000 while it is on screen; the
    // status bar and the reader's header own the top edge, so the chips hang
    // down the right side instead.
    zIndex: 2100,
    elevation: 2100,
  },
  chip: {
    backgroundColor: 'rgba(10, 16, 40, 0.8)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipActive: { backgroundColor: 'rgba(90, 130, 255, 0.85)' },
  packList: { alignItems: 'flex-end', gap: 6, paddingLeft: 24 },
  packLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Above the reader (2000), below the sandbox chips (2100) so Pack stays pressable to leave.
    zIndex: 2050,
    elevation: 2050,
  },
  chipWarning: { backgroundColor: 'rgba(160, 90, 10, 0.85)' },
  chipText: { color: '#ffffff', fontSize: 12 },
  warningsPanel: {
    position: 'absolute',
    zIndex: 2100,
    elevation: 2100,
    top: 150,
    left: 72,
    right: 64,
    maxHeight: 180,
    backgroundColor: 'rgba(10, 16, 40, 0.92)',
    borderRadius: 10,
    padding: 10,
  },
  warningText: { color: '#ffe2b8', fontSize: 12, marginBottom: 4 },
});
