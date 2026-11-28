import { Dimensions, Platform } from 'react-native';
import { deviceKindOf, type DeviceKind } from './deviceKind';
import { isIosAppOnMac } from './macDevice';

/** The kind of device this is right now (`ACC-58`); the screen is read each time, for a foldable. */
export function currentDeviceKind(): DeviceKind | undefined {
  const screen = Dimensions.get('screen');
  return deviceKindOf({
    os: Platform.OS,
    isMac: isIosAppOnMac,
    isPad: (Platform as { isPad?: boolean }).isPad === true,
    shorterSideDp: Math.min(screen.width, screen.height),
  });
}
