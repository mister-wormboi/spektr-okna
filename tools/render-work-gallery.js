const fs = require('node:fs');
const path = require('node:path');

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const imageUrl = value => '../' + value.split('/').map(encodeURIComponent).join('/');

function renderWorkGallery(html, photos) {
  const categories = ['Дом', 'Балкон', 'Веранда', 'Здания', 'Монтаж', 'Роллеты'];
  const available = new Set(photos.map(photo => photo.category));
  const filters = ['Все', ...categories.filter(category => available.delete(category)), ...available]
    .map(category => `<button type="button" data-filter="${escape(category)}" aria-pressed="${category === 'Все'}">${escape(category)}</button>`)
    .join('');
  const cards = photos.map(photo => {
    const category = escape(photo.category);
    return `            <a href="${imageUrl(photo.full)}" target="_blank" rel="noopener" data-category="${category}"><img src="${imageUrl(photo.thumb)}" alt="${escape(photo.alt)}" width="${Number(photo.width)}" height="${Number(photo.height)}" loading="lazy" decoding="async"><span class="solutions-photo-caption"><small>${category}</small><strong>${escape(photo.title)}</strong><span aria-hidden="true">↗</span></span></a>`;
  }).join('\n');
  const more = '<div class="solutions-gallery-pagination show-more" hidden><button class="primary-link" type="button" aria-controls="work-gallery">Показать ещё</button></div>';
  return html
    .replace(/(<div class="solutions-filters"[^>]*>)[\s\S]*?(<\/div>)/, (_, opening, closing) => opening + filters + closing)
    .replace(/(<div class="solutions-gallery-track">)[\s\S]*?(<\/div>)(?:\s*<div class="solutions-gallery-pagination[^"]*"[^>]*>[\s\S]*?<\/div>)?/,
      (_, opening, closing) => `${opening}\n${cards}\n          ${closing}\n          ${more}`);
}

module.exports = { renderWorkGallery };
if (require.main === module) {
  const file = path.join(__dirname, '../solutions/index.html');
  const { photos } = require('../content/project-photos.json');
  fs.writeFileSync(file, renderWorkGallery(fs.readFileSync(file, 'utf8'), photos));
}
