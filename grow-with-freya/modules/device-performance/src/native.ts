import { requireOptionalNativeModule } from 'expo';
import type { NativePerformance } from './types';

export function nativePerformance(): NativePerformance | null {
  return requireOptionalNativeModule<NativePerformance>('DevicePerformance');
}
