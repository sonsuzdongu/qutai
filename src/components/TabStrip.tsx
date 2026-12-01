import { type ComponentRef, memo, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Image, type LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { type Browser, type TabGroup, useBrowser } from '../browser/Browser';
import type { Tab } from '../browser/Tab';
import { t } from '../i18n';
import { hostOf } from '../i18n/format';
import { useSiteIcon } from '../storage/siteIcons';
import { Icon } from '../ui/Icon';
import { siteColor } from '../ui/siteColor';
import { STRIP_TAB_MIN, barSizes, stripItems, stripWidths } from '../ui/tabStrip';
import { stripDevice } from '../device/macDevice';
import { makeStyles, radii, usePalette, darkPalette } from '../ui/theme';
import { ActionSheet, type SheetAction } from './ActionSheet';
import { dialog } from './Dialog';
import { dropMarkFor, dropTab, TabDrag } from './tabDrag';

/** Text in the strip grows with the system's text size up to this, like the address bar under it. */
const MAX_FONT_SCALE = 1.4;
/** Room kept for the + button at the end. */
const NEW_TAB_ROOM = 48;

/**
 * The desktop-style tab strip above the top address bar in wide windows (UI-74 in docs/design/27-interface.md): the
 * tabs of the current kind (normal or incognito) in order, the active one joined to the bar, × to close, + for a new
 * tab, group labels that fold a group, scrolling sideways when they don't fit. When it shows is decided in
 * src/ui/tabStrip.ts; phones never get it.
 */
export function TabStrip({
  browser,
  width,
  darkMode,
  onCloseTab,
  onNewTab,
  onHeight,
}: {
  browser: Browser;
  /** The room across, between the side safe areas. */
  width: number;
  darkMode: boolean;
  onCloseTab: (tab: Tab) => void;
  onNewTab: (incognito: boolean) => void;
  onHeight?: (height: number) => void;
}) {
  useBrowser(browser);
  const incognito = browser.active.incognito;
  const styles = useStyles(incognito || darkMode);
  const system = usePalette();
  const palette = incognito || darkMode ? darkPalette : system;
  const tabs = browser.tabsOf(incognito);
  const items = stripItems(tabs, browser.groups, browser.activeId);
  const widths = stripWidths(width - NEW_TAB_ROOM, items);

  // Keeps the active tab in view when it changes (a new tab, a switch from the switcher or the bar's swipe).
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const frames = useRef(new Map<string, { x: number; w: number }>());
  const viewport = useRef({ x: 0, w: width });
  const activeId = browser.activeId;
  useEffect(() => {
    const frame = frames.current.get(`tab-${activeId}`);
    if (!frame) return;
    const { x, w } = viewport.current;
    if (frame.x < x) scroll.current?.scrollTo({ x: frame.x, animated: true });
    else if (frame.x + frame.w > x + w)
      scroll.current?.scrollTo({
        x: frame.x + frame.w - w + NEW_TAB_ROOM,
        animated: true,
      });
  }, [activeId, tabs.length]);
  // A group label's own menu: a long press, or the secondary mouse button where the system reports it (UI-93).
  const [menuGroup, setMenuGroup] = useState<TabGroup | null>(null);
  const secondary = useRef(false);
  const renameGroup = async (group: TabGroup) => {
    const name = await dialog.prompt({
      title: t('tabs.renameGroup'),
      label: t('tabs.groupNameA11y'),
      initial: group.name,
      maxLength: 40,
    });
    if (name?.trim()) browser.renameGroup(group.id, name);
  };
  const groupActions = (group: TabGroup): SheetAction[] => [
    { label: t('tabs.renameGroup'), afterClose: true, onPress: () => void renameGroup(group) },
    { label: t('tabs.ungroup'), onPress: () => browser.ungroup(group.id) },
  ];
  // Dragging a tab (press and hold, then move): onto a group's label or one of its tabs to put it in that group, onto
  // a loose tab to take it out and place it there, or off the tabs altogether to take it out of its group (UI-93).
  const [drag] = useState(() => new TabDrag());
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    drag.setHandlers({
      drop: (id, x, y) => {
        if (!dropTab(browser, id, drag.dropTargets, x, y) && browser.getTab(id)?.groupId) browser.setGroup(id, null);
      },
      // A long press without a move does nothing on the strip.
      menu: () => {},
      change: redraw,
    });
  }, [browser, drag]);
  const remember = (key: string) => (e: LayoutChangeEvent) => {
    const { x, width: w } = e.nativeEvent.layout;
    frames.current.set(key, { x, w });
  };

  return (
    <View
      style={styles.strip}
      onLayout={(e) => onHeight?.(Math.round(e.nativeEvent.layout.height))}
      accessibilityRole="tablist"
      accessibilityLabel={t(incognito ? 'tabStrip.incognitoLabel' : 'tabStrip.label')}
    >
      {incognito ? (
        <View style={styles.incognitoMark} importantForAccessibility="no" accessibilityElementsHidden>
          <Icon name="incognito" size={16} color={palette.text} />
        </View>
      ) : null}
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.flex}
        contentContainerStyle={styles.content}
        scrollEventThrottle={64}
        scrollEnabled={drag.id === null}
        {...drag.responder.panHandlers}
        onScroll={(e) => {
          viewport.current = {
            x: e.nativeEvent.contentOffset.x,
            w: e.nativeEvent.layoutMeasurement.width,
          };
        }}
        onLayout={(e) => {
          viewport.current = {
            ...viewport.current,
            w: e.nativeEvent.layout.width,
          };
        }}
      >
        {items.map((item) => {
          if (item.kind === 'group') {
            return (
              <Pressable
                key={item.key}
                ref={(view) => drag.register('group', item.groupId, view)}
                onLayout={remember(item.key)}
                onPress={() => {
                  // A secondary click opened the menu: it does not also fold the group.
                  if (secondary.current) {
                    secondary.current = false;
                    return;
                  }
                  browser.toggleGroup(item.groupId);
                }}
                onLongPress={() => setMenuGroup(browser.getGroup(item.groupId) ?? null)}
                onPointerDown={(e) => {
                  if (e.nativeEvent.button !== 2) return;
                  secondary.current = true;
                  setMenuGroup(browser.getGroup(item.groupId) ?? null);
                }}
                style={({ pressed }) => [
                  styles.group,
                  { borderColor: item.color },
                  pressed && styles.pressed,
                  // A dragged tab is over this label: dropping adds it to the group.
                  dropMarkFor(drag, browser, 'group', item.groupId) && { backgroundColor: `${item.color}40` },
                ]}
                accessibilityRole="button"
                accessibilityLabel={t('tabStrip.groupA11y', {
                  name: item.name,
                })}
                accessibilityState={{ expanded: !item.collapsed }}
              >
                <Text
                  style={[styles.groupName, { color: item.color }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                >
                  {item.name}
                </Text>
                {item.collapsed ? (
                  <Text style={[styles.groupCount, { color: item.color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {item.count}
                  </Text>
                ) : null}
              </Pressable>
            );
          }
          const tab = browser.getTab(item.tabId);
          if (!tab) return null;
          const mark = dropMarkFor(drag, browser, 'tab', tab.id);
          return (
            <Animated.View
              key={item.key}
              ref={(view) => drag.register('tab', tab.id, view)}
              onLayout={remember(item.key)}
              style={drag.id === tab.id && [styles.dragging, { transform: [{ translateX: drag.pan.x }] }]}
            >
              <StripTab
                tab={tab}
                title={tab.title}
                url={tab.url}
                newTab={tab.isNewTab}
                audible={tab.playback.audible}
                active={item.active}
                groupColor={item.groupColor}
                // In a group: the site's icon alone, like a pinned tab (UI-92).
                compact={item.groupColor !== null}
                width={item.groupColor !== null ? widths.compact : widths.tab}
                dark={incognito || darkMode}
                onPress={() => browser.switchTab(tab.id)}
                onLongPress={() => drag.start(tab.id)}
                onPressOut={() => drag.pressOut(tab.id)}
                onClose={() => onCloseTab(tab)}
              />
              {/* Where a dragged tab would land: a line before or after this tab, or a frame when the two would be grouped. */}
              {mark === 'before' || mark === 'after' ? (
                <View pointerEvents="none" style={[styles.dropLine, mark === 'before' ? styles.dropBefore : styles.dropAfter]} />
              ) : mark === 'group' ? (
                <View pointerEvents="none" style={styles.dropFrame} />
              ) : null}
            </Animated.View>
          );
        })}
        <Pressable
          onPress={() => onNewTab(incognito)}
          style={({ pressed }) => [styles.newTab, pressed && styles.pressed]}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={t(incognito ? 'menu.newIncognitoTab' : 'menu.newTab')}
        >
          <Icon name="newTab" size={18} color={palette.text} />
        </Pressable>
      </ScrollView>
      <ActionSheet
        title={menuGroup ? menuGroup.name : null}
        actions={menuGroup ? groupActions(menuGroup) : []}
        dark={incognito || darkMode}
        onClose={() => setMenuGroup(null)}
      />
    </View>
  );
}

/** One tab; redraws only when what it shows changes (the strip redraws with every change in the browser). */
const StripTab = memo(function StripTab({
  tab,
  title,
  url,
  newTab,
  audible,
  active,
  groupColor,
  compact,
  width,
  dark,
  onPress,
  onLongPress,
  onPressOut,
  onClose,
}: {
  tab: Tab;
  title: string;
  url: string;
  newTab: boolean;
  audible: boolean;
  active: boolean;
  groupColor: string | null;
  compact: boolean;
  width: number;
  dark: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onPressOut: () => void;
  onClose: () => void;
}) {
  const styles = useStyles(dark);
  const system = usePalette();
  const palette = dark ? darkPalette : system;
  const host = newTab ? '' : hostOf(url);
  const label = title || host || t('menu.newTab');
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      delayLongPress={300}
      style={({ pressed }) => [
        styles.tab,
        compact ? [styles.compactTab, { width }] : { width: Math.max(STRIP_TAB_MIN, width) },
        active ? styles.activeTab : pressed && styles.pressed,
      ]}
      accessibilityRole="tab"
      accessibilityLabel={t('tabs.tabA11y', { title: label })}
      accessibilityState={{ selected: active }}
    >
      {newTab ? (
        <View style={styles.icon}>
          <Icon name="newTab" size={14} color={palette.textSecondary} />
        </View>
      ) : (
        <SiteIcon host={host} dark={dark} />
      )}
      {compact ? null : (
        <Text
          style={[styles.title, active && styles.activeTitle]}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {label}
        </Text>
      )}
      {audible && !compact ? (
        <Pressable
          onPress={() => tab.playback.command('pause')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('tabs.playingPause')}
        >
          <Icon name="readAloud" size={14} color={palette.tintText} />
        </Pressable>
      ) : null}
      {compact ? null : (
        <Pressable
          onPress={onClose}
          hitSlop={6}
          style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          accessibilityRole="button"
          accessibilityLabel={t('tabStrip.closeNamed', { title: label })}
        >
          <Icon name="close" size={12} color={palette.textSecondary} />
        </Pressable>
      )}
      {groupColor ? <View style={[styles.groupLine, { backgroundColor: groupColor }]} /> : null}
    </Pressable>
  );
});

/** The site's icon kept on the phone (UI-72; never fetched from here), else its coloured letter (UI-18). */
function SiteIcon({ host, dark }: { host: string; dark: boolean }) {
  const styles = useStyles(dark);
  const uri = useSiteIcon(host);
  const [failed, setFailed] = useState<string | null>(null);
  if (uri && failed !== uri) {
    return (
      <View style={[styles.icon, styles.iconTile]}>
        <Image
          source={{ uri }}
          style={styles.iconImage}
          resizeMode="contain"
          onError={() => setFailed(uri)}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }
  return (
    <View style={[styles.icon, { backgroundColor: siteColor(host) }]}>
      <Text style={styles.letter} maxFontSizeMultiplier={1}>
        {(host[0] || '?').toUpperCase()}
      </Text>
    </View>
  );
}

/** Taller tabs, with larger titles, on a Mac (UI-90). */
const SIZES = barSizes(stripDevice);

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  // A shade under the bar's own colour, so the active tab (in the bar's colour) reads as part of the bar.
  strip: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: c.sunken,
    paddingTop: 6,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 6,
    gap: 2,
  },
  incognitoMark: { justifyContent: 'center', paddingLeft: 10, paddingRight: 2 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: SIZES.tab,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
    borderTopLeftRadius: radii.control,
    borderTopRightRadius: radii.control,
  },
  dropLine: { position: 'absolute', top: 4, bottom: 2, width: 3, borderRadius: 2, backgroundColor: c.tint },
  dropBefore: { left: -2 },
  dropAfter: { right: -2 },
  dropFrame: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: c.tint,
    borderTopLeftRadius: radii.control,
    borderTopRightRadius: radii.control,
  },
  // The tab being dragged: above the others and a little see-through.
  dragging: { zIndex: 5, opacity: 0.85 },
  // A tab in a group: only its icon, centred.
  compactTab: { justifyContent: 'center', paddingLeft: 0, paddingRight: 0, gap: 0 },
  activeTab: { backgroundColor: c.chrome },
  pressed: { backgroundColor: c.pressed },
  title: { flex: 1, fontSize: SIZES.tabFont, color: c.textSecondary },
  activeTitle: { color: c.text, fontWeight: '600' },
  icon: {
    width: 18,
    height: 18,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // White in both themes (onTint), as on the new tab page: most icons are drawn for a light tab strip.
  iconTile: { backgroundColor: c.onTint },
  iconImage: { width: 16, height: 16 },
  letter: { color: c.onTint, fontSize: 11, fontWeight: '700' },
  close: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closePressed: { backgroundColor: c.border },
  groupLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 0,
    height: 2,
    borderRadius: 1,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    maxWidth: 160,
    marginHorizontal: 4,
    marginBottom: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  groupName: { fontSize: 12, fontWeight: '700' },
  groupCount: { fontSize: 12, fontWeight: '600' },
  newTab: {
    width: SIZES.newTab,
    height: SIZES.newTab,
    borderRadius: SIZES.newTab / 2,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginLeft: 4,
  },
}));
