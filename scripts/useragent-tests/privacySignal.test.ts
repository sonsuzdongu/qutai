// Global Privacy Control (src/browser/privacySignal.ts, DATA-36) and the per-site JavaScript switch's native side
// (WPERM-22, patches/react-native-webview). Run: npm run test:useragent
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { GPC_SCRIPT, privacySignalScript } from '../../src/browser/privacySignal.ts';

function page() {
  class Navigator {}
  const navigator = new Navigator() as { globalPrivacyControl?: unknown };
  const window = { Navigator, navigator };
  vm.runInNewContext(GPC_SCRIPT, { window, navigator });
  return { Navigator, navigator, run: () => vm.runInNewContext(GPC_SCRIPT, { window, navigator }) };
}

test('with the setting on, a page reads navigator.globalPrivacyControl as true', () => {
  const { Navigator, navigator, run } = page();
  assert.equal(navigator.globalPrivacyControl, true);
  // On the prototype, as a browser's own property is, and installing twice changes nothing.
  assert.ok(Object.getOwnPropertyDescriptor(Navigator.prototype, 'globalPrivacyControl')?.get);
  assert.equal(Object.prototype.hasOwnProperty.call(navigator, 'globalPrivacyControl'), false);
  run();
  assert.equal(navigator.globalPrivacyControl, true);
});

test('a page that cannot take the property is left alone, without an error', () => {
  const navigator = Object.freeze({});
  assert.doesNotThrow(() => vm.runInNewContext(GPC_SCRIPT, { window: { navigator }, navigator }));
  assert.doesNotThrow(() =>
    vm.runInNewContext(GPC_SCRIPT, { window: { Navigator: { prototype: Object.freeze({}) }, navigator }, navigator }),
  );
});

test('with the setting off, nothing is added to pages', () => {
  assert.equal(privacySignalScript(false), '');
  assert.equal(privacySignalScript(true), GPC_SCRIPT);
});

test('no Sec-GPC header is promised: the app sets none', () => {
  const view = readFileSync(new URL('../../src/components/BrowserView.tsx', import.meta.url), 'utf8');
  assert.ok(!/sec-gpc/i.test(view));
});

test('the web view patch carries the JavaScript-off sites on both platforms', () => {
  const patch = readFileSync(new URL('../../patches/react-native-webview+14.0.1.patch', import.meta.url), 'utf8');
  // Android: the WebView's switch is set for the top-level page as a navigation starts.
  assert.match(patch, /\+\s+public void applyJavaScriptFor\(@Nullable String url\)/);
  assert.match(patch, /\+\s+reactWebView\.applyJavaScriptFor\(url\);/);
  assert.match(patch, /\+\s+@ReactProp\(name = "javaScriptOffSites"\)/);
  // iOS: decided per main-frame navigation.
  assert.match(patch, /\+\s+preferences\.allowsContentJavaScript = !\[self isJavaScriptOffForHost:/);
  // The prop is in the native component's spec, or neither platform would receive it.
  assert.match(patch, /\+\s+javaScriptOffSites\?: string;/);
  const view = readFileSync(new URL('../../src/components/BrowserView.tsx', import.meta.url), 'utf8');
  assert.match(view, /javaScriptOffSites=\{javaScriptOffProp\}/);
});
