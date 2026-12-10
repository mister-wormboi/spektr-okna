const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { renderHomeWorkPhotos } = require('../tools/home-work-photos');
const root = path.resolve(__dirname, '..');
const home = path.join(root, 'index.html');
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}
const all = files(root);
const pages = all.filter(file => file.endsWith('.html'));
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map(m => [m[1], m[2]]));
const ids = source => [...source.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map(m => m[1]);
function checkLink(file, value) {
  if (!value || /^(?:[a-z]+:|\/\/)/i.test(value)) return;
  const [pathname, hash] = value.split('#');
  let target = path.resolve(path.dirname(file), decodeURIComponent(pathname.split('?')[0]) || '.');
  if (!pathname) target = file;
  assert.ok(fs.existsSync(target), `${path.relative(root, file)}: missing ${value}`);
  if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
  assert.ok(fs.existsSync(target), `Missing page: ${target}`);
  if (hash && target.endsWith('.html')) assert.ok(ids(fs.readFileSync(target, 'utf8')).includes(decodeURIComponent(hash)), `Missing anchor: ${value} in ${file}`);
}

test('all pages have unique IDs and valid local resources and anchors', () => {
  const articles = JSON.parse(fs.readFileSync(path.join(root, 'content/articles.json'), 'utf8')).articles;
  assert.equal(pages.length, 20 + articles.length + articles.filter(a => a.legacy_slug).length);
  for (const file of pages) {
    let source = fs.readFileSync(file, 'utf8');
    if (file === home) source = renderHomeWorkPhotos(source, root);
    const pageIds = ids(source);
    assert.equal(new Set(pageIds).size, pageIds.length, `Duplicate IDs: ${file}`);
    for (const tag of source.matchAll(/<[a-z][^>]*>/gi)) {
      const attributes = attrs(tag[0]);
      for (const name of ['href', 'src']) if (attributes[name]) checkLink(file, attributes[name]);
      if (attributes.srcset) for (const candidate of attributes.srcset.split(',')) checkLink(file, candidate.trim().split(/\s+/)[0]);
      if (tag[0].startsWith('<img ')) assert.ok('alt' in attributes, `Missing alt: ${file}`);
    }
  }
});

test('footers omit the removed social networks, including the article template', () => {
  for (const file of [...pages, path.join(root, 'templates/articles-shell.tpl')]) {
    const footer = fs.readFileSync(file, 'utf8').match(/<footer class="site-footer"[\s\S]*?<\/footer>/)?.[0];
    if (!footer) continue;
    assert.doesNotMatch(footer, /t\.me\/|Telegram/);
    assert.doesNotMatch(footer, /vk\.com|Наши социальные сети/);
  }
});

test('CSS resources and catalogue images exist', () => {
  for (const file of all.filter(f => f.endsWith('.css'))) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) checkLink(file, match[1]);
    const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    let depth = 0;
    for (const char of stripped) {
      if (char === '{') depth++;
      if (char === '}') depth--;
      assert.ok(depth >= 0, `Unbalanced CSS: ${file}`);
    }
    assert.equal(depth, 0, `Unbalanced CSS: ${file}`);
  }
  const data = fs.readFileSync(path.join(root, 'assets/js/catalog-data.js'), 'utf8');
  for (const match of data.matchAll(/image:\s*'([^']+)'/g)) checkLink(path.join(root, 'index.html'), match[1]);
});

test('header and footer styles have a single owner; type scale is loaded last', () => {
  for (const file of all.filter(f => f.endsWith('.css') && !/[\\/](header-refresh|footer)\.css$/.test(f))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\.(?:site-header|site-footer|header-[\w-]+|footer-[\w-]+)\b/);
  }
  for (const file of pages) {
    if (fs.readFileSync(file, 'utf8').includes('http-equiv="refresh"') || fs.readFileSync(file, 'utf8').includes('name="robots" content="noindex, nofollow"')) continue;
    const links = [...fs.readFileSync(file, 'utf8').matchAll(/<link[^>]+>/g)].map(m => attrs(m[0])).filter(a => a.rel === 'stylesheet');
    assert.ok(links.at(-1).href.split('?')[0].endsWith('typography.css'));
  }
});

test('real gallery photos reserve space and use unique lightweight previews', () => {
  for (const page of ['index.html', 'solutions/index.html']) {
    const source = fs.readFileSync(path.join(root, page), 'utf8');
    const isHome = page === 'index.html';
    const rendered = isHome ? renderHomeWorkPhotos(source, root) : source;
    const gallery = rendered.match(/<div class="solutions-gallery-track">([\s\S]*?)<\/div>/)[1];
    const images = [...gallery.matchAll(/<img[^>]+src="[^"]*assets\/solutions\/[^>]+>/g)].map(m => attrs(m[0]));
    const expected = isHome ? fs.readdirSync(path.join(root, 'assets/solutions/main'), { withFileTypes: true })
      .filter(entry => entry.isFile() && !entry.name.startsWith('.') && /\.(webp|jpe?g|png|avif|gif)$/i.test(entry.name)).length : 35;
    assert.equal(images.length, expected);
    assert.equal(new Set(images.map(image => image.src)).size, expected);
    for (const image of images) {
      assert.match(image.src, page === 'index.html' ? /\/solutions\/main\// : /\/solutions\/thumbs\//);
      if (!isHome || image.width) {
        assert.equal(Number(image.width), 640);
        assert.ok(Number(image.height) > 0);
      }
      assert.equal(image.decoding, 'async');
    }
    assert.ok(images.filter(image => image.loading === 'lazy').length >= Math.min(15, expected));
    assert.doesNotMatch(source, /legacy-solutions/);
  }
  const css = fs.readFileSync(path.join(root, 'assets/css/solutions.css'), 'utf8');
  assert.match(css, /column-count: 3; column-gap: 24px/);
  assert.match(css, /\.solutions-page \.solutions-gallery-track img \{ width: 100%; height: auto;/);
  const thumbs = all.filter(file => path.dirname(file) === path.join(root, 'assets/solutions/thumbs') && file.endsWith('.webp'));
  const full = all.filter(file => path.dirname(file) === path.join(root, 'assets/solutions') && file.endsWith('.webp'));
  const size = files => files.reduce((total, file) => total + fs.statSync(file).size, 0);
  assert.equal(thumbs.length, 35);
  assert.ok(size(thumbs) < size(full) * .3);
});

test('public home gallery adds and removes files from its photo folder', t => {
  const os = require('node:os');
  const { buildPublic } = require('../tools/build-public');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'spektr-home-photos-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const source = path.join(temp, 'source');
  const folder = path.join(source, 'assets/solutions/main');
  const output = path.join(temp, 'public');
  const name = 'Балкон & терраса.JPG';
  fs.mkdirSync(folder, { recursive: true });
  fs.copyFileSync(path.join(root, 'index.html'), path.join(source, 'index.html'));
  fs.writeFileSync(path.join(folder, name), '');
  fs.writeFileSync(path.join(folder, 'notes.txt'), '');
  const home = () => fs.readFileSync(path.join(output, 'index.html'), 'utf8');

  buildPublic(output, false, source);
  assert.ok(home().includes(`assets/solutions/main/${encodeURIComponent(name)}`));
  assert.match(home(), /alt="Балкон &amp; терраса"/);
  assert.doesNotMatch(home(), /notes\.txt|arched-window-interior\.webp\?v=/);
  fs.unlinkSync(path.join(folder, name));
  buildPublic(output, false, source);
  assert.ok(!home().includes(encodeURIComponent(name)));
});

test('all pages declare responsive viewport; mobile assets and controls are linked', () => {
  for (const file of pages) assert.match(fs.readFileSync(file, 'utf8'), /name="viewport" content="width=device-width, initial-scale=1"/);
  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const track of ['homeOfficesTrack']) {
    assert.ok(home.includes(`data-strip-controls="${track}"`));
    assert.ok(home.includes(`id="${track}" data-card-strip`));
    assert.equal([...home.matchAll(new RegExp(`aria-controls="${track}"`, 'g'))].length, 2);
  }
  assert.match(home, /home-solutions-marquee/);
  assert.match(home, /src="assets\/js\/home-solutions\.js(?:\?[^"\s]+)?" defer/);
  assert.doesNotMatch(home, /src="assets\/js\/solutions-gallery.js"/);
  const reviewsSection = home.match(/<section class="reviews"[\s\S]*?<\/section>/)[0];
  assert.match(reviewsSection, /<a class="reviews-more" href="reviews\/">Все отзывы/);
  assert.match(home, /src="assets\/js\/card-strips.js" defer/);
  const data = fs.readFileSync(path.join(root, 'assets/js/catalog-data.js'), 'utf8');
  for (const match of data.matchAll(/image:\s*'([^']+)'/g)) checkLink(path.join(root, 'index.html'), match[1].replace('.webp', '-small.webp'));
  assert.match(home, /href="assets\/hero-curtains-poster.webp" fetchpriority="high"/);
  assert.doesNotMatch(home, /hero-mobile-window-poster\.webp/);
  const heroVideo = attrs(home.match(/<video\b[^>]*>/)[0]);
  assert.equal(heroVideo.preload, 'none');
  assert.ok(!heroVideo.src, 'Playback preferences are checked before requesting the video');
  checkLink(path.join(root, 'index.html'), heroVideo['data-src']);
  assert.equal(heroVideo['data-mobile-src'], 'assets/hero-mobile-couple-20261112.mp4');
  checkLink(path.join(root, 'index.html'), heroVideo['data-mobile-src']);
  assert.equal(heroVideo.id, 'heroVideo');
});
