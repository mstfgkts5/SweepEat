import UIKit
import Capacitor
import WebKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// The app's screen. Same as Capacitor's own, plus one thing: it tells the page how tall the
// status bar / notch and the home bar are, in the --safe-area-inset-* CSS variables that
// src/index.css reads first. On the TestFlight build (December 2026) the page got 0 for
// env(safe-area-inset-top), so the top bar sat under the clock and battery.
class KaydirakViewController: CAPBridgeViewController {
    private var sharedInsets: UIEdgeInsets?
    private var loadingObservation: NSKeyValueObservation?

    override func viewDidLoad() {
        super.viewDidLoad()
        // The first layout comes before the app's page has loaded, so what was sent then was
        // lost. Send the sizes again every time a page finishes loading.
        loadingObservation = webView?.observe(\.isLoading, options: [.new]) { [weak self] webView, _ in
            guard !webView.isLoading else { return }
            DispatchQueue.main.async {
                self?.sharedInsets = nil
                self?.shareSafeArea()
            }
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        sharedInsets = nil
        shareSafeArea()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        shareSafeArea()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        shareSafeArea()
    }

    private func shareSafeArea() {
        guard let webView = webView else { return }
        let insets = view.safeAreaInsets
        if insets == sharedInsets { return }
        sharedInsets = insets
        let script = """
        (function () {
          var s = document.documentElement.style;
          s.setProperty('--safe-area-inset-top', '\(insets.top)px');
          s.setProperty('--safe-area-inset-bottom', '\(insets.bottom)px');
          s.setProperty('--safe-area-inset-left', '\(insets.left)px');
          s.setProperty('--safe-area-inset-right', '\(insets.right)px');
        })();
        """
        // Only counted as sent once the page took it; otherwise the next layout or load tries again.
        webView.evaluateJavaScript(script) { [weak self] _, error in
            if error != nil { self?.sharedInsets = nil }
        }
    }
}
