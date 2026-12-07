// Office, service, dealer and privacy pages with content in the initial HTML.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const branches = require('../content/branches.json');
const shell = fs.readFileSync(path.join(root, 'templates/articles-shell.tpl'), 'utf8')
  .replace(/  <link[^\n]+assets\/css\/articles\.css[^\n]+\n/, '')
  .replace('class="articles-page {{body_class}}"', 'class="local-page"')
  .replace('class="articles-skip"', 'class="local-skip"');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
function write(route, title, description, content, extraHead = () => '') {
  const prefix = '../'.repeat(route.split('/').filter(Boolean).length);
  const values = { prefix, title: escape(title), description: escape(description), head_extra: extraHead(prefix), og_type: 'website', body_class: '', detail_css: `<link rel="stylesheet" href="${prefix}assets/css/local-pages.css?v=20261207-policy">`, structured_data: '', nav_current: '', articles_href: prefix + 'articles/', main: content };
  const html = shell.replace(/\{\{([a-z_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Unknown template value: ${key}`);
    return values[key];
  }).replace(' aria-current=""', '');
  const directory = path.join(root, route);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), html);
}
const cities = {
  'rostov-na-donu': { where: 'в Ростове-на-Дону', title: 'Ростов-на-Дону', intro: 'Два салона в Ростове-на-Дону: на проспекте 40-летия Победы и на улице Зорге. Выберите удобный офис, чтобы посмотреть образцы и обсудить замену окон.', note: 'На Александровке удобен офис на проспекте 40-летия Победы, 89. На Западном — на Зорге, 48. У второго офиса есть обеденный перерыв: проверьте часы работы перед поездкой.' },
  azov: { where: 'в Азове', title: 'Азов', intro: 'Офис «Спектр» в Азове находится на улице Ленина, 66. Здесь можно обсудить окна для квартиры, балконный блок или остекление частного дома.', note: 'Азовский офис работает с 08:00 и принимает посетителей по субботам и воскресеньям до 14:00. Для предварительного обсуждения заказа доступны два телефона.' },
  bataysk: { where: 'в Батайске', title: 'Батайск', intro: 'Салон «Спектр» в Батайске расположен по адресу: улица М. Горького, 152 / улица Куйбышева, 143. Приходите с фото проёма и пожеланиями к новым окнам.', note: 'В карточке указан адрес здания с двух улиц — М. Горького и Куйбышева. Офис открыт по будням и в субботу; воскресенье — выходной.' },
  eysk: { where: 'в Ейске', title: 'Ейск', intro: 'Выбрать пластиковые окна в Ейске можно в салоне «Спектр» на улице Карла Либкнехта, 70. Специалист поможет сопоставить профиль, стеклопакет и схему открывания.', note: 'Ейский офис представляет «Спектр» в Краснодарском крае. По будням предусмотрен перерыв с 13:00 до 14:00, в субботу салон работает до 14:00.' },
  kuleshovka: { where: 'в Кулешовке', title: 'Кулешовка', intro: 'Офис «Спектр» в Кулешовке находится на улице Матросова, 11. Обсудите здесь окна ПВХ для дома, квартиры или замену балконного блока.', note: 'Офис открывается в 08:00. По будням есть перерыв с 12:00 до 13:00; в субботу можно обратиться до 13:00. Воскресенье — выходной.' }
};
function office(branch, prefix) {
  const map = `https://yandex.ru/maps/?text=${encodeURIComponent(branch.city + ', ' + branch.street)}`;
  return `<article class="local-office" id="${branch.id}"><a href="${map}" target="_blank" rel="noopener noreferrer"><img src="${prefix}${branch.mapImage}" width="1260" height="810" loading="lazy" decoding="async" alt="Карта: ${escape(branch.city + ', ' + branch.street)}"></a><div><h3>${escape(branch.street)}</h3><p>${escape(branch.city)} · ${branch.region}</p><p>${branch.hours}</p><div class="local-actions">${branch.phones.map(phone => `<a class="local-button site-action" href="tel:${phone.number}">${phone.display}</a>`).join('')}<a class="local-text-link" href="${map}" target="_blank" rel="noopener noreferrer">Открыть карту ↗</a></div></div></article>`;
}
function links(prefix) {
  return `<nav class="local-related" aria-label="Выбор и заказ окон"><a href="${prefix}catalog/okna/">Окна ПВХ и оконные системы ↗</a><a href="${prefix}ustanovka-okon/">Установка окон ↗</a><a href="${prefix}calculator/">Калькулятор стоимости ↗</a><a href="${prefix}solutions/">Примеры работ ↗</a></nav>`;
}
for (const [slug, city] of Object.entries(cities)) {
  const offices = branches.filter(b => b.slug === slug);
  const prefix = '../../';
  const content = `<main id="content" class="wrap local-main">
    <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="../../">Главная</a><span aria-hidden="true">/</span><a href="../">Контакты</a><span aria-hidden="true">/</span><span aria-current="page">${city.title}</span></nav>
    <header class="local-heading"><h1>Пластиковые окна<br><em class="heading-accent">${city.where}</em></h1><p>${city.intro}</p><div class="local-actions"><a class="local-button site-action" href="../../#request">Получить расчёт стоимости</a><a class="local-text-link" href="#offices">Адреса и телефоны ↗</a></div></header>
    <section id="offices" class="local-section"><h2>Где купить <em class="heading-accent">окна ${city.where}?</em></h2><p class="local-lead">${city.note}</p><div class="local-offices">${offices.map(b => office(b, prefix)).join('')}</div></section>
    <section class="local-section"><h2>От выбора окна — <em class="heading-accent">к установке</em></h2><div class="local-grid"><div><h3>Что можно заказать</h3><p>Пластиковые окна ПВХ из профилей REHAU и PRO WINS, балконные блоки и остекление по индивидуальным размерам. Комплектацию подбираем под помещение, шум с улицы и нужное открывание.</p><a href="../../catalog/okna/">Посмотреть оконные системы ↗</a></div><div><h3>Как получить цену с установкой</h3><p>Пришлите фото и примерные размеры, укажите адрес объекта. После замера согласуем изделие, монтаж и дополнительные работы. Уточните, нужны ли демонтаж, подоконник, отлив, сетка и откосы.</p><a href="../../ustanovka-okon/">Как проходит установка ↗</a></div></div></section>
    <section class="local-section"><h2>Сколько стоят <em class="heading-accent">пластиковые окна?</em></h2><p class="local-lead">В каталоге указан ориентир на изделие — от 6 500 ₽ / м² без монтажа и доставки. Это не цена окна с установкой: итог зависит от размеров, профиля, стеклопакета, числа створок и состава работ.</p><a class="local-button site-action" href="../../calculator/">Рассчитать своё окно</a></section>
    ${links(prefix)}
  </main>`;
  write(`contacts/${slug}`, `Пластиковые окна ${city.where} — купить с установкой | Спектр`, `Окна ПВХ «Спектр» ${city.where}: ${offices.length === 2 ? 'два офиса' : offices[0].street}, телефоны и часы работы. Подбор оконных систем, замер и расчёт стоимости с установкой.`, content);
}
write('catalog/okna', 'Купить пластиковые окна ПВХ — оконные системы и цены | Спектр', 'Пластиковые окна REHAU и PRO WINS от завода «Спектр». Комплектации, примерные цены от 6 500 ₽/м² без монтажа, выбор стеклопакета и расчёт установки.', `<main id="content" class="wrap local-main">
  <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="../../">Главная</a><span aria-hidden="true">/</span><a href="../">Продукция</a><span aria-hidden="true">/</span><span aria-current="page">Окна ПВХ</span></nav>
  <header class="local-heading"><h1>Пластиковые окна<br><em class="heading-accent">Под ваше пространство</em></h1><p>Оконные системы REHAU и PRO WINS для квартиры, дома и балконного блока. Производим окна по размерам заказчика с 2004 года. Выберите профиль и комплектацию под ваши задачи.</p><div class="local-actions"><a class="local-button site-action" href="../?category=windows">Открыть каталог окон</a><a class="local-text-link" href="../../#request">Получить расчёт ↗</a></div></header>
  <section class="local-section"><h2>Какую <em class="heading-accent">оконную систему</em> выбрать?</h2><div class="local-grid"><article><h3>Окна REHAU</h3><p>В каталоге представлены Delight Design, Grazio, Intelio и Blitz New. Профиль сравнивайте вместе со стеклопакетом, фурнитурой и схемой открывания.</p><a href="../?category=windows&amp;collection=rehau">Посмотреть окна REHAU ↗</a></article><article><h3>Окна PRO WINS</h3><p>Профильные системы с монтажной глубиной 58 и 70 мм. Подбор зависит от размеров проёма, назначения помещения и требований к остеклению.</p><a href="../?category=windows&amp;collection=pro">Посмотреть PRO WINS ↗</a></article><article><h3>Комплектации «Спектр»</h3><p>«Эконом», «Оптимальный», «Комфорт», «Энерго» и «Элит». Сравните состав каждой комплектации; дополнительные опции согласуем при расчёте.</p><a href="../?category=windows&amp;collection=ready">Сравнить комплектации ↗</a></article><article><h3>Нестандартные окна</h3><p>Арочные конструкции и окна для проёмов необычной формы. Возможность изготовления, размеры и открывание уточняются для конкретного объекта.</p><a href="../?category=windows&amp;collection=custom">Индивидуальные решения ↗</a></article></div></section>
  <section class="local-section"><h2>Цена пластикового окна <em class="heading-accent">с установкой</em></h2><p class="local-lead">Ориентир в каталоге — от 6 500 ₽ / м² за базовое изделие без монтажа и доставки. Полную стоимость согласуем после замера: она зависит от профиля, стеклопакета, створок и выбранных работ.</p><ul class="local-list"><li>Само окно: размеры, профиль, стеклопакет и фурнитура.</li><li>Работы: доставка, демонтаж старой конструкции и установка.</li><li>Дополнения: подоконник, отлив, сетка и отделка откосов — по согласованию.</li></ul><div class="local-actions"><a class="local-button site-action" href="../../calculator/">Рассчитать изделие</a><a href="../../ustanovka-okon/">Что учесть при установке ↗</a></div></section>
  <section class="local-section"><h2>Где купить <em class="heading-accent">окна «Спектр»?</em></h2><nav class="local-cities" aria-label="Офисы по городам">${Object.entries(cities).map(([slug,c]) => `<a href="../../contacts/${slug}/">${c.title} ↗</a>`).join('')}</nav><p>С образцами и комплектациями поможем разобраться в одном из шести офисов. Запрос на расчёт можно оставить и на сайте.</p></section>
  ${links('../../')}
</main>`);
write('ustanovka-okon', 'Установка пластиковых окон — замер и расчёт монтажа | Спектр', 'Установка окон ПВХ «Спектр»: подготовка к замеру, состав работ и приёмка. Ростов-на-Дону, Азов, Батайск, Кулешовка и Ейск. Расчёт стоимости монтажа.', `<main id="content" class="wrap local-main">
  <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="../">Главная</a><span aria-hidden="true">/</span><span aria-current="page">Установка окон</span></nav>
  <header class="local-heading"><h1>Установка окон ПВХ<br><em class="heading-accent">С понятным составом работ</em></h1><p>Подберём окно, выполним замер и согласуем установку под ваш проём. Обратиться можно в офисы «Спектр» в Ростове-на-Дону, Азове, Батайске, Кулешовке и Ейске.</p><a class="local-button site-action" href="../#request">Обсудить установку</a></header>
  <section class="local-section"><h2>Как проходит <em class="heading-accent">заказ?</em></h2><ol class="local-steps"><li><h3>Предварительный расчёт</h3><p>Сообщите город, примерные размеры и тип помещения. Фото проёма поможет обсудить конструкцию и пожелания.</p></li><li><h3>Замер и комплектация</h3><p>Специалист уточнит размеры и особенности проёма. Согласуем профиль, стеклопакет, открывание и дополнительные элементы.</p></li><li><h3>Согласование работ</h3><p>До заказа уточните сроки, доставку, демонтаж и монтаж, отделку откосов и итоговую сумму. Состав работ фиксируется при согласовании заказа.</p></li><li><h3>Установка и приёмка</h3><p>Проверьте внешний вид, открывание створок, работу ручек и согласованные элементы. Уточните правила ухода и обслуживания.</p></li></ol></section>
  <section class="local-section"><h2>Сколько стоит <em class="heading-accent">установка пластиковых окон?</em></h2><p class="local-lead">Единой цены для любого проёма нет. Расчёт зависит от размеров и массы конструкции, состояния проёма, доступа к нему и необходимости демонтажа и отделки.</p><p>Калькулятор на сайте считает только изделие. Монтаж, доставка, подоконник, отлив, москитная сетка и дополнительные услуги в эту сумму не включены. Полную стоимость заказа согласуем отдельно.</p><div class="local-actions"><a class="local-button site-action" href="../#request">Получить полный расчёт</a><a href="../calculator/">Рассчитать стоимость окна ↗</a></div></section>
  <section class="local-section"><h2>Как подготовить <em class="heading-accent">помещение?</em></h2><p class="local-lead">Освободите доступ к окну, уберите шторы и вещи с подоконника. Защитите мебель от пыли и заранее обсудите со специалистом, куда можно перенести старую конструкцию и строительный мусор.</p><a href="../articles/ustanovka-okon-podgotovka-i-priemka/">Как подготовиться к монтажу и принять работу ↗</a></section>
  <section class="local-section"><h2>Куда <em class="heading-accent">обратиться?</em></h2><nav class="local-cities" aria-label="Офисы по городам">${Object.entries(cities).map(([slug,c]) => `<a href="../contacts/${slug}/">${c.title} ↗</a>`).join('')}</nav></section>
  ${links('../')}
</main>`);
write('conf', 'Политика обработки персональных данных — Спектр',
  'Как «Спектр» обрабатывает данные из формы заявки и использует Яндекс Метрику. Как обратиться к оператору персональных данных.', `<main id="content" class="wrap local-main policy-main">
  <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="../">Главная</a><span aria-hidden="true">/</span><span aria-current="page">Политика обработки персональных данных</span></nav>
  <header class="local-heading section-copy"><h1>Политика обработки <em class="heading-accent">персональных данных</em></h1><p>Политика действует для посетителей сайта spektr-okna.ru и пользователей, которые обращаются через форму заявки.</p></header>
  <section class="local-section">
    <h2>Оператор персональных данных</h2>
    <div class="policy-copy">
      <p>Индивидуальный предприниматель Васильцов Андрей Сергеевич. ОГРНИП 304614005000013, ИНН 614005812221. По вопросам обработки персональных данных пишите на <a href="mailto:direktor@spektr-okna.ru">direktor@spektr-okna.ru</a>.</p>
    </div>
  </section>
  <section class="local-section">
    <h2>Данные из формы заявки</h2>
    <div class="policy-copy">
      <p>Форма может содержать имя, фамилию, номер телефона, электронную почту, выбранный филиал и комментарий. Эти данные нужны, чтобы связаться с вами, уточнить детали проекта, обсудить замер, комплектацию и расчёт стоимости.</p>
      <p>Заявка поступает в CRM Битрикс24. Данные могут собираться, записываться, храниться, уточняться и использоваться для обработки обращения. Основание обработки зависит от цели и стадии обращения: согласие, если оно предоставлено отдельно, либо обработка, необходимая для заключения договора по вашей инициативе или его исполнения, в случаях, предусмотренных Федеральным законом № 152-ФЗ.</p>
    </div>
  </section>
  <section class="local-section">
    <h2>Яндекс Метрика и файлы cookie</h2>
    <div class="policy-copy">
      <p>На сайте подключена Яндекс Метрика с картой кликов и Вебвизором. Сервис используется для анализа посещаемости и удобства сайта. Для статистики сервис может использовать файлы cookie и получать технические данные об устройстве и браузере, IP-адрес, сведения о просмотренных страницах и действиях на них.</p>
      <p>Управлять файлами cookie можно в настройках браузера. Подробности об обработке данных сервисами Яндекса приведены в <a href="https://yandex.ru/legal/confidential/">политике конфиденциальности Яндекса</a>.</p>
    </div>
  </section>
  <section class="local-section">
    <h2>Хранение и защита данных</h2>
    <div class="policy-copy">
      <p>Данные хранятся в течение срока, необходимого для целей обработки. После достижения цели данные подлежат уничтожению или обезличиванию, если дальнейшее хранение не требуется по закону или другому законному основанию.</p>
      <p>Сайт использует HTTPS для защиты соединения. Оператор обязан применять меры защиты по статье 19 Федерального закона № 152-ФЗ, в том числе ограничивать доступ к персональным данным и защищать их от неправомерного использования.</p>
    </div>
  </section>
  <section class="local-section">
    <h2>Ваши права</h2>
    <div class="policy-copy">
      <p>Вы можете запросить сведения об обработке, потребовать уточнения, блокирования или удаления данных в предусмотренных законом случаях, а также отозвать согласие, если обработка на нём основана. Направьте обращение на <a href="mailto:direktor@spektr-okna.ru">direktor@spektr-okna.ru</a>. Действия оператора можно обжаловать в Роскомнадзоре или в суде.</p>
    </div>
  </section>
</main>`);
const dealerPhone = '8 (988) 563-67-77';
const dealerCategories = fs.readFileSync(path.join(root, 'templates/catalog-categories.tpl'), 'utf8')
  .trim().replaceAll('{{prefix}}', '../').replaceAll('\n', '\n    ');
write('dileram', 'Дилерам — партнёрство с заводом «Спектр»',
  'Окна и двери от производителя для дилеров, оконных компаний и монтажных бригад. Условия сотрудничества: 8 (988) 563-67-77.', `<main id="content" class="dealer-main">
  <section class="dealer-hero hero-cinema" aria-labelledby="dealer-title">
    <div class="dealer-media" aria-hidden="true">
      <img src="../assets/dealer-hero-poster.webp" alt="" width="1280" height="720" fetchpriority="high" decoding="async">
      <video muted loop playsinline preload="none" data-src="../assets/dealer-hero.mp4" tabindex="-1"></video>
    </div>
    <nav class="breadcrumbs wrap" aria-label="Хлебные крошки"><a href="../">Главная</a><span aria-hidden="true">/</span><span aria-current="page">Дилерам</span></nav>
    <div class="wrap dealer-hero-grid">
      <div class="dealer-copy">
        <h1 id="dealer-title">Ваш бизнес.<br>Наше производство.</h1>
        <p>Сотрудничаем с оконными компаниями, дилерами, строительными организациями и монтажными бригадами.</p>
      </div>
      <aside class="dealer-partnership" aria-labelledby="dealer-partnership-title">
        <h2 id="dealer-partnership-title">Обсудим условия сотрудничества</h2>
        <a class="page-end-action" href="tel:+79885636777">
          <svg class="page-end-action-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 3 3 5-2.5 2.5a15 15 0 0 0 6 6L16 14l5 3c0 3-2 4-4 4C10 20 4 14 3 7c0-2 1-4 4-4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
          <span class="page-end-action-copy"><span>Позвонить в «Спектр»</span><strong>${dealerPhone}</strong></span>
          <span class="page-end-action-arrow" aria-hidden="true">↗</span>
        </a>
      </aside>
    </div>
    <div class="wrap dealer-hero-bottom">
      <ul class="dealer-facts">
        <li>Собственное производство</li>
        <li>Изготовление по вашим размерам</li>
        <li>Индивидуальные условия сотрудничества</li>
      </ul>
    </div>
  </section>
  <section class="wrap dealer-products" aria-labelledby="dealer-products-title">
    <h2 id="dealer-products-title">Что можно <em class="heading-accent">заказать</em></h2>
    ${dealerCategories}
  </section>
  <section class="wrap dealer-details" aria-labelledby="dealer-benefits">
    <h2 id="dealer-benefits">Поддержка <em class="heading-accent">партнёров</em></h2>
    <div class="dealer-benefits">
      <article><h3>Выбор для разных задач</h3><p>ПВХ и алюминиевые конструкции для проектов разного масштаба и бюджета.</p></article>
      <article><h3>Помощь с заказами</h3><p>Технические консультации, образцы продукции и обучение для продавцов и монтажников.</p></article>
      <article><h3>Доставка</h3><p>Сроки изготовления и условия доставки согласуем при оформлении заказа.</p></article>
    </div>
  </section>
  <section class="wrap dealer-offer" aria-labelledby="dealer-offer-title">
    <h2 id="dealer-offer-title">Условия работы <em class="heading-accent">с дилерами</em></h2>
    <div class="dealer-benefits">
      <article><h3>Цены и комплектации</h3><p>Обсудим дилерские цены и подберём комплектации под бюджет ваших клиентов, от базовых до более дорогих.</p></article>
      <article><h3>Оформление заказов</h3><p>Принимаем заказы в офисе и по телефону. При оформлении согласуем сроки изготовления и передачи заказа.</p></article>
      <article><h3>Материалы для салона</h3><p>Поможем подготовить салон к продажам. Предоставляем образцы продукции и рекламные материалы.</p></article>
    </div>
  </section>
</main>`, prefix => `<link rel="stylesheet" href="${prefix}assets/css/dealers.css?v=20261207-trails">
  <link rel="stylesheet" href="${prefix}assets/css/page-end-actions.css?v=20261207-consistency">
  <link rel="stylesheet" href="${prefix}assets/css/catalog-categories.css?v=20261207">
  <script src="${prefix}assets/js/hero-video.js?v=20261105-client" defer></script>`);

console.log('Built office, service, dealer and privacy pages.');
require('./build-seo').applySeo();
