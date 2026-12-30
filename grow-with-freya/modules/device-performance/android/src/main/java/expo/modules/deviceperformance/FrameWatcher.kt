package expo.modules.deviceperformance

import android.view.Choreographer

class FrameWatcher : Choreographer.FrameCallback {
  private var running = false
  private var previousNanos = 0L
  private var expectedMs = 1000.0 / 60
  private val intervalsMs = mutableListOf<Double>()
  private var hitchMs = 0.0

  fun start() {
    if (running) return
    running = true
    Choreographer.getInstance().postFrameCallback(this)
  }

  fun expect(refreshHz: Float) {
    if (refreshHz <= 0) return
    expectedMs = 1000.0 / refreshHz
    previousNanos = 0L
  }

  fun stop() {
    running = false
    Choreographer.getInstance().removeFrameCallback(this)
    forget()
  }

  fun drain(): Map<String, Any> {
    val drained = mapOf("intervalsMs" to intervalsMs.toList(), "hitchMs" to hitchMs)
    intervalsMs.clear()
    hitchMs = 0.0
    return drained
  }

  fun forget() {
    previousNanos = 0L
    intervalsMs.clear()
    hitchMs = 0.0
  }

  override fun doFrame(frameTimeNanos: Long) {
    if (!running) return
    if (previousNanos > 0) {
      val interval = (frameTimeNanos - previousNanos) / NANOS_PER_MS
      intervalsMs.add(interval)
      val late = interval - expectedMs
      if (late > expectedMs / 2) hitchMs += late
    }
    previousNanos = frameTimeNanos
    Choreographer.getInstance().postFrameCallback(this)
  }

  private companion object {
    const val NANOS_PER_MS = 1_000_000.0
  }
}
