import { Animated, PanResponder } from 'react-native';
import { type Browser, groupNameFor } from '../browser/Browser';
import { dropOnTab } from './tabRows';
import type { Tab } from '../browser/Tab';

export type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
export type DropTarget = { kind: 'tab' | 'group'; id: string; x: number; y: number; w: number; h: number };

/** Consecutive tabs of the same group (or of no group) form a section. */
export type TabSection = { key: string; groupId: string | null; tabs: Tab[] };

export function sectionsOf(tabs: Tab[], browser: Browser): TabSection[] {
  const out: TabSection[] = [];
  for (const tab of tabs) {
    const groupId = browser.getGroup(tab.groupId) ? tab.groupId! : null;
    const last = out[out.length - 1];
    if (last && last.groupId === groupId) last.tabs.push(tab);
    else out.push({ key: groupId ?? `tab-${tab.id}`, groupId, tabs: [tab] });
  }
  return out;
}

/** The tab or group label under the point, the dragged tab itself left out. */
export function dropTargetAt(id: string, targets: DropTarget[], x: number, y: number): DropTarget | undefined {
  return targets.find((r) => r.id !== id && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}

/**
 * Where a dragged tab lands: before/after the tab under the finger (joining or leaving a group as that tab is in one
 * or not), or into a group via its header. Returns whether it landed on anything.
 */
export function dropTab(browser: Browser, id: string, targets: DropTarget[], x: number, y: number): boolean {
  const hit = dropTargetAt(id, targets, x, y);
  if (!hit) return false;
  if (hit.kind === 'group') {
    browser.setGroup(id, hit.id);
    return true;
  }
  const target = browser.getTab(hit.id);
  const tab = browser.getTab(id);
  if (!target || !tab) return false;
  const where = dropOnTab(!!tab.groupId, !!target.groupId, hit.w > 0 ? (x - hit.x) / hit.w : 0.5);
  if (where === 'group') {
    // Two loose tabs, one dropped on the other: a new group named after the target's site.
    browser.createGroup([target.id, id], groupNameFor(target.url, browser.groups.length + 1));
    return true;
  }
  if ((target.groupId ?? null) !== (tab.groupId ?? null)) browser.setGroup(id, target.groupId ?? null);
  browser.moveTab(id, target.id, where === 'after');
  return true;
}

/**
 * Long-press-and-drag for tab cards. A long press picks the card up; moving drags it and
 * releasing drops it. A long press released without moving opens the card's menu instead.
 */
/** What dropping the dragged tab would do to the tab or group label under it (UI-93): shown as a highlight. */
export type DropMark = 'into' | 'group' | 'before' | 'after';

export function dropMarkFor(drag: TabDrag, browser: Browser, kind: 'tab' | 'group', id: string): DropMark | null {
  const over = drag.over;
  if (!over || !drag.id || over.target.kind !== kind || over.target.id !== id) return null;
  if (kind === 'group') return 'into';
  const dragged = browser.getTab(drag.id);
  const target = browser.getTab(id);
  if (!dragged || !target) return null;
  return dropOnTab(!!dragged.groupId, !!target.groupId, over.across);
}

export class TabDrag {
  id: string | null = null;
  /** The tab or group label under the pointer while dragging, and how far across it the pointer is (0 to 1). */
  over: { target: DropTarget; across: number; zone: number } | null = null;
  readonly pan = new Animated.ValueXY();
  private granted = false;
  private targets: DropTarget[] = [];
  private views = new Map<string, { kind: 'tab' | 'group'; view: Measurable }>();
  private handlers: {
    drop: (id: string, x: number, y: number) => void;
    menu: (id: string) => void;
    change: () => void;
  } = {
    drop: () => {},
    menu: () => {},
    change: () => {},
  };

  readonly responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => this.id !== null,
    onPanResponderGrant: () => {
      this.granted = true;
    },
    onPanResponderMove: (_e, g) => {
      this.pan.setValue({ x: g.dx, y: g.dy });
      this.track(g.moveX, g.moveY);
    },
    onPanResponderRelease: (_e, g) => {
      const id = this.id;
      this.end();
      if (id) this.handlers.drop(id, g.moveX, g.moveY);
    },
    onPanResponderTerminate: () => this.end(),
  });

  setHandlers(handlers: TabDrag['handlers']) {
    this.handlers = handlers;
  }

  /** Ref callback for cards and group headers (drop targets). */
  register(kind: 'tab' | 'group', id: string, view: Measurable | null) {
    const key = `${kind}:${id}`;
    if (view) this.views.set(key, { kind, view });
    else this.views.delete(key);
  }

  start(id: string) {
    this.id = id;
    this.granted = false;
    this.pan.setValue({ x: 0, y: 0 });
    this.targets = [];
    this.views.forEach(({ kind, view }, key) =>
      view.measureInWindow((x, y, w, h) => this.targets.push({ kind, id: key.slice(kind.length + 1), x, y, w, h })),
    );
    this.handlers.change();
  }

  /** The finger lifted from the card itself: if it never moved, this was a plain long press. */
  pressOut(id: string) {
    if (this.id !== id) return;
    // The drag gesture takes over (and ends the press) only after a move, so wait a moment.
    setTimeout(() => {
      if (this.id === id && !this.granted) {
        this.end();
        this.handlers.menu(id);
      }
    }, 80);
  }

  get dropTargets(): DropTarget[] {
    return this.targets;
  }

  /** Changes only when the highlight would: the target, or the part of it the pointer is over. */
  get overKey(): string {
    return this.over ? `${this.over.target.kind}:${this.over.target.id}:${this.over.zone}` : '-';
  }

  private track(x: number, y: number) {
    if (!this.id) return;
    const target = dropTargetAt(this.id, this.targets, x, y);
    const across = target && target.w > 0 ? (x - target.x) / target.w : 0;
    // The parts dropOnTab tells apart: before, the middle half (first and second quarter of it), after.
    const zone = !target ? -1 : across < 0.25 ? 0 : across <= 0.5 ? 1 : across <= 0.75 ? 2 : 3;
    const before = this.overKey;
    this.over = target ? { target, across, zone } : null;
    if (this.overKey !== before) this.handlers.change();
  }

  private end() {
    this.id = null;
    this.over = null;
    this.granted = false;
    this.pan.setValue({ x: 0, y: 0 });
    this.handlers.change();
  }
}
