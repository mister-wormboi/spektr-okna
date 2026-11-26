// Keep generated and handwritten public pages on the same single counter loader.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function addMetrika() {
  let count = 0;
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
      if (entry.name.startsWith('.') || ['node_modules','assets','admin','tools','tests','docs','content','templates'].includes(entry.name)) continue;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'index.html') {
        const source = fs.readFileSync(file, 'utf8');
        const clean = source.replace(/\s*<script\b[^>]*src="[^"]*assets\/js\/metrika\.js(?:\?[^"]*)?"[^>]*>\s*<\/script>/g, '');
        if (/http-equiv=["']refresh["']/i.test(source) || /name="robots" content="noindex, nofollow"/.test(source)) {
          if (clean !== source) fs.writeFileSync(file, clean);
          continue;
        }
        const prefix = path.relative(path.dirname(file), root).split(path.sep).join('/');
        const tag = `<script src="${prefix ? prefix+'/' : ''}assets/js/metrika.js?v=20261126" async></script>`;
        const result = clean.replace(/(<meta charset="utf-8">)/, '$1\n  '+tag);
        if (result !== source) fs.writeFileSync(file, result);
        count++;
      }
    }
  }
  walk(root);
  return count;
}
module.exports = {addMetrika};
if (require.main === module) console.log(`Metrika loader: ${addMetrika()} public pages.`);
