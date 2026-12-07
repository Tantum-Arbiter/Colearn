/** One game as the sandbox server describes it for a page (game-sandbox `GET /games`). */
export interface ShelfGame {
  id: string;
  name: string;
  family: string;
  feel: string;
  fits: boolean;
  reason: string | null;
  note: string | null;
}

export interface GamesPayload {
  page: number;
  current: string | null;
  trying: string | null;
  subjects: { id: string; label: string; games: ShelfGame[] }[];
}

export type GameStatus = 'plays' | 'no-engine' | 'unfit';

export interface ShelfEntry {
  id: string;
  name: string;
  status: GameStatus;
  line: string;
  written: boolean;
  trying: boolean;
}

export interface ShelfSubject {
  id: string;
  label: string;
  playable: number;
  games: ShelfEntry[];
}

export interface ShelfView {
  openOn: string | null;
  subjects: ShelfSubject[];
}

function entry(game: ShelfGame, payload: GamesPayload, isPlayable: (family: string) => boolean): ShelfEntry {
  const status: GameStatus = !isPlayable(game.family) ? 'no-engine' : game.fits ? 'plays' : 'unfit';
  const line = status === 'no-engine' ? 'No engine in the app yet' : status === 'unfit' ? game.reason ?? '' : game.note ?? game.feel;
  return { id: game.id, name: game.name, status, line, written: game.id === payload.current, trying: game.id === payload.trying };
}

export function shelfView(payload: GamesPayload, isPlayable: (family: string) => boolean): ShelfView {
  const subjects = payload.subjects.map((subject) => {
    const games = subject.games.map((game) => entry(game, payload, isPlayable));
    return { id: subject.id, label: subject.label, playable: games.filter((game) => game.status === 'plays').length, games };
  });
  const shown = payload.trying ?? payload.current;
  const home = subjects.find((subject) => subject.games.some((game) => game.id === shown));
  return { openOn: home?.id ?? subjects[0]?.id ?? null, subjects };
}
