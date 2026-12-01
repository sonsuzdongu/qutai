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
 * On a Mac, menus and sheets over a dimmed page (transparent ones) come and go at once, so what a menu opens is never
 * kept waiting behind its fade (UI-94). Screens (page sheets, full screens) keep the animation they ask for, both
 * ways, as on phones and tablets (UI-105): shown or closed without one, or with one only on the way out, a screen
 * glitched or flashed white as it closed.
 */
export function AppModal(props: ModalProps) {
  const animationType = isIosAppOnMac && props.transparent ? 'none' : props.animationType;
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} {...props} animationType={animationType} />;
}
