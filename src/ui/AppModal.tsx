import { type ReactNode, useState } from 'react';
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
 * Two things every Modal in Qutai gets here.
 *
 * What it showed stays in it until it has gone (UI-105). Most screens take their content away the moment they are
 * told to close (`{visible && <Content />}`, so they open fresh the next time), and the window then closed empty: on a
 * Mac a white sheet flashed where Settings had been (the owner's recording, 1 Dec 2026). The last content is kept
 * while the Modal closes; React Native stops drawing a closed Modal's content itself, so the screen still starts
 * fresh the next time.
 *
 * On a Mac everything appears and goes at once (UI-94, UI-100): a slide or a fade there only reads as a delay after
 * the click, and a screen opened from a menu would wait for the menu's own. Phones and tablets keep the animation
 * each screen asks for.
 */
export function AppModal(props: ModalProps) {
  const { children, visible, onDismiss } = props;
  const open = visible !== false;
  const [kept, setKept] = useState<ReactNode>(null);
  if (open && kept !== children) setKept(children);
  return (
    <Modal
      supportedOrientations={MODAL_ORIENTATIONS}
      {...props}
      animationType={isIosAppOnMac ? 'none' : props.animationType}
      onDismiss={() => {
        setKept(null);
        onDismiss?.();
      }}
    >
      {open ? children : kept}
    </Modal>
  );
}
