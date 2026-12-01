(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function reveal(element, distance = 6, duration = 180) {
    if (!element || reduced.matches || !element.animate) return;
    element.getAnimations().forEach(animation => animation.cancel());
    const frames = distance === 0
      ? [{ opacity: .7 }, { opacity: 1 }]
      : [{ opacity: .25, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'translateY(0)' }];
    element.animate(frames, { duration, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function indicator(container, selected, className) {
    const marker = document.createElement('span'); marker.className = className; marker.setAttribute('aria-hidden', 'true'); container.prepend(marker);
    const update = () => {
      const target = selected(); if (!target) return;
      marker.style.width = target.offsetWidth + 'px'; marker.style.height = target.offsetHeight + 'px';
      marker.style.transform = `translate(${target.offsetLeft}px,${target.offsetTop}px)`;
      container.classList.add('xg-indicator-ready');
    };
    container.addEventListener('click', () => requestAnimationFrame(update));
    container.addEventListener('change', () => requestAnimationFrame(update));
    new ResizeObserver(update).observe(container); requestAnimationFrame(update);
  }
  const nav = document.querySelector('.xg-sidebar nav');
  indicator(nav, () => nav.querySelector('[aria-current]'), 'xg-nav-indicator');
  for (const group of document.querySelectorAll('.xg-options')) indicator(group, () => group.querySelector('input:checked')?.closest('label'), 'xg-segment-indicator');
  window.XGMotion = { reveal };
})();
