import { useEffect, useRef } from 'react';
import { onPerfCommand, type PerfCommandHandler } from './commands';

export function usePerfCommand(name: string, handler: PerfCommandHandler): void {
  const latest = useRef(handler);

  useEffect(() => {
    latest.current = handler;
  });

  useEffect(() => onPerfCommand(name, (argument) => latest.current(argument)), [name]);
}
