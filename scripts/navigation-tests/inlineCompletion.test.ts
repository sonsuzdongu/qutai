// Inline completion in the address bar (UI-91): src/browser/inlineCompletion.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  completionSelection,
  dropCompletion,
  fieldRoom,
  fieldState,
  inlineCompletion,
  offer,
  selectionChanged,
  shownText,
  textChanged,
  wantsOffer,
  type FieldState,
} from '../../src/browser/inlineCompletion';

const URLS = ['https://chatgpt.com/c/123', 'https://www.example.com/docs/Intro?x=1', 'http://chat.local/'];

test('the typed start of a host is completed to the host, and Return goes to the site', () => {
  assert.deepEqual(inlineCompletion('cha', URLS), { rest: 'tgpt.com', url: 'https://chatgpt.com/' });
  assert.deepEqual(inlineCompletion('ChA', URLS), { rest: 'tgpt.com', url: 'https://chatgpt.com/' });
  assert.deepEqual(inlineCompletion('chat.', URLS), { rest: 'local', url: 'http://chat.local/' });
});

test('the first address that matches wins, in the list order', () => {
  assert.equal(inlineCompletion('chat', ['http://chat.local/', 'https://chatgpt.com/'])?.rest, '.local');
});

test('"www." and the scheme may be typed or left out', () => {
  assert.deepEqual(inlineCompletion('exa', URLS), { rest: 'mple.com', url: 'https://www.example.com/' });
  assert.deepEqual(inlineCompletion('www.exa', URLS), { rest: 'mple.com', url: 'https://www.example.com/' });
  assert.deepEqual(inlineCompletion('https://exa', URLS), { rest: 'mple.com', url: 'https://www.example.com/' });
  assert.equal(inlineCompletion('http://exa', URLS), null);
  assert.equal(inlineCompletion('w', URLS), null);
  assert.equal(inlineCompletion('https://', URLS), null);
  assert.equal(inlineCompletion('h', ['https://chatgpt.com/']), null);
});

test('past the host the whole address is completed, as written', () => {
  assert.deepEqual(inlineCompletion('example.com/do', URLS), {
    rest: 'cs/Intro?x=1',
    url: 'https://www.example.com/docs/Intro?x=1',
  });
  assert.equal(inlineCompletion('example.com/DO', URLS), null);
  assert.equal(inlineCompletion('chatgpt.com/x', URLS), null);
});

test('a whole host needs nothing more; a very long tail is not filled in', () => {
  assert.equal(inlineCompletion('chatgpt.com', URLS), null);
  assert.equal(inlineCompletion('a.com/', [`https://a.com/${'x'.repeat(200)}`]), null);
});

test('never for a search or for text being composed: spaces and letters outside ASCII', () => {
  assert.equal(inlineCompletion('cha t', URLS), null);
  assert.equal(inlineCompletion('ちゃ', ['https://ちゃ.example/']), null);
  assert.equal(inlineCompletion('', URLS), null);
  assert.equal(inlineCompletion('zzz', URLS), null);
  assert.equal(inlineCompletion('cha', ['ftp://chatgpt.com/', 'about:blank']), null);
});

/** Types letters one at a time into a field whose cursor is at the end, the way the field reports them on iOS. */
function type(state: FieldState, letters: string, urls = URLS, room = Infinity): FieldState {
  let s = state;
  for (const letter of letters) {
    const typed = s.typed + letter;
    s = textChanged(s, typed, urls, room);
    if (wantsOffer(s, urls, room)) s = offer(s, typed, urls, room);
    s = selectionChanged(s, { start: typed.length, end: typed.length });
  }
  return s;
}

const empty = () => selectionChanged(fieldState(''), { start: 0, end: 0 });

test('typing completes, the completion is the selection, and typing on continues', () => {
  let s = type(empty(), 'cha');
  assert.equal(shownText(s), 'chatgpt.com');
  assert.equal(s.typed, 'cha');
  assert.deepEqual(completionSelection(s), { start: 3, end: 11 });
  s = type(s, 't');
  assert.equal(s.typed, 'chat');
  assert.equal(shownText(s), 'chatgpt.com');
  s = type(s, '.');
  assert.equal(shownText(s), 'chat.local');
  s = type(s, 'x');
  assert.equal(shownText(s), 'chat.x');
  assert.equal(s.completion, null);
});

test('editing starts with the whole address selected: the first letter typed over it completes', () => {
  let s = selectionChanged(fieldState('https://old.example/page'), { start: 0, end: 24 });
  s = textChanged(s, 'c', URLS);
  assert.equal(s.mayComplete, true);
  s = offer(s, 'c', URLS);
  assert.equal(shownText(s), 'chatgpt.com');
});

test('Backspace removes the completion, keeps the typed text and does not complete again', () => {
  let s = type(empty(), 'cha');
  s = textChanged(s, 'cha', URLS);
  s = selectionChanged(s, { start: 3, end: 3 });
  assert.equal(shownText(s), 'cha');
  assert.equal(wantsOffer(s, URLS), false);
  assert.equal(offer(s, 'cha', URLS), s);
  // Deleting a typed letter: still nothing.
  s = textChanged(s, 'ch', URLS);
  s = selectionChanged(s, { start: 2, end: 2 });
  assert.equal(wantsOffer(s, URLS), false);
  // The next typed letter completes again.
  s = type(s, 'a');
  assert.equal(shownText(s), 'chatgpt.com');
});

test('pasted text and edits in the middle are not completed', () => {
  let s = textChanged(empty(), 'cha', URLS);
  assert.equal(s.mayComplete, false);
  s = selectionChanged(fieldState('cht'), { start: 2, end: 2 });
  s = textChanged(s, 'chat', URLS);
  assert.equal(s.mayComplete, false);
  // A paste over a showing completion.
  s = textChanged(type(empty(), 'cha'), 'chatgp', URLS);
  assert.equal(s.completion, null);
  assert.equal(s.typed, 'chatgp');
  assert.equal(s.mayComplete, false);
});

test('the list answering later completes what was typed, unless the text or cursor moved on', () => {
  const typed = selectionChanged(textChanged(empty(), 'c', []), { start: 1, end: 1 });
  assert.equal(typed.completion, null);
  assert.equal(shownText(offer(typed, 'c', URLS)), 'chatgpt.com');
  assert.equal(offer(typed, 'ch', URLS), typed);
  const moved = selectionChanged(typed, { start: 0, end: 0 });
  assert.equal(offer(moved, 'c', URLS), moved);
});

test('the cursor report of the key press that was completed is not a cursor move', () => {
  let s = textChanged(empty(), 'c', URLS);
  s = offer(s, 'c', URLS);
  assert.equal(s.awaitingCursor, true);
  s = selectionChanged(s, { start: 1, end: 1 });
  assert.equal(shownText(s), 'chatgpt.com');
  assert.equal(s.typed, 'c');
  // The same report again is the user pressing ←.
  s = selectionChanged(s, { start: 1, end: 1 });
  assert.equal(s.typed, 'chatgpt.com');
});

test('moving the cursor or tapping accepts the completion as text', () => {
  const right = selectionChanged(type(empty(), 'cha'), { start: 11, end: 11 });
  assert.equal(right.typed, 'chatgpt.com');
  assert.equal(right.completion, null);
  assert.equal(wantsOffer(right, URLS), false);
  const tap = selectionChanged(type(empty(), 'cha'), { start: 5, end: 5 });
  assert.equal(tap.typed, 'chatgpt.com');
  // The field echoing the completion's own selection changes nothing.
  const same = selectionChanged(type(empty(), 'cha'), { start: 3, end: 11 });
  assert.equal(same.typed, 'cha');
});

test('Esc or an arrow key into the list drops the completion until the next letter', () => {
  let s = dropCompletion(type(empty(), 'cha'));
  assert.equal(shownText(s), 'cha');
  assert.equal(wantsOffer(s, URLS), false);
  s = type(s, 't');
  assert.equal(shownText(s), 'chatgpt.com');
});

// Android reports "cursor to the end of the selection" before the text change when a letter is typed over a selection.
test('Android order: a letter typed over the completion keeps completing', () => {
  let s = type(empty(), 'ex', ['https://example.com/']);
  assert.equal(shownText(s), 'example.com');
  s = selectionChanged(s, { start: 2, end: 11 });
  s = selectionChanged(s, { start: 11, end: 11 });
  s = textChanged(s, 'exa', ['https://example.com/']);
  assert.equal(s.typed, 'exa');
  assert.equal(shownText(s), 'example.com');
  s = selectionChanged(s, { start: 3, end: 3 });
  s = selectionChanged(s, { start: 3, end: 11 });
  assert.equal(s.typed, 'exa');
  assert.deepEqual(completionSelection(s), { start: 3, end: 11 });
});

test('Android order: Backspace over the completion, and the first letter over the whole address', () => {
  const urls = ['https://example.com/'];
  let s = selectionChanged(type(empty(), 'ex', urls), { start: 11, end: 11 });
  s = textChanged(s, 'ex', urls);
  assert.equal(shownText(s), 'ex');
  assert.equal(wantsOffer(s, urls), false);
  s = selectionChanged(fieldState('https://example.com/'), { start: 0, end: 20 });
  s = selectionChanged(s, { start: 20, end: 20 });
  s = textChanged(s, 'e', urls);
  assert.equal(s.mayComplete, true);
});

test('→ at the end of a completion, then more typing, is ordinary typing', () => {
  const urls = ['https://example.com/'];
  let s = selectionChanged(type(empty(), 'ex', urls), { start: 11, end: 11 });
  assert.equal(s.typed, 'example.com');
  s = textChanged(s, 'example.com/', urls);
  assert.equal(s.typed, 'example.com/');
  assert.equal(s.completion, null);
});

test('Android: the field reports "cursor at the end" while a completion is put in; the completion stays', () => {
  const urls = ['https://example.com/'];
  let s = selectionChanged(textChanged(empty(), 'e', urls), { start: 1, end: 1 });
  s = offer(s, 'e', urls);
  s = selectionChanged(s, { start: 11, end: 11 });
  s = selectionChanged(s, { start: 1, end: 11 });
  assert.equal(s.typed, 'e');
  assert.equal(shownText(s), 'example.com');
  assert.deepEqual(completionSelection(s), { start: 1, end: 11 });
  // And typing goes on from there.
  s = selectionChanged(s, { start: 11, end: 11 });
  s = textChanged(s, 'ex', urls);
  assert.equal(shownText(s), 'example.com');
  assert.equal(s.typed, 'ex');
});

test('an address that does not fit the field whole is not completed; a shorter one behind it is', () => {
  const urls = ['https://example.com/a/very/long/path/that/goes/on', 'https://example.com/a/b'];
  assert.equal(inlineCompletion('example.com/a/', urls)?.url, urls[0]);
  assert.equal(inlineCompletion('example.com/a/', urls, 20)?.url, urls[1]);
  assert.equal(inlineCompletion('example.com/a/', urls, 14), null);
  assert.equal(inlineCompletion('ex', ['https://example.com/'], 10), null);
  assert.equal(inlineCompletion('ex', ['https://example.com/'], 11)?.rest, 'ample.com');
  assert.equal(type(empty(), 'ex', ['https://example.com/'], 10).completion, null);
});

test('room in the field: characters at 0.6 of the font size; unlimited until measured', () => {
  assert.equal(fieldRoom(null, 17), Infinity);
  assert.equal(fieldRoom(306, 17), 30);
});
