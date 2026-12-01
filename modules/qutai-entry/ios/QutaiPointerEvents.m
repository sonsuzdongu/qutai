#import <Foundation/Foundation.h>
#import <React/RCTConstants.h>

// On a Mac (the iOS build on Apple Silicon) Qutai's own controls hear the mouse: which button was pressed (the
// secondary button opens a tab's or a group's menu, the middle one closes a tab) and the pointer coming over and
// leaving a control (a tab's title on hover): UI-100 in docs/design/27-interface.md. React Native sends these "pointer
// events" only when asked to, and decides it when the first screen is made, so it is asked here, as the app's code is
// loaded and before anything is drawn. iPhone and iPad are left as they are: touches there need none of it.
//
// An Objective-C class with +load, not a plain C constructor: this code is linked into the app as a static library,
// and the linker keeps a file from one only when something refers to it or it holds a class (-ObjC). A file with a
// constructor alone was left out, and the switch never ran (seen on the owner's Mac, 1 Dec 2026).
@interface QutaiPointerEvents : NSObject
@end

@implementation QutaiPointerEvents

+ (void)load
{
  if (@available(iOS 14.0, *)) {
    if ([NSProcessInfo processInfo].isiOSAppOnMac) {
      RCTSetDispatchW3CPointerEvents(YES);
    }
  }
}

@end
