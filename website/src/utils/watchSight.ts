export function watchSight(
  element: Element,
  onChange: (inSight: boolean) => void,
  options?: IntersectionObserverInit
): () => void {
  const observer = new IntersectionObserver((entries) => {
    onChange(entries[entries.length - 1].isIntersecting);
  }, options);
  observer.observe(element);

  return () => observer.disconnect();
}
