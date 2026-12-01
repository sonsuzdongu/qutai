import ExpoModulesCore
import ObjectiveC
import UIKit

/// Home Screen quick actions (long-press the app icon; declared in Info.plist by plugins/withEntryPoints.js). Each
/// item's type is a qutai:// link; JavaScript takes them from here (each once) and handles them like any link to
/// the app (src/device/entryPoints.ts). Cold start: Expo's scene delegate forwards the launch shortcut to the app
/// delegate subscribers before JavaScript runs, so the queue keeps it until JavaScript asks.
public class QutaiEntryModule: Module {
  public func definition() -> ModuleDefinition {
    Name("QutaiEntry")
    Events("onEntry", "onShortcut", "onMouseButton")

    // On a Mac: no phantom status-bar / home-indicator insets (UI-79). Before JavaScript lays anything out.
    OnCreate {
      MacSafeArea.installIfNeeded()
      SystemCloseMenu.installIfNeeded()
      MacInputBar.installIfNeeded()
      MacMouseButtons.shared.installIfNeeded()
    }


    Function("takePending") { () -> [[String: Any]] in
      EntryQueue.shared.take()
    }

    /// Whether this iPhone/iPad build runs on an Apple Silicon Mac ("Designed for iPad"): the address bar starts at the
    /// top there and wide windows get the tab strip (UI-73, UI-74; src/device/macDevice.ts).
    /// Closes every screen presented over the app (Settings, and Backup inside it) at once, and answers when they are
    /// gone (DATA-40). Called just before the app starts again after a restore: a screen still presented then stayed on
    /// the Mac as an empty dark sheet over the restarted app, with nothing to close it (the owner, 2 Dec 2026).
    AsyncFunction("dismissPresented") { (promise: Promise) in
      DispatchQueue.main.async {
        let roots = UIApplication.shared.connectedScenes
          .compactMap { $0 as? UIWindowScene }
          .flatMap { $0.windows }
          .compactMap { $0.rootViewController }
          .filter { $0.presentedViewController != nil }
        guard !roots.isEmpty else {
          promise.resolve(false)
          return
        }
        var left = roots.count
        for root in roots {
          root.dismiss(animated: false) {
            left -= 1
            if left == 0 { promise.resolve(true) }
          }
        }
      }
    }

    Function("isiOSAppOnMac") { () -> Bool in
      ProcessInfo.processInfo.isiOSAppOnMac
    }

    /// Shares prepared files and/or text to another app after the user's tap on a card: the system share sheet
    /// (UIActivityViewController) with the text and every file, where the user picks the app (and in it the chat).
    /// Whether an app keeps the text next to a file is up to that app's share extension; the JavaScript side copies
    /// the text as well where it may not travel. Resolves with the chosen activity type, or "cancelled".
    AsyncFunction("shareFiles") { (options: [String: Any], promise: Promise) in
      let paths = options["paths"] as? [String] ?? []
      let text = options["text"] as? String
      let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].standardizedFileURL.path
      let subject = options["subject"] as? String ?? ""
      var items: [Any] = []
      if let text = text, !text.isEmpty {
        items.append(SharedText(text: text, subject: subject))
      }
      for path in paths {
        guard let url = URL(string: path), url.isFileURL else {
          promise.reject("ERR_SHARE_FILE", "Not a file URL")
          return
        }
        let standard = url.standardizedFileURL
        let parent = standard.deletingLastPathComponent().deletingLastPathComponent().lastPathComponent
        guard standard.path.hasPrefix(caches + "/"), parent == "outgoing" || parent == "outgoing-incognito",
              FileManager.default.fileExists(atPath: standard.path) else {
          promise.reject("ERR_SHARE_FILE", "Only prepared hand-out files can be shared")
          return
        }
        items.append(standard)
      }
      guard !items.isEmpty, let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_SHARE_UNAVAILABLE", "Nothing to share, or no screen to show the share sheet on")
        return
      }
      let controller = UIActivityViewController(activityItems: items, applicationActivities: nil)
      if let popover = controller.popoverPresentationController {
        popover.sourceView = presenter.view
        popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.maxY - 80, width: 0, height: 0)
        popover.permittedArrowDirections = []
      }
      controller.completionWithItemsHandler = { activityType, completed, _, _ in
        promise.resolve(completed ? (activityType?.rawValue ?? "completed") : "cancelled")
      }
      presenter.present(controller, animated: true)
    }
    .runOnQueue(.main)

    /// Keyboard shortcuts on a Mac and an iPad with a hardware keyboard (UI-76; the list and its titles come from
    /// src/ui/keyShortcuts.ts). Each item: id, input ("tab" for the Tab key), modifiers (command, shift, control,
    /// alternate), the title iPad shows while ⌘ is held and `hidden` (a second key for the same shortcut, not listed
    /// again). An empty list removes them.
    Function("setKeyShortcuts") { (items: [[String: Any]]) in
      // UIKit state: on the main thread (a sync function runs on the JavaScript thread).
      DispatchQueue.main.async { KeyShortcuts.shared.set(items) }
    }

    /// Whether the focused text field is composing text (marked text from a Japanese, Korean or Chinese keyboard):
    /// the address bar does not fill in an inline completion then, since changing the text would break it (UI-91).
    AsyncFunction("isComposingText") { () -> Bool in
      guard let field = UIResponder.qutaiFirstResponder() as? UITextInput else { return false }
      return field.markedTextRange != nil
    }
    .runOnQueue(.main)

    OnStartObserving("onEntry") {
      EntryQueue.shared.setListener { [weak self] in
        self?.sendEvent("onEntry", [:])
      }
    }

    OnStopObserving("onEntry") {
      EntryQueue.shared.setListener(nil)
    }

    OnStartObserving("onShortcut") {
      KeyShortcuts.shared.listener = { [weak self] id in
        self?.sendEvent("onShortcut", ["id": id])
      }
    }

    // A Mac's secondary and middle mouse buttons on Qutai's own controls (UI-100).
    OnStartObserving("onMouseButton") {
      MacMouseButtons.shared.listener = { [weak self] button, point in
        self?.sendEvent("onMouseButton", ["button": button, "x": point.x, "y": point.y])
      }
    }

    OnStopObserving("onMouseButton") {
      MacMouseButtons.shared.listener = nil
    }

    OnStopObserving("onShortcut") {
      KeyShortcuts.shared.listener = nil
    }
  }
}

/// The shared text, with an email subject for apps that ask for one (UIActivityItemSource).
final class SharedText: NSObject, UIActivityItemSource {
  let text: String
  let subject: String

  init(text: String, subject: String) {
    self.text = text
    self.subject = subject
  }

  func activityViewControllerPlaceholderItem(_ activityViewController: UIActivityViewController) -> Any {
    text
  }

  func activityViewController(_ activityViewController: UIActivityViewController, itemForActivityType activityType: UIActivity.ActivityType?) -> Any? {
    text
  }

  func activityViewController(_ activityViewController: UIActivityViewController, subjectForActivityType activityType: UIActivity.ActivityType?) -> String {
    subject
  }
}

public class QutaiEntryAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    let handled = shortcutItem.type.hasPrefix("qutai://")
    if handled {
      EntryQueue.shared.add(["url": shortcutItem.type])
    }
    completionHandler(handled)
  }
}

final class EntryQueue {
  static let shared = EntryQueue()

  private let lock = NSLock()
  private var items: [[String: Any]] = []
  private var listener: (() -> Void)?

  func setListener(_ listener: (() -> Void)?) {
    lock.lock()
    self.listener = listener
    lock.unlock()
  }

  func add(_ entry: [String: Any]) {
    lock.lock()
    items.append(entry)
    if items.count > 5 {
      items.removeFirst(items.count - 5)
    }
    let notify = listener
    lock.unlock()
    notify?()
  }

  func take() -> [[String: Any]] {
    lock.lock()
    defer { lock.unlock() }
    let taken = items
    items = []
    return taken
  }
}

/// The app's keyboard shortcuts (UI-76). They are given to UIKit through the app delegate's `keyCommands`: the app
/// delegate is the last responder of every chain (after the window and UIApplication), so they work whatever has focus,
/// a page, a text field, a modal screen or nothing at all, while a focused text field still handles its own editing
/// keys first (⌘C, ⌘V, ⌘X, ⌘A, ⌘Z are never registered here). No change to ios/ or the AppDelegate source: the getter
/// is added to the delegate's class at run time, keeping any commands it or its superclass already gives.
final class KeyShortcuts {
  static let shared = KeyShortcuts()
  var listener: ((String) -> Void)?
  private(set) var commands: [UIKeyCommand] = []
  private var installed = false

  func set(_ items: [[String: Any]]) {
    install()
    // ⌥Space (id "voice", UI-81) is the keyboard's Qutai button: its press and release are watched in sendEvent below;
    // its key command only lists it in iPad's ⌘-hold overlay and keeps the key from typing into a field.
    voiceEnabled = items.contains { $0["id"] as? String == "voice" }
    if voiceEnabled { installPressWatch() } else { voiceDown = false }
    commands = items.compactMap { item in
      guard let id = item["id"] as? String, let input = item["input"] as? String, !input.isEmpty else { return nil }
      var flags: UIKeyModifierFlags = []
      for modifier in item["modifiers"] as? [String] ?? [] {
        switch modifier {
        case "command": flags.insert(.command)
        case "shift": flags.insert(.shift)
        case "control": flags.insert(.control)
        case "alternate": flags.insert(.alternate)
        default: break
        }
      }
      let command = UIKeyCommand(
        title: item["title"] as? String ?? "",
        image: nil,
        action: #selector(UIResponder.qutaiKeyShortcut(_:)),
        input: KeyShortcuts.keyInput(input),
        modifierFlags: flags,
        propertyList: id
      )
      // A second key for the same shortcut (⌘= for ⌘+): works, but isn't listed again in iPad's ⌘-hold overlay.
      if item["hidden"] as? Bool == true { command.attributes = .hidden }
      if #available(iOS 15.0, *) {
        // Ours wins over the system's own use of a key (⌃Tab, ⌘[), as in desktop browsers.
        command.wantsPriorityOverSystemBehavior = true
      }
      return command
    }
  }

  /// The key as UIKeyCommand takes it: named keys ("tab", the arrows and Escape for the address bar's suggestions,
  /// UI-88) or the character itself.
  static func keyInput(_ input: String) -> String {
    switch input {
    case "tab": return "\t"
    case "up": return UIKeyCommand.inputUpArrow
    case "down": return UIKeyCommand.inputDownArrow
    case "escape": return UIKeyCommand.inputEscape
    default: return input
    }
  }

  fileprivate func fire(_ id: String) {
    // The voice key's own command: its press and release come from watch(_:).
    if id == "voice" { return }
    listener?(id)
  }

  private var voiceEnabled = false
  private var voiceDown = false
  private var pressWatchInstalled = false

  /// Sees every key press on its way in (without taking it): ⌥Space down reports "voiceDown", the Space key coming up
  /// afterwards (whether or not ⌥ is still held) "voiceUp".
  private func installPressWatch() {
    guard !pressWatchInstalled else { return }
    pressWatchInstalled = true
    // The window losing focus (another app, a Mac's menu, the app going away) ends a held ⌥Space: its key-up may
    // never come here (UI-81).
    for name in [UIApplication.willResignActiveNotification, UIScene.willDeactivateNotification] {
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { _ in
        KeyShortcuts.shared.voiceLost()
      }
    }
    let selector = #selector(UIApplication.sendEvent(_:))
    guard let method = class_getInstanceMethod(UIApplication.self, selector) else { return }
    typealias Send = @convention(c) (UIApplication, Selector, UIEvent) -> Void
    let original = unsafeBitCast(method_getImplementation(method), to: Send.self)
    let block: @convention(block) (UIApplication, UIEvent) -> Void = { app, event in
      if let presses = event as? UIPressesEvent { KeyShortcuts.shared.watch(presses) }
      original(app, selector, event)
    }
    method_setImplementation(method, imp_implementationWithBlock(block))
  }

  fileprivate func voiceLost() {
    guard voiceDown else { return }
    voiceDown = false
    listener?("voiceCancel")
  }

  private func watch(_ event: UIPressesEvent) {
    guard voiceEnabled else { return }
    for press in event.allPresses {
      guard let key = press.key, key.keyCode == .keyboardSpacebar else { continue }
      switch press.phase {
      case .began:
        let others = key.modifierFlags.subtracting([.alternate, .alphaShift, .numericPad])
        if !voiceDown, key.modifierFlags.contains(.alternate), others.isEmpty {
          voiceDown = true
          listener?("voiceDown")
        }
      case .ended, .cancelled:
        if voiceDown {
          voiceDown = false
          listener?("voiceUp")
        }
      default:
        break
      }
    }
  }

  private func install() {
    guard !installed, let delegate = UIApplication.shared.delegate as? UIResponder else { return }
    installed = true
    let cls: AnyClass = type(of: delegate)
    let selector = #selector(getter: UIResponder.keyCommands)
    typealias Getter = @convention(c) (AnyObject, Selector) -> NSArray?
    // What the class gives today (its own getter, or the inherited one): kept in front of ours.
    let previous = class_getMethodImplementation(cls, selector).map { unsafeBitCast($0, to: Getter.self) }
    let block: @convention(block) (AnyObject) -> NSArray? = { object in
      let existing = (previous?(object, selector) as? [UIKeyCommand]) ?? []
      return (existing + KeyShortcuts.shared.commands) as NSArray
    }
    let imp = imp_implementationWithBlock(block)
    if let method = class_getInstanceMethod(cls, selector), !class_addMethod(cls, selector, imp, method_getTypeEncoding(method)) {
      // The class defines keyCommands itself: replace it with ours, which still calls the original first.
      method_setImplementation(method, imp)
    }
  }
}

extension UIResponder {
  /// The action of every shortcut: found on the first responder, wherever focus is, and handed to JavaScript.
  @objc func qutaiKeyShortcut(_ sender: UIKeyCommand) {
    guard let id = sender.propertyList as? String else { return }
    KeyShortcuts.shared.fire(id)
  }
}

/// On a Mac ("Designed for iPad"), UIKit still reports top and bottom safe-area insets for a status bar and a home
/// indicator the window doesn't have, which left an empty band under the macOS title bar (UI-79). Every view's
/// `safeAreaInsets` getter drops them there, so React Native's SafeAreaView and SafeAreaProvider (and so every inset the
/// app reads), modal screens and web pages' `env(safe-area-inset-*)` start right under the title bar. Left and right
/// insets are kept. iPhone and iPad: not installed. The window's raw insets are logged once per value ("Qutai Mac safe
/// area"), to check what macOS reports.
enum MacSafeArea {
  private static var installed = false
  private static var logged = Set<String>()

  static func installIfNeeded() {
    guard ProcessInfo.processInfo.isiOSAppOnMac, !installed else { return }
    installed = true
    let selector = #selector(getter: UIView.safeAreaInsets)
    guard let method = class_getInstanceMethod(UIView.self, selector) else { return }
    typealias Getter = @convention(c) (UIView, Selector) -> UIEdgeInsets
    let original = unsafeBitCast(method_getImplementation(method), to: Getter.self)
    let block: @convention(block) (UIView) -> UIEdgeInsets = { view in
      var insets = original(view, selector)
      if view is UIWindow || view.window?.rootViewController?.view === view { note(insets) }
      insets.top = 0
      insets.bottom = 0
      return insets
    }
    method_setImplementation(method, imp_implementationWithBlock(block))
  }

  private static func note(_ insets: UIEdgeInsets) {
    let key = "top=\(insets.top) left=\(insets.left) bottom=\(insets.bottom) right=\(insets.right)"
    guard !logged.contains(key) else { return }
    logged.insert(key)
    NSLog("Qutai Mac safe area (window or root view, before UI-79): %@", key)
  }
}
/// On a Mac, a click with the secondary or the middle mouse button anywhere in Qutai's window is reported to JavaScript
/// with its place in the window (UI-100): the tab strip and the tab screen open a tab's or a group's menu there, and the
/// middle button closes a tab. UIKit hands such clicks only to recognizers that ask for that button, so React Native's
/// own touch and pointer handling never sees them (seen on the owner's Mac, 1 Dec 2026: hover arrived, the secondary
/// button did not). The recognizers never take the click away: a page's own context menu still opens.
final class MacMouseButtons: NSObject, UIGestureRecognizerDelegate, UIContextMenuInteractionDelegate {
  static let shared = MacMouseButtons()
  /// (button, place): 2 is the secondary button, 1 the middle one, as in a web page's `MouseEvent.button`.
  var listener: ((Int, CGPoint) -> Void)?
  private var installed = false
  private let windows = NSHashTable<UIWindow>.weakObjects()

  func installIfNeeded() {
    guard ProcessInfo.processInfo.isiOSAppOnMac, !installed else { return }
    installed = true
    NotificationCenter.default.addObserver(forName: UIWindow.didBecomeKeyNotification, object: nil, queue: .main) { [weak self] note in
      if let window = note.object as? UIWindow { self?.attach(window) }
    }
    DispatchQueue.main.async { [weak self] in
      for scene in UIApplication.shared.connectedScenes {
        (scene as? UIWindowScene)?.windows.forEach { self?.attach($0) }
      }
    }
  }

  private func attach(_ window: UIWindow) {
    guard !windows.contains(window) else { return }
    windows.add(window)
    // The secondary button reaches an iPad app on a Mac as a request for a context menu, not as a click a recognizer
    // can ask for (seen in the log on the owner's Mac: no touch with that button ever arrived). So the window answers
    // that request: it reports the place and shows no menu of its own.
    window.addInteraction(UIContextMenuInteraction(delegate: self))
    for (mask, action) in [
      (UIEvent.ButtonMask.secondary, #selector(secondary(_:))),
      (UIEvent.ButtonMask.button(3), #selector(middle(_:))),
    ] {
      let tap = UITapGestureRecognizer(target: self, action: action)
      tap.buttonMaskRequired = mask
      tap.allowedTouchTypes = [NSNumber(value: UITouch.TouchType.indirectPointer.rawValue)]
      tap.cancelsTouchesInView = false
      tap.delaysTouchesBegan = false
      tap.delaysTouchesEnded = false
      tap.delegate = self
      window.addGestureRecognizer(tap)
    }
  }

  func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configurationForMenuAtLocation location: CGPoint
  ) -> UIContextMenuConfiguration? {
    listener?(2, location)
    return nil
  }

  @objc private func secondary(_ tap: UITapGestureRecognizer) { report(2, tap) }
  @objc private func middle(_ tap: UITapGestureRecognizer) { report(1, tap) }

  private func report(_ button: Int, _ tap: UITapGestureRecognizer) {
    guard tap.state == .ended, let view = tap.view else { return }
    listener?(button, tap.location(in: view))
  }

  func gestureRecognizer(
    _ gestureRecognizer: UIGestureRecognizer,
    shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
  ) -> Bool {
    true
  }
}

/// On a Mac, Qutai's own text fields (the address bar, the message field, Settings) show no iPad-style bar at the bottom
/// of the window while they have the cursor (UI-77, UI-95): the bar with shortcut buttons is for an iPad's on-screen
/// keyboard and is useless with a real one. The web views hide theirs themselves (react-native-webview patch); this
/// covers every UITextField and UITextView, by emptying the field's input assistant when it starts editing.
enum MacInputBar {
  private static var installed = false

  static func installIfNeeded() {
    guard ProcessInfo.processInfo.isiOSAppOnMac, !installed else { return }
    installed = true
    for name in [UITextField.textDidBeginEditingNotification, UITextView.textDidBeginEditingNotification] {
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { note in
        let item = (note.object as? UITextField)?.inputAssistantItem ?? (note.object as? UITextView)?.inputAssistantItem
        guard let item = item else { return }
        if item.leadingBarButtonGroups.isEmpty && item.trailingBarButtonGroups.isEmpty { return }
        item.leadingBarButtonGroups = []
        item.trailingBarButtonGroups = []
        (note.object as? UIResponder)?.reloadInputViews()
      }
    }
  }
}

/// On a Mac and an iPad, the system menu bar has File › Close (⌘W), which closes the window, and with Qutai's single
/// window quits the app. It could take ⌘W before the app's own "close tab" key command (UI-76), so ⌘W sometimes closed
/// the app instead of the tab (owner, 26 Nov 2026). The item is removed from the main menu, so ⌘W always reaches the
/// app's key command and only ever closes the current tab (UI-86). The window still closes from its red button. Added
/// to the app delegate's class at run time (no change to ios/), keeping whatever menu building it already does.
enum SystemCloseMenu {
  private static var installed = false

  static func installIfNeeded() {
    DispatchQueue.main.async {
      guard UIDevice.current.userInterfaceIdiom == .pad, !installed,
            let delegate = UIApplication.shared.delegate as? UIResponder else { return }
      installed = true
      let cls: AnyClass = type(of: delegate)
      let selector = #selector(UIResponder.buildMenu(with:))
      typealias Build = @convention(c) (AnyObject, Selector, UIMenuBuilder) -> Void
      let previous = class_getMethodImplementation(cls, selector).map { unsafeBitCast($0, to: Build.self) }
      let block: @convention(block) (AnyObject, UIMenuBuilder) -> Void = { object, builder in
        previous?(object, selector, builder)
        guard builder.system == .main else { return }
        builder.remove(menu: .close)
        // The system's Format menu (Font › Show Fonts is ⌘T, Bold ⌘B, …) took ⌘T from "New tab" while a text
        // field had the cursor, as the address bar does on a new tab (seen on the owner's Mac, 1 Dec 2026). A browser
        // has no use for it, so it goes (UI-86).
        builder.remove(menu: .format)
        NSLog("Qutai menu: system Close (⌘W) removed")
      }
      let imp = imp_implementationWithBlock(block)
      if let method = class_getInstanceMethod(cls, selector), !class_addMethod(cls, selector, imp, method_getTypeEncoding(method)) {
        method_setImplementation(method, imp)
      }
      // The menu bar was built at launch, before this ran.
      UIMenuSystem.main.setNeedsRebuild()
    }
  }
}

/// The view that has the keyboard, found by sending an action nobody else answers down the responder chain.
private weak var qutaiFoundResponder: UIResponder?

extension UIResponder {
  static func qutaiFirstResponder() -> UIResponder? {
    qutaiFoundResponder = nil
    UIApplication.shared.sendAction(#selector(qutaiNoteFirstResponder), to: nil, from: nil, for: nil)
    return qutaiFoundResponder
  }

  @objc fileprivate func qutaiNoteFirstResponder() {
    qutaiFoundResponder = self
  }
}

