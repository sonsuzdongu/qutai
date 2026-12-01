#import <Foundation/Foundation.h>
#import <React/RCTConstants.h>

// On a Mac (the iOS build on Apple Silicon) Qutai's own controls hear the mouse: which button was pressed (the
// secondary button opens a tab's or a group's menu, the middle one closes a tab) and the pointer coming over and
// leaving a control (a tab's title on hover): UI-100 in docs/design/27-interface.md. React Native sends these "pointer
// events" only when asked to, and decides it when the first screen is made, so it is asked here, when the app's code
// is loaded and before anything is drawn. iPhone and iPad are left as they are: touches there need none of it.
__attribute__((constructor)) static void QutaiEnablePointerEventsOnMac(void)
{
  if (@available(iOS 14.0, *)) {
    if ([NSProcessInfo processInfo].isiOSAppOnMac) {
      RCTSetDispatchW3CPointerEvents(YES);
    }
  }
}
