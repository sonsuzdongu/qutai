// Which tab comes forward when the active one closes (src/browser/Browser.ts closeTabs, UI-93): a loose tab never
// hands over to a group's tab; with only groups left, a new tab opens.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Browser } from '../../src/browser/Browser';

function setup() {
  const browser = new Browser();
  const first = browser.active;
  first.loadUrl('https://mail.example/');
  const second = browser.openTab('https://mail.example/inbox', { activate: false });
  const group = browser.createGroup([first.id, second.id], 'Mail');
  const loose = browser.openTab('https://admin.example/');
  return { browser, first, second, group, loose };
}

test('closing the last loose tab opens a new tab, not one of the group', () => {
  const { browser, first, second, group, loose } = setup();
  assert.equal(browser.activeId, loose.id);
  browser.closeTab(loose.id);
  const active = browser.active;
  assert.ok(active.id !== first.id && active.id !== second.id, 'not a tab of the group');
  assert.equal(active.isNewTab, true);
  assert.equal(active.groupId, undefined);
  assert.equal(browser.tabsOf(false).length, 3);
  assert.equal(browser.getGroup(group.id)?.name, 'Mail');
});

test('with another loose tab open, that one comes forward', () => {
  const { browser, loose } = setup();
  const other = browser.openTab('https://news.example/');
  browser.switchTab(loose.id);
  browser.closeTab(loose.id);
  assert.equal(browser.activeId, other.id);
  assert.equal(browser.tabsOf(false).length, 3);
});

test('closing a tab of a group goes on as before, to the next tab', () => {
  const { browser, first, second } = setup();
  browser.switchTab(first.id);
  browser.closeTab(first.id);
  assert.equal(browser.activeId, second.id);
});

test('a loose tab opened from a group tab does not go back into the group when it closes', () => {
  const { browser, first, loose } = setup();
  browser.closeTab(loose.id); // leaves a new tab
  const child = browser.openTab('https://link.example/', { openerId: first.id });
  browser.closeTab(child.id);
  assert.equal(browser.active.groupId, undefined);
});

test('closing a tab that is not the active one changes nothing on screen', () => {
  const { browser, second, loose } = setup();
  browser.closeTab(second.id);
  assert.equal(browser.activeId, loose.id);
});

test('folding the group of the tab on screen moves on to the loose tab used last (UI-95)', () => {
  const { browser, first, group, loose } = setup();
  browser.switchTab(first.id);
  browser.foldGroup(group.id);
  assert.equal(browser.getGroup(group.id)?.collapsed, true);
  assert.equal(browser.activeId, loose.id);
  // Unfolding changes nothing on screen.
  browser.foldGroup(group.id);
  assert.equal(browser.getGroup(group.id)?.collapsed, false);
  assert.equal(browser.activeId, loose.id);
});

test('folding it with no loose tab open opens a new tab', () => {
  const { browser, first, second, group, loose } = setup();
  browser.switchTab(first.id);
  browser.closeTab(loose.id);
  assert.equal(browser.activeId, first.id, 'closing a tab that is not on screen changes nothing');
  browser.foldGroup(group.id);
  const active = browser.active;
  assert.ok(active.id !== first.id && active.id !== second.id);
  assert.equal(active.isNewTab, true);
  assert.equal(active.groupId, undefined);
});

test('folding a group the tab on screen is not in leaves that tab on screen', () => {
  const { browser, group, loose } = setup();
  browser.foldGroup(group.id);
  assert.equal(browser.activeId, loose.id);
});

test('a Mac keeps more tabs awake than a phone, also after a memory warning (TABS-36)', async () => {
  const { awakeLimits, MAX_AWAKE_TABS } = await import('../../src/browser/Browser');
  assert.deepEqual(awakeLimits(false), { normal: MAX_AWAKE_TABS, onMemoryWarning: 0 });
  assert.deepEqual(awakeLimits(true), { normal: 12, onMemoryWarning: 5 });
  const browser = new Browser();
  browser.maxAwake = awakeLimits(true).normal;
  browser.active.loadUrl('https://site0.example/');
  for (let i = 1; i < 14; i += 1) browser.openTab(`https://site${i}.example/`);
  const awake = () => browser.tabs.filter((t) => !t.asleep).length;
  assert.equal(awake(), 12);
  browser.sleepInactive(awakeLimits(true).onMemoryWarning);
  assert.equal(awake(), 5);
  assert.equal(browser.active.asleep, false);
});

test('a whole group moves before or after another tab, kept together; a target in another group stands for that group (UI-100)', () => {
  const browser = new Browser();
  const a = browser.active;
  a.loadUrl('https://a.example/');
  const b = browser.openTab('https://b.example/', { activate: false });
  const c = browser.openTab('https://c.example/', { activate: false });
  const d = browser.openTab('https://d.example/', { activate: false });
  const e = browser.openTab('https://e.example/', { activate: false });
  const one = browser.createGroup([a.id, b.id], 'One');
  const two = browser.createGroup([d.id, e.id], 'Two');
  const order = () => browser.tabs.map((t) => new URL(t.url).hostname[0]).join('');
  // Groups stand before loose tabs (TABS-38), so the loose tab c is last from the start.
  assert.equal(order(), 'abdec');
  // After the other group: by one of its tabs, never into the middle of it.
  browser.moveGroup(one.id, d.id, true);
  assert.equal(order(), 'deabc');
  browser.moveGroup(one.id, e.id, false);
  assert.equal(order(), 'abdec');
  // Beside a loose tab: the group goes there, and the groups are then put back before the loose tabs, in that order.
  browser.moveGroup(one.id, c.id, true);
  assert.equal(order(), 'deabc');
  browser.moveGroup(two.id, c.id, false);
  assert.equal(order(), 'abdec');
  // Onto one of its own tabs: nothing moves.
  browser.moveGroup(one.id, b.id, true);
  assert.equal(order(), 'abdec');
  assert.equal(a.groupId, one.id);
  assert.equal(e.groupId, two.id);
});

test('a new group gets a colour no open group has, at random; any colour once all are taken (TABS-37)', async () => {
  const { GROUP_COLORS, newGroupColor } = await import('../../src/browser/Browser');
  assert.equal(newGroupColor([], () => 0), GROUP_COLORS[0]);
  assert.equal(newGroupColor([], () => 0.999), GROUP_COLORS[GROUP_COLORS.length - 1]);
  assert.equal(newGroupColor([GROUP_COLORS[0]], () => 0), GROUP_COLORS[1]);
  for (let i = 0; i < 50; i += 1) {
    const used = GROUP_COLORS.slice(0, 5);
    assert.ok(!used.includes(newGroupColor(used)), 'never a colour in use while one is free');
  }
  assert.ok(GROUP_COLORS.includes(newGroupColor([...GROUP_COLORS])));
  // In the browser itself: groups opened one after another all differ while colours last.
  const browser = new Browser();
  const colours = new Set<string>();
  for (let i = 0; i < GROUP_COLORS.length; i += 1) {
    const tab = browser.openTab(`https://g${i}.example/`, { activate: false });
    colours.add(browser.createGroup([tab.id], `G${i}`).color);
  }
  assert.equal(colours.size, GROUP_COLORS.length);
});

test('groups stand first and loose tabs after them, each keeping its order (TABS-38)', () => {
  const browser = new Browser();
  const a = browser.active;
  a.loadUrl('https://a.example/');
  const b = browser.openTab('https://b.example/', { activate: false });
  const c = browser.openTab('https://c.example/', { activate: false });
  const d = browser.openTab('https://d.example/', { activate: false });
  const order = () => browser.tabs.map((t) => new URL(t.url).hostname[0]).join('');
  assert.equal(order(), 'abcd', 'no group: as opened');
  browser.createGroup([c.id], 'One');
  assert.equal(order(), 'cabd', 'a group moves to the front');
  browser.createGroup([b.id, d.id], 'Two');
  assert.equal(order(), 'cbda', 'a second group stands after the first, loose tabs last');
  const e = browser.openTab('https://e.example/', { activate: false });
  assert.equal(order(), 'cbdae', 'a new loose tab goes to the end');
  // Dragged in front of a group, a loose tab goes back behind the groups.
  browser.moveTab(e.id, c.id, false);
  assert.equal(order(), 'cbdea');
  browser.setGroup(c.id, null);
  assert.equal(order(), 'bdcea', 'a tab that leaves its group joins the loose tabs');
});

test('the last empty tab outside a group cannot be closed; with a page open beside it, it can (TABS-39)', () => {
  const browser = new Browser();
  const only = browser.active;
  assert.equal(only.isNewTab, true);
  assert.equal(browser.canClose(only), false);
  browser.closeTab(only.id);
  assert.equal(browser.tabs.length, 1);
  assert.equal(browser.activeId, only.id, 'the same tab, not closed and opened again');
  const page = browser.openTab('https://a.example/', { activate: false });
  assert.equal(browser.canClose(only), true);
  browser.closeTab(only.id);
  assert.deepEqual(browser.tabs.map((t) => t.id), [page.id]);
});

test('with groups open, the empty loose tab stays; closing every tab keeps one empty tab (TABS-39)', () => {
  const browser = new Browser();
  const empty = browser.active;
  const a = browser.openTab('https://a.example/', { activate: false });
  browser.createGroup([a.id], 'One');
  assert.equal(browser.canClose(empty), false);
  assert.equal(browser.canClose(a), true, 'a group tab can always be closed');
  const b = browser.openTab('https://b.example/', { activate: false });
  browser.closeTabs([empty.id, a.id, b.id]);
  assert.deepEqual(browser.tabs.map((t) => t.id), [empty.id]);
});

test('an incognito empty tab can always be closed', () => {
  const browser = new Browser();
  const inc = browser.openTab(undefined, { incognito: true });
  assert.equal(browser.canClose(inc), true);
});
