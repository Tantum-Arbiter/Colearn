import ExpoModulesCore
import UIKit

public class DevicePerformanceModule: Module {
  private let frames = FrameWatcher()

  public func definition() -> ModuleDefinition {
    Name("DevicePerformance")

    Function("processAgeMs") { () -> Double? in
      ProcessReadings.ageMs()
    }

    AsyncFunction("device") { () -> [String: Any] in
      [
        "platform": "ios",
        "model": ProcessReadings.model(),
        "osVersion": UIDevice.current.systemVersion,
        "totalMemoryMB": Int(ProcessInfo.processInfo.physicalMemory / 1_048_576),
        "maxRefreshHz": UIScreen.main.maximumFramesPerSecond,
        "simulator": isSimulator,
        "appVersion": bundleValue("CFBundleShortVersionString"),
        "appBuild": bundleValue("CFBundleVersion")
      ]
    }.runOnQueue(.main)

    AsyncFunction("sample") { () -> [String: Any?] in
      let device = UIDevice.current
      device.isBatteryMonitoringEnabled = true
      let heat = ProcessInfo.processInfo.thermalState
      return [
        "cpuTimeMs": ProcessReadings.cpuTimeMs(),
        "memoryMB": ProcessReadings.memoryMB(),
        "availableMemoryMB": ProcessReadings.availableMemoryMB(),
        "thermal": thermalName(heat),
        "thermalRaw": heat.rawValue,
        "thermalHeadroom": nil,
        "batteryPercent": device.batteryLevel >= 0 ? Double(device.batteryLevel) * 100 : nil,
        "batteryTemperatureC": nil,
        "charging": device.batteryState == .unknown ? nil : device.batteryState != .unplugged,
        "lowPowerMode": ProcessInfo.processInfo.isLowPowerModeEnabled
      ]
    }.runOnQueue(.main)

    AsyncFunction("startFrames") {
      self.frames.start()
    }.runOnQueue(.main)

    AsyncFunction("drainFrames") { () -> [String: Any] in
      self.frames.drain()
    }.runOnQueue(.main)

    AsyncFunction("stopFrames") {
      self.frames.stop()
    }.runOnQueue(.main)

    AsyncFunction("setKeepAwake") { (awake: Bool) in
      UIApplication.shared.isIdleTimerDisabled = awake
    }.runOnQueue(.main)

    AsyncFunction("appendLine") { (sessionId: String, line: String) in
      try SessionFile.append(line, to: sessionId)
    }

    OnAppEntersForeground {
      self.frames.forget()
    }

    OnDestroy {
      let frames = self.frames
      DispatchQueue.main.async {
        frames.stop()
      }
    }
  }
}

private var isSimulator: Bool {
  #if targetEnvironment(simulator)
  return true
  #else
  return false
  #endif
}

private func bundleValue(_ key: String) -> String {
  Bundle.main.object(forInfoDictionaryKey: key) as? String ?? "unknown"
}

private func thermalName(_ state: ProcessInfo.ThermalState) -> String {
  switch state {
  case .nominal: return "nominal"
  case .fair: return "fair"
  case .serious: return "serious"
  case .critical: return "critical"
  @unknown default: return "unknown"
  }
}
