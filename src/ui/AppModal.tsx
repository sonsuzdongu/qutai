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
 * On a Mac every one of them appears and goes at once (UI-94, UI-100): a slide or a fade there only reads as a delay
 * after the click, and a screen opened from a menu had to wait for the menu's own to end. Phones and tablets keep the
 * animation each screen asks for.
 */
export function AppModal(props: ModalProps) {
  return (
    <Modal
      supportedOrientations={MODAL_ORIENTATIONS}
      {...props}
      animationType={isIosAppOnMac ? 'none' : props.animationType}
    />
  );
}
