import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Whether the focused text field is in the middle of composing text: a Japanese, Korean or Chinese keyboard shows
 * what is being composed as marked text, and on Android a keyboard may compose ordinary words too (the underlined
 * word). Changing the field's text then would break it, so the address bar asks before it fills in an inline
 * completion (UI-91). Native on iOS and Android (modules/qutai-entry); a binary built before the native method
 * existed cannot tell, and gets no inline completion.
 */
type NativeComposing = { isComposingText?(): Promise<boolean> };

const native =
  Platform.OS === 'ios' || Platform.OS === 'android'
    ? requireOptionalNativeModule<NativeComposing>('QutaiEntry')
    : null;

export const canTellComposing = typeof native?.isComposingText === 'function';

/** True while text is being composed, and when it cannot be told (so nothing is completed then). */
export async function isComposingText(): Promise<boolean> {
  if (typeof native?.isComposingText !== 'function') return true;
  try {
    return (await native.isComposingText()) === true;
  } catch {
    return true;
  }
}
