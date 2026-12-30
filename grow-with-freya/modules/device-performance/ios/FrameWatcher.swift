import QuartzCore

final class FrameWatcher: NSObject {
  private var link: CADisplayLink?
  private var previousTimestamp: CFTimeInterval?
  private var previousTarget: CFTimeInterval = 0
  private var intervalsMs: [Double] = []
  private var hitchMs: Double = 0

  func start() {
    guard link == nil else { return }
    let link = CADisplayLink(target: self, selector: #selector(onFrame(_:)))
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  func stop() {
    link?.invalidate()
    link = nil
    forget()
  }

  func drain() -> [String: Any] {
    let drained: [String: Any] = ["intervalsMs": intervalsMs, "hitchMs": hitchMs]
    intervalsMs.removeAll(keepingCapacity: true)
    hitchMs = 0
    return drained
  }

  func forget() {
    previousTimestamp = nil
    intervalsMs.removeAll(keepingCapacity: true)
    hitchMs = 0
  }

  @objc private func onFrame(_ link: CADisplayLink) {
    if let previousTimestamp {
      intervalsMs.append((link.timestamp - previousTimestamp) * 1000)
      let lateMs = (link.timestamp - previousTarget) * 1000
      if lateMs > 1 {
        hitchMs += lateMs
      }
    }
    previousTimestamp = link.timestamp
    previousTarget = link.targetTimestamp
  }
}
