// Static HTML for the Spektr editorial articles; no browser-side rendering.
const fs = require('node:fs');
const path = require('node:path');
const { versionWorkPhotos } = require('./version-work-photos');
const root = path.resolve(__dirname, '..');
const { articles } = JSON.parse(fs.readFileSync(path.join(root, 'content/articles.json'), 'utf8'));
const shell = fs.readFileSync(path.join(root, 'templates/articles-shell.tpl'), 'utf8');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const heading = (value, accent) => accent ? escape(value).replace(escape(accent), `<em class="heading-accent">${escape(accent)}</em>`) : escape(value);
const date = value => value.split('-').reverse().join('.');
const jsonLd = value => `<script type="application/ld+json">${JSON.stringify(value).replaceAll('<', '\\u003c')}</script>`;

const slugs = new Set();
for (const article of articles) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) || slugs.has(article.slug)) throw new Error('Invalid or duplicate article slug');
  if (!article.sections.length || !fs.existsSync(path.join(root, article.image.path))) throw new Error('Missing article content or image');
  if (article.content_kind !== 'original' || !article.author || !article.published_on) throw new Error('Missing editorial metadata');
  slugs.add(article.slug);
}
for (const article of articles) {
  if (article.legacy_slug && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.legacy_slug) || slugs.has(article.legacy_slug))) throw new Error('Invalid or duplicate legacy slug');
  if (article.legacy_slug) slugs.add(article.legacy_slug);
}
const readingMinutes = article => Math.max(1, Math.ceil([...article.sections.flatMap(s => [...s.paragraphs, ...(s.items || [])]), article.takeaway].join(' ').trim().split(/\s+/).length / 180));

function render(values) {
  values = { head_extra: '', ...values };
  return versionWorkPhotos(shell.replace(/\{\{([a-z_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Missing template value: ${key}`);
    return values[key];
  }));
}

function card(article, prefix, linkPrefix, eager = false) {
  return `<article class="article-card">
    <a class="article-card-link" href="${linkPrefix}${article.slug}/" aria-label="${escape(article.title)}">
      <div class="article-image"><img src="${prefix}${article.image.path}" alt="" width="${article.image.width}" height="${article.image.height}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></div>
      <div class="article-copy"><div class="article-meta"><time datetime="${article.published_on}">${date(article.published_on)}</time></div><h2>${heading(article.title, article.title_accent)}</h2><p>${escape(article.description)}</p></div>
    </a>
  </article>`;
}

const listing = `<main id="content" class="articles-main wrap">
  <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="../">Главная</a><span aria-hidden="true">/</span><span aria-current="page">Статьи</span></nav>
  <section class="articles-intro" aria-labelledby="articles-title">
    <div class="section-copy"><h1 id="articles-title">Об окнах —<br><em class="heading-accent">простыми словами</em></h1><p>Как выбрать окна, разобраться в стоимости и подготовиться к установке.</p></div>
  </section>
  <section class="articles-grid" aria-label="Превью статей">${articles.map((a, i) => card(a, '../', './', i === 0)).join('\n')}</section>
</main>`;

fs.writeFileSync(path.join(root, 'articles/index.html'), render({
  title: 'Статьи об окнах — Спектр', description: 'Выбор окон, защита от шума и жары, уход и монтаж: полезные разборы и советы для вашего дома.',
  prefix: '../', articles_href: './', nav_current: 'page', body_class: '', og_type: 'website', detail_css: '', structured_data: '', main: listing,
}));

articles.forEach(article => {
  const fullCover = article.image.path.replace('/thumbs/', '/');
  const coverPath = fs.existsSync(path.join(root, fullCover)) ? fullCover : article.image.path;
  const coverSources = coverPath !== article.image.path && article.image.full_width
    ? ` srcset="../../${escape(encodeURI(article.image.path))} ${article.image.width}w, ../../${escape(encodeURI(coverPath))} ${article.image.full_width}w" sizes="(max-width: 480px) calc(100vw - 32px), (max-width: 760px) calc(100vw - 40px), (max-width: 1100px) calc(100vw - 56px), (max-width: 1416px) calc(100vw - 96px), 1320px"`
    : '';
  const sections = article.sections.map((s, i) => `<section id="section-${i + 1}"><h2>${heading(s.heading, s.heading_accent)}</h2>${s.paragraphs.map(p => `<p>${escape(p)}</p>`).join('')}${s.items ? `<ul>${s.items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>` : ''}${s.photo ? `<figure class="article-example"><a href="../../${escape(s.photo.full)}" target="_blank" rel="noopener"><img src="../../${escape(s.photo.thumb)}" alt="${escape(s.photo.alt)}" width="${s.photo.width}" height="${s.photo.height}" loading="lazy" decoding="async"></a><figcaption>${escape(s.photo.caption)}</figcaption></figure>` : ''}</section>`).join('\n');
  const main = `<main id="content" class="article-detail wrap">
    <nav class="article-breadcrumbs" aria-label="Хлебные крошки"><a href="../../">Главная</a><span aria-hidden="true">/</span><a href="../">Статьи</a><span aria-hidden="true">/</span><span aria-current="page">${escape(article.title)}</span></nav>
    <article>
      <header class="article-heading"><h1>${heading(article.title, article.title_accent)}</h1><div class="article-heading-meta"><span><time datetime="${article.published_on}">${date(article.published_on)}</time></span><span>Чтение: около ${readingMinutes(article)} мин</span></div></header>
      <div class="article-content">
      <figure class="article-cover"><img src="../../${coverPath}"${coverSources} alt="${escape(article.image.alt)}" width="${article.image.full_width || article.image.width}" height="${article.image.full_height || article.image.height}" fetchpriority="high" decoding="async"><figcaption>${escape(article.image.caption || 'Фото из галереи «Спектра»')}</figcaption></figure>
      <div class="article-body">${sections}<aside class="article-takeaway"><span class="eyebrow">Главная мысль</span><p>${escape(article.takeaway)}</p></aside>
      </div>
      </div>
    </article>
  </main>`;
  const schema = { '@context': 'https://schema.org', '@type': 'Article', headline: article.title, description: article.description,
    inLanguage: 'ru', genre: 'Практическое руководство', datePublished: article.published_on,
    dateModified: article.modified_on, author: { '@type': 'Organization', name: article.author },
    publisher: { '@type': 'Organization', name: 'Спектр' } };
  const dir = path.join(root, 'articles', article.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), render({
    title: escape(article.title + ' — Спектр'), description: escape(article.description), prefix: '../../', articles_href: '../',
    nav_current: 'location', body_class: 'article-detail-page', og_type: 'article',
    detail_css: '<link rel="stylesheet" href="../../assets/css/article-detail.css?v=20261023-reading">', structured_data: jsonLd(schema), main,
  }));
  if (article.legacy_slug) {
    const legacyDir = path.join(root, 'articles', article.legacy_slug);
    fs.mkdirSync(legacyDir, { recursive: true });
    fs.writeFileSync(path.join(legacyDir, 'index.html'), render({
      title: escape(article.title + ' — Спектр'), description: escape(article.description), prefix: '../../', articles_href: '../',
      nav_current: 'location', body_class: 'article-detail-page', og_type: 'website', detail_css: '', structured_data: '',
      head_extra: `<meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0; url=../${article.slug}/">`,
      main: `<main id="content" class="articles-main wrap"><nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="../../">Главная</a><span aria-hidden="true">/</span><a href="../">Статьи</a><span aria-hidden="true">/</span><span aria-current="page">${escape(article.category)}</span></nav><section class="articles-intro"><div><h1>Статья <em class="heading-accent">обновлена</em></h1><p><a href="../${article.slug}/">${escape(article.title)}</a></p></div></section></main>`,
    }));
  }
});
console.log(`Built article listing and ${articles.length} article pages.`);

// Preserve publication metadata after regenerating the visible content.
require('./article-redirects').writeRedirects();
require('./build-seo').applySeo();
