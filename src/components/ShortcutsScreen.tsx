import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isIosAppOnMac } from '../device/macDevice';
import { t } from '../i18n';
import { AppModal } from '../ui/AppModal';
import { shortcutList } from '../ui/keyShortcuts';
import { makeStyles, radii } from '../ui/theme';
import { MODAL_SCREEN_EDGES } from './BottomSheet';
import { ScreenHeader } from './ScreenHeader';

/**
 * Settings › About › Keyboard shortcuts (UI-102): what the keyboard does on a Mac and on an iPad with a keyboard
 * (the list is the one the app registers, src/ui/keyShortcuts.ts), and on a Mac what the mouse does on tabs and links.
 */
export function ShortcutsScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && <ShortcutsContent onClose={onClose} />}
    </AppModal>
  );
}

function ShortcutsContent({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const mouse: [string, string][] = [
    [t('shortcuts.mouseSecondary'), t('shortcuts.mouseSecondaryDoes')],
    [t('shortcuts.mouseMiddle'), t('shortcuts.mouseMiddleDoes')],
    [t('shortcuts.mouseLink'), t('shortcuts.mouseLinkDoes')],
    [t('shortcuts.mouseDrag'), t('shortcuts.mouseDragDoes')],
  ];
  return (
    <SafeAreaView style={styles.container} edges={MODAL_SCREEN_EDGES}>
      <ScreenHeader title={t('settings.shortcuts')} right={{ label: t('common.done'), onPress: onClose }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {shortcutList().map((s, i) => (
            <View key={s.keys} style={[styles.row, i > 0 && styles.divided]}>
              <Text style={styles.what}>{t(s.title.key, s.title.values)}</Text>
              <Text style={styles.keys}>{s.keys}</Text>
            </View>
          ))}
        </View>
        {isIosAppOnMac && (
          <>
            <Text style={styles.heading} accessibilityRole="header">
              {t('shortcuts.mouse')}
            </Text>
            <View style={styles.card}>
              {mouse.map(([what, does], i) => (
                <View key={what} style={[styles.mouseRow, i > 0 && styles.divided]}>
                  <Text style={styles.what}>{what}</Text>
                  <Text style={styles.does}>{does}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  container: { flex: 1, backgroundColor: c.bg },
  content: { padding: 16, paddingBottom: 32 },
  card: { borderRadius: radii.card, backgroundColor: c.surface, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  mouseRow: { paddingVertical: 11, gap: 2 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  what: { flex: 1, fontSize: 15, color: c.text },
  keys: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
  does: { fontSize: 13, color: c.textSecondary },
  heading: { fontSize: 13, fontWeight: '600', color: c.textSecondary, marginTop: 20, marginBottom: 8, marginLeft: 4 },
}));
