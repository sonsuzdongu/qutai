import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type NativeScreens = { dismissPresented?: () => Promise<boolean> };

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<NativeScreens>('QutaiEntry') : null;

/**
 * Closes every screen presented over the app at once and waits until they are gone (DATA-40), at most `ms`.
 * For just before the app starts itself again: a screen still presented then stayed on as an empty sheet with
 * nothing to close it (seen on a Mac after a restore). Nothing to do on Android, or on a binary built before the
 * native function existed.
 */
export async function dismissPresentedScreens(ms = 1000): Promise<void> {
  if (typeof native?.dismissPresented !== 'function') return;
  await Promise.race([native.dismissPresented().catch(() => false), new Promise((resolve) => setTimeout(resolve, ms))]);
}
