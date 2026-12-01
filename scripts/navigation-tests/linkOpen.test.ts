// ⌘-click and middle-click on a link (src/browser/linkOpen.ts, UI-100): the app side's check of the page's message
// and the page script against a small stand-in for the page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { linkOpenScript, parseLinkOpenMessage, LINK_OPEN_LIMIT } from '../../src/browser/linkOpen';

const N = 'abc123';

test('the message is taken only from this tab, for an http(s) address of a sensible length', () => {
  const msg = (o: Record<string, unknown>) => JSON.stringify({ __qutaiOpenLink: N, ...o });
  assert.deepEqual(parseLinkOpenMessage(msg({ url: 'https://example.com/a', front: false }), N), { url: 'https://example.com/a', front: false });
  assert.deepEqual(parseLinkOpenMessage(msg({ url: 'http://example.com/', front: true }), N), { url: 'http://example.com/', front: true });
  assert.equal(parseLinkOpenMessage(msg({ url: 'https://example.com/' }), 'other'), null);
  assert.equal(parseLinkOpenMessage(msg({ url: 'javascript:alert(1)' }), N), null);
  assert.equal(parseLinkOpenMessage(msg({ url: 'file:///etc/passwd' }), N), null);
  assert.equal(parseLinkOpenMessage(msg({ url: `https://example.com/${'x'.repeat(LINK_OPEN_LIMIT)}` }), N), null);
  assert.equal(parseLinkOpenMessage('{"__qutaiOpenLink": broken', N), null);
});

function page() {
  const opened: { url: string; front: boolean }[] = [];
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const window: Record<string, unknown> = {
    Reflect,
    ReactNativeWebView: { postMessage: (data: string) => { const m = parseLinkOpenMessage(data, N); if (m) opened.push(m); } },
    addEventListener: (type: string, fn: (e: unknown) => void) => { (listeners[type] ??= []).push(fn); },
  };
  vm.runInContext(linkOpenScript(N), vm.createContext({ window, JSON, Object, String }));
  const link = (href: string) => ({ tagName: 'SPAN', parentNode: { tagName: 'A', href, parentNode: null } });
  const click = (type: 'click' | 'auxclick', target: unknown, e: Record<string, unknown>) => {
    let prevented = false;
    const event = { isTrusted: true, button: 0, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, target, preventDefault: () => { prevented = true; }, stopPropagation: () => {}, ...e };
    for (const fn of listeners[type] ?? []) fn(event);
    return prevented;
  };
  return { opened, link, click };
}

test('⌘-click on a link hands it over and keeps the page from following it; Shift brings it to the front', () => {
  const p = page();
  assert.equal(p.click('click', p.link('https://example.com/a'), { metaKey: true }), true);
  assert.equal(p.click('click', p.link('https://example.com/b'), { metaKey: true, shiftKey: true }), true);
  assert.deepEqual(p.opened, [{ url: 'https://example.com/a', front: false }, { url: 'https://example.com/b', front: true }]);
});

test('the middle button does the same', () => {
  const p = page();
  assert.equal(p.click('auxclick', p.link('https://example.com/a'), { button: 1 }), true);
  assert.deepEqual(p.opened, [{ url: 'https://example.com/a', front: false }]);
});

test('a plain click, a click a script made, other addresses and clicks outside a link are left to the page', () => {
  const p = page();
  assert.equal(p.click('click', p.link('https://example.com/a'), {}), false);
  assert.equal(p.click('click', p.link('https://example.com/a'), { metaKey: true, isTrusted: false }), false);
  assert.equal(p.click('click', p.link('javascript:void(0)'), { metaKey: true }), false);
  assert.equal(p.click('click', { tagName: 'DIV', parentNode: null }, { metaKey: true }), false);
  assert.equal(p.click('click', p.link('https://example.com/a'), { metaKey: true, ctrlKey: true }), false);
  assert.deepEqual(p.opened, []);
});
