/**
 * Saving a game in progress, so a reload (or closing the tab) doesn't lose it. The game saves the whole
 * world at the start of each day, and then every choice the player makes that day (`Today`). Loading
 * puts the world back as it was that morning and replays the day's choices: the rules are
 * reproducible, so that lands exactly where the player left off. Saves go in the browser's IndexedDB,
 * which stores the world's arrays, maps and sets as they are; only the random numbers need turning into
 * a number and back.
 *
 * A save from an older version of the game (SAVE_VERSION) isn't loaded: the world it describes may no
 * longer fit the rules.
 */
import { Rng } from '../../../sim/rng';
import type { World } from '../cards/types';
import type { NpcRules, SemesterState } from './semester';

/** Bump when what's saved changes shape, so old saves aren't loaded into rules they don't fit. */
export const SAVE_VERSION = 1;

/** The world as saved: everything but the random numbers, which are kept as their position. */
type SavedWorld = Omit<World, 'rng'> & { rngPosition: number };

export interface Save {
  version: number;
  savedAt: number;
  /** For the title screen: whose game, and how far in. */
  label: string;
  npcs: NpcRules;
  world: SavedWorld;
  semester: SemesterState;
}

/** One choice the player made, as the day's log records it, to replay on loading. */
export type Logged =
  | { t: 'choose'; ids: number[] | null }
  | { t: 'move'; key: string | null; target: number }
  | { t: 'listen'; choice: 'listen' | 'leave' }
  | { t: 'evening'; key: string }
  | { t: 'drop'; keys: string[] };

/** The choices made since the morning's save (`savedAt` ties them to it). */
export interface Today {
  savedAt: number;
  choices: Logged[];
}

const DB = 'high-school-simulator';
const STORE = 'saves';
// Each variant keeps its own saved game, under its own keys.
const KEY = 'dice:current';
const TODAY = 'dice:today';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = act(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** A game as it's saved. */
export function toSave(w: World, semester: SemesterState, npcs: NpcRules, label: string): Save {
  const { rng, ...rest } = w;
  return { version: SAVE_VERSION, savedAt: Date.now(), label, npcs, world: { ...rest, rngPosition: rng.position }, semester };
}

/** Save the game at the start of a day, replacing any earlier save. Returns the save's time, which ties the day's choices to it. */
export async function saveGame(w: World, semester: SemesterState, npcs: NpcRules, label: string): Promise<number> {
  const save = toSave(w, semester, npcs, label);
  await run('readwrite', (store) => store.put(save, KEY));
  await saveToday({ savedAt: save.savedAt, choices: [] });
  return save.savedAt;
}

/** Save the choices made so far today. */
export async function saveToday(today: Today): Promise<void> {
  await run('readwrite', (store) => store.put(today, TODAY));
}

/** The saved game, if there is one this version of the game can load, with the choices made since. */
export async function loadGame(): Promise<(Save & { choices: Logged[] }) | null> {
  const save = (await run<Save | undefined>('readonly', (store) => store.get(KEY))) ?? null;
  if (!save || save.version !== SAVE_VERSION) return null;
  const today = await run<Today | undefined>('readonly', (store) => store.get(TODAY));
  return { ...save, choices: today?.savedAt === save.savedAt ? today.choices : [] };
}

/** The world a save describes, ready to play on. */
export function worldOf(save: Save): World {
  const { rngPosition, ...rest } = save.world;
  return { ...rest, rng: Rng.at(rngPosition) };
}

/** Forget the saved game (when it's finished). */
export async function clearSave(): Promise<void> {
  await run('readwrite', (store) => store.delete(KEY));
}
