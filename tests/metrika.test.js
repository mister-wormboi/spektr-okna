const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('assets/js/metrika.js','utf8');
function run(hostname,pathname='/',scripts=[]){
 const appended=[];const dataLayer=[{existing:true}];const window={dataLayer};
 const document={scripts,head:{append:script=>appended.push(script)},createElement:()=>({}),referrer:'https://example.org/'};
 const state={window,document,location:{hostname,pathname,href:'https://'+hostname+pathname}};
 const context=vm.createContext(state);vm.runInContext(source,context);
 return {window,appended,dataLayer,context};
}
test('production initializes the supplied counter once without replacing the dataLayer',()=>{
 for(const hostname of ['spektr-okna.ru','www.spektr-okna.ru']){
  const s=run(hostname);assert.equal(s.appended.length,1);assert.equal(s.appended[0].async,true);
  assert.equal(s.window.ym.a[0][0],114708365);assert.equal(s.window.ym.a[0][1],'init');
  for(const key of ['webvisor','clickmap','ssr','accurateTrackBounce','trackLinks'])assert.equal(s.window.ym.a[0][2][key],true);
  assert.equal(s.window.dataLayer,s.dataLayer);assert.equal(s.window.ym.a[0][2].ecommerce,'dataLayer');
  vm.runInContext(source,s.context);assert.equal(s.appended.length,1);assert.equal(s.window.ym.a.length,1);
 }
});
test('preview, localhost, lookalike domains and admin never request or initialize Metrika',()=>{
 for(const host of ['localhost','127.0.0.1','mister-wormboi.github.io','spektr-okna.ru.example.org']){
  const s=run(host);assert.equal(s.appended.length,0);assert.equal(s.window.ym,undefined);
 }
 for(const route of ['/admin','/admin/','/admin/index.php'])assert.equal(run('spektr-okna.ru',route).appended.length,0);
});
test('an existing counter loader is reused',()=>{
 const s=run('spektr-okna.ru','/',[{src:'https://mc.yandex.ru/metrika/tag.js?id=114708365'}]);
 assert.equal(s.appended.length,0);assert.equal(s.window.ym.a.length,1);
});
test('all indexable pages have one async loader, redirect pages have none',()=>{
 function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  if(entry.name.startsWith('.')||['assets','tools','tests','docs','content','templates','admin','node_modules'].includes(entry.name))continue;
  const file=dir+'/'+entry.name;if(entry.isDirectory())walk(file);
  else if(entry.name==='index.html'){
   const html=fs.readFileSync(file,'utf8');const tags=html.match(/<script[^>]+src="[^"]*assets\/js\/metrika\.js[^\"]*"[^>]*>/g)||[];
   assert.equal(tags.length,/http-equiv="refresh"/.test(html)?0:1,file);
   if(tags.length)assert.match(tags[0],/\basync\b/);
  }
 }}walk('.');
});
