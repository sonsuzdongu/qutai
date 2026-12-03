// Which steps first-run setup shows (src/onboarding/steps.ts, INTRO-35, INTRO-38), the one blocking switch (INTRO-37)
// and the defaults setup no longer asks about. Server-free.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_STEPS,
  protectionOn,
  SETUP_BLUR_FLOOR,
  setProtection,
  setupBlurIntensity,
  setupSteps,
  type SetupFacts,
} from '../../src/onboarding/steps.ts';
import { DEFAULT_SETTINGS } from '../../src/storage/settings.ts';

const AI: SetupFacts = { aiSetUp: true, memoryEnabled: true, known: false, languageChoice: true };
const NO_AI: SetupFacts = { ...AI, aiSetUp: false };

test('an AI was set up: language, welcome (with the acceptance, INTRO-40), AI, "What Qutai may use", get-to-know-you (the same on Android and iOS)', () => {
  assert.deepEqual(setupSteps(AI), ALL_STEPS);
  assert.deepEqual(ALL_STEPS, ['language', 'welcome', 'ai', 'permissions', 'profile']);
  // No background step, no protection step of its own (owner, 30 Nov 2026).
  assert.ok(!(ALL_STEPS as string[]).includes('background') && !(ALL_STEPS as string[]).includes('protection'));
});

test('no AI set up: setup ends at the AI step, with no "What Qutai may use" and no get-to-know-you step (INTRO-42)', () => {
  assert.deepEqual(setupSteps(NO_AI), ['language', 'welcome', 'ai']);
  assert.deepEqual(setupSteps({ ...NO_AI, languageChoice: false }), ['welcome', 'ai']);
});

test('the get-to-know-you step needs memory on and nothing known about the user yet', () => {
  const short = ['language', 'welcome', 'ai', 'permissions'];
  assert.deepEqual(setupSteps({ ...AI, memoryEnabled: false }), short);
  assert.deepEqual(setupSteps({ ...AI, known: true }), short);
  assert.deepEqual(setupSteps({ ...NO_AI, memoryEnabled: false, known: true }), ['language', 'welcome', 'ai']);
});

test('the steps up to the AI step keep their place whatever is answered there (dots and Back)', () => {
  for (const base of [AI, { ...AI, languageChoice: false }, { ...AI, memoryEnabled: false }]) {
    const withAi = setupSteps({ ...base, aiSetUp: true });
    const without = setupSteps({ ...base, aiSetUp: false });
    const at = withAi.indexOf('ai');
    assert.equal(without.indexOf('ai'), at);
    assert.deepEqual(without.slice(0, at + 1), withAi.slice(0, at + 1));
    // With an AI the permissions and the blocking choice come right after; without one the AI step is the last.
    assert.equal(withAi[at + 1], 'permissions');
    assert.equal(without.at(-1), 'ai');
  }
});

test('no language choice: the step is left out; a legal update asks for the legal step alone', () => {
  assert.equal(setupSteps({ ...AI, languageChoice: false })[0], 'welcome');
  assert.deepEqual(setupSteps({ ...AI, legalOnly: true }), ['legal']);
  // First-run setup has no legal step of its own: the welcome screen holds the links and the checkbox.
  assert.ok(!setupSteps(AI).includes('legal') && !setupSteps(NO_AI).includes('legal'));
});

test('defaults setup no longer asks about: Google as the search engine, tasks keep working in the background', () => {
  assert.equal(DEFAULT_SETTINGS.searchEngine, 'google');
  assert.equal(DEFAULT_SETTINGS.backgroundTasks, true);
});

test('protection: on by default, and the one switch sets the whole group', () => {
  assert.equal(protectionOn(DEFAULT_SETTINGS, true), true);
  assert.equal(protectionOn(DEFAULT_SETTINGS, false), true);
  assert.deepEqual(setProtection(false, true), {
    blockAds: false,
    hideCookieBanners: false,
    blockVideoAds: false,
    blockThirdPartyCookies: false,
  });
  // iOS has no third-party cookie switch (WebKit always blocks them): it is left as it is.
  assert.deepEqual(setProtection(false, false), { blockAds: false, hideCookieBanners: false, blockVideoAds: false });
  const off = { ...DEFAULT_SETTINGS, ...setProtection(false, true) };
  assert.equal(protectionOn(off, true), false);
  assert.deepEqual({ ...off, ...setProtection(true, true) }, DEFAULT_SETTINGS);
});

test('protection: HTTPS-only is not part of the group and keeps its default', () => {
  assert.equal(DEFAULT_SETTINGS.httpsOnly, false);
  assert.ok(!('httpsOnly' in setProtection(true, true)));
  // One switch of the group turned off in Settings shows the choice as off.
  assert.equal(protectionOn({ ...DEFAULT_SETTINGS, blockVideoAds: false }, false), false);
  assert.equal(protectionOn({ ...DEFAULT_SETTINGS, blockThirdPartyCookies: false }, false), true);
  assert.equal(protectionOn({ ...DEFAULT_SETTINGS, blockThirdPartyCookies: false }, true), false);
});

test('after a restore that ended setup early, "What Qutai may use" comes alone (INTRO-43)', () => {
  assert.deepEqual(setupSteps({ ...AI, permissionsOnly: true }), ['permissions']);
  assert.deepEqual(setupSteps({ ...NO_AI, permissionsOnly: true }), ['permissions']);
  // A changed privacy policy is asked first; the permissions come at the next start.
  assert.deepEqual(setupSteps({ ...AI, legalOnly: true, permissionsOnly: true }), ['legal']);
});

test('the pending permissions step is the phone\'s own: never in a backup, off by default', async () => {
  const { BACKUP_POLICY } = await import('../../src/backup/backup.ts');
  assert.equal(BACKUP_POLICY.permissionsPending, 'phone');
  assert.equal(DEFAULT_SETTINGS.permissionsPending, false);
});

test('the blur over setup is never given a strength of 0, which crashes Android 12 to 14 (INTRO-44)', () => {
  assert.ok(SETUP_BLUR_FLOOR > 0);
  // Where the animation rests, and whatever else it could hand over.
  for (const value of [0, -0, -3, 0.0001, SETUP_BLUR_FLOOR, Number.NaN, Number.NEGATIVE_INFINITY]) {
    assert.equal(setupBlurIntensity(value), SETUP_BLUR_FLOOR);
  }
  // Above the floor the animation's value is used as it is.
  assert.equal(setupBlurIntensity(12), 12);
  assert.equal(setupBlurIntensity(45), 45);
});
