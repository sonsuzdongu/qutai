/**
 * The kind of device the app runs on, for Qutai's server (`ACC-58`): one of five words, never a model name or a system
 * version. Pure, so the tests can call it; `currentDeviceKind` (deviceKindNow.ts) reads the phone.
 *
 * - An iOS build running on a Mac ("Designed for iPad") is a Mac, whatever else iOS says about it.
 * - iOS otherwise: iPad when React Native says so, else iPhone.
 * - Android: a tablet when the screen's shorter side is at least 600 dp, Android's own line between phone and tablet
 *   layouts (`sw600dp`); so a foldable counts as what it is when the app renews its sign-in: a tablet while open.
 * - Anything else (the web preview): nothing is sent.
 */
export const DEVICE_KINDS = ['iphone', 'ipad', 'mac', 'android_phone', 'android_tablet'] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

/** From this accepted pro privacy policy version on, the app sends the device kind and the server keeps it. */
export const DEVICE_KIND_MIN_LEGAL_VERSION = 10;

export const TABLET_MIN_DP = 600;

export function deviceKindOf(d: { os: string; isMac: boolean; isPad: boolean; shorterSideDp: number }): DeviceKind | undefined {
  if (d.os === 'ios') return d.isMac ? 'mac' : d.isPad ? 'ipad' : 'iphone';
  if (d.os === 'android') return d.shorterSideDp >= TABLET_MIN_DP ? 'android_tablet' : 'android_phone';
  return undefined;
}

/** What goes with a renewal of the sign-in: the kind, only once the user accepted the policy that describes it. */
export function deviceKindToSend(kind: DeviceKind | undefined, acceptedLegalVersion: number): DeviceKind | undefined {
  return acceptedLegalVersion >= DEVICE_KIND_MIN_LEGAL_VERSION ? kind : undefined;
}
