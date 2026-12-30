import ExpoModulesCore
import Foundation

final class InvalidSessionException: GenericException<String> {
  override var reason: String {
    "'\(param)' is not a valid performance session id"
  }
}

enum SessionFile {
  static func append(_ line: String, to sessionId: String) throws {
    guard sessionId.range(of: "^[A-Za-z0-9_-]{1,64}$", options: .regularExpression) != nil else {
      throw InvalidSessionException(sessionId)
    }
    let folder = try FileManager.default
      .url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      .appendingPathComponent("perf", isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

    let file = folder.appendingPathComponent("\(sessionId).jsonl")
    let data = Data((line + "\n").utf8)
    guard FileManager.default.fileExists(atPath: file.path) else {
      try data.write(to: file)
      return
    }
    let handle = try FileHandle(forWritingTo: file)
    defer { try? handle.close() }
    try handle.seekToEnd()
    try handle.write(contentsOf: data)
  }
}
