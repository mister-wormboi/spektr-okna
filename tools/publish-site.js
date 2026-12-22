// Build a complete release from one database snapshot; activation is an atomic pointer swap.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {buildPublic} = require('./build-public');
const {renderWorkGallery} = require('./render-work-gallery');
const {legacyRedirectsForRelease} = require('./legacy-redirects');
const {plain, loadRecords} = require('./build-database');
const root = path.resolve(__dirname, '..');
const escape = v => String(v || '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function publicHtmlFiles(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    if (entry.name.startsWith('.') || ['assets','tools','content','templates'].includes(entry.name)) return [];
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return publicHtmlFiles(file);
    return entry.name.endsWith('.html') ? [file] : [];
  });
}

function updateSavedButtons(html) {
  return html
    .replace(/class="(header-request-link|footer-request|local-button|filter-button(?: is-active)?|quick-estimate-secondary)"/g, 'class="$1 site-action"')
    .replace(/(<a class="footer-request site-action"[^>]*>)Получить расчёт стоимости<\/a>/g, '$1Рассчитать стоимость</a>')
    .replace('class="quick-estimate-next"', 'class="quick-estimate-next site-action site-action-solid"')
    .replace(/<button type="button" (data-topic=|id="resetReviews")/g, '<button type="button" class="site-action" $1');
}

function updateSavedCatalog(catalog) {
  const legacyIds = new Set(['delight', 'grazio', 'intelio', 'blitz']);
  if (!catalog.products?.some(product => legacyIds.has(product.id))) return catalog;

  const current = loadRecords().find(row => row.path === '/catalog/').content.catalog;
  const updatedPackages = new Set(['comfort', 'energy', 'elite']);
  const currentProducts = new Map(current.products.map(product => [product.id, product]));
  const missingElex = ['elex58', 'elex70'].filter(id => !catalog.products.some(product => product.id === id));
  return {
    ...catalog,
    products: catalog.products.filter(product => !legacyIds.has(product.id)).map(product =>
      updatedPackages.has(product.id) && /rehau/i.test(JSON.stringify(product))
        ? currentProducts.get(product.id) : product
    ).concat(missingElex.map(id => currentProducts.get(id))),
    product_subcategories: { ...catalog.product_subcategories, windows: current.product_subcategories.windows },
    window_collections: current.window_collections,
    product_tasks: (catalog.product_tasks || current.product_tasks).map(task => ({
      ...task,
      products: [...new Set(task.products.map(id =>
        legacyIds.has(id) ? (id === 'intelio' || id === 'grazio' ? 'elex70' : 'elex58') : id
      ))],
    })),
  };
}

function includeNewWindowProducts(catalog) {
  const assignments = new Map((catalog.products || [])
    .filter(product => product.windowCollection)
    .map(product => [product.id, product.category === 'windows' ? product.windowCollection : null]));
  if (!assignments.size) return;
  for (const collections of [catalog.window_collections, catalog.product_subcategories?.windows]) {
    for (const collection of collections || []) {
      const additions = [...assignments].filter(([, id]) => id === collection.id).map(([id]) => id);
      collection.products = [...(collection.products || []).filter(id => !assignments.has(id)), ...additions];
    }
  }
}

function copyRecordImages(source, state, products, photos) {
  const images = new Set([
    ...products.map(product => product.catalogImage),
    ...photos.flatMap(photo => [photo.full, photo.thumb]),
  ]);
  for (const image of images) {
    if (!image?.startsWith('assets/uploads/')) continue;
    if (!/^assets\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(image)) throw Error('Invalid uploaded image path');
    const target = path.join(source, image);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.copyFileSync(path.join(state, 'uploads', path.basename(image)), target);
  }
}

function publish(records, stateDirectory) {
  if (!Array.isArray(records) || !records.length) throw Error('Empty publication snapshot');
  const state = path.resolve(stateDirectory);
  fs.mkdirSync(state, {recursive:true});
  const release = fs.mkdtempSync(path.join(state, 'release-'));
  const source = path.join(release, 'source');
  const web = path.join(release, 'public');
  const paths = new Set();
  try {
    fs.cpSync(root, source, {recursive:true, filter:file => {
      const first = path.relative(root,file).split(path.sep)[0];
      return !first || first === '.htaccess' || !first.startsWith('.') && !['dist','node_modules','tests','docs','database','admin','AGENTS.md'].includes(first);
    }});
    const published = records.filter(row => row.is_published !== false && row.is_published !== 0);
    const get = route => published.find(row => row.path === route)?.content;
    const json = (name,data) => fs.writeFileSync(path.join(source,'content',name),JSON.stringify(data,null,2));
    const articles = published.filter(row => row.content?.article).map(row=>row.content.article);
    json('articles.json',{...JSON.parse(fs.readFileSync(path.join(source,'content/articles.json'))),articles});
    if (get('/contacts/')?.branches) json('branches.json',get('/contacts/').branches);
    const savedReviews = get('/reviews/')?.reviews;
    if (savedReviews) {
      const availableAuthors = new Set(savedReviews.reviews.map(review => review.author));
      const data = {...savedReviews};
      for (const key of ['displayed_authors','review_page_authors']) {
        if (data[key]) data[key] = data[key].filter(author => availableAuthors.has(author));
      }
      json('reviews.json',data);
    }
    const savedCatalog = get('/catalog/')?.catalog;
    const savedPhotos = get('/solutions/')?.photos || [];
    copyRecordImages(source, state, savedCatalog?.products || [], savedPhotos);
    if (savedCatalog) {
      const file=path.join(source,'assets/js/products-data.js');
      const catalog = structuredClone(updateSavedCatalog(savedCatalog));
      includeNewWindowProducts(catalog);
      fs.appendFileSync(file,'\n'+Object.entries(catalog).map(([key,value]) => `window[${JSON.stringify('SPEKTR_'+key.toUpperCase())}]=${JSON.stringify(value).replaceAll('<','\\u003c')};`).join('\n'));
    }
    const seo=JSON.parse(fs.readFileSync(path.join(source,'content/seo.json')));
    const home = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
    const homeWorkTrack = /<div class="solutions-gallery-track">[\s\S]*?<\/div>/;
    const featuredWorks = home.match(homeWorkTrack)?.[0];
    const headerNav = /<nav class="header-nav"[^>]*>[\s\S]*?<\/nav>/;
    const currentNavigation = home.match(headerNav)?.[0];
    const oldTagline = /<span class="header-tagline">[^<]+<\/span>\s*/;
    const legalFooter = home.match(/<section class="wrap footer-bottom footer-legal"[\s\S]*?<\/section>/)?.[0];
    const requestPolicy = home.match(/<p class="request-fallback"><a class="request-policy"[^>]*>[^<]+<\/a><\/p>/)?.[0];
    const quickEstimateSection = /<section class="quick-estimate"[^>]*>[\s\S]*?<\/section>/;
    const quickEstimate = home.match(quickEstimateSection)?.[0];
    const warrantyFact = home.match(/<div><strong>Гарантия от производителя<\/strong><span>[^<]+<\/span><\/div>/)?.[0];
    const extraContactsSection = /<section class="wrap contacts-extra"[^>]*>[\s\S]*?<\/section>/;
    const extraContacts = fs.readFileSync(path.join(source, 'contacts/index.html'), 'utf8').match(extraContactsSection)?.[0];
    for (const row of published) {
      if (!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(row.path) || paths.has(row.path)) throw Error('Invalid or duplicate publication path');
      paths.add(row.path);
      const file=path.join(source,row.path.slice(1),'index.html');
      let html=fs.existsSync(file)?fs.readFileSync(file,'utf8'):fs.readFileSync(path.join(source,'index.html'),'utf8').replace('<head>','<head><base href="/">');
      if (typeof row.content?.main_html==='string' && !row.content.article) html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,()=>row.content.main_html);
      if (row.path==='/') {
        let header = row.content?.header_html;
        if (header && currentNavigation) {
          header = header.replace(oldTagline, '').replace(headerNav, () => currentNavigation);
        }
        for (const [tag, markup] of [['header', header], ['footer', row.content?.footer_html]]) {
          if (markup) html = html.replace(new RegExp(`<${tag}\\b[^>]*class="site-${tag}[^"]*"[\\s\\S]*?<\\/${tag}>`), () => markup);
        }
      }
      fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);
      seo.pages[row.path]={title:row.seo_title || row.title,description:(row.seo_description || '').replaceAll('REHAU и PRO WINS', 'ELEX и PRO WINS')};
    }
    json('seo.json',seo);
    for(const tool of ['build-articles.js','build-catalog-preview.js','build-reviews.js','build-local-pages.js','build-branch-phones.js']) {
      const result=spawnSync(process.execPath,[path.join(source,'tools',tool)],{cwd:source,encoding:'utf8',timeout:60000,maxBuffer:1024*1024});
      if(result.status!==0) throw Error(`Publication builder failed: ${tool}`);
    }
    // Keep the admin's page HTML for text-first pages; builders own structured collections.
    for(const row of published) {
      const file=path.join(source,row.path.slice(1),'index.html');
      if(!fs.existsSync(file))throw Error('A generated page is missing');
      let html=fs.readFileSync(file,'utf8');
      let main = row.content?.main_html;
      if (main && row.path === '/catalog/okna/') {
        const elex = html.match(/<article><h3>Окна ELEX<\/h3>[\s\S]*?<\/article>/)?.[0];
        if (elex) main = main.replace(/<article><h3>Окна REHAU<\/h3>[\s\S]*?<\/article>/, () => elex);
      }
      if (main) main = main.replaceAll('REHAU и PRO WINS', 'ELEX и PRO WINS');
      if (row.path === '/dileram/' && main?.includes('assets/information-open-window.mp4')) {
        const dealerHero = /<section class="dealer-hero hero-cinema"[^>]*>[\s\S]*?<\/section>/;
        const generatedHero = html.match(dealerHero)?.[0];
        if (generatedHero) {
          main = main.replace(/class="dealer-main wrap"/, 'class="dealer-main"')
            .replace(/<nav class="breadcrumbs"[^>]*>[\s\S]*?<\/nav>\s*/, '')
            .replace(dealerHero, () => generatedHero)
            .replace('class="dealer-details"', 'class="wrap dealer-details"');
        }
      }
      if (row.path === '/dileram/' && main) {
        main = main.replace(/^[ \t]*<section class="wrap dealer-contact"[^>]*>[\s\S]*?<\/section>\r?\n?/m, '');
        const dealerCall = /<a class="dealer-call" href="tel:\+79885636777">[\s\S]*?<\/a>/;
        const generatedCall = html.match(/<a class="page-end-action" href="tel:\+79885636777">[\s\S]*?<\/a>/)?.[0];
        if (generatedCall) main = main.replace(dealerCall, () => generatedCall);
        const dealerSections = [
          ['products', /<section class="wrap dealer-details"/],
          ['offer', /<\/main>/],
        ];
        for (const [section, before] of dealerSections) {
          const pattern = new RegExp(`<section class="wrap dealer-${section}"[^>]*>[\\s\\S]*?<\\/section>`);
          const generatedSection = html.match(pattern)?.[0];
          if (!generatedSection) continue;
          const savedSection = main.match(pattern)?.[0];
          if (section === 'products' && savedSection?.includes('class="dealer-product-grid"')) {
            main = main.replace(pattern, () => generatedSection);
          } else if (!savedSection) {
            const insertion = before.test(main) ? before : /<\/main>/;
            main = main.replace(insertion, match => generatedSection + '\n  ' + match);
          }
        }
      }
      if(main && !['/articles/','/catalog/','/reviews/','/contacts/','/solutions/'].includes(row.path) && !row.content.article) html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,()=>main);
      if(row.title && row.path!=='/request/' && !row.content.article) html=html.replace(/(<h1\b[^>]*>)([\s\S]*?)(<\/h1>)/,(heading,start,title,end)=>{
        if (plain(title) === row.title) return heading;
        return start+escape(row.title)+end;
      });
      if (row.path === '/contacts/' && extraContacts && !extraContactsSection.test(html)) {
        html = html.replace('</main>', () => extraContacts + '\n    </main>');
      }
      if (row.path === '/contacts/') {
        html = html.replace(extraContactsSection, section => section.replace('<h2>Производственные площадки ЗМК «Спектр»</h2>', '<h2>Производство «Спектр»</h2>'));
      }
      if (row.path === '/calculator/') {
        html = html.replace('class="secondary-link calculator-back" href="../#calculator" data-calculator-link',
          'class="secondary-link calculator-back" href="../#quick-estimate"');
      }
      if (row.path === '/contacts/' || row.path === '/dileram/') {
        html = html.replace(/^[ \t]*<button class="hero-video-toggle"[^>]*>[\s\S]*?<\/button>[ \t]*\r?\n?/m, '');
      }
      if (row.path === '/' || row.path === '/dileram/') {
        html = html.replace(/(<a class="home-category-card" href="(?:\.\.\/)?catalog\/)(?:okna\/|\?category=([a-z]+))"/g,
          (_, link, category) => `${link}?category=${category || 'windows'}#catalog-products"`);
      }
      if (row.path === '/') {
        if (featuredWorks) html = html.replace(homeWorkTrack, () => featuredWorks);
        if (warrantyFact) {
          html = html.replace('<div><strong>По размерам проёма</strong><span>для квартиры, дома или бизнеса</span></div>', () => warrantyFact);
        }
        html = html.replace(quickEstimateSection, section => section.replace('class="quick-estimate-intro"', 'class="home-section-heading"'));
        if (quickEstimate && !quickEstimateSection.test(html)) {
          html = html.replace(/<section class="calculator-section"[^>]*id="calculator"[^>]*>/, match => quickEstimate + '\n\n    ' + match);
        }
        if (legalFooter && !html.includes('footer-legal')) {
          html = html.replace(/(<footer class="site-footer"[\s\S]*?)(<\/footer>)/, (_, footer, end) => footer + legalFooter + end);
        }
        if (requestPolicy && !html.includes('class="request-policy"')) {
          html = html.replace(/<p class="request-fallback">/, match => requestPolicy + '\n' + match);
        }
      }
      fs.writeFileSync(file,updateSavedButtons(html));
    }
    // Remove unpublished/deleted pages from this release, not from the current release.
    const pages = [];
    for (const file of publicHtmlFiles(source)) {
      const relative = path.relative(source, file).split(path.sep).join('/');
      const route = '/' + relative.replace(/index\.html$/, '');
      if (path.basename(file) === 'index.html' && route !== '/conf/' && !paths.has(route)) fs.unlinkSync(file);
      else pages.push(file);
    }
    const seoResult=spawnSync(process.execPath,[path.join(source,'tools/build-seo.js')],{cwd:source,encoding:'utf8',timeout:60000});
    if(seoResult.status!==0)throw Error('Publication SEO validation failed');
    const galleryFile = path.join(source, 'solutions/index.html');
    if (fs.existsSync(galleryFile)) {
      const { photos } = JSON.parse(fs.readFileSync(path.join(source, 'content/project-photos.json'), 'utf8'));
      const byId = new Map(photos.map(photo => [photo.id, photo]));
      for (const photo of savedPhotos) {
        const filesExist = [photo.full, photo.thumb].every(file =>
          typeof file === 'string' && file.startsWith('assets/') && !file.split('/').includes('..')
          && fs.existsSync(path.join(source, file))
        );
        if (filesExist) byId.set(photo.id, photo);
        else if (photo.id?.startsWith('new-')) throw Error(`Missing photo files for ${photo.id}`);
      }
      fs.writeFileSync(galleryFile, renderWorkGallery(fs.readFileSync(galleryFile, 'utf8'), [...byId.values()]));
    }
    const oldBranches=JSON.parse(fs.readFileSync(path.join(root,'content/branches.json')));
    const newBranches=get('/contacts/')?.branches;
    const replacements=[];
    if(newBranches) {
      for(const old of oldBranches){const next=newBranches.find(b=>b.id===old.id);if(!next)continue;
        for(const key of ['street','mapImage'])if(old[key]!==next[key])replacements.push([escape(old[key]),escape(next[key])]);
        old.phones.forEach((phone,i)=>{const nextPhone=next.phones[i];if(!nextPhone)return;for(const key of ['number','display'])if(phone[key] && phone[key]!==nextPhone[key])replacements.push([escape(phone[key]),escape(nextPhone[key])]);});
      }
    }
    // Bust editable data caches when the newly built release becomes active.
    const stamp=path.basename(release);
    for (const file of pages) {
      const original = fs.readFileSync(file, 'utf8');
      let html = original;
      for (const [before, after] of replacements) html = html.replaceAll(before, () => after);
      html = html.replace(/(products-data|branch-phones)\.js(?:\?[^"'\s>]*)?/g, '$1.js?v=' + stamp);
      if (html !== original) fs.writeFileSync(file, html);
    }
    buildPublic(web,false,source);
    fs.rmSync(source,{recursive:true,force:true});
    const pointer=path.join(state,'current.json');
    const articleRedirects = articles
      .filter(article => article.legacy_slug)
      .flatMap(article => {
        const from = `/articles/${article.legacy_slug}`;
        const to = `/articles/${article.slug}/`;
        return [[from, to], [from + '/', to]];
      });
    fs.writeFileSync(pointer + '.tmp', JSON.stringify({
      release: path.basename(release),
      publishedAt: new Date().toISOString(),
      paths: [...paths],
      redirects: Object.fromEntries([...articleRedirects, ...legacyRedirectsForRelease(paths)]),
    }));
    fs.renameSync(pointer+'.tmp',pointer);
    return {pages:paths.size,release:path.basename(release)};
  } catch(error) {fs.rmSync(release,{recursive:true,force:true});throw error;}
}
module.exports={publish};
if(require.main===module) {
 try{console.log(JSON.stringify(publish(JSON.parse(fs.readFileSync(process.argv[2])),process.argv[3])));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
