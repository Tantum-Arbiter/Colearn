package expo.modules.deviceperformance

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.display.DisplayManager
import android.os.BatteryManager
import android.os.Build
import android.os.Debug
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.Process
import android.os.SystemClock
import android.view.Display
import android.view.WindowManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class InvalidSessionException(sessionId: String) :
  CodedException("'$sessionId' is not a valid performance session id")

class DevicePerformanceModule : Module() {
  private val frames = FrameWatcher()
  private var headroom: Double? = null
  private var headroomReadAt = 0L

  private val refreshListener = object : DisplayManager.DisplayListener {
    private var refreshHz = 0f

    override fun onDisplayAdded(displayId: Int) = Unit

    override fun onDisplayRemoved(displayId: Int) = Unit

    override fun onDisplayChanged(displayId: Int) {
      val current = display()?.refreshRate ?: return
      if (displayId != Display.DEFAULT_DISPLAY || current == refreshHz) return
      refreshHz = current
      frames.expect(current)
    }
  }

  private val displays: DisplayManager
    get() = context.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val power: PowerManager
    get() = context.getSystemService(Context.POWER_SERVICE) as PowerManager

  override fun definition() = ModuleDefinition {
    Name("DevicePerformance")

    Function("processAgeMs") {
      (SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()).toDouble()
    }

    AsyncFunction("device") {
      val installed = context.packageManager.getPackageInfo(context.packageName, 0)
      mapOf(
        "platform" to "android",
        "model" to "${Build.MANUFACTURER} ${Build.MODEL}",
        "osVersion" to Build.VERSION.RELEASE,
        "totalMemoryMB" to (memoryInfo().totalMem / BYTES_PER_MB).toInt(),
        "maxRefreshHz" to (display()?.supportedModes?.maxOfOrNull { it.refreshRate } ?: 60f).toInt(),
        "simulator" to (Build.HARDWARE.contains("ranchu") || Build.HARDWARE.contains("goldfish")),
        "appVersion" to (installed.versionName ?: "unknown"),
        "appBuild" to buildNumber(installed)
      )
    }

    AsyncFunction("sample") {
      val battery = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      val heat = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) power.currentThermalStatus else null
      mapOf(
        "cpuTimeMs" to Process.getElapsedCpuTime().toDouble(),
        "memoryMB" to Debug.getPss() / 1024.0,
        "availableMemoryMB" to memoryInfo().availMem / BYTES_PER_MB,
        "thermal" to thermalName(heat),
        "thermalRaw" to heat,
        "thermalHeadroom" to readHeadroom(),
        "batteryPercent" to batteryPercent(battery),
        "batteryTemperatureC" to battery?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1)?.takeIf { it >= 0 }?.div(10.0),
        "charging" to battery?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0)?.let { it != 0 },
        "lowPowerMode" to power.isPowerSaveMode
      )
    }

    AsyncFunction("startFrames") {
      refreshListener.onDisplayChanged(Display.DEFAULT_DISPLAY)
      displays.registerDisplayListener(refreshListener, Handler(Looper.getMainLooper()))
      frames.start()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("drainFrames") {
      frames.drain()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stopFrames") {
      stopWatching()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("setKeepAwake") { awake: Boolean ->
      val window = appContext.currentActivity?.window
      if (awake) {
        window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      } else {
        window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("appendLine") { sessionId: String, line: String ->
      if (!SESSION_ID.matches(sessionId)) throw InvalidSessionException(sessionId)
      val folder = File(context.getExternalFilesDir(null) ?: context.filesDir, "perf")
      folder.mkdirs()
      File(folder, "$sessionId.jsonl").appendText(line + "\n")
    }

    OnActivityEntersForeground {
      frames.forget()
    }

    OnDestroy {
      Handler(Looper.getMainLooper()).post { stopWatching() }
    }
  }

  private fun stopWatching() {
    appContext.reactContext?.let {
      (it.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager).unregisterDisplayListener(refreshListener)
    }
    frames.stop()
  }

  private fun display(): Display? = displays.getDisplay(Display.DEFAULT_DISPLAY)

  private fun memoryInfo(): ActivityManager.MemoryInfo {
    val info = ActivityManager.MemoryInfo()
    (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(info)
    return info
  }

  @Suppress("DEPRECATION")
  private fun buildNumber(installed: android.content.pm.PackageInfo): String =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) installed.longVersionCode.toString() else installed.versionCode.toString()

  private fun readHeadroom(): Double? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
    val now = SystemClock.elapsedRealtime()
    if (headroomReadAt == 0L || now - headroomReadAt >= HEADROOM_EVERY_MS) {
      headroomReadAt = now
      headroom = power.getThermalHeadroom(0).takeUnless { it.isNaN() }?.toDouble()
    }
    return headroom
  }

  private fun batteryPercent(battery: Intent?): Double? {
    val level = battery?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: return null
    val scale = battery.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
    return if (level >= 0 && scale > 0) level * 100.0 / scale else null
  }

  private fun thermalName(status: Int?): String = when (status) {
    null -> "unknown"
    PowerManager.THERMAL_STATUS_NONE -> "nominal"
    PowerManager.THERMAL_STATUS_LIGHT, PowerManager.THERMAL_STATUS_MODERATE -> "fair"
    PowerManager.THERMAL_STATUS_SEVERE -> "serious"
    else -> "critical"
  }

  private companion object {
    const val BYTES_PER_MB = 1_048_576.0
    const val HEADROOM_EVERY_MS = 10_000L
    val SESSION_ID = Regex("^[A-Za-z0-9_-]{1,64}$")
  }
}
