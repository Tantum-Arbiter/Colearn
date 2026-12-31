/**
 * Smooth scroll utility for navigation
 * Reusable across all components
 */

export const smoothScrollTo = (sectionId: string, offset: number = 80) => {
  const element = document.getElementById(sectionId);
  if (element) {
    const elementPosition = element.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - offset;

    window.scrollTo({
      top: offsetPosition,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }
};

/**
 * Navigation item type for reusable nav menus
 */
export interface NavItem {
  label: string;
  href: string;
  sectionId: string | null;
}
