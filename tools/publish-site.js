// Build a complete release from one database snapshot; activation is an atomic pointer swap.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {buildPublic} = require('./build-public');
const root = path.resolve(__dirname, '..');
const escape = v => String(v || '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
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
      return !first || !first.startsWith('.') && !['dist','node_modules','tests','docs','database','admin'].includes(first);
    }});
    const published = records.filter(row => row.is_published !== false && row.is_published !== 0);
    const get = route => published.find(row => row.path === route)?.content;
    const json = (name,data) => fs.writeFileSync(path.join(source,'content',name),JSON.stringify(data,null,2));
    const articles = published.filter(row => row.content?.article).map(row=>row.content.article);
    json('articles.json',{...JSON.parse(fs.readFileSync(path.join(source,'content/articles.json'))),articles});
    if (get('/contacts/')?.branches) json('branches.json',get('/contacts/').branches);
    if (get('/reviews/')?.reviews) json('reviews.json',get('/reviews/').reviews);
    if (get('/solutions/')?.photos) json('project-photos.json',{photos:get('/solutions/').photos});
    if (get('/catalog/')?.catalog) {
      const file=path.join(source,'assets/js/products-data.js');
      fs.appendFileSync(file,'\n'+Object.entries(get('/catalog/').catalog).map(([key,value]) => `window[${JSON.stringify('SPEKTR_'+key.toUpperCase())}]=${JSON.stringify(value).replaceAll('<','\\u003c')};`).join('\n'));
    }
    const seo=JSON.parse(fs.readFileSync(path.join(source,'content/seo.json')));
    for (const row of published) {
      if (!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(row.path) || paths.has(row.path)) throw Error('Invalid or duplicate publication path');
      paths.add(row.path);
      const file=path.join(source,row.path.slice(1),'index.html');
      let html=fs.existsSync(file)?fs.readFileSync(file,'utf8'):fs.readFileSync(path.join(source,'index.html'),'utf8').replace('<head>','<head><base href="/">');
      if (typeof row.content?.main_html==='string' && !row.content.article) html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,row.content.main_html);
      if (row.path==='/') {
        for(const [tag,key] of [['header','header_html'],['footer','footer_html']]) if(row.content?.[key]) html=html.replace(new RegExp(`<${tag}\\b[^>]*class="site-${tag}[^\\"]*"[\\s\\S]*?<\\/${tag}>`),row.content[key]);
      }
      fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);
      seo.pages[row.path]={title:row.seo_title || row.title,description:row.seo_description || ''};
    }
    json('seo.json',seo);
    for(const tool of ['build-articles.js','build-catalog-preview.js','build-reviews.js','build-local-pages.js']) {
      const result=spawnSync(process.execPath,[path.join(source,'tools',tool)],{cwd:source,encoding:'utf8',timeout:60000,maxBuffer:1024*1024});
      if(result.status!==0) throw Error(`Publication builder failed: ${tool}`);
    }
    // Keep the admin's page HTML for text-first pages; builders own structured collections.
    for(const row of published) {
      const file=path.join(source,row.path.slice(1),'index.html');
      if(!fs.existsSync(file))throw Error('A generated page is missing');
      let html=fs.readFileSync(file,'utf8');
      if(row.content?.main_html && !['/articles/','/catalog/','/reviews/','/contacts/','/solutions/'].includes(row.path) && !row.content.article) html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,row.content.main_html);
      if(row.title && row.path!=='/request/' && !row.content.article) html=html.replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/,(_,a,b)=>a+escape(row.title)+b);
      fs.writeFileSync(file,html);
    }
    // Remove unpublished/deleted pages from this release, not from the current release.
    function prune(dir) {
      for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
        if(entry.name==='assets' || entry.name==='tools' || entry.name==='content' || entry.name==='templates' || entry.name.startsWith('.'))continue;
        const file=path.join(dir,entry.name);
        if(entry.isDirectory())prune(file);
        else if(entry.name==='index.html') {
          const route='/'+path.relative(source,dir).split(path.sep).filter(Boolean).join('/')+(dir===source?'':'/');
          if(!paths.has(route))fs.unlinkSync(file);
        }
      }
    }
    prune(source);
    const seoResult=spawnSync(process.execPath,[path.join(source,'tools/build-seo.js')],{cwd:source,encoding:'utf8',timeout:60000});
    if(seoResult.status!==0)throw Error('Publication SEO validation failed');
    // Render the complete work-photo collection from the edited structured data.
    const photos=get('/solutions/')?.photos;
    if(photos){
      const file=path.join(source,'solutions/index.html');let html=fs.readFileSync(file,'utf8');
      const old=[...html.matchAll(/<a\b[^>]*data-category="[^"]*"[\s\S]*?<\/a>/g)];
      if(old.length){const cards=photos.map(p=>`<a data-category="${escape(p.category)}" href="../${escape(p.full)}" target="_blank" rel="noopener"><img src="../${escape(p.thumb)}" alt="${escape(p.alt)}" width="${Number(p.width)}" height="${Number(p.height)}" loading="lazy"><span class="solutions-photo-caption"><small>${escape(p.category)}</small><strong>${escape(p.title)}</strong><span aria-hidden="true">↗</span></span></a>`).join('');html=html.slice(0,old[0].index)+cards+html.slice(old.at(-1).index+old.at(-1)[0].length);fs.writeFileSync(file,html);}
    }
    const oldBranches=JSON.parse(fs.readFileSync(path.join(root,'content/branches.json')));
    const newBranches=get('/contacts/')?.branches;
    if(newBranches) {
      const replacements=[];
      for(const old of oldBranches){const next=newBranches.find(b=>b.id===old.id);if(!next)continue;
        for(const key of ['street','mapImage'])if(old[key]!==next[key])replacements.push([escape(old[key]),escape(next[key])]);
        old.phones.forEach((phone,i)=>{const nextPhone=next.phones[i];if(!nextPhone)return;for(const key of ['number','display'])if(phone[key] && phone[key]!==nextPhone[key])replacements.push([escape(phone[key]),escape(nextPhone[key])]);});
      }
      const visit=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(['assets','tools','content','templates'].includes(entry.name))continue;const file=path.join(dir,entry.name);if(entry.isDirectory())visit(file);else if(entry.name.endsWith('.html')){let html=fs.readFileSync(file,'utf8');for(const [a,b] of replacements)html=html.replaceAll(a,b);fs.writeFileSync(file,html);}}};visit(source);
    }
    // Bust editable data caches when the newly built release becomes active.
    const stamp=path.basename(release);
    const versionData=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(['assets','tools','content','templates'].includes(entry.name))continue;const file=path.join(dir,entry.name);if(entry.isDirectory())versionData(file);else if(entry.name.endsWith('.html')){const html=fs.readFileSync(file,'utf8').replace(/products-data\.js(?:\?[^"'\s>]*)?/g,'products-data.js?v='+stamp);fs.writeFileSync(file,html);}}};versionData(source);
    buildPublic(web,false,source);
    fs.rmSync(source,{recursive:true,force:true});
    const pointer=path.join(state,'current.json');
    fs.writeFileSync(pointer+'.tmp',JSON.stringify({release:path.basename(release),publishedAt:new Date().toISOString(),paths:[...paths],redirects:Object.fromEntries(articles.filter(a=>a.legacy_slug).flatMap(a=>[[`/articles/${a.legacy_slug}/`,`/articles/${a.slug}/`],[`/articles/${a.legacy_slug}`,`/articles/${a.slug}/`]]))}));
    fs.renameSync(pointer+'.tmp',pointer);
    return {pages:paths.size,release:path.basename(release)};
  } catch(error) {fs.rmSync(release,{recursive:true,force:true});throw error;}
}
module.exports={publish};
if(require.main===module) {
 try{console.log(JSON.stringify(publish(JSON.parse(fs.readFileSync(process.argv[2])),process.argv[3])));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
