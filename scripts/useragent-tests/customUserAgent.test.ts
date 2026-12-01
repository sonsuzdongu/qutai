// The user's own User-Agent for browser tabs (src/browser/customUserAgent.ts, DATA-35). Run: npm run test:useragent
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cleanUserAgent,
  customUserAgentToSave,
  MAX_USER_AGENT_CHARS,
  tabUserAgent,
  userAgentProblem,
} from '../../src/browser/customUserAgent.ts';
import { initForRequest } from '../../src/net/userAgentToken.ts';

const DEFAULT = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0';
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

test('what was typed becomes one line', () => {
  assert.equal(cleanUserAgent(`  ${FIREFOX}\n`), FIREFOX);
  assert.equal(cleanUserAgent('Mozilla/5.0\r\nX-Injected: 1'), 'Mozilla/5.0 X-Injected: 1');
  assert.equal(cleanUserAgent('a \t  b'), 'a b');
  assert.equal(cleanUserAgent(null), '');
});

test('only printable ASCII of a sane length can be a user agent; empty is fine (the default)', () => {
  assert.equal(userAgentProblem(FIREFOX), null);
  assert.equal(userAgentProblem(''), null);
  assert.equal(userAgentProblem('   '), null);
  assert.equal(userAgentProblem('Tarayıcı/1.0'), 'chars');
  assert.equal(userAgentProblem('Browser/1.0 🙂'), 'chars');
  assert.equal(userAgentProblem('Browser\u0000/1.0'), 'chars');
  assert.equal(userAgentProblem('x'.repeat(MAX_USER_AGENT_CHARS)), null);
  assert.equal(userAgentProblem('x'.repeat(MAX_USER_AGENT_CHARS + 1)), 'long');
});

test('empty, unusable or the default itself is kept as "the default"', () => {
  assert.equal(customUserAgentToSave(FIREFOX, DEFAULT), FIREFOX);
  assert.equal(customUserAgentToSave(`  ${FIREFOX}  `, DEFAULT), FIREFOX);
  assert.equal(customUserAgentToSave('', DEFAULT), '');
  assert.equal(customUserAgentToSave('Tarayıcı/1.0', DEFAULT), '');
  assert.equal(customUserAgentToSave('x'.repeat(MAX_USER_AGENT_CHARS + 1), DEFAULT), '');
  // Saving the default unchanged must not freeze it at today's version.
  assert.equal(customUserAgentToSave(` ${DEFAULT} `, DEFAULT), '');
  assert.equal(customUserAgentToSave(DEFAULT, undefined), DEFAULT);
});

test('a tab sends the user’s own user agent, except in desktop-site mode', () => {
  const base = { desktopUserAgent: DESKTOP, platformDefault: DEFAULT };
  assert.equal(tabUserAgent({ ...base, desktop: false, custom: '' }), DEFAULT);
  assert.equal(tabUserAgent({ ...base, desktop: false, custom: FIREFOX }), FIREFOX);
  assert.equal(tabUserAgent({ ...base, desktop: true, custom: FIREFOX }), DESKTOP);
  // iOS has no string of its own to give: the web view keeps its own.
  assert.equal(tabUserAgent({ ...base, platformDefault: undefined, desktop: false, custom: '' }), undefined);
  // A stored value that could not be a header (an older build, a restored file) is never sent.
  assert.equal(tabUserAgent({ ...base, desktop: false, custom: 'Tarayıcı/1.0' }), DEFAULT);
});

test("requests to Qutai's server never carry the user's own user agent", () => {
  // The one decision every fetch goes through takes the app's string as its only user agent; the setting is not an input.
  const init = initForRequest('https://api.example.com/config', undefined, 'https://api.example.com', 'Qutai/0.1.40 (iOS) qutai.140');
  assert.deepEqual(init, { headers: { 'User-Agent': 'Qutai/0.1.40 (iOS) qutai.140' } });
});
