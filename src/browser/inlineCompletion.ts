/**
 * Inline completion in the address bar (UI-91 in docs/design/27-interface.md), as in a desktop browser: while the
 * user types, the rest of the first history or bookmark address that starts with the typed text is filled in after
 * the cursor as a selection, so typing on replaces it and Return goes to the completed address.
 * Pure: tested with node:test (scripts/navigation-tests/inlineCompletion.test.ts).
 *
 * Two parts: `inlineCompletion` is the rule (what completes what), and the `FieldState` functions follow the field's
 * edits and selection so that only typing at the end completes: never deleting, pasting or editing in the middle.
 */

/** What is added after the typed text (shown selected), and where Return goes. */
export type Completion = { rest: string; url: string };

/** A longer tail than this is not filled in (an address with a long query would fill the field with noise). */
const MAX_REST = 120;

/**
 * The completion for `typed` from `urls` (history and bookmark addresses, best first): the first one whose host, or
 * whose address, starts with what was typed. Inside the host only the host is completed and Return goes to the site's
 * front page; once the typed text goes past the host ("site.com/pa"), the whole address is. "https://" and "www." may
 * be typed or left out. Nothing for text with a space or a letter outside ASCII (a search, or text being composed),
 * and never from search suggestions (they are not in `urls`).
 * `room`: how many characters the field shows at once. An address that would not fit whole is not completed: the
 * field would scroll to the end of the selection and what the user is typing would leave the view.
 */
export function inlineCompletion(typed: string, urls: string[], room = Infinity): Completion | null {
  if (!/^[\x21-\x7e]+$/.test(typed)) return null;
  const typedScheme = /^(https?):\/\//i.exec(typed);
  const body = typedScheme ? typed.slice(typedScheme[0].length) : typed;
  if (body === '') return null;
  const lower = body.toLowerCase();
  for (const url of urls) {
    const m = /^(https?):\/\/([^/?#@\s]+)([/?#]\S*)?$/i.exec(url);
    if (!m) continue;
    const [, scheme, host] = m;
    if (typedScheme && typedScheme[1].toLowerCase() !== scheme.toLowerCase()) continue;
    const path = m[3] ?? '/';
    const bare = host.replace(/^www\./i, '');
    // "www." is only matched once it has been typed: a "w" alone never completes to "www.…".
    const shownHost = bare !== host && lower.startsWith('www.') ? host : bare;
    const lowerHost = shownHost.toLowerCase();
    if (lowerHost.startsWith(lower)) {
      const rest = lowerHost.slice(lower.length);
      // The whole host is typed already: nothing to add, and no later address may take over.
      if (rest === '') return null;
      if (typed.length + rest.length > room) continue;
      return { rest, url: `${scheme.toLowerCase()}://${host.toLowerCase()}/` };
    }
    if (lower.startsWith(lowerHost) && /^[/?#]/.test(body.slice(shownHost.length))) {
      // Past the host the address is matched as written (paths tell capitals apart).
      const tail = body.slice(shownHost.length);
      const fits = typed.length + path.length - tail.length <= room;
      if (fits && path.startsWith(tail) && path.length > tail.length && path.length - tail.length <= MAX_REST) {
        return { rest: path.slice(tail.length), url };
      }
    }
  }
  return null;
}

/**
 * How many characters a field `width` wide shows at once at `fontSize` (already scaled): 0.6 of the size for each,
 * on the wide side for the letters of an address, so a completion that is let through does fit. Infinity until the
 * field is measured.
 */
export function fieldRoom(width: number | null, fontSize: number): number {
  if (width === null || width <= 0 || fontSize <= 0) return Infinity;
  return Math.floor(width / (fontSize * 0.6));
}

export type Selection = { start: number; end: number };

/** The field as the completion sees it. The field shows `shownText(state)`. */
export type FieldState = {
  /** What the user typed: what the suggestion list looks up. */
  typed: string;
  completion: Completion | null;
  /** The last edit was a letter typed at the end: completing is allowed. Off after deleting, pasting, moving the cursor. */
  mayComplete: boolean;
  /** The field's selection as last reported; null: not known. */
  selection: Selection | null;
  /**
   * A completion was just put in the field and the field has not yet reported the cursor of the key press before it
   * (the report comes after the text change). That one report is not the user moving the cursor.
   */
  awaitingCursor: boolean;
  /**
   * The last thing the field reported was a selection collapsing to its own end: the selection it was (`from`), and
   * the completion it was, if it was one. Android reports this in two cases that are not the user moving the cursor:
   * just before the text change when a letter is typed over a selection (the key handler first puts the cursor at
   * the selection's end, then replaces the selection), so the change that follows is read against `from`; and while
   * a completion is being put in the field (the new text first has the cursor at its end, then the selection), so a
   * report of `from` itself right after brings the completion back. On its own it is the user pressing → or tapping
   * at the end.
   */
  collapsed: { from: Selection; completion: Completion | null } | null;
};

export const fieldState = (typed: string): FieldState => ({
  typed,
  completion: null,
  mayComplete: false,
  selection: null,
  awaitingCursor: false,
  collapsed: null,
});

export const shownText = (state: FieldState): string => state.typed + (state.completion?.rest ?? '');

/** The selection the field must show: the completion, or null to leave the selection to the user. */
export function completionSelection(state: FieldState): Selection | null {
  if (!state.completion) return null;
  return { start: state.typed.length, end: state.typed.length + state.completion.rest.length };
}

/** `next` is `before` with exactly one more character at the end (a pair of UTF-16 units for one emoji counts as one). */
function oneMore(before: string, next: string): boolean {
  if (!next.startsWith(before)) return false;
  return [...next.slice(before.length)].length === 1;
}

const cursorAt = (selection: Selection | null, at: number) =>
  selection !== null && selection.start === at && selection.end === at;

function withCompletion(state: FieldState, typed: string, completion: Completion | null): FieldState {
  return {
    typed,
    completion,
    mayComplete: true,
    // The cursor of this key press may still be on its way.
    awaitingCursor: completion !== null && !cursorAt(state.selection, typed.length),
    selection: state.selection,
    collapsed: null,
  };
}

/**
 * The field's text changed to `next` (the user edited it).
 * - A letter typed over the completion: typing simply continues, and the longer text is completed again at once.
 * - Backspace or Delete over the completion: the completion goes, the typed text stays, and nothing is completed
 *   until another letter is typed.
 * - No completion showing: a single letter typed at the end (also over a selection that reaches the end, such as the
 *   whole address selected when editing starts) allows completing; the completion itself comes with `offer`.
 * - Anything else (paste, deleting, editing in the middle): the text as it is, no completion.
 */
export function textChanged(state: FieldState, next: string, urls: string[], room = Infinity): FieldState {
  if (next === shownText(state)) return state;
  const plain = (mayComplete: boolean): FieldState => ({
    typed: next,
    completion: null,
    mayComplete,
    // Not known until the field reports it (the report follows the text change).
    selection: null,
    awaitingCursor: false,
    collapsed: null,
  });
  if (state.completion) {
    if (oneMore(state.typed, next)) return withCompletion(state, next, inlineCompletion(next, urls, room));
    return plain(false);
  }
  const { selection, typed, collapsed } = state;
  // A letter typed over a selection that reached the end, reported as "cursor to the end" first (Android).
  if (collapsed && collapsed.from.end === typed.length && oneMore(typed.slice(0, collapsed.from.start), next)) {
    // Over a completion: typing continues, completed again at once, as when the change is reported first.
    if (collapsed.completion) return withCompletion({ ...state, selection: null }, next, inlineCompletion(next, urls, room));
    return plain(true);
  }
  const typing =
    selection !== null && selection.end <= typed.length
      ? selection.end === typed.length && oneMore(typed.slice(0, selection.start), next)
      : oneMore(typed, next);
  return plain(typing);
}

/** Whether `offer` could show a completion now (asked before the slower "is text being composed" check). */
export function wantsOffer(state: FieldState, urls: string[], room = Infinity): boolean {
  if (!state.mayComplete || state.completion) return false;
  if (state.selection !== null && !cursorAt(state.selection, state.typed.length)) return false;
  return inlineCompletion(state.typed, urls, room) !== null;
}

/**
 * Shows the completion for the text typed so far, if completing is still allowed and the text is still `typed`:
 * called after a typed letter and when the suggestion list's answer lands (it comes after a pause in typing, UI-82).
 */
export function offer(state: FieldState, typed: string, urls: string[], room = Infinity): FieldState {
  if (state.typed !== typed || !wantsOffer(state, urls, room)) return state;
  return withCompletion(state, typed, inlineCompletion(typed, urls, room));
}

/**
 * The field reported its selection. While a completion shows, any selection other than the completion itself means
 * the user moved the cursor or tapped in the field: the completion becomes ordinary text (as in a desktop browser:
 * → puts the cursor at its end, ← at its start, the text stays). Without one, a cursor away from the end stops
 * completing.
 */
export function selectionChanged(state: FieldState, selection: Selection): FieldState {
  const expected = completionSelection(state);
  const before = expected ?? state.selection;
  const collapsed =
    before !== null && before.start < before.end && cursorAt(selection, before.end)
      ? { from: before, completion: state.completion }
      : null;
  // The completion's own selection, right after "cursor at the end": the field was still putting the completion in.
  const was = state.collapsed;
  if (!expected && was?.completion && selection.start === was.from.start && selection.end === was.from.end) {
    return {
      typed: state.typed.slice(0, was.from.start),
      completion: was.completion,
      mayComplete: true,
      selection,
      awaitingCursor: false,
      collapsed: null,
    };
  }
  if (expected) {
    if (selection.start === expected.start && selection.end === expected.end) {
      return { ...state, selection, awaitingCursor: false, collapsed: null };
    }
    if (state.awaitingCursor && cursorAt(selection, state.typed.length)) {
      return { ...state, awaitingCursor: false, collapsed: null };
    }
    return {
      typed: shownText(state),
      completion: null,
      mayComplete: false,
      selection,
      awaitingCursor: false,
      collapsed,
    };
  }
  const atEnd = cursorAt(selection, state.typed.length);
  return { ...state, selection, mayComplete: state.mayComplete && atEnd, awaitingCursor: false, collapsed };
}

/** The completion is taken away and the typed text stays (Esc, or an arrow key moving into the suggestion list). */
export function dropCompletion(state: FieldState): FieldState {
  if (!state.completion && !state.mayComplete) return state;
  return { ...state, completion: null, mayComplete: false, awaitingCursor: false, collapsed: null };
}
