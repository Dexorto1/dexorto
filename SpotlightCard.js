/**
 * SpotlightCard component for subtle dark-green / monochrome spotlight tracking on hover.
 */
export function initSpotlightCard(element, options = {}) {
  if (!element) return null;
  const spotlightColor = options.spotlightColor || 'rgba(36, 89, 64, 0.22)';
  const radius = options.radius || 300;

  element.style.setProperty('--spotlight-color', spotlightColor);
  element.style.setProperty('--spotlight-radius', `${radius}px`);

  const handleMouseMove = (e) => {
    const rect = element.getBoundingClientRect();
    element.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    element.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  const handleMouseEnter = () => {
    element.classList.add('spotlight-active');
  };

  const handleMouseLeave = () => {
    element.classList.remove('spotlight-active');
  };

  element.addEventListener('mousemove', handleMouseMove, { passive: true });
  element.addEventListener('mouseenter', handleMouseEnter);
  element.addEventListener('mouseleave', handleMouseLeave);

  return {
    destroy: () => {
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('mouseenter', handleMouseEnter);
      element.removeEventListener('mouseleave', handleMouseLeave);
    }
  };
}

export function initAllSpotlights(selector = '.custom-spotlight-card', options = {}) {
  document.querySelectorAll(selector).forEach((el) => initSpotlightCard(el, options));
}

export default initSpotlightCard;
