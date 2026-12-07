import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { isFamilyPlayable } from '@/components/experience/engines';
import { shelfView, type GamesPayload, type ShelfEntry } from './game-shelf';

export const RAIL_WIDTH = 232;

export interface GamePickerProps {
  /** The sandbox server's address. */
  url: string;
  /** The reader's page index in view; the cover is 0. */
  page: number;
  /** A game was applied to, kept on, or taken off `page`: reopen the book there with its game open. */
  onApplied: (page: number) => void;
  onClose: () => void;
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The sandbox's game shelf: every catalogue game, one subject at a time, and whether it can be
 * played on the page in view with the cards or tap spots that page already has. Picking one asks
 * the server to try it there; Keep writes it into the concept.
 */
export function GamePicker({ url, page, onApplied, onClose }: GamePickerProps) {
  const [payload, setPayload] = useState<GamesPayload | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const onCover = page < 1;

  const load = useCallback(
    (live: () => boolean) => {
      fetch(`${url}/games?page=${page}`)
        .then((response) => response.json())
        .then((body: GamesPayload & { error?: string }) => {
          if (!live()) return;
          if (body.error || !Array.isArray(body.subjects)) setProblem(body.error ?? 'The server sent no games.');
          else setPayload(body);
        })
        .catch((error: Error) => {
          if (live()) setProblem(`Could not reach ${url} — ${error.message}`);
        });
    },
    [url, page]
  );

  useEffect(() => {
    if (onCover) return undefined;
    let live = true;
    load(() => live);
    return () => {
      live = false;
    };
  }, [load, onCover]);

  const view = useMemo(() => (payload ? shelfView(payload, isFamilyPlayable) : null), [payload]);
  const shown = view?.subjects.find((each) => each.id === (subject ?? view.openOn)) ?? null;

  const post = useCallback(
    (path: '/try' | '/keep', game: string | null) => {
      setProblem(null);
      fetch(`${url}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page, game }) })
        .then((response) => response.json().then((body: { error?: string }) => ({ ok: response.ok, body })))
        .then(({ ok, body }) => {
          if (ok) {
            onApplied(page);
            load(() => true);
          } else setProblem(body.error ?? 'The server refused that.');
        })
        .catch((error: Error) => setProblem(`Could not reach ${url} — ${error.message}`));
    },
    [url, page, onApplied, load]
  );

  return (
    <View style={styles.panel} testID="sandbox-game-picker">
      <View style={styles.header}>
        <Text style={styles.title}>{onCover ? 'Games' : `Games for page ${page}`}</Text>
        <Pressable style={styles.chip} onPress={onClose} testID="sandbox-games-close">
          <Text style={styles.chipText}>Close</Text>
        </Pressable>
      </View>

      {onCover ? <Text style={styles.line}>Turn to a page to pick a game for it.</Text> : null}
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      {!onCover && !view && !problem ? <ActivityIndicator color="#ffffff" /> : null}

      {view ? (
        <>
          <ScrollView horizontal style={styles.tabs} contentContainerStyle={styles.tabsRow} showsHorizontalScrollIndicator={false}>
            {view.subjects.map((each) => (
              <Pressable
                key={each.id}
                style={[styles.chip, each.id === shown?.id && styles.chipActive]}
                onPress={() => setSubject(each.id)}
                testID={`sandbox-subject-${each.id}`}
              >
                <Text style={styles.chipText}>{`${capitalised(each.id)} · ${each.playable}`}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {shown ? <Text style={styles.subjectLabel}>{capitalised(shown.label)}</Text> : null}

          <ScrollView style={styles.list}>
            {shown?.games.map((game) => (
              <GameRow key={game.id} game={game} onPick={() => post('/try', game.id)} />
            ))}
          </ScrollView>

          {payload?.trying ? (
            <View style={styles.footer}>
              <Pressable style={[styles.chip, styles.chipKeep]} onPress={() => post('/keep', payload.trying)} testID="sandbox-keep">
                <Text style={styles.chipText}>{`Keep ${payload.trying} in concept.json`}</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => post('/try', null)} testID="sandbox-stop-trying">
                <Text style={styles.chipText}>Back to the written game</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

function GameRow({ game, onPick }: { game: ShelfEntry; onPick: () => void }) {
  const plays = game.status === 'plays';
  return (
    <Pressable
      style={[styles.row, !plays && styles.rowAside, game.trying && styles.rowTrying]}
      onPress={onPick}
      disabled={!plays}
      accessibilityRole="button"
      accessibilityState={{ disabled: !plays, selected: game.trying }}
      testID={`sandbox-game-${game.id}`}
    >
      <Text style={styles.gameId}>{game.id}</Text>
      <View style={styles.rowText}>
        <Text style={styles.gameName}>
          {game.name}
          {game.written ? '  · as written' : ''}
          {game.trying ? '  · trying' : ''}
        </Text>
        <Text style={styles.line} numberOfLines={2}>
          {game.line}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    zIndex: 2100,
    elevation: 2100,
    top: 0,
    bottom: 0,
    left: 0,
    width: RAIL_WIDTH,
    backgroundColor: 'rgba(10, 16, 40, 0.95)',
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    padding: 12,
    gap: 8,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  tabs: { flexGrow: 0 },
  tabsRow: { gap: 6 },
  subjectLabel: { color: '#b9c4ff', fontSize: 12 },
  list: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  rowAside: { opacity: 0.45 },
  rowTrying: { borderColor: '#FFE14A', borderWidth: 1 },
  rowText: { flex: 1 },
  gameId: { color: '#FFE14A', fontSize: 13, fontWeight: '700', width: 36 },
  gameName: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  line: { color: '#d6dbf5', fontSize: 12 },
  problem: { color: '#ffd9d9', fontSize: 13 },
  footer: { gap: 8 },
  chip: {
    backgroundColor: 'rgba(10, 16, 40, 0.8)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipActive: { backgroundColor: 'rgba(90, 130, 255, 0.85)' },
  chipKeep: { backgroundColor: 'rgba(40, 130, 70, 0.9)' },
  chipText: { color: '#ffffff', fontSize: 12 },
});
