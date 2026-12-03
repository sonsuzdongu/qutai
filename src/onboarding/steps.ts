import type { Settings } from '../storage/settings';

/**
 * Which steps first-run setup shows, and the protection step's single choice (docs/design/31-onboarding.md,
 * `INTRO-35`, `INTRO-37`, `INTRO-38`). Pure, so it is tested without the screen (scripts/intro-tests/setupSteps.test.ts).
 */

export type Step = 'language' | 'welcome' | 'legal' | 'ai' | 'permissions' | 'profile';

/** First-run setup's steps. 'legal' is not one of them: the welcome screen holds the acceptance (`INTRO-40`). */
export const ALL_STEPS: Step[] = ['language', 'welcome', 'ai', 'permissions', 'profile'];

export type SetupFacts = {
  /** Only the privacy policy and terms changed: that step alone. */
  legalOnly?: boolean;
  /** Setup ended with a restore before the permissions (INTRO-43): that step alone. */
  permissionsOnly?: boolean;
  /** An AI was set up in the AI step. False until that step is left, so the list can only change after it. */
  aiSetUp: boolean;
  /** Memory is on (the get-to-know-you step only fills memory). */
  memoryEnabled: boolean;
  /** Something is already known about the user (a saved memory): the get-to-know-you step is not shown again. */
  known: boolean;
  /** The language can be chosen in setup. */
  languageChoice: boolean;
};

/**
 * The steps, in order (owner, 30 Nov and 1 Dec 2026). "What Qutai may use" ('permissions') is shown only with an AI set
 * up (`INTRO-42`): the phone's permissions (the notification row says that tasks keep working in the background) and
 * the one blocking choice. Without an AI setup ends at the AI step, and blocking keeps its default (on). There is no
 * separate protection step, no background step and no search engine choice. The get-to-know-you step comes only with an AI set up, memory
 * on and nothing known about the user yet.
 *
 * Everything that depends on `aiSetUp` comes after the AI step, so the index of a step up to and including 'ai' never
 * changes when the answer does (the step dots and Back stay right).
 */
export function setupSteps(facts: SetupFacts): Step[] {
  // A later change of the privacy policy or terms: the legal screen alone, with its summary.
  if (facts.legalOnly) return ['legal'];
  // After a restore that ended setup early: "What Qutai may use" alone (INTRO-43).
  if (facts.permissionsOnly) return ['permissions'];
  return ALL_STEPS.filter((step) => {
    if (step === 'language') return facts.languageChoice;
    if (step === 'permissions') return facts.aiSetUp;
    if (step === 'profile') return facts.aiSetUp && facts.memoryEnabled && !facts.known;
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

/**
 * The lowest blur strength the layer over setup is ever given (`INTRO-44`). Never 0: on Android 12, 13 and 14 the
 * system cannot build a blur of radius 0 ("nativePtr is null"), and expo-blur hands the strength to it unchecked when
 * it connects the layer to what it blurs, which crashes the app at the next frame. At this strength the layer is
 * fully transparent (its opacity follows the animation, not this floor), so nothing shows.
 */
export const SETUP_BLUR_FLOOR = 1;

/** The blur strength for an animation value: the value, but never under the floor (also for a value that is not a number). */
export function setupBlurIntensity(value: number): number {
  'worklet';
  return value > SETUP_BLUR_FLOOR ? value : SETUP_BLUR_FLOOR;
}
