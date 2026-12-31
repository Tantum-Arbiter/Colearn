import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '@/utils/logger';
import { rememberSearch } from '@/components/stories/catalogue/story-search';
import { onSessionLapse } from '@/services/session-lapse';
import type { LearningPlanProgress } from '@/constants/learning-plan';
import type { PlanGoal, PlanLaunch } from '@/types/learning-plan';
import type { EngineSave } from '@/types/game-pack';
import { normaliseGoals } from '@/services/plan-builder';

const log = Logger.create('Store');

/** SSR-safe storage: returns a no-op shim when window is unavailable (Node/SSR rendering). */
const safeAsyncStorage = typeof window === 'undefined'
  ? { getItem: () => Promise.resolve(null), setItem: () => Promise.resolve(), removeItem: () => Promise.resolve() }
  : AsyncStorage;



// Subscription tiers
export type SubscriptionTier = 'free' | 'basic' | 'premium';

// Instruments available on each tier
export const BASIC_TIER_INSTRUMENTS = ['flute', 'recorder', 'ocarina'] as const;

export type StoryViewMode = 'carousel' | 'grid';

export type ChallengeKind = 'music' | 'mission' | 'learning';

export interface SandboxRequest {
  url: string;
  page: number;
}

function unite(existing: string[], added: string[]): string[] {
  const fresh = added.filter((id) => !existing.includes(id));
  return fresh.length === 0 ? existing : [...existing, ...fresh];
}

export function migrateAppState(persisted: Record<string, any>, fromVersion: number): Record<string, any> {
  if (fromVersion >= 1) return persisted;
  const progress: Record<string, StoryProgress> = persisted.storyProgress ?? {};
  const finished = Object.entries(progress)
    .filter(([, entry]) => (entry?.completedCount ?? 0) > 0)
    .map(([id]) => id);
  return { ...persisted, finishedStoryIds: unite(persisted.finishedStoryIds ?? [], finished) };
}

export interface PlanRun {
  planId: string;
  stepId: string;
  launch: PlanLaunch;
}

function savesKey(childId: string | null): string {
  return childId ?? 'guest';
}

function stepTickedOff(state: Pick<AppState, 'learningPlanProgress' | 'planRun'>, finished: (launch: PlanLaunch) => boolean) {
  const run = state.planRun;
  if (!run || !finished(run.launch)) return {};

  const kept = state.learningPlanProgress?.planId === run.planId ? state.learningPlanProgress.completed : {};
  const completed = kept[run.stepId] ? kept : { ...kept, [run.stepId]: new Date().toISOString() };

  return { planRun: null, learningPlanProgress: { planId: run.planId, completed } };
}

export interface StoryProgress {
  pageIndex: number;
  totalPages: number;
  updatedAt: string;
  completedCount: number;
}

export interface AppState {
  // App initialization
  isAppReady: boolean;
  hasHydrated: boolean; // True when store has loaded from AsyncStorage
  hasCompletedOnboarding: boolean;
  hasCompletedLogin: boolean;
  showLoginAfterOnboarding: boolean;
  isGuestMode: boolean; // User continued without signing in
  sessionLapsed: boolean; // Signed in once, but the app could not refresh the session

  // Subscription
  subscriptionTier: SubscriptionTier; // Current active subscription tier
  /** Dev-only override: set to a tier to bypass real IAP checks during testing.
   *  Set to null to use the real subscription tier. NOT persisted. */
  _devSubscriptionOverride: SubscriptionTier | null;
  /** The trial whose end-of-trial upgrade offer has already been answered,
   *  keyed by the day it converts. Null while no trial has been answered. */
  trialEndPromptSeenFor: string | null;

  // User profile (synced from backend)
  userNickname: string | null;
  childGoals: PlanGoal[];
  userAvatarType: 'boy' | 'girl' | null;
  userAvatarId: string | null;

  // Current user/child profile
  currentChildId: string | null;
  childAgeInMonths: number; // For screen time calculations

  // UI state
  currentScreen: string;
  activityInProgress: boolean;
  screenTimeWarningUp: boolean;
  isLoading: boolean;
  /** The dev-only game sandbox: a laptop server whose concept the reader plays. Never persisted. */
  sandboxRequest: SandboxRequest | null;

  // Navigation state
  shouldReturnToMainMenu: boolean;

  // Screen time management
  screenTimeEnabled: boolean;
  notificationsEnabled: boolean;
  hasRequestedNotificationPermission: boolean;

  // Privacy settings
  crashReportingEnabled: boolean; // User consent for Sentry crash reporting

  // Parental consent (COPPA/GDPR)
  consentTimestamp: string | null; // ISO timestamp when parent gave consent
  consentPolicyVersion: string | null; // Version of privacy policy accepted (e.g. "1.0")

  // Accessibility settings
  textSizeScale: number; // 1.0 = normal, 0.8 = smaller, 1.2/1.4 = larger

  // Story favorites
  favoriteStoryIds: string[]; // Array of story IDs that user has favorited
  // Activity favorites
  favoriteActivityIds: string[]; // Array of activity IDs that user has favorited
  // Practice song favorites
  favoriteSongIds: string[]; // Array of practice song IDs that user has favorited

  /** What the child has searched for, newest first, capped by rememberSearch. */
  recentSearches: string[];

  // Story read tracking
  readStoryIds: string[]; // Array of story IDs that user has opened/read
  /** The totalStoriesRead count when we last showed the rating prompt (0 = never prompted). */
  lastRatingPromptBookCount: number;

  // Reading streak gamification
  readingStreak: number; // Current consecutive-day streak
  longestStreak: number; // All-time best streak
  lastReadDate: string | null; // ISO date string (YYYY-MM-DD) of last reading session
  totalStoriesRead: number; // Lifetime count of stories opened

  // Story browse layout preference
  storyViewMode: StoryViewMode;
  // Learning browse layout preference
  learningViewMode: StoryViewMode;

  storyProgress: Record<string, StoryProgress>;
  finishedStoryIds: string[];
  challengeCounts: Record<string, number>;
  earnedAchievementIds: string[];
  consentRecordedVersion: string | null;
  useHomeScene: boolean;

  lastHomeVisitAt: string | null;
  achievementUnlockedAt: Record<string, string>;
  lastStoryCompletedAt: string | null;

  learningPlanProgress: LearningPlanProgress | null;
  planRun: PlanRun | null;
  gameSaves: Record<string, Record<string, EngineSave>>;

  // Background animation state persistence
  backgroundAnimationState: {
    cloudFloat1: number;
    cloudFloat2: number;
    rocketFloat1: number;
    rocketFloat2: number;
  };

  // Actions
  setAppReady: (ready: boolean) => void;
  setHasHydrated: (hydrated: boolean) => void;
  setOnboardingComplete: (complete: boolean) => void;
  setLoginComplete: (complete: boolean) => void;
  setShowLoginAfterOnboarding: (show: boolean) => void;
  setGuestMode: (isGuest: boolean) => void;
  markSessionLapsed: () => void;
  markSignedIn: () => void;
  resetToFreshInstall: () => void;
  resetAppForTesting: () => void; // Temporary function to reset app state
  setUserProfile: (nickname: string, avatarType: 'boy' | 'girl', avatarId: string) => void;
  setChildGoals: (goals: readonly PlanGoal[]) => void;
  clearUserProfile: () => void;
  setCurrentChild: (childId: string | null) => void;
  setChildAge: (ageInMonths: number) => void;
  setCurrentScreen: (screen: string) => void;
  setActivityInProgress: (inProgress: boolean) => void;
  setScreenTimeWarningUp: (up: boolean) => void;
  setLoading: (loading: boolean) => void;
  setSandboxRequest: (request: SandboxRequest | null) => void;
  requestReturnToMainMenu: () => void;
  clearReturnToMainMenu: () => void;
  setScreenTimeEnabled: (enabled: boolean) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setNotificationPermissionRequested: (requested: boolean) => void;
  setCrashReportingEnabled: (enabled: boolean) => void;
  setConsent: (policyVersion: string) => void;
  setTextSizeScale: (scale: number) => void;
  setSubscriptionTier: (tier: SubscriptionTier) => void;
  setDevSubscriptionOverride: (tier: SubscriptionTier | null) => void;
  setTrialEndPromptSeenFor: (trialKey: string | null) => void;
  /** Returns the effective tier (dev override takes priority if set). */
  getEffectiveTier: () => SubscriptionTier;
  toggleFavoriteStory: (storyId: string) => void;
  isStoryFavorited: (storyId: string) => boolean;
  toggleFavoriteActivity: (activityId: string) => void;
  isActivityFavorited: (activityId: string) => boolean;
  toggleFavoriteSong: (songId: string) => void;
  isSongFavorited: (songId: string) => boolean;
  markStoryAsRead: (storyId: string) => void;
  recordSearch: (term: string) => void;
  clearRecentSearches: () => void;
  setLastRatingPromptBookCount: (count: number) => void;
  recordReadingSession: () => void; // Call when a story is opened to update streak
  setStoryViewMode: (mode: StoryViewMode) => void;
  setLearningViewMode: (mode: StoryViewMode) => void;

  setStoryProgress: (storyId: string, pageIndex: number, totalPages: number) => void;
  markStoryCompleted: (storyId: string) => void;
  recordHomeVisit: (at: string) => void;
  recordAchievementUnlocks: (badgeIds: string[], at: string) => void;
  recordChallengeCompleted: (kind: ChallengeKind) => void;
  beginPlanStep: (run: PlanRun) => void;
  leavePlanStep: () => void;
  setLearningPlanProgress: (progress: LearningPlanProgress | null) => void;
  recordActivityFinished: (activityId: string) => void;
  recordMissionFinished: (packId: string, missionId: string) => void;
  saveGame: (packId: string, save: EngineSave) => void;
  clearGameSave: (packId: string) => void;
  clearAllGameSaves: () => void;
  gameSaveFor: (packId: string) => EngineSave | null;
  grantAchievements: (achievementIds: string[]) => void;
  clearStoryProgress: (storyId: string) => void;
  getContinueReadingStoryId: () => string | null;
  setUseHomeScene: (enabled: boolean) => void;

  updateBackgroundAnimationState: (state: {
    cloudFloat1: number;
    cloudFloat2: number;
    rocketFloat1: number;
    rocketFloat2: number;
  }) => void;
  clearPersistedStorage: () => Promise<void>;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get, api) => ({
      // Initial state
      isAppReady: false,
      hasHydrated: false, // Will be set to true after AsyncStorage loads
      hasCompletedOnboarding: false, // This will be overridden by persisted state if it exists
      hasCompletedLogin: false,
      showLoginAfterOnboarding: false,
      isGuestMode: false,
      sessionLapsed: false,
      subscriptionTier: 'free' as SubscriptionTier,
      _devSubscriptionOverride: null,
      trialEndPromptSeenFor: null,
      userNickname: null,
      childGoals: [],
      userAvatarType: null,
      userAvatarId: null,
      currentChildId: null,
      childAgeInMonths: 24, // Default to 24 months (2 years)
      currentScreen: 'splash',
      activityInProgress: false,
      screenTimeWarningUp: false,
      isLoading: false,
      sandboxRequest: null,
      shouldReturnToMainMenu: false,
      screenTimeEnabled: true,
      notificationsEnabled: false,
      hasRequestedNotificationPermission: false,
      crashReportingEnabled: false, // Default to disabled until user consents
      consentTimestamp: null,
      consentPolicyVersion: null,
      textSizeScale: 1.0, // Default to normal size
      favoriteStoryIds: [], // Start with no favorites
      favoriteActivityIds: [], // Start with no activity favorites
      favoriteSongIds: [], // Start with no song favorites
      recentSearches: [],
      readStoryIds: [], // Start with no read stories
      lastRatingPromptBookCount: 0, // Never prompted for rating
      readingStreak: 0,
      longestStreak: 0,
      lastReadDate: null,
      totalStoriesRead: 0,
      storyViewMode: 'carousel' as StoryViewMode,
      learningViewMode: 'carousel' as StoryViewMode,
      storyProgress: {},
      finishedStoryIds: [],
      challengeCounts: {},
      earnedAchievementIds: [],
      consentRecordedVersion: null,
      useHomeScene: true,
      lastHomeVisitAt: null,
      achievementUnlockedAt: {},
      lastStoryCompletedAt: null,
      learningPlanProgress: null,
      planRun: null,
      gameSaves: {},

      backgroundAnimationState: {
        cloudFloat1: -200,
        cloudFloat2: -400,
        rocketFloat1: 1000, // SCREEN_WIDTH + 100
        rocketFloat2: -200,
      },

      // Actions
      setAppReady: (ready) => set({ isAppReady: ready }),
      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      setOnboardingComplete: (complete) => set({ hasCompletedOnboarding: complete }),
      setLoginComplete: (complete) => set(complete ? { hasCompletedLogin: true, sessionLapsed: false } : { hasCompletedLogin: false }),
      setShowLoginAfterOnboarding: (show) => set({ showLoginAfterOnboarding: show }),
      setGuestMode: (isGuest) => set({ isGuestMode: isGuest }),
      markSessionLapsed: () => set({ sessionLapsed: true }),
      markSignedIn: () => set({ isGuestMode: false, sessionLapsed: false, hasCompletedLogin: true }),
      resetToFreshInstall: () => set({ ...api.getInitialState(), hasHydrated: true, isAppReady: false }),
      resetAppForTesting: () => set({
        hasCompletedOnboarding: false,
        hasCompletedLogin: false,
        isAppReady: false,
        showLoginAfterOnboarding: false,
        isGuestMode: false,
        currentScreen: 'splash'
      }),
      setUserProfile: (nickname, avatarType, avatarId) => set({
        userNickname: nickname,
        userAvatarType: avatarType,
        userAvatarId: avatarId
      }),
      setChildGoals: (goals) => set({ childGoals: normaliseGoals(goals) }),
      clearUserProfile: () => set({
        userNickname: null,
        childGoals: [],
        gameSaves: {},
        userAvatarType: null,
        userAvatarId: null
      }),
      setCurrentChild: (childId) => set({ currentChildId: childId }),
      setChildAge: (ageInMonths) => set({ childAgeInMonths: ageInMonths }),
      setCurrentScreen: (screen) => set({ currentScreen: screen }),
      setActivityInProgress: (inProgress) => set({ activityInProgress: inProgress }),
      setScreenTimeWarningUp: (up) => set({ screenTimeWarningUp: up }),
      setLoading: (loading) => set({ isLoading: loading }),
      setSandboxRequest: (request) => set({ sandboxRequest: request }),
      setScreenTimeEnabled: (enabled) => set({ screenTimeEnabled: enabled }),
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setNotificationPermissionRequested: (requested) => set({ hasRequestedNotificationPermission: requested }),
      setCrashReportingEnabled: (enabled) => set({ crashReportingEnabled: enabled }),
      setConsent: (policyVersion) => set({
        consentTimestamp: new Date().toISOString(),
        consentPolicyVersion: policyVersion,
      }),
      setSubscriptionTier: (tier: SubscriptionTier) => set({ subscriptionTier: tier }),
      setDevSubscriptionOverride: (tier: SubscriptionTier | null) => set({ _devSubscriptionOverride: tier }),
      setTrialEndPromptSeenFor: (trialKey: string | null) => set({ trialEndPromptSeenFor: trialKey }),
      getEffectiveTier: (): SubscriptionTier => {
        const s = get();
        return s._devSubscriptionOverride ?? s.subscriptionTier;
      },
      setTextSizeScale: (scale: number) => set({ textSizeScale: scale }),
      toggleFavoriteStory: (storyId: string) => set((state) => {
        const isFavorited = state.favoriteStoryIds.includes(storyId);
        if (isFavorited) {
          return { favoriteStoryIds: state.favoriteStoryIds.filter(id => id !== storyId) };
        } else {
          return { favoriteStoryIds: [...state.favoriteStoryIds, storyId] };
        }
      }),
      isStoryFavorited: (storyId: string) => {
        // This is a selector-like function, but we need to return the value
        // For zustand, we use get() but since we're inside the store definition,
        // we need to access it differently. This will be used via useAppStore.getState()
        return false; // Placeholder - actual check is done via selector
      },
      toggleFavoriteActivity: (activityId: string) => set((state) => {
        const isFavorited = state.favoriteActivityIds.includes(activityId);
        if (isFavorited) {
          return { favoriteActivityIds: state.favoriteActivityIds.filter(id => id !== activityId) };
        } else {
          return { favoriteActivityIds: [...state.favoriteActivityIds, activityId] };
        }
      }),
      isActivityFavorited: (activityId: string) => {
        return get().favoriteActivityIds.includes(activityId);
      },
      toggleFavoriteSong: (songId: string) => set((state) => {
        const isFavorited = state.favoriteSongIds.includes(songId);
        if (isFavorited) {
          return { favoriteSongIds: state.favoriteSongIds.filter(id => id !== songId) };
        } else {
          return { favoriteSongIds: [...state.favoriteSongIds, songId] };
        }
      }),
      isSongFavorited: (songId: string) => {
        return get().favoriteSongIds.includes(songId);
      },
      recordSearch: (term: string) => set((state) => ({
        recentSearches: rememberSearch(state.recentSearches, term),
      })),
      clearRecentSearches: () => set({ recentSearches: [] }),
      markStoryAsRead: (storyId: string) => set((state) => {
        if (state.readStoryIds.includes(storyId)) {
          return state; // Already marked as read
        }
        return { readStoryIds: [...state.readStoryIds, storyId] };
      }),
      setLastRatingPromptBookCount: (count: number) => set({ lastRatingPromptBookCount: count }),
      recordReadingSession: () => set((state) => {
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        if (state.lastReadDate === today) {
          // Already recorded today -just increment total
          return { totalStoriesRead: state.totalStoriesRead + 1 };
        }

        // Check if yesterday was the last read date (streak continues)
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        const isConsecutive = state.lastReadDate === yesterday;
        const newStreak = isConsecutive ? state.readingStreak + 1 : 1;
        const newLongest = Math.max(newStreak, state.longestStreak);

        return {
          readingStreak: newStreak,
          longestStreak: newLongest,
          lastReadDate: today,
          totalStoriesRead: state.totalStoriesRead + 1,
        };
      }),

      requestReturnToMainMenu: () => set((state) => {
        // Prevent multiple rapid requests
        if (state.shouldReturnToMainMenu) {
          return state; // No change if already requested
        }
        return { shouldReturnToMainMenu: true };
      }),
      clearReturnToMainMenu: () => set({ shouldReturnToMainMenu: false }),
      setStoryViewMode: (mode: StoryViewMode) => set({ storyViewMode: mode }),
      setLearningViewMode: (mode: StoryViewMode) => set({ learningViewMode: mode }),
      setStoryProgress: (storyId: string, pageIndex: number, totalPages: number) => set((state) => {
        const existing = state.storyProgress[storyId];
        return {
          storyProgress: {
            ...state.storyProgress,
            [storyId]: {
              pageIndex,
              totalPages,
              updatedAt: new Date().toISOString(),
              completedCount: existing?.completedCount ?? 0,
            },
          },
        };
      }),
      markStoryCompleted: (storyId: string) => set((state) => {
        const existing = state.storyProgress[storyId];
        const completedAt = new Date().toISOString();
        return {
          ...stepTickedOff(state, (launch) => launch.kind === 'story' && launch.storyId === storyId),
          lastStoryCompletedAt: completedAt,
          finishedStoryIds: unite(state.finishedStoryIds, [storyId]),
          storyProgress: {
            ...state.storyProgress,
            [storyId]: {
              pageIndex: 0,
              totalPages: existing?.totalPages ?? 0,
              updatedAt: completedAt,
              completedCount: (existing?.completedCount ?? 0) + 1,
            },
          },
        };
      }),
      recordHomeVisit: (at: string) => set({ lastHomeVisitAt: at }),
      recordAchievementUnlocks: (badgeIds: string[], at: string) => set((state) => {
        const unseen = badgeIds.filter((id) => !state.achievementUnlockedAt[id]);
        if (unseen.length === 0) {
          return state;
        }
        const stamped = { ...state.achievementUnlockedAt };
        unseen.forEach((id) => {
          stamped[id] = at;
        });
        return { achievementUnlockedAt: stamped, earnedAchievementIds: unite(state.earnedAchievementIds, unseen) };
      }),
      beginPlanStep: (run: PlanRun) => set({ planRun: run }),
      leavePlanStep: () => set({ planRun: null }),
      setLearningPlanProgress: (progress) => set({ learningPlanProgress: progress }),
      recordActivityFinished: (activityId: string) => set((state) =>
        stepTickedOff(state, (launch) => launch.kind === 'music' && launch.activityId === activityId)
      ),
      recordMissionFinished: (packId: string, missionId: string) => set((state) => ({
        ...stepTickedOff(state, (launch) => launch.kind === 'game' && launch.packId === packId && launch.missionId === missionId),
        challengeCounts: { ...state.challengeCounts, mission: (state.challengeCounts.mission ?? 0) + 1 },
      })),
      saveGame: (packId: string, save: EngineSave) => set((state) => {
        const child = savesKey(state.currentChildId);
        return { gameSaves: { ...state.gameSaves, [child]: { ...(state.gameSaves[child] ?? {}), [packId]: save } } };
      }),
      clearGameSave: (packId: string) => set((state) => {
        const child = savesKey(state.currentChildId);
        const mine = state.gameSaves[child];
        if (!mine || !(packId in mine)) return state;
        const { [packId]: _gone, ...kept } = mine;
        return { gameSaves: { ...state.gameSaves, [child]: kept } };
      }),
      gameSaveFor: (packId: string) => get().gameSaves[savesKey(get().currentChildId)]?.[packId] ?? null,
      clearAllGameSaves: () => set({ gameSaves: {} }),
      recordChallengeCompleted: (kind: ChallengeKind) => set((state) => ({
        challengeCounts: { ...state.challengeCounts, [kind]: (state.challengeCounts[kind] ?? 0) + 1 },
      })),
      grantAchievements: (achievementIds: string[]) => set((state) => {
        const earned = unite(state.earnedAchievementIds, achievementIds);
        return earned === state.earnedAchievementIds ? state : { earnedAchievementIds: earned };
      }),
      clearStoryProgress: (storyId: string) => set((state) => {
        if (!state.storyProgress[storyId]) {
          return state;
        }
        const remaining = { ...state.storyProgress };
        delete remaining[storyId];
        return { storyProgress: remaining };
      }),
      getContinueReadingStoryId: (): string | null => {
        const entries = Object.entries(get().storyProgress)
          .filter(([, progress]) => progress.pageIndex > 0 && progress.pageIndex < progress.totalPages)
          .sort(([, a], [, b]) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

        return entries.length > 0 ? entries[0][0] : null;
      },
      setUseHomeScene: (enabled: boolean) => set({ useHomeScene: enabled }),
      updateBackgroundAnimationState: (animationState: { cloudFloat1: number; cloudFloat2: number; rocketFloat1: number; rocketFloat2: number }) => set({ backgroundAnimationState: animationState }),
      clearPersistedStorage: async () => {
        try {
          await AsyncStorage.removeItem('app-storage');
          log.info('Persisted storage cleared');
        } catch (error) {
          log.error('Failed to clear persisted storage:', error);
        }
      },
    }),
    {
      name: 'app-storage',
      version: 1,
      migrate: (persisted, fromVersion) => migrateAppState(persisted as Record<string, any>, fromVersion) as AppState,
      storage: createJSONStorage(() => safeAsyncStorage),
      // Persist important app state including background animation positions
      // Note: isAppReady and hasHydrated are NOT persisted
      partialize: (state) => ({
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        hasCompletedLogin: state.hasCompletedLogin,
        showLoginAfterOnboarding: state.showLoginAfterOnboarding,
        isGuestMode: state.isGuestMode,
        subscriptionTier: state.subscriptionTier,
        trialEndPromptSeenFor: state.trialEndPromptSeenFor,
        userNickname: state.userNickname,
        childGoals: state.childGoals,
        userAvatarType: state.userAvatarType,
        userAvatarId: state.userAvatarId,
        currentChildId: state.currentChildId,
        childAgeInMonths: state.childAgeInMonths,
        screenTimeEnabled: state.screenTimeEnabled,
        notificationsEnabled: state.notificationsEnabled,
        hasRequestedNotificationPermission: state.hasRequestedNotificationPermission,
        crashReportingEnabled: state.crashReportingEnabled,
        consentTimestamp: state.consentTimestamp,
        consentPolicyVersion: state.consentPolicyVersion,
        textSizeScale: state.textSizeScale,
        favoriteStoryIds: state.favoriteStoryIds,
        favoriteActivityIds: state.favoriteActivityIds,
        favoriteSongIds: state.favoriteSongIds,
        recentSearches: state.recentSearches,
        readStoryIds: state.readStoryIds,
        lastRatingPromptBookCount: state.lastRatingPromptBookCount,
        readingStreak: state.readingStreak,
        longestStreak: state.longestStreak,
        lastReadDate: state.lastReadDate,
        totalStoriesRead: state.totalStoriesRead,
        storyViewMode: state.storyViewMode,
        learningViewMode: state.learningViewMode,
        storyProgress: state.storyProgress,
        finishedStoryIds: state.finishedStoryIds,
        challengeCounts: state.challengeCounts,
        earnedAchievementIds: state.earnedAchievementIds,
        consentRecordedVersion: state.consentRecordedVersion,
        lastHomeVisitAt: state.lastHomeVisitAt,
        achievementUnlockedAt: state.achievementUnlockedAt,
        lastStoryCompletedAt: state.lastStoryCompletedAt,
        learningPlanProgress: state.learningPlanProgress,
        gameSaves: state.gameSaves,
        backgroundAnimationState: state.backgroundAnimationState,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          log.error('Failed to hydrate:', error);
        }
        if (state) {
          // Use proper action to update state - avoids race conditions
          state.setHasHydrated(true);
          log.debug('Store hydrated');
        }
      },
    }
  )
);

onSessionLapse(() => useAppStore.getState().markSessionLapsed());
