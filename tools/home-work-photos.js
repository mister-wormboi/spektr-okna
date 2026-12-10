const fs = require('node:fs');
const path = require('node:path');

const directory = 'assets/solutions/main';
const imageFile = /\.(?:webp|jpe?g|png|avif|gif)$/i;
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

function renderHomeWorkPhotos(html, root) {
  const folder = path.join(root, directory);
  const files = fs.existsSync(folder)
    ? fs.readdirSync(folder, { withFileTypes: true })
      .filter(entry => entry.isFile() && !entry.name.startsWith('.') && imageFile.test(entry.name))
      .map(entry => entry.name)
    : [];
  const remaining = new Set(files.sort((a, b) => a.localeCompare(b, 'ru', { numeric: true })));
  const encodedNames = new Map(files.map(name => [encodeURIComponent(name), name]));

  return html.replace(/(<div class="solutions-gallery-track">)([\s\S]*?)(\n[ \t]*<\/div>)/, (_, start, original, end) => {
    const cards = [];
    for (const [card, name] of original.matchAll(/<a\b[^>]*><img src="assets\/solutions\/(?:main|thumbs)\/([^"?]+)[\s\S]*?<\/a>/g)) {
      if (remaining.delete(encodedNames.get(name) || name)) cards.push(card.replace('assets/solutions/thumbs/', directory + '/'));
    }
    for (const name of remaining) {
      const url = directory + '/' + encodeURIComponent(name);
      const label = path.parse(name).name.replace(/[-_]+/g, ' ').trim();
      cards.push(`<a href="solutions/"><img src="${url}" alt="${escape(label || 'Работа «Спектра»')}" loading="lazy" decoding="async"></a>`);
    }
    return start + cards.map(card => '\n            ' + card).join('') + end;
  });
}

module.exports = { renderHomeWorkPhotos };
