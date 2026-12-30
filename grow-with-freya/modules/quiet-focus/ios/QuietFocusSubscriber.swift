import ExpoModulesCore
import GameController
import ObjectiveC
import UIKit

public final class QuietFocusSubscriber: ExpoAppDelegateSubscriber {
  private typealias Container = @convention(c) (UIView, Selector) -> UIFocusItemContainer?
  private static let focusKeys: Set<GCKeyCode> = [.tab, .upArrow, .downArrow, .leftArrow, .rightArrow]
  private weak var rootView: UIView?
  private var keyboardInUse = false

  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    guard UIDevice.current.userInterfaceIdiom == .pad, quietenRootView() else { return false }
    let centre = NotificationCenter.default
    centre.addObserver(self, selector: #selector(listen), name: .GCKeyboardDidConnect, object: nil)
    centre.addObserver(self, selector: #selector(rest), name: .GCKeyboardDidDisconnect, object: nil)
    centre.addObserver(self, selector: #selector(rest), name: UIApplication.didEnterBackgroundNotification, object: nil)
    listen()

    return false
  }

  private func quietenRootView() -> Bool {
    let selector = #selector(getter: UIFocusEnvironment.focusItemContainer)
    guard let root = NSClassFromString("RCTSurfaceHostingView"),
      let inherited = class_getMethodImplementation(UIView.self, selector),
      let method = class_getInstanceMethod(UIView.self, selector)
    else { return false }
    let everything = unsafeBitCast(inherited, to: Container.self)
    let offered: @convention(block) (UIView) -> UIFocusItemContainer? = { [weak self] view in
      guard let self else { return everything(view, selector) }
      self.rootView = view

      return self.keyboardInUse ? everything(view, selector) : nil
    }

    return class_addMethod(root, selector, imp_implementationWithBlock(offered), method_getTypeEncoding(method))
  }

  @objc private func listen() {
    GCKeyboard.coalesced?.keyboardInput?.keyChangedHandler = { [weak self] _, _, key, pressed in
      guard pressed, Self.focusKeys.contains(key) else { return }
      DispatchQueue.main.async { self?.wake() }
    }
  }

  @objc private func rest() {
    DispatchQueue.main.async { [weak self] in self?.keyboardInUse = false }
  }

  private func wake() {
    guard !keyboardInUse, let rootView else { return }
    keyboardInUse = true
    UIFocusSystem.focusSystem(for: rootView)?.requestFocusUpdate(to: rootView)
  }
}
