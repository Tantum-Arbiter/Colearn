import AsyncStorage from '@react-native-async-storage/async-storage';
import { localDayKey } from '@/constants/learning-plan';
import type { Opening } from '@/constants/splash-logo';
import { Logger } from '@/utils/logger';

const log = Logger.create('LaunchOpening');
const FULL_OPENING_DAY_KEY = 'launch_full_opening_day';
const LONGEST_WAIT_MS = 300;

let played: Opening | null = null;

export function openingPlayed(): Opening | null {
  return played;
}

async function lastFullOpeningDay(): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      log.warn('Reading the day of the last full opening took too long');
      resolve(null);
    }, LONGEST_WAIT_MS);
  });

  try {
    return await Promise.race([AsyncStorage.getItem(FULL_OPENING_DAY_KEY), tooLong]);
  } catch (error) {
    log.warn('Could not read the day of the last full opening:', error);

    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function chooseOpening(now: Date = new Date()): Promise<Opening> {
  played = (await lastFullOpeningDay()) === localDayKey(now) ? 'quick' : 'full';

  return played;
}

export async function rememberFullOpening(playedAt: Date): Promise<void> {
  try {
    await AsyncStorage.setItem(FULL_OPENING_DAY_KEY, localDayKey(playedAt));
  } catch (error) {
    log.warn('Could not note the day of the full opening:', error);
  }
}
