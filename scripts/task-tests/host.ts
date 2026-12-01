// A task host for Node (docs/design/16-tasks.md, TASK-17): the real Browser, Tab and Conversation classes, the real
// lifecycle (src/task/sendTask.ts, src/task/taskRunner.ts), and a fake agent loop the test scripts step by step.
// Everything the screen would do is recorded in `log`.
import type { AgentOptions } from '../../src/agent/runAgent';
import { Browser } from '../../src/browser/Browser';
import type { Conversation } from '../../src/chat/Conversation';
import { prepareForStorage, type SavedChat } from '../../src/storage/chat';
import { DEFAULT_SETTINGS, type Settings } from '../../src/storage/settings';
import type { SendOptions, TaskHost } from '../../src/task/sendTask';
import { sendTask } from '../../src/task/sendTask';
import { TaskRunner } from '../../src/task/taskRunner';

export type FakeLoop = (opts: AgentOptions) => Promise<void>;

/** Resolves when the signal aborts, after `unwindMs` (a tool that takes a moment to return). */
export function untilAborted(signal: AbortSignal, unwindMs = 0): Promise<void> {
  return new Promise((resolve) => {
    const done = () => setTimeout(resolve, unwindMs);
    if (signal.aborted) done();
    else signal.addEventListener('abort', done, { once: true });
  });
}

export const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Waits until `done` holds, looking every few milliseconds, and fails after `ms`. For a test that waits for something
 * to have happened: a fixed wait is too short on a busy machine (a full check run beside a build) and the test then
 * fails without anything being wrong.
 */
export async function until(done: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!done()) {
    if (Date.now() > end) throw new Error(`still not true after ${ms} ms`);
    await tick(5);
  }
}

/** A loop that answers, one step. */
export const answers =
  (text = 'Done.'): FakeLoop =>
  async (opts) => {
    opts.turns.push({ role: 'assistant', text, toolCalls: [], raw: null, rawProvider: 'anthropic', rawModel: 'm' });
    opts.onEvent({ type: 'text', text });
  };

export function makeHost(loop: FakeLoop | ((opts: AgentOptions, n: number) => Promise<void>)) {
  const browser = new Browser();
  const runner = new TaskRunner();
  let settings: Settings = { ...DEFAULT_SETTINGS, provider: 'anthropic', apiKeys: { ...DEFAULT_SETTINGS.apiKeys, anthropic: 'k' } };
  const log: string[] = [];
  const saved: { key: string; items: number; turns: number }[] = [];
  /** What storage holds per key, as the app writes it (storage/chat.ts prepareForStorage, through JSON). */
  const storage = new Map<string, SavedChat>();
  let runs = 0;
  const marks = { on: false };
  /** The own-key consent screen: accepted unless a test says otherwise; every ask is recorded. */
  const consent = {
    asked: [] as { provider: string; endpoint?: string }[],
    accept: true,
    answer(target: { provider: string; endpoint?: string }) {
      consent.asked.push(target);
      return consent.accept;
    },
  };
  const host: TaskHost = {
    browser,
    runner,
    runAgent: (opts) => (loop as (o: AgentOptions, n: number) => Promise<void>)(opts, ++runs),
    settings: () => settings,
    changeSettings: async (patch) => {
      settings = { ...settings, ...(typeof patch === 'function' ? patch(settings) : patch) };
    },
    sitePermissions: { blockingOffSites: () => [] } as never,
    memory: { list: async () => [] } as never,
    downloads: {} as never,
    history: { search: async () => [], sites: async () => [] },
    log: () => {},
    bookmarksRemoved: () => {},
    savedTaskUsed: () => {},
    showSettings: (page) => log.push(page ? `showSettings:${page}` : 'showSettings'),
    save: (chat: Conversation) => {
      saved.push({ key: chat.key, items: chat.items.length, turns: chat.turns.length });
      storage.set(chat.key, JSON.parse(JSON.stringify(prepareForStorage(chat.toSaved()))));
    },
    aiConsent: { ensure: async (target) => consent.answer(target) },
    credits: {
      ready: () => false,
      signedIn: () => false,
      askDisclosure: async () => false,
      promptSignIn: () => {},
      config: async () => {
        throw new Error('no credits in tests');
      },
      refresh: () => {},
    },
    preparedSent: () => {},
    busy: (chat) => log.push(`busy:${chat.key}`),
    ui: {
      start: (closed) => log.push(`ui.start${closed ? ':closed' : ''}`),
      end: (view) => log.push(`ui.end:${view.outcome}:${view.answerText}`),
    },
    background: {
      begin: (title) => log.push(`bg.begin:${title ?? '-'}`),
      end: (outcome) => log.push(`bg.end:${outcome.kind}`),
      notifies: () => false,
    },
    notices: {
      notifyWhenDone: () => true,
      takeBackPaused: () => log.push('paused.takeBack'),
      notice: (_chat, event) => log.push(`notice:${event}`),
      ended: (_chat, kind) => log.push(`ended:${kind}`),
      taskTab: () => {},
    },
    clearMark: () => {
      marks.on = false;
      log.push('mark.clear');
    },
  };
  // Conversations of tabs opened in tests have nothing saved to read.
  const ready = () => browser.conversations.forEach((c) => c.loaded || c.restore(null));
  ready();
  return {
    host,
    browser,
    runner,
    log,
    saved,
    storage,
    marks,
    consent,
    setSettings: (next: Partial<Settings>) => (settings = { ...settings, ...next }),
    send: (text: string, options?: SendOptions) => {
      ready();
      return sendTask(host, text, options);
    },
    ready,
  };
}
