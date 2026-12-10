<!doctype html>
<html lang="ru" data-theme="dark">
<head>

  <meta charset="utf-8">
  <script src="{{prefix}}assets/js/metrika.js?v=20261126" async></script>
  <script src="{{prefix}}assets/js/theme.js"></script>
  <link rel="stylesheet" href="{{prefix}}assets/css/fonts.css?v=20261204-inter">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  {{head_extra}}
  <meta name="description" content="{{description}}">
  <meta property="og:title" content="{{title}}">
  <meta property="og:description" content="{{description}}">
  <meta property="og:type" content="{{og_type}}">
  <title>{{title}}</title>
  <link rel="icon" type="image/png" sizes="128x128" href="{{prefix}}assets/favicon.png?v=4">
  <link rel="icon" type="image/svg+xml" sizes="any" href="{{prefix}}assets/favicon.svg?v=4">
  <link rel="stylesheet" href="{{prefix}}assets/css/main.css?v=20261112-cleanup">
  <link rel="stylesheet" href="{{prefix}}assets/css/design.css?v=20261112-cleanup">
  <link rel="stylesheet" href="{{prefix}}assets/css/night.css?v=20261207-consistency">
  <link rel="stylesheet" href="{{prefix}}assets/css/articles.css?v=20261024-cards">
  {{detail_css}}
  <link rel="stylesheet" href="{{prefix}}assets/css/header-refresh.css?v=20261210-mobile-menu">
  <script src="{{prefix}}assets/js/branch-phones.js?v=20261210-header-polish" defer></script>
  <script src="{{prefix}}assets/js/header.js?v=20261210-mobile-menu" defer></script>
  <link rel="stylesheet" href="{{prefix}}assets/css/footer.css?v=20261207-consistency">
  <link rel="stylesheet" href="{{prefix}}assets/css/layout.css?v=20261207-trails">
  <link rel="stylesheet" href="{{prefix}}assets/css/theme.css?v=20261207-consistency">
  <link rel="stylesheet" href="{{prefix}}assets/css/style-experiment.css?v=20261207-consistency">
  <link rel="stylesheet" href="{{prefix}}assets/css/buttons.css?v=20261207-consistency">
  <link rel="stylesheet" href="{{prefix}}assets/css/typography.css?v=20261207-consistency">
  {{structured_data}}
</head>
<body id="page-top" class="articles-page {{body_class}}">
  <a class="articles-skip" href="#content">Перейти к содержимому</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="logo header-logo" href="{{prefix}}" aria-label="Спектр — на главную"><img src="{{prefix}}assets/logo-light.webp" alt="Спектр" width="720" height="269" decoding="async"></a>
      <a class="header-mobile-call" href="tel:+79895175699" aria-label="Позвонить в Спектр: 8 (989) 517-56-99"><span>8 (989) 517-56-99</span></a>
      <button class="theme-toggle" type="button" data-theme-toggle hidden aria-label="Включить светлую тему" aria-pressed="true" title="Включить светлую тему">
        <svg class="theme-moon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.8 13.2A8.8 8.8 0 0 1 10.8 3.2a8.8 8.8 0 1 0 10 10Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
        <svg class="theme-sun" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.6"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
      </button>
      <button class="header-menu-toggle" type="button" aria-label="Открыть меню" aria-expanded="false" aria-controls="headerMenu" hidden><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span></button>
      <nav class="header-nav" id="headerMenu" aria-label="Основная навигация">
        <div class="header-actions">
          <a class="header-call" href="tel:+79895175699"><strong>8 (989) 517-56-99</strong><span>Связаться с нами</span></a>
          <a class="header-request-link site-action" href="{{prefix}}#request">Рассчитать стоимость</a>
        </div>
        <div class="header-links">
          <details class="header-products">
            <summary>Продукция</summary>
            <div class="header-products-links">
              <a href="{{prefix}}catalog/">Вся продукция</a>
              <a href="{{prefix}}catalog/?category=windows#catalog-products">Пластиковые окна</a>
              <a href="{{prefix}}catalog/?category=balconies#catalog-products">Балконы и лоджии</a>
              <a href="{{prefix}}catalog/?category=aluminium#catalog-products">Алюминиевые конструкции</a>
              <a href="{{prefix}}catalog/?category=doors#catalog-products">Двери</a>
              <a href="{{prefix}}catalog/?category=gates#catalog-products">Ворота и рольставни</a>
              <a href="{{prefix}}catalog/?category=ceilings#catalog-products">Натяжные потолки</a>
              <a href="{{prefix}}catalog/?category=blinds#catalog-products">Рулонные шторы</a>
              <a href="{{prefix}}catalog/?category=components#catalog-products">Комплектующие</a>
            </div>
          </details>
          <a href="{{prefix}}solutions/">Наши работы</a>
          <a href="{{prefix}}about/">О заводе</a>
          <a href="{{prefix}}dileram/">Дилерам</a>
          <a href="{{prefix}}calculator/">Калькулятор</a>
          <a href="{{prefix}}contacts/">Контакты</a>
        </div>
      </nav>
    </div>
  </header>
  {{main}}
  <footer class="site-footer"><div class="wrap footer-inner"><div class="footer-brand"><a class="logo footer-logo" href="{{prefix}}" aria-label="Спектр — на главную"><img src="{{prefix}}assets/logo-light.webp" alt="Спектр" loading="lazy" decoding="async" width="720" height="269"></a><p>Окна, двери и остекление<br><span>с 2004 года</span></p>
        </div><nav class="footer-navigation" aria-label="Нижнее меню"><span class="footer-label">Разделы сайта</span><div class="footer-links"><a href="{{prefix}}catalog/">Продукция</a><a href="{{prefix}}about/">О заводе</a><a href="{{prefix}}solutions/">Наши работы</a><a href="{{prefix}}contacts/">Контакты</a><a href="{{prefix}}calculator/">Калькулятор</a><a href="{{prefix}}reviews/">Отзывы</a><a href="{{prefix}}information/">Полезная информация</a><a aria-current="{{nav_current}}" href="{{articles_href}}">Статьи</a>          <a href="{{prefix}}window-inside/">Окна изнутри</a><a href="{{prefix}}dileram/">Дилерам</a>
        </div></nav><div class="footer-contact"><span class="footer-label">Будем на связи</span><a class="footer-phone" href="tel:+79895175699">8 (989) 517-56-99 <span aria-hidden="true">↗</span></a>
        <a class="footer-request site-action" href="{{prefix}}#request">Рассчитать стоимость</a><p>Ростовская область<br>и Краснодарский край</p>
        </div></div>
    <section class="wrap footer-bottom footer-legal" aria-label="Реквизиты и документы">
      <div>
        <p>ИП Васильцов Андрей Сергеевич</p>
        <p>ОГРНИП 304614005000013 · ИНН 614005812221</p>
        <p>Регистрирующий орган — Межрайонная инспекция ФНС России № 26 по Ростовской области</p>
      </div>
      <a href="{{prefix}}conf/">Политика обработки персональных данных</a>
    </section>
  </footer>
</body>
</html>
