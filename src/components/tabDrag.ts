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

/** What is being dragged: one tab, or a whole group by its label. */
export type DragKind = 'tab' | 'group';

/** The tab or group label under the point; the dragged tab or group itself is left out. */
export function dropTargetAt(
  id: string,
  targets: DropTarget[],
  x: number,
  y: number,
  dragging: DragKind = 'tab',
): DropTarget | undefined {
  return targets.find(
    (r) => !(r.kind === dragging && r.id === id) && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h,
  );
}

/**
 * Where a dragged tab lands: before/after the tab under the finger (joining or leaving a group as that tab is in one
 * or not), or into a group via its header. A dragged group lands, whole, before or after the tab or the group under
 * the pointer. Returns whether it landed on anything.
 */
export function dropTab(
  browser: Browser,
  id: string,
  targets: DropTarget[],
  x: number,
  y: number,
  dragging: DragKind = 'tab',
): boolean {
  const hit = dropTargetAt(id, targets, x, y, dragging);
  if (!hit) return false;
  const across = hit.w > 0 ? (x - hit.x) / hit.w : 0.5;
  if (dragging === 'group') {
    // Onto a group's label: before that group. Onto a tab: before or after it (or the group it is in).
    const anchor = hit.kind === 'group' ? browser.tabs.find((t) => t.groupId === hit.id) : browser.getTab(hit.id);
    if (!anchor || anchor.groupId === id) return false;
    browser.moveGroup(id, anchor.id, hit.kind === 'tab' && across > 0.5);
    return true;
  }
  if (hit.kind === 'group') {
    browser.setGroup(id, hit.id);
    return true;
  }
  const target = browser.getTab(hit.id);
  const tab = browser.getTab(id);
  if (!target || !tab) return false;
  const where = dropOnTab(!!tab.groupId, !!target.groupId, across);
  if (where === 'group') {
    // Two loose tabs, one dropped on the other: a new group named after the target's site.
    browser.createGroup([target.id, id], groupNameFor(target.url, browser.groups.length + 1));
    return true;
  }
  if ((target.groupId ?? null) !== (tab.groupId ?? null)) browser.setGroup(id, target.groupId ?? null);
  browser.moveTab(id, target.id, where === 'after');
  return true;
}

/** What dropping the dragged tab would do to the tab or group label under it (UI-93): shown as a highlight. */
export type DropMark = 'into' | 'group' | 'before' | 'after';

export function dropMarkFor(drag: TabDrag, browser: Browser, kind: 'tab' | 'group', id: string): DropMark | null {
  const over = drag.over;
  if (!over || !drag.id || over.target.kind !== kind || over.target.id !== id) return null;
  if (drag.dragging === 'group') {
    // A whole group lands beside what is under the pointer, never inside it.
    const own = kind === 'tab' && browser.getTab(id)?.groupId === drag.id;
    return own ? null : kind === 'group' || over.across <= 0.5 ? 'before' : 'after';
  }
  if (kind === 'group') return 'into';
  const dragged = browser.getTab(drag.id);
  const target = browser.getTab(id);
  if (!dragged || !target) return null;
  return dropOnTab(!!dragged.groupId, !!target.groupId, over.across);
}

export class TabDrag {
  id: string | null = null;
  /** Whether `id` is a tab's or a group's. */
  dragging: DragKind = 'tab';
  /** Picked up with a mouse button, at once: letting go without moving is a plain click, not a long press. */
  private byMouse = false;
  /** The tab or group label under the pointer while dragging, and how far across it the pointer is (0 to 1). */
  over: { target: DropTarget; across: number; zone: number } | null = null;
  readonly pan = new Animated.ValueXY();
  private granted = false;
  private targets: DropTarget[] = [];
  private views = new Map<string, { kind: 'tab' | 'group'; view: Measurable }>();
  private handlers: {
    drop: (id: string, x: number, y: number, dragging: DragKind) => void;
    menu: (id: string) => void;
    change: () => void;
  } = {
    drop: () => {},
    menu: () => {},
    change: () => {},
  };

  readonly responder = PanResponder.create({
    // Only once the pointer has really moved: a click with a slightly unsteady hand is still a click.
    onMoveShouldSetPanResponderCapture: (_e, g) => this.id !== null && Math.abs(g.dx) + Math.abs(g.dy) > 6,
    onPanResponderGrant: () => {
      this.granted = true;
      this.handlers.change();
    },
    onPanResponderMove: (_e, g) => {
      this.pan.setValue({ x: g.dx, y: g.dy });
      this.track(g.moveX, g.moveY);
    },
    onPanResponderRelease: (_e, g) => {
      const id = this.id;
      const dragging = this.dragging;
      this.end();
      if (id) this.handlers.drop(id, g.moveX, g.moveY, dragging);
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

  /** The tab or group label at this place in the window, measured now (for a mouse button's click, UI-100). */
  hit(x: number, y: number, found: (target: { kind: 'tab' | 'group'; id: string } | null) => void) {
    const all = [...this.views.entries()];
    if (all.length === 0) return found(null);
    let left = all.length;
    let hit: { kind: 'tab' | 'group'; id: string } | null = null;
    for (const [key, { kind, view }] of all) {
      view.measureInWindow((vx, vy, w, h) => {
        if (!hit && w > 0 && h > 0 && x >= vx && x <= vx + w && y >= vy && y <= vy + h) {
          hit = { kind, id: key.slice(kind.length + 1) };
        }
        left -= 1;
        if (left === 0) found(hit);
      });
    }
  }

  /** `byMouse`: picked up by a mouse button going down (no long press), so nothing shows until it moves. */
  start(id: string, dragging: DragKind = 'tab', byMouse = false) {
    this.id = id;
    this.dragging = dragging;
    this.byMouse = byMouse;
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
        const byMouse = this.byMouse;
        this.end();
        if (!byMouse) this.handlers.menu(id);
      }
    }, 80);
  }

  get dropTargets(): DropTarget[] {
    return this.targets;
  }

  /** The dragged thing has left its place (the pointer moved): only then is it drawn as dragged. */
  get moving(): boolean {
    return this.id !== null && this.granted;
  }

  /** Changes only when the highlight would: the target, or the part of it the pointer is over. */
  get overKey(): string {
    return this.over ? `${this.over.target.kind}:${this.over.target.id}:${this.over.zone}` : '-';
  }

  private track(x: number, y: number) {
    if (!this.id) return;
    const target = dropTargetAt(this.id, this.targets, x, y, this.dragging);
    const across = target && target.w > 0 ? (x - target.x) / target.w : 0;
    // The parts dropOnTab tells apart: before, the middle half (first and second quarter of it), after.
    const zone = !target ? -1 : across < 0.25 ? 0 : across <= 0.5 ? 1 : across <= 0.75 ? 2 : 3;
    const before = this.overKey;
    this.over = target ? { target, across, zone } : null;
    if (this.overKey !== before) this.handlers.change();
  }

  private end() {
    this.id = null;
    this.byMouse = false;
    this.over = null;
    this.granted = false;
    this.pan.setValue({ x: 0, y: 0 });
    this.handlers.change();
  }
}
