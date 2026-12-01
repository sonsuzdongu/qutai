/**
 * A page's "copy" on a Mac (the iOS build on Apple Silicon): `DATA-39` in docs/design/03-data-on-the-phone.md.
 *
 * There the web view says a copy worked but nothing reaches the Mac's clipboard (measured on the owner's Mac, 1 Dec
 * 2026: `navigator.clipboard.writeText` resolved and the clipboard stayed empty), so a site's "Copy" button did
 * nothing. This script, in every frame at document start, hands the text the page copies to the app, which puts it on
 * the clipboard itself:
 *
 * - `navigator.clipboard.writeText(text)` and `navigator.clipboard.write(items)` (the plain-text part);
 * - the `copy` and `cut` events (a site's button through `document.execCommand`, or the keyboard): the text the page
 *   put on the event, else the selected text; and `execCommand('copy')` itself when the web view refuses it.
 *
 * Only right after the user did something on the page (a click, a touch or a key in the last few seconds, seen by this
 * script as real input), so a page cannot fill the clipboard by itself; the app also takes it only from the tab on
 * screen. The page's own call goes on as before and gets its own answer. Text only, at most COPY_LIMIT characters.
 *
 * Plain ES5 in a string, like the page script. The message carries the tab's nonce, which only this script knows.
 */

/** Longest text passed on to the clipboard. */
export const COPY_LIMIT = 500000;
/** How long after real input on the page a copy is still the user's (WebKit's own activation lasts about this long). */
export const COPY_INPUT_WINDOW_MS = 5000;

export function pageCopyScript(nonce: string): string {
  return String.raw`(function () {
  var MARK = '__qutaiCopyInstalled';
  if (window[MARK]) return;
  try { Object.defineProperty(window, MARK, { value: true }); } catch (e) { return; }
  // Called directly, never through Function.prototype.call / .apply: a page can replace those and read what passes
  // through them (the nonce in a message to the app), or make a call do nothing.
  var apply = window.Reflect && window.Reflect.apply;
  if (typeof apply !== 'function') return;
  var NONCE = ${JSON.stringify(nonce)};
  var LIMIT = ${COPY_LIMIT};
  var WINDOW = ${COPY_INPUT_WINDOW_MS};
  var bridge = window.ReactNativeWebView;
  var post = bridge && bridge.postMessage;
  if (!post) return;
  var stringify = JSON.stringify;
  var now = Date.now;
  var inputAt = 0;
  function onInput(e) { if (e && e.isTrusted) inputAt = now(); }
  ['pointerdown', 'mousedown', 'touchend', 'keydown', 'click'].forEach(function (type) {
    window.addEventListener(type, onInput, { capture: true, passive: true });
  });
  var lastSent = '', lastAt = 0;
  function send(text) {
    if (typeof text !== 'string' || !text || text.length > LIMIT) return;
    var t = now();
    if (t - inputAt > WINDOW) return;
    // One copy often arrives twice (the call and its copy event): sent once.
    if (text === lastSent && t - lastAt < 500) return;
    lastSent = text; lastAt = t;
    try { apply(post, bridge, [stringify({ __qutaiCopy: NONCE, text: text })]); } catch (e) {}
  }
  function selected() {
    try {
      var el = document.activeElement;
      if (el && typeof el.value === 'string' && typeof el.selectionStart === 'number' && el.selectionEnd > el.selectionStart) {
        return el.value.slice(el.selectionStart, el.selectionEnd);
      }
      var s = window.getSelection && window.getSelection();
      return s ? String(s) : '';
    } catch (e) { return ''; }
  }
  try {
    var C = window.Clipboard && window.Clipboard.prototype;
    if (C && typeof C.writeText === 'function') {
      var writeText = C.writeText;
      Object.defineProperty(C, 'writeText', { writable: true, configurable: true, value: function (text) {
        try { send(String(text)); } catch (e) {}
        return apply(writeText, this, arguments);
      } });
    }
    if (C && typeof C.write === 'function') {
      var write = C.write;
      Object.defineProperty(C, 'write', { writable: true, configurable: true, value: function (items) {
        try {
          var item = items && items[0];
          if (item && item.types && item.types.indexOf('text/plain') >= 0) {
            item.getType('text/plain').then(function (blob) { return blob.text(); }).then(send, function () {});
          }
        } catch (e) {}
        return apply(write, this, arguments);
      } });
    }
  } catch (e) {}
  function onCopy(e) {
    var text = '';
    try { text = e.clipboardData ? e.clipboardData.getData('text/plain') : ''; } catch (err) {}
    send(text || selected());
  }
  // After the page's own handlers, which may put their own text on the event.
  window.addEventListener('copy', onCopy, false);
  window.addEventListener('cut', onCopy, false);
  try {
    var D = window.Document && window.Document.prototype;
    var exec = D && D.execCommand;
    if (typeof exec === 'function') {
      Object.defineProperty(D, 'execCommand', { writable: true, configurable: true, value: function (cmd) {
        var name = String(cmd).toLowerCase();
        var text = name === 'copy' || name === 'cut' ? selected() : '';
        var ok = apply(exec, this, arguments);
        // Refused by the web view (no copy event came): the selected text is still what the page asked to copy.
        if (!ok && name === 'copy' && text) { send(text); return now() - inputAt <= WINDOW; }
        return ok;
      } });
    }
  } catch (e) {}
})();
`;
}

/** The text a page copied, if `data` is that message from this tab's script; null otherwise. */
export function parseCopyMessage(data: string, nonce: string): string | null {
  if (!data.startsWith('{"__qutaiCopy"')) return null;
  let msg: unknown;
  try {
    msg = JSON.parse(data);
  } catch {
    return null;
  }
  if (!msg || typeof msg !== 'object') return null;
  const m = msg as Record<string, unknown>;
  if (m.__qutaiCopy !== nonce || typeof m.text !== 'string' || !m.text || m.text.length > COPY_LIMIT) return null;
  return m.text;
}
