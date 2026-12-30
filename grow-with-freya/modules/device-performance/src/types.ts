export type ThermalState = 'nominal' | 'fair' | 'serious' | 'critical' | 'unknown';

export interface PerfDevice {
  platform: 'ios' | 'android';
  model: string;
  osVersion: string;
  totalMemoryMB: number;
  maxRefreshHz: number;
  simulator: boolean;
  appVersion: string;
  appBuild: string;
}

export interface NativeSample {
  cpuTimeMs: number | null;
  memoryMB: number | null;
  availableMemoryMB: number | null;
  thermal: ThermalState;
  thermalRaw: number | null;
  thermalHeadroom: number | null;
  batteryPercent: number | null;
  batteryTemperatureC: number | null;
  charging: boolean | null;
  lowPowerMode: boolean | null;
}

export interface NativeFrames {
  intervalsMs: number[];
  hitchMs: number;
}

export interface NativePerformance {
  device(): Promise<PerfDevice>;
  processAgeMs(): number | null;
  sample(): Promise<NativeSample>;
  startFrames(): Promise<void>;
  drainFrames(): Promise<NativeFrames | null>;
  stopFrames(): Promise<void>;
  setKeepAwake(awake: boolean): Promise<void>;
  appendLine(sessionId: string, line: string): Promise<void>;
}

export interface PerfStep {
  command: string;
  argument?: string;
  waitMs: number;
}

export interface PerfScenario {
  steps: readonly PerfStep[];
}

export type PerfEndReason = 'completed' | 'cancelled';
