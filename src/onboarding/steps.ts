import type { Settings } from '../storage/settings';

/**
 * Which steps first-run setup shows, and the protection step's single choice (docs/design/31-onboarding.md,
 * `INTRO-35`, `INTRO-37`). Pure, so it is tested without the screen (scripts/intro-tests/setupSteps.test.ts).
 */

export type Step = 'language' | 'welcome' | 'legal' | 'ai' | 'permissions' | 'profile' | 'background' | 'protection';

export const ALL_STEPS: Step[] = [
  'language',
  'welcome',
  'legal',
  'ai',
  'permissions',
  'profile',
  'background',
  'protection',
];

/**
 * The steps that only serve the assistant: shown only when an AI was set up in the AI step (signed in for Qutai
 * Credits, or an own provider key). Without one they are left out; the phone's permissions are then asked at first
 * use, the introduction is on the Memory screen and the background switch in Settings.
 */
export const ASSISTANT_STEPS: Step[] = ['permissions', 'profile', 'background'];

/**
 * Assistant steps that are left out of setup even when an AI was set up (asked at first use instead). Empty today;
 * whether 'permissions' and 'background' move here is the owner's open question of 30 Nov 2026.
 */
export const ASKED_AT_FIRST_USE: Step[] = [];

export type SetupFacts = {
  /** Only the privacy policy and terms changed: that step alone. */
  legalOnly?: boolean;
  /** An AI was set up in the AI step. False until that step is left, so the list can only change after it. */
  aiSetUp: boolean;
  /** Memory is on (the get-to-know-you step only fills memory). */
  memoryEnabled: boolean;
  /** This build can keep tasks working in the background (Android). */
  backgroundTasks: boolean;
  /** The language can be chosen in setup. */
  languageChoice: boolean;
};

/**
 * The steps, in order. Everything that depends on `aiSetUp` comes after the AI step, so the index of a step up to
 * and including 'ai' never changes when the answer does (the step dots and Back stay right).
 */
export function setupSteps(facts: SetupFacts): Step[] {
  if (facts.legalOnly) return ['legal'];
  return ALL_STEPS.filter((step) => {
    if (step === 'language') return facts.languageChoice;
    if (ASSISTANT_STEPS.includes(step)) {
      if (!facts.aiSetUp || ASKED_AT_FIRST_USE.includes(step)) return false;
      if (step === 'profile') return facts.memoryEnabled;
      if (step === 'background') return facts.backgroundTasks;
    }
    return true;
  });
}

/** What the protection step's one switch turns on and off together. */
type Protection = Pick<Settings, 'blockAds' | 'hideCookieBanners' | 'blockVideoAds' | 'blockThirdPartyCookies'>;

/**
 * The switches the one choice covers: ads and trackers, cookie banners, video ads, and on Android third-party cookies
 * (`BLK-32`: WebKit always blocks those, so iOS has no such switch). HTTPS-only is not one of them: it is about the
 * connection, not about ads, and stays as it is (off unless turned on in Settings).
 */
export function protectionKeys(android: boolean): (keyof Protection)[] {
  return ['blockAds', 'hideCookieBanners', 'blockVideoAds', ...(android ? (['blockThirdPartyCookies'] as const) : [])];
}

/** On while every switch of the group is on. */
export function protectionOn(settings: Protection, android: boolean): boolean {
  return protectionKeys(android).every((key) => settings[key]);
}

/** The whole group on or off. */
export function setProtection(on: boolean, android: boolean): Partial<Protection> {
  return Object.fromEntries(protectionKeys(android).map((key) => [key, on]));
}
