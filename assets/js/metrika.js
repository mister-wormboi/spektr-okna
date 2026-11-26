/* Counter 114708365: production only; never collect preview or admin visits. */
(() => {
  const host = location.hostname.toLowerCase();
  if (!['spektr-okna.ru', 'www.spektr-okna.ru'].includes(host) || /^\/admin(?:\/|$)/.test(location.pathname)) return;
  if (window.__spektrMetrika114708365) return;
  window.__spektrMetrika114708365 = true;
  const source = 'https://mc.yandex.ru/metrika/tag.js?id=114708365';
  window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
  window.ym.l = window.ym.l || Date.now();
  window.dataLayer = window.dataLayer || [];
  if (![...document.scripts].some(script => script.src === source)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = source;
    document.head.append(script);
  }
  window.ym(114708365, 'init', {
    ssr: true, webvisor: true, clickmap: true, ecommerce: 'dataLayer',
    referrer: document.referrer, url: location.href,
    accurateTrackBounce: true, trackLinks: true
  });
})();
