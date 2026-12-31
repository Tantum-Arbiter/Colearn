import AsyncStorage from '@react-native-async-storage/async-storage';
import { GUIDE_IDS, GUIDE_STORAGE_KEY, currentGuideRevisions } from '@/constants/owl-guide';
import ScreenTimeService from '@/services/screen-time-service';
import { SecureStorage } from '@/services/secure-storage';
import { SUPPORTED_LANGUAGES, setStoredLanguage, type SupportedLanguage } from '@/services/i18n';
import { PLAN_STEPS_PER_WEEK, type LearningPlanProgress } from '@/constants/learning-plan';
import { buildWeek, normaliseGoals } from '@/services/plan-builder';
import type { PlanGoal } from '@/types/learning-plan';
import { useAppStore, type SubscriptionTier } from '@/store/app-store';

const TIERS: SubscriptionTier[] = ['free', 'basic', 'premium'];
const SEED_AVATAR = { type: 'girl', id: 'bear' } as const;
const SEED_CHILD_AGE_MONTHS = 36;
const SEED_SESSION = {
  user: { id: 'e2e-parent', email: 'e2e@earlyroots.co.uk', name: 'E2E Parent', provider: 'google' },
  refreshToken: 'gateway-refresh-token-e2e',
  yearsValid: 1,
} as const;

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The app reads `exp` off the token before every call, so a seeded session needs a readable one. */
function seedAccessToken(): string {
  const expiresAt = Math.floor(Date.now() / 1000) + SEED_SESSION.yearsValid * 365 * 24 * 60 * 60;
  const header = base64Url({ alg: 'none', typ: 'JWT' });
  const payload = base64Url({ sub: SEED_SESSION.user.id, email: SEED_SESSION.user.email, exp: expiresAt });

  return `${header}.${payload}.e2e`;
}

export interface E2eSandbox {
  url: string;
  page?: number;
}

export interface E2eState {
  reset?: boolean;
  onboarded?: boolean;
  guest?: boolean;
  signedIn?: boolean;
  tutorials?: 'done' | 'fresh';
  screenTime?: 'reset' | 'spent';
  progress?: 'clear';
  language?: SupportedLanguage;
  tier?: SubscriptionTier;
  childAgeMonths?: number;
  nickname?: string;
  planDone?: number;
  goals?: PlanGoal[];
  sandbox?: E2eSandbox;
}

/** The gateways a development build may talk to while it also answers seed links; the same shape app.config.js enforces for E2E builds. */
const LOCAL_GATEWAY = /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?\/?$/;

export interface SandboxBoot {
  url: string;
  page: number;
}

/** A sandbox url set at Metro start (EXPO_PUBLIC_SANDBOX) boots the app straight into the storybook workbench. */
export function sandboxBootRequest(allowed: boolean, url: string | undefined, page?: string): SandboxBoot | null {
  if (!allowed || typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;
  const wanted = Number(page);
  return { url: url.replace(/\/+$/, ''), page: Number.isInteger(wanted) && wanted >= 1 ? wanted : 1 };
}

/**
 * A seed link can sign a device in, wipe it or reshape its child record, so it is answered only
 * where that cannot reach a real family: a build made for testing (which app.config.js keeps on
 * a local gateway), or a development build whose gateway is local or not configured at all,
 * as Metro's is. A development build pointed at a deployed gateway keeps the door shut.
 */
export function isE2eAllowed(isDevBuild: boolean, extra: unknown): boolean {
  const config = typeof extra === 'object' && extra !== null ? (extra as { e2e?: unknown; gatewayUrl?: unknown }) : {};
  if (config.e2e === true) return true;
  if (!isDevBuild) return false;

  return config.gatewayUrl === undefined || (typeof config.gatewayUrl === 'string' && LOCAL_GATEWAY.test(config.gatewayUrl));
}

function flag(value: string | null): boolean | undefined {
  if (value === null) return undefined;

  return value !== '0' && value.toLowerCase() !== 'false';
}

export function parseE2eLink(link: string): E2eState | null {
  if (!/^[a-z0-9.+-]+:\/\//i.test(link) || /^https?:/i.test(link)) return null;

  const query = link.includes('?') ? link.slice(link.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query);
  if (flag(params.get('e2e')) !== true) return null;

  const state: E2eState = {};

  const reset = flag(params.get('reset'));
  if (reset !== undefined) state.reset = reset;

  const onboarded = flag(params.get('onboarded'));
  if (onboarded !== undefined) state.onboarded = onboarded;

  const guest = flag(params.get('guest'));
  if (guest !== undefined) state.guest = guest;

  const signedIn = flag(params.get('signedIn'));
  if (signedIn !== undefined) state.signedIn = signedIn;

  const tutorials = params.get('tutorials');
  if (tutorials === 'done' || tutorials === 'fresh') state.tutorials = tutorials;

  const screenTime = params.get('screenTime');
  if (screenTime === 'reset' || screenTime === 'spent') state.screenTime = screenTime;

  if (params.get('progress') === 'clear') state.progress = 'clear';

  const language = params.get('language');
  if (SUPPORTED_LANGUAGES.some((supported) => supported.code === language)) {
    state.language = language as SupportedLanguage;
  }

  const tier = params.get('tier');
  if (TIERS.includes(tier as SubscriptionTier)) state.tier = tier as SubscriptionTier;

  const age = Number(params.get('childAgeMonths'));
  if (params.get('childAgeMonths') !== null && Number.isFinite(age) && age > 0) state.childAgeMonths = age;

  const nickname = params.get('nickname');
  if (nickname) state.nickname = nickname;

  const planDone = Number(params.get('planDone'));
  if (params.get('planDone') !== null && Number.isInteger(planDone) && planDone >= 0 && planDone <= PLAN_STEPS_PER_WEEK) {
    state.planDone = planDone;
  }

  const goals = params.get('goals');
  if (goals !== null) state.goals = normaliseGoals(goals.split(',').filter(Boolean) as PlanGoal[]);

  // The game sandbox: a dev server on the laptop whose concept the reader plays.
  const sandbox = params.get('sandbox');
  if (sandbox !== null && /^https?:\/\//i.test(sandbox)) {
    state.sandbox = { url: sandbox.replace(/\/+$/, '') };
    const page = Number(params.get('page'));
    if (params.get('page') !== null && Number.isInteger(page) && page >= 1) state.sandbox.page = page;
  }

  return state;
}

export async function applyE2eState(state: E2eState, allowed: boolean): Promise<void> {
  if (!allowed) return;

  const store = useAppStore.getState();

  if (state.reset) {
    await store.clearPersistedStorage();
  }

  if (state.onboarded !== undefined) {
    store.setOnboardingComplete(state.onboarded);
    store.setLoginComplete(state.onboarded);
    store.setShowLoginAfterOnboarding(false);
  }

  if (state.guest !== undefined) {
    store.setGuestMode(state.guest);
  }

  if (state.signedIn === true) {
    await SecureStorage.storeTokens(seedAccessToken(), SEED_SESSION.refreshToken);
    await SecureStorage.storeUserData({ ...SEED_SESSION.user });
    store.setGuestMode(false);
    store.setLoginComplete(true);
  }

  if (state.signedIn === false) {
    await SecureStorage.clearAuthData();
    store.setLoginComplete(false);
  }

  if (state.tutorials !== undefined) {
    const done = state.tutorials === 'done';
    const completedGuides = done ? [...GUIDE_IDS] : [];
    const seenRevisions = done ? currentGuideRevisions() : {};
    await AsyncStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify({ completedGuides, lastResetTimestamp: Date.now(), seenRevisions }));
  }

  if (state.screenTime === 'reset') {
    await ScreenTimeService.getInstance().resetTodayUsage();
  }

  if (state.screenTime === 'spent') {
    const limit = ScreenTimeService.getInstance().getDailyLimit(store.childAgeInMonths ?? SEED_CHILD_AGE_MONTHS);
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    const spent = limit + 60;
    await AsyncStorage.setItem('screen_time_sessions', JSON.stringify([{
      id: 'e2e-spent-day',
      startTime: noon.getTime(),
      endTime: noon.getTime() + spent * 1000,
      duration: spent,
      activity: 'story',
      date: noon.toLocaleDateString('en-CA'),
    }]));
    // The app gives each warning once a day and remembers it for as long as it is running.
    ScreenTimeService.getInstance().resetWarningDate();
  }

  if (state.progress === 'clear') {
    Object.keys(store.storyProgress ?? {}).forEach((storyId) => store.clearStoryProgress(storyId));
    store.clearAllGameSaves();
  }

  if (state.language) {
    await setStoredLanguage(state.language);
  }

  if (state.tier) {
    store.setDevSubscriptionOverride(state.tier);
  }

  if (state.nickname) {
    store.setUserProfile(state.nickname, SEED_AVATAR.type, SEED_AVATAR.id);
  }

  if (state.childAgeMonths !== undefined) {
    store.setChildAge(state.childAgeMonths);
  }

  if (state.goals !== undefined) {
    store.setChildGoals(state.goals);
  }

  if (state.planDone !== undefined) {
    store.setLearningPlanProgress(state.planDone === 0 ? null : daysDoneYesterday(state.planDone, store.childGoals ?? []));
  }

  if (state.sandbox) {
    store.setSandboxRequest({ url: state.sandbox.url, page: state.sandbox.page ?? 1 });
  }
}

function daysDoneYesterday(count: number, goals: readonly PlanGoal[]): LearningPlanProgress {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(10, 0, 0, 0);
  const completed: Record<string, string> = {};
  const week = buildWeek(goals);
  week.steps.slice(0, count).forEach((step) => {
    completed[step.id] = yesterday.toISOString();
  });

  return { planId: week.id, completed };
}
