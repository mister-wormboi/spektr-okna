/* CSS handles the folding; one observer switches state without a scroll loop. */
(() => {
  const header = document.querySelector('.site-header');
  if (!header) return;
  if (window.location?.protocol === 'file:') {
    for (const link of document.querySelectorAll('.site-header a[href], .home-category-card[href], .home-catalog .catalog-more[href]')) {
      const target = new URL(link.href);
      if (target.protocol !== 'file:' || !target.pathname.endsWith('/')) continue;
      target.pathname += 'index.html';
      link.href = target.href;
    }
  }
  const menu = header.querySelector('#headerMenu');
  const toggle = header.querySelector('.header-menu-toggle');
  if (!menu || !toggle) return;
  const products = menu.querySelector('.header-products');
  const productsToggle = products?.querySelector('summary');
  const mobile = window.matchMedia('(max-width: 900px)');
  let open = false;

  function setOpen(value, restoreFocus = false) {
    open = mobile.matches && value;
    if (!open && mobile.matches && products) products.open = false;
    const officePicker = !open && menu.querySelector('.header-office-picker');
    if (officePicker) officePicker.open = false;
    if (!open && restoreFocus) toggle.focus();
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.inert = mobile.matches && !open;
    header.classList.toggle('is-menu-open', open);
  }

  toggle.hidden = false;
  header.classList.add('is-enhanced');
  setOpen(false);
  toggle.addEventListener('click', () => setOpen(!open));
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) {
      if (products) products.open = false;
      setOpen(false, open);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (products?.open && products.contains(document.activeElement)) {
      event.preventDefault();
      products.open = false;
      productsToggle.focus();
    } else if (open) {
      event.preventDefault();
      setOpen(false, true);
    }
  });
  document.addEventListener('pointerdown', event => {
    if (products?.open && !products.contains(event.target)) products.open = false;
    if (open && !header.contains(event.target)) setOpen(false, menu.contains(document.activeElement));
  });
  document.addEventListener('focusin', event => {
    if (products?.open && !products.contains(event.target)) products.open = false;
    if (open && !header.contains(event.target)) setOpen(false);
  });
  document.addEventListener('toggle', ({ target }) => {
    if (target.open && target.classList?.contains('header-office-picker') && !menu.contains(target)) setOpen(false);
  }, true);
  const resize = () => {
    if (products) products.open = false;
    setOpen(false, mobile.matches && menu.contains(document.activeElement));
  };
  if (mobile.addEventListener) mobile.addEventListener('change', resize);
  else mobile.addListener(resize);

  if ('IntersectionObserver' in window) {
    const sentinel = document.createElement('span');
    sentinel.className = 'header-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');
    header.before(sentinel);
    new IntersectionObserver(([entry]) => {
      header.classList.toggle('is-scrolled', !entry.isIntersecting && entry.boundingClientRect.top < 0);
    }).observe(sentinel);
  }
})();

/* Office selection follows the visitor across the public site. */
(() => {
  const offices = window.SPEKTR_BRANCH_PHONES;
  const mobileCall = document.querySelector('.header-mobile-call');
  if (!offices?.length || !mobileCall) return;

  const storageKey = 'spektr-office';
  function savedOffice() {
    try {
      const id = window.localStorage.getItem(storageKey);
      return offices.find(office => office.id === id);
    } catch { return undefined; }
  }

  const views = [];
  function createPicker() {
    const disclosure = document.createElement('details');
    disclosure.className = 'header-office-picker';
    const summary = document.createElement('summary');
    const summaryCopy = document.createElement('span');
    summaryCopy.className = 'header-office-copy';
    const prompt = document.createElement('small');
    prompt.textContent = 'Выбрать город';
    const currentLabel = document.createElement('span');
    currentLabel.className = 'header-office-current';
    summaryCopy.append(prompt, currentLabel);
    summary.append(summaryCopy);
    const options = document.createElement('div');
    options.className = 'header-office-options';
    const buttons = offices.map(office => {
      const button = document.createElement('button');
      button.type = 'button';
      const name = document.createElement('span');
      name.textContent = office.label;
      const phone = document.createElement('small');
      phone.textContent = office.phone.display;
      button.append(name, phone);
      button.addEventListener('click', () => {
        showOffice(office);
        summary.focus();
        disclosure.open = false;
        try { window.localStorage.setItem(storageKey, office.id); } catch {}
      });
      options.append(button);
      return button;
    });
    disclosure.append(summary, options);
    disclosure.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !disclosure.open) return;
      event.preventDefault();
      event.stopPropagation();
      disclosure.open = false;
      summary.focus();
    });
    views.push({ disclosure, summary, currentLabel, buttons });
    return disclosure;
  }

  const picker = document.createElement('div');
  picker.className = 'header-office';
  mobileCall.before(picker);
  picker.append(createPicker(), mobileCall);
  const actions = document.querySelector('.site-header .header-actions');
  if (actions) {
    const menuPicker = createPicker();
    menuPicker.classList.add('header-menu-office');
    actions.prepend(menuPicker);
  }

  for (const type of ['pointerdown', 'focusin']) {
    document.addEventListener(type, event => {
      for (const { disclosure } of views) {
        if (disclosure.open && !disclosure.contains(event.target)) disclosure.open = false;
      }
    });
  }

  const phoneLinks = Array.from(document.querySelectorAll(
    '.header-call, .header-mobile-call, .footer-phone, .home-page .hero-cinema-call, ' +
    '.catalog-help-phone, .product-dialog-call, .request-fallback a[href^="tel:"], ' +
    '.page-end-action[href^="tel:"]:not(.dealer-main .page-end-action)'
  )).map(link => {
    const number = /(?:8|\+7) \(\d{3}\) \d{3}-\d{2}-\d{2}/;
    const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !number.test(node.data)) node = walker.nextNode();
    return { link, node, text: node?.data, label: link.getAttribute('aria-label'), number };
  });

  function showOffice(office) {
    for (const { disclosure, currentLabel, summary, buttons } of views) {
      const compact = !disclosure.classList.contains('header-menu-office');
      currentLabel.textContent = compact && office.id === 'rostov-aleksandrovka' ? 'Ростов · Победы' : office.label;
      summary.setAttribute('aria-label', `Выбрать город или офис продаж. Сейчас выбран: ${office.label}`);
      buttons.forEach((button, index) => {
        button.setAttribute('aria-pressed', String(offices[index] === office));
      });
    }
    for (const { link, node, text, label, number } of phoneLinks) {
      link.href = `tel:${office.phone.number}`;
      if (node) node.data = text.replace(number, office.phone.display);
      if (label) link.setAttribute('aria-label', label.replace(number, office.phone.display));
    }
  }

  const city = /\/contacts\/([^/]+)\/(?:index\.html)?$/.exec(window.location.pathname)?.[1];
  showOffice(savedOffice()
    || offices.find(office => office.slug === city)
    || offices.find(office => office.id === 'azov')
    || offices[0]);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const office = savedOffice();
    if (office) showOffice(office);
  });
})();

/* Reading progress */
(() => {
  let bar = document.querySelector('.reading-progress');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'reading-progress';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<span></span>';
    document.body.prepend(bar);
  }
  if (document.body.classList.contains('home-page')) return;
  const fill = bar.querySelector('span');
  const nativeProgress = window.CSS?.supports?.('animation-timeline: scroll()');
  if (nativeProgress) return;
  let queued = false;
  let pageHeight = 1;
  function draw() {
    queued = false;
    if (!document.hidden) fill.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / pageHeight))})`;
  }
  function requestDraw() {
    if (!queued && !document.hidden) { queued = true; requestAnimationFrame(draw); }
  }
  function measure() {
    pageHeight = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    requestDraw();
  }
  addEventListener('scroll', requestDraw, { passive: true });
  addEventListener('resize', measure, { passive: true });
  addEventListener('load', measure, { once: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) measure(); });
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  measure();
})();
