import { Modal, type ModalProps } from 'react-native';
import { isIosAppOnMac } from '../device/macDevice';

/**
 * iOS shows a Modal only in the orientations it lists, and React Native's default is portrait alone: opening one
 * with the phone on its side would turn the whole app back to portrait. Every Modal in Qutai is this one, which
 * allows them all (the Info.plist still limits it: no upside-down on an iPhone). Android ignores the list.
 * docs/landscape.md; `npm run test:layout` checks that no other file imports Modal from react-native.
 */
export const MODAL_ORIENTATIONS: ModalProps['supportedOrientations'] = [
  'portrait',
  'portrait-upside-down',
  'landscape-left',
  'landscape-right',
];

/**
 * On a Mac a screen or sheet appears at once (UI-94, UI-100): a slide or a fade there only reads as a delay after the
 * click. It still goes with the animation it asks for (UI-105): closed without one, a page showed for a moment emptied,
 * or the window behind it snapped back, which read as a glitch. Menus and sheets over a dimmed page (transparent ones)
 * come and go at once, so what a menu opens is never kept waiting behind it. Phones and tablets keep the animation
 * each screen asks for, both ways.
 */
export function AppModal(props: ModalProps) {
  const animationType = !isIosAppOnMac
    ? props.animationType
    : props.transparent || props.visible !== false
      ? 'none'
      : props.animationType;
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} {...props} animationType={animationType} />;
}
