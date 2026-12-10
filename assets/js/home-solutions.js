(() => {
  const marquee = document.querySelector('.home-solutions-marquee');
  const track = marquee?.querySelector('.solutions-gallery-track, .photo-marquee-track');
  if (!track?.children.length) return;
  const originals = [...track.children];
  const failed = new Set();
  function discard(item) {
    failed.add(item);
    item.remove();
  }
  for (const item of originals) {
    const img = item.querySelector('img');
    if (img.complete && !img.naturalWidth) discard(item);
    else img.addEventListener('error', () => discard(item), { once: true });
  }
  if (!track.children.length || !('IntersectionObserver' in window)) return;
  // Preserve native lazy loading and manual scrolling in data-saving mode.
  if (window.navigator?.connection?.saveData) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, ready = false, preparing = false;
  let preparedCount = 0;
  const clones = [];
  let measuredWidth = 0;
  // Decode in small batches between rendering tasks rather than asking the
  // browser to decompress the entire photo strip in the same scroll frame.
  const yieldToBrowser = () => new Promise(resolve => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(resolve, { timeout: 500 });
    else setTimeout(resolve, 16);
  });

  function syncClones(viewportWidth, items, widths, gap) {
    let covered = 0;
    let count = 0;
    // At the loop boundary only one viewport of the repeated sequence is visible.
    // Retain one extra photo as a buffer, including when the viewport is resized.
    for (const width of widths) {
      covered += width + gap;
      count++;
      if (covered >= viewportWidth) { count = Math.min(items.length, count + 1); break; }
    }
    while (clones.length < count) {
      const clone = items[clones.length].cloneNode(true);
      clone.dataset.clone = 'true';
      clone.setAttribute('aria-hidden', 'true');
      clone.tabIndex = -1;
      track.append(clone);
      clones.push(clone);
    }
    while (clones.length > count) clones.pop().remove();
  }

  function update() {
    const animate = ready && track.children.length > 0 && !motion.matches;
    track.classList.toggle('is-running', animate && visible && !document.hidden);
    marquee.classList.toggle('is-animated', animate);
  }
  function measure() {
    if (!ready || motion.matches) return;
    const width = marquee.getBoundingClientRect().width;
    if (width === measuredWidth) return;
    measuredWidth = width;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const items = originals.filter(item => !failed.has(item));
    const widths = items.map(item => item.getBoundingClientRect().width);
    const distance = widths.reduce((total, width) => total + width + gap, 0);
    if (distance <= 0) return;
    syncClones(width, items, widths, gap);
    track.style.setProperty('--loop-distance', distance + 'px');
    track.style.setProperty('--loop-duration', distance / 32 + 's');
  }
  async function prepare() {
    if (preparing || ready || motion.matches) return;
    preparing = true;
    for (let index = preparedCount; index < originals.length; index += 2) {
      await yieldToBrowser();
      if (!visible || document.hidden || motion.matches) { preparing = false; return; }
      await Promise.all(originals.slice(index, index + 2).map(async item => {
        if (failed.has(item)) return;
        const img = item.querySelector('img');
        img.loading = 'eager';
        try { await img.decode(); } catch {
          if (img.complete && !img.naturalWidth) discard(item);
        }
      }));
      preparedCount = index + 2;
    }
    ready = true;
    measure();
    update();
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(marquee);
  }
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) prepare();
    update();
  }).observe(marquee);
  document.addEventListener('visibilitychange', () => { if (visible && !document.hidden) prepare(); update(); });
  motion.addEventListener('change', () => { measuredWidth = 0; if (visible) prepare(); update(); measure(); });
})();
