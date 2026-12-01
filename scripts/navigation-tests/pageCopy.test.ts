// A page's "copy" on a Mac (src/browser/pageCopy.ts, DATA-39): the app side's check of the page's message, and the
// page script against a small stand-in for the page (what it passes on, and that it needs real input first).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { COPY_INPUT_WINDOW_MS, COPY_LIMIT, pageCopyScript, parseCopyMessage } from '../../src/browser/pageCopy';

const N = 'abc123';

test('the message is taken only from this tab, with text of a sensible size', () => {
  assert.equal(parseCopyMessage(JSON.stringify({ __qutaiCopy: N, text: 'hello' }), N), 'hello');
  assert.equal(parseCopyMessage(JSON.stringify({ __qutaiCopy: 'other', text: 'hello' }), N), null);
  assert.equal(parseCopyMessage(JSON.stringify({ __qutaiCopy: N, text: '' }), N), null);
  assert.equal(parseCopyMessage(JSON.stringify({ __qutaiCopy: N, text: 5 }), N), null);
  assert.equal(parseCopyMessage(JSON.stringify({ __qutaiCopy: N, text: 'x'.repeat(COPY_LIMIT + 1) }), N), null);
  assert.equal(parseCopyMessage('{"__qutaiCopy": broken', N), null);
  assert.equal(parseCopyMessage('{"other":1}', N), null);
});

/** A stand-in for the page: a clipboard, execCommand, a selection, events fired by hand and a clock. */
function page(opts: { execWorks?: boolean; selection?: string } = {}) {
  const sent: string[] = [];
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  let now = 100000;
  class Clipboard {
    writeText(_text: string) { return Promise.resolve(); }
    write(_items: unknown[]) { return Promise.resolve(); }
  }
  class Document {
    activeElement: unknown = null;
    execCommand(_cmd: string) { return opts.execWorks ?? true; }
  }
  const window: Record<string, unknown> = {
    Reflect,
    Clipboard,
    Document,
    ReactNativeWebView: { postMessage: (data: string) => { const t = parseCopyMessage(data, N); if (t !== null) sent.push(t); } },
    addEventListener: (type: string, fn: (e: unknown) => void) => { (listeners[type] ??= []).push(fn); },
    getSelection: () => ({ toString: () => opts.selection ?? '' }),
  };
  const document = new Document();
  const context = vm.createContext({ window, document, JSON, Date: { now: () => now }, Object, String });
  vm.runInContext(pageCopyScript(N), context);
  const fire = (type: string, event: Record<string, unknown>) => { for (const fn of listeners[type] ?? []) fn(event); };
  return {
    sent,
    clipboard: new Clipboard(),
    document,
    click: () => fire('click', { isTrusted: true }),
    fakeClick: () => fire('click', { isTrusted: false }),
    copyEvent: (text: string) => fire('copy', { clipboardData: { getData: () => text } }),
    pass: (ms: number) => { now += ms; },
  };
}

test('writeText right after a real click is passed on, and the page still gets its own answer', async () => {
  const p = page();
  p.click();
  await p.clipboard.writeText('copied text');
  assert.deepEqual(p.sent, ['copied text']);
});

test('without real input, or long after it, nothing is passed on', () => {
  const p = page();
  void p.clipboard.writeText('silent');
  p.fakeClick();
  void p.clipboard.writeText('scripted');
  assert.deepEqual(p.sent, []);
  p.click();
  p.pass(COPY_INPUT_WINDOW_MS + 1);
  void p.clipboard.writeText('late');
  assert.deepEqual(p.sent, []);
});

test('write() passes on its plain-text part', async () => {
  const p = page();
  p.click();
  const item = { types: ['text/html', 'text/plain'], getType: () => Promise.resolve({ text: () => Promise.resolve('plain part') }) };
  await p.clipboard.write([item]);
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(p.sent, ['plain part']);
});

test('a copy event passes on the text the page put on it, else the selection; the same text is not sent twice at once', () => {
  const p = page({ selection: 'selected words' });
  p.click();
  p.copyEvent('from the page');
  p.copyEvent('from the page');
  p.pass(600);
  p.copyEvent('');
  assert.deepEqual(p.sent, ['from the page', 'selected words']);
});

test('execCommand("copy") that the web view refuses still copies the selection, and says it worked', () => {
  const p = page({ execWorks: false, selection: 'code sample' });
  p.click();
  assert.equal(p.document.execCommand('copy'), true);
  assert.deepEqual(p.sent, ['code sample']);
  assert.equal(p.document.execCommand('bold'), false, 'other commands are untouched');
  const quiet = page({ execWorks: false, selection: 'code sample' });
  assert.equal(quiet.document.execCommand('copy'), false, 'not without real input');
  assert.deepEqual(quiet.sent, []);
});
