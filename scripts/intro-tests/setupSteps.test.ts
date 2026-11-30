// Which steps first-run setup shows (src/onboarding/steps.ts, INTRO-35) and the protection step's one switch
// (INTRO-37). Server-free.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_STEPS, ASSISTANT_STEPS, protectionOn, setProtection, setupSteps, type SetupFacts } from '../../src/onboarding/steps.ts';
import { DEFAULT_SETTINGS } from '../../src/storage/settings.ts';

const IOS: SetupFacts = { aiSetUp: true, memoryEnabled: true, backgroundTasks: false, languageChoice: true };
const ANDROID: SetupFacts = { ...IOS, backgroundTasks: true };

test('an AI was set up: every step, the background step only where the build has it (Android)', () => {
  assert.deepEqual(setupSteps(ANDROID), ALL_STEPS);
  assert.deepEqual(setupSteps(IOS), ['language', 'welcome', 'legal', 'ai', 'permissions', 'profile', 'protection']);
});

test('no AI set up: the steps that only serve the assistant are left out, on both platforms', () => {
  const short = ['language', 'welcome', 'legal', 'ai', 'protection'];
  assert.deepEqual(setupSteps({ ...IOS, aiSetUp: false }), short);
  assert.deepEqual(setupSteps({ ...ANDROID, aiSetUp: false }), short);
  assert.deepEqual(ASSISTANT_STEPS, ['permissions', 'profile', 'background']);
});

test('memory off: no get-to-know-you step, with or without an AI', () => {
  assert.deepEqual(setupSteps({ ...ANDROID, memoryEnabled: false }), ['language', 'welcome', 'legal', 'ai', 'permissions', 'background', 'protection']);
  assert.ok(!setupSteps({ ...IOS, memoryEnabled: false, aiSetUp: false }).includes('profile'));
});

test('the steps up to the AI step keep their place whatever is answered there (dots and Back)', () => {
  for (const base of [IOS, ANDROID, { ...IOS, languageChoice: false }]) {
    const withAi = setupSteps({ ...base, aiSetUp: true });
    const without = setupSteps({ ...base, aiSetUp: false });
    const at = withAi.indexOf('ai');
    assert.equal(without.indexOf('ai'), at);
    assert.deepEqual(without.slice(0, at + 1), withAi.slice(0, at + 1));
    // Protection is the last step for everyone.
    assert.equal(withAi.at(-1), 'protection');
    assert.equal(without.at(-1), 'protection');
  }
});

test('no language choice: the step is left out; a legal update asks for the legal step alone', () => {
  assert.equal(setupSteps({ ...IOS, languageChoice: false })[0], 'welcome');
  assert.deepEqual(setupSteps({ ...ANDROID, legalOnly: true }), ['legal']);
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
