import UIKit
import Flutter

@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    if let controller = window?.rootViewController as? FlutterViewController {
      let channel = FlutterMethodChannel(
        name: "com.siantri.app/storage",
        binaryMessenger: controller.binaryMessenger
      )
      channel.setMethodCallHandler { call, result in
        let args = call.arguments as? [String: Any]
        let key = args?["key"] as? String
        let defaults = UserDefaults.standard
        switch call.method {
        case "getString":
          result(key != nil ? defaults.string(forKey: key!) : nil)
        case "setString":
          if let k = key, let val = args?["value"] as? String {
            defaults.set(val, forKey: k)
          }
          result(nil)
        case "remove":
          if let k = key {
            defaults.removeObject(forKey: k)
          }
          result(nil)
        default:
          result(FlutterMethodNotImplemented)
        }
      }
    }
    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
