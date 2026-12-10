const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawnSync}=require('node:child_process');
const read=file=>fs.readFileSync(file,'utf8');
test('public export excludes source/configuration even when URL rewriting is unavailable',t=>{
 const {buildPublic}=require('../tools/build-public');const output=fs.mkdtempSync(path.join(os.tmpdir(),'spektr-public-check-'));t.after(()=>fs.rmSync(output,{recursive:true,force:true}));buildPublic(output);
 for(const name of ['database','content','.git','.data','tools','tests','docs','templates','admin','fonts','main16','.env'])assert.ok(!fs.existsSync(path.join(output,name)),name);
 assert.ok(fs.existsSync(path.join(output,'index.html')));assert.ok(fs.existsSync(path.join(output,'assets/css/fonts.css')));
 assert.match(read('.htaccess'),/<FilesMatch/);assert.match(read('.htaccess'),/<If "%\{REQUEST_URI\}/);
});
test('legacy article redirects are direct 301s and no external review rating is injected',()=>{
 const articles=require('../content/articles.json').articles;const rules=read('.htaccess');
 for(const a of articles.filter(a=>a.legacy_slug))assert.ok(rules.includes(`RedirectMatch 301 ^/articles/${a.legacy_slug}/?$ /articles/${a.slug}/`));
 for(const row of require('../tools/build-database').loadRecords())assert.doesNotMatch(row.content.main_html || '',/aggregateRating/);
 assert.doesNotMatch(read('tools/build-seo.js'),/aggregateRating/);
});
test('local configuration/logs are ignored but the environment example remains versioned',()=>{
 for(const file of ['.data/admin-config.php','.env','.env.production','server.log'])assert.equal(spawnSync('git',['check-ignore','-q',file]).status,0,file);
 assert.equal(spawnSync('git',['check-ignore','-q','.env.example']).status,1);
});
test('PHP configuration refuses missing credentials and ignores forwarded IPs from unknown proxies',t=>{
 const php=spawnSync('php',['-v']);if(php.error)return t.skip('PHP not installed');
 const result=spawnSync('php',['-r',`require 'admin/lib/app.php'; $_SERVER['REMOTE_ADDR']='192.0.2.1'; $_SERVER['HTTP_X_FORWARDED_FOR']='203.0.113.1'; if(client_ip()!=='192.0.2.1')exit(2); try{config();exit(3);}catch(RuntimeException $e){echo 'rejected';}`],{encoding:'utf8',env:{...process.env,SPEKTR_DB_USER:'',SPEKTR_DB_PASSWORD:'',SPEKTR_TRUSTED_PROXIES:''}});
 assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,'rejected');assert.doesNotMatch(read('admin/index.php'),/value="admin"/);
});
test('publication renders edited collections and a failed build preserves the current release',t=>{
 const {publish}=require('../tools/publish-site');const records=require('../tools/build-database').loadRecords();
 const state=fs.mkdtempSync(path.join(os.tmpdir(),'spektr-release-check-'));t.after(()=>fs.rmSync(state,{recursive:true,force:true}));
 const home=records.find(r=>r.path==='/');
 home.content.main_html=home.content.main_html.replaceAll('assets/solutions/main/', 'assets/solutions/thumbs/');
 records.find(r=>r.path==='/about/').content.main_html='<main><h1>О нас</h1><p>Проверка публикации из админки</p></main>';
 const article=records.find(r=>r.content.article);article.content.article.description='Проверка редактирования статьи';
 const catalog=records.find(r=>r.path==='/catalog/');catalog.content.catalog.products[0].title='Товар после изменения в админке';
 const savedCatalog=catalog.content.catalog;
 const legacyProduct=savedCatalog.products.find(product=>product.id==='elex70');
 savedCatalog.products=savedCatalog.products.filter(product=>!product.id.startsWith('elex'));
 savedCatalog.products.push({...legacyProduct,id:'intelio',title:'Окна ПВХ REHAU Intelio'});
 savedCatalog.window_collections.find(collection=>collection.id==='elex').id='rehau';
 const contacts=records.find(r=>r.path==='/contacts/');
 contacts.content.branches.find(branch=>branch.id==='rostov-zorge').phones[0]={number:'+79890000001',display:'8 (989) 000-00-01'};
 const photos=records.find(r=>r.path==='/solutions/');photos.content.photos[0].title='Фотография после изменения в админке';
 const result=publish(records,state);const web=path.join(state,result.release,'public');
 const publishedTrack=fs.readFileSync(path.join(web,'index.html'),'utf8').match(/<div class="solutions-gallery-track">[\s\S]*?<\/div>/)[0];
 assert.doesNotMatch(publishedTrack, /src="assets\/solutions\/thumbs\//);
 assert.match(fs.readFileSync(path.join(web,'about/index.html'),'utf8'),/Проверка публикации из админки/);
 assert.match(fs.readFileSync(path.join(web,article.path.slice(1),'index.html'),'utf8'),/Проверка редактирования статьи/);
 const catalogScript=fs.readFileSync(path.join(web,'assets/js/products-data.js'),'utf8');
 assert.match(catalogScript,/Товар после изменения в админке/);
 assert.doesNotMatch(catalogScript,/REHAU|Intelio/);
 assert.match(fs.readFileSync(path.join(web,'assets/js/branch-phones.js'),'utf8'),/"id":"rostov-zorge"[^}]*"number":"\+79890000001"/);
 assert.match(fs.readFileSync(path.join(web,'solutions/index.html'),'utf8'),/Фотография после изменения в админке/);
 const pointer=fs.readFileSync(path.join(state,'current.json'),'utf8');
 const bad=structuredClone(records);bad[0].path='/../../admin/';assert.throws(()=>publish(bad,state));
 assert.equal(fs.readFileSync(path.join(state,'current.json'),'utf8'),pointer);
});
test('production admin gate denies missing/incorrect Basic credentials and accepts a valid second password',t=>{
 if(spawnSync('php',['-v']).error)return t.skip('PHP not installed');
 const script=`$_SERVER['REMOTE_ADDR']='192.0.2.1'; register_shutdown_function(function(){echo http_response_code() ?: 200;}); require 'admin/lib/access.php';`;
 const base={...process.env,SPEKTR_ADMIN_DEV:'0',SPEKTR_ADMIN_BASIC_USER:'',SPEKTR_ADMIN_BASIC_HASH:'',SPEKTR_ADMIN_ALLOWED_IPS:''};
 assert.equal(spawnSync('php',['-r',script],{encoding:'utf8',env:base}).stdout.includes('503'),true);
 const hash=spawnSync('php',['-r',"echo password_hash('test-only-gate',PASSWORD_BCRYPT);"],{encoding:'utf8'}).stdout;
 const env={...base,SPEKTR_ADMIN_BASIC_USER:'gate-check',SPEKTR_ADMIN_BASIC_HASH:hash};
 assert.match(spawnSync('php',['-r',script],{encoding:'utf8',env}).stdout,/401$/);
 const success="$_SERVER['PHP_AUTH_USER']='gate-check';$_SERVER['PHP_AUTH_PW']='test-only-gate';"+script;
 assert.match(spawnSync('php',['-r',success],{encoding:'utf8',env}).stdout,/200$/);
});
