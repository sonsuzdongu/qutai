import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { t } from '../i18n';
import { AppModal } from '../ui/AppModal';
import { makeStyles, radii } from '../ui/theme';
import type { SheetAction } from './ActionSheet';

type Props = {
  /** Where the secondary mouse button was pressed, in the window; null: closed. */
  at: { x: number; y: number } | null;
  actions: SheetAction[];
  dark?: boolean;
  onClose: () => void;
};

const WIDTH = 250;
const EDGE = 8;
/** An action that shows a dialog or a system screen waits for the menu's own window to go (as ActionSheet's does). */
const AFTER_CLOSE_MS = 150;

/**
 * A context menu at the pointer (UI-100): what the secondary mouse button opens on a tab or a group on a Mac, in
 * place of the sheet from the bottom that a finger's long press gets. The same actions as that sheet. It opens with
 * its corner at the pointer, and turns to the other side where the window's edge is in the way.
 */
export function PointMenu({ at, actions, dark, onClose }: Props) {
  // The app's theme; dark: an incognito tab or the dark theme.
  const styles = useStyles(dark);
  const { width, height } = useWindowDimensions();
  // Not seen until its height is known, so it never shows in one place and jumps to another.
  const [size, setSize] = useState<{ h: number; for: string } | null>(null);
  const key = at ? `${at.x},${at.y},${actions.length}` : '';
  const measured = size && size.for === key ? size.h : null;
  const left = at ? Math.max(EDGE, Math.min(at.x, width - WIDTH - EDGE)) : 0;
  const top = at
    ? measured !== null && at.y + measured > height - EDGE
      ? Math.max(EDGE, at.y - measured)
      : at.y
    : 0;
  return (
    <AppModal visible={at !== null} transparent animationType="none" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('menu.close')}
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View
        accessibilityRole="menu"
        onLayout={(e) => setSize({ h: e.nativeEvent.layout.height, for: key })}
        style={[styles.menu, { left, top }, measured === null && styles.unseen]}
      >
        {actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="menuitem"
            onPress={() => {
              onClose();
              if (action.afterClose) setTimeout(action.onPress, AFTER_CLOSE_MS);
              else action.onPress();
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <Text style={[styles.label, action.destructive && styles.destructive]} numberOfLines={1}>
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </AppModal>
  );
}

const useStyles = makeStyles((c) => ({
  menu: {
    position: 'absolute',
    width: WIDTH,
    paddingVertical: 6,
    borderRadius: radii.popover,
    backgroundColor: c.surface,
    shadowColor: c.text,
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  unseen: { opacity: 0 },
  item: { paddingHorizontal: 14, paddingVertical: 9 },
  pressed: { backgroundColor: c.pressed },
  label: { fontSize: 15, color: c.text },
  destructive: { color: c.danger },
}));
