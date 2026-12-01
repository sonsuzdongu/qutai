import { requireOptionalNativeModule } from 'expo';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * A Mac's secondary and middle mouse buttons on Qutai's own controls (UI-100). The native side (modules/qutai-entry,
 * `MacMouseButtons`) reports each such click with its place in the window; React Native's own touch and pointer
 * events never carry them. Nothing happens on iPhone, iPad or Android, or on a binary built before the event existed.
 *
 * Several parts of the screen can ask for the clicks (the tab strip, and the tab screen over it); only the one that
 * asked last gets them, so a click on the tab screen never reaches the strip behind it.
 */
export type MouseButton = 'secondary' | 'middle';
type Handler = (button: MouseButton, x: number, y: number) => void;
type NativeMouse = {
  addListener?: (name: 'onMouseButton', fn: (event: { button?: number; x?: number; y?: number }) => void) => { remove: () => void };
};

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<NativeMouse>('QutaiEntry') : null;
const handlers: { current: Handler }[] = [];
let subscribed = false;

function subscribe() {
  if (subscribed || typeof native?.addListener !== 'function') return;
  subscribed = true;
  native.addListener('onMouseButton', (event) => {
    const top = handlers[handlers.length - 1];
    if (!top || typeof event?.x !== 'number' || typeof event?.y !== 'number') return;
    if (event.button === 2) top.current('secondary', event.x, event.y);
    else if (event.button === 1) top.current('middle', event.x, event.y);
  });
}

/** Hears the clicks while mounted and `on`, and while nothing mounted later asks for them too. */
export function useMouseButtons(on: boolean, onButton: Handler) {
  const handler = useRef(onButton);
  useEffect(() => {
    handler.current = onButton;
  });
  useEffect(() => {
    if (!on) return;
    subscribe();
    handlers.push(handler);
    return () => {
      const at = handlers.indexOf(handler);
      if (at >= 0) handlers.splice(at, 1);
    };
  }, [on]);
}
