type Crossing = { finished: Promise<void> };
type CrossingDocument = Document & { startViewTransition?: (update: () => Promise<void>) => Crossing };

let arrived: (() => void) | null = null;

export function pageArrived() {
  arrived?.();
  arrived = null;
}

export function crossTo(href: string, push: (href: string) => void): boolean {
  const page = document as CrossingDocument;
  if (typeof page.startViewTransition !== 'function') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;

  const root = document.documentElement;
  root.dataset.leaving = new URL(href, window.location.href).pathname;
  const crossing = page.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        arrived = resolve;
        push(href);
        window.setTimeout(resolve, 2000);
      })
  );
  crossing.finished
    .catch(() => undefined)
    .then(() => {
      delete root.dataset.leaving;
    });

  return true;
}
