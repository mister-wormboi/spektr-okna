const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { selectSpektrProducts } = require('../assets/js/products-page.js');
const root = path.resolve(__dirname,'..');
const context = { window:{} };
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/products-data.js'),'utf8'),context);
const products = Array.from(context.window.SPEKTR_PRODUCTS);
const categories = Array.from(context.window.SPEKTR_PRODUCT_CATEGORIES);

test('new assortment links to Spektr and has complete categories, details and local images',()=>{
  assert.equal(new Set(products.map(item=>item.id)).size,products.length);
  for(const category of categories){
    assert.ok(products.some(item=>item.category===category.id));
  }
  for(const product of products){
    assert.ok(categories.some(item=>item.id===product.category));
    assert.equal(new URL(product.source).hostname,'spektr-okna.ru');
    assert.ok(product.title && product.description && product.features.length);
    for(const image of product.image ? [product.image,product.image.replace('.webp','-small.webp')] : []) assert.ok(fs.existsSync(path.join(root,image)));
  }
});

test('product search combines category, words, characteristics and Russian brand spelling',()=>{
  assert.deepEqual(selectSpektrProducts(products,{category:'doors',query:'балконные'}).map(item=>item.id),['balcony-door']);
  assert.deepEqual(selectSpektrProducts(products,{query:'  ТЕПЛОЕ  балкона '}).map(item=>item.id),['warm-balcony']);
  assert.deepEqual(selectSpektrProducts(products,{query:'элекс'}).map(item=>item.id),selectSpektrProducts(products,{query:'ELEX'}).map(item=>item.id));
  assert.deepEqual(selectSpektrProducts(products,{query:'ELEX Classic'}).map(item=>item.id),['elex58','elex70']);
  assert.ok(selectSpektrProducts(products,{query:'Siegenia'}).some(item=>item.id==='comfort'));
  assert.equal(selectSpektrProducts(products,{category:'ceilings',query:'ELEX'}).length,0);
  assert.equal(selectSpektrProducts(products,{query:'несуществующий товар'}).length,0);
});

test('alphabetical sort preserves data and categories can be reset to all',()=>{
  const original=products.map(item=>item.id);
  const asc=selectSpektrProducts(products,{category:'aluminium',sort:'az'});
  const desc=selectSpektrProducts(products,{category:'aluminium',sort:'za'});
  assert.deepEqual(asc.map(item=>item.id),desc.map(item=>item.id).reverse());
  assert.deepEqual(products.map(item=>item.id),original);
  assert.equal(selectSpektrProducts(products).length,products.length);
});

test('subcategories cover each category exactly once and combine with search',()=>{
  for(const category of categories){
    const groups=context.window.SPEKTR_PRODUCT_SUBCATEGORIES[category.id];
    const ids=groups.flatMap(group=>Array.from(group.products));
    assert.equal(new Set(ids).size,ids.length);
    assert.deepEqual([...ids].sort(),products.filter(p=>p.category===category.id).map(p=>p.id).sort());
    for(const group of groups)assert.deepEqual(selectSpektrProducts(products,{category:category.id,productIds:group.products}).map(p=>p.id).sort(),Array.from(group.products).sort());
  }
  assert.equal(selectSpektrProducts(products,{category:'windows',productIds:['pro58','pro70'],query:'70'}).length,1);
  for(const product of products){
    assert.ok(product.catalogImage,product.id+' has a photograph');
    assert.ok(fs.existsSync(path.join(root,product.catalogImage)));
    assert.ok(fs.existsSync(path.join(root,product.catalogImage.replace('.webp','-small.webp'))));
  }
});

test('prices are one existing example per direction, not invented per product or profile',()=>{
  const guides=context.window.SPEKTR_PRICE_GUIDES;
  assert.equal(Object.keys(guides).length,7);
  assert.equal(guides.windows.amount,6500);
  assert.equal(guides.windows.unit,'м²');
  assert.equal(guides.doors.amount,14000);
  for(const guide of Object.values(guides)){
    assert.ok(products.some(product=>product.id===guide.productId));
    assert.match(guide.note,/Цены примерные/);
    assert.match(guide.note,/Без монтажа и доставки/);
  }
  for(const product of products){
    assert.equal(product.priceFrom,undefined);
    assert.equal(product.priceLabel,undefined);
  }
  assert.equal(context.window.SPEKTR_CATALOG_DIRECTIONS.length,categories.length);
  assert.deepEqual(Array.from(context.window.SPEKTR_WINDOW_COLLECTIONS,item=>item.id),['ready','pro','elex','custom']);
});

test('catalogue removes redundant all/windows labels and explains estimates before selection',()=>{
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  assert.doesNotMatch(read('index.html'),/data-home-group/);
  assert.doesNotMatch(read('assets/js/product-preview.js'),/product-subtitle|priceLabel|product-ready/);
  assert.doesNotMatch(read('assets/js/products-page.js'),/title:'Вся продукция'|#productDialogPrice'|product-subcategories/);
  assert.match(read('catalog/index.html'),/Цены примерные[\s\S]*?id="fullCatalogCards"/);
  assert.match(read('catalog/index.html'),/не являются публичной офертой/i);
});
