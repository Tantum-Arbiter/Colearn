export type PerfCommandHandler = (argument?: string) => boolean | void;

const handlers = new Map<string, PerfCommandHandler>();

export function onPerfCommand(name: string, handler: PerfCommandHandler): () => void {
  handlers.set(name, handler);

  return () => {
    if (handlers.get(name) === handler) handlers.delete(name);
  };
}

export function sendPerfCommand(name: string, argument?: string): boolean {
  const handler = handlers.get(name);
  if (!handler) return false;

  return handler(argument) !== false;
}
