// Export an allowlisted webroot. Configuration, content sources and tests stay private.
const fs = require('node:fs');
const path = require('node:path');
const { renderHomeWorkPhotos } = require('./home-work-photos');
const { renderLegacyRedirects } = require('./legacy-redirects');
const root = path.resolve(__dirname, '..');
const pageDirs = ['about','articles','calculator','catalog','conf','contacts','dileram','information','request','reviews','solutions','ustanovka-okon','window-inside'];
function buildPublic(output = path.join(root, '.data/public'), withAdmin = false, source = root) {
  output = path.resolve(output);
  if (output === source || source.startsWith(output + path.sep)) throw Error('Unsafe output directory');
  fs.mkdirSync(output, {recursive:true});
  const copy = (relative, filter) => {
    const from = path.join(source, relative);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(output, relative), {recursive:true, filter});
  };
  const publicOnly = file => fs.statSync(file).isDirectory() || /\.html$/.test(file);
  for (const dir of pageDirs) copy(dir, publicOnly);
  copy('assets');
  for (const file of ['robots.txt','sitemap.xml']) copy(file);
  const config = path.join(source, '.htaccess');
  if (fs.existsSync(config)) {
    fs.writeFileSync(path.join(output, '.htaccess'), renderLegacyRedirects(fs.readFileSync(config, 'utf8')));
  }
  const home = path.join(source, 'index.html');
  if (fs.existsSync(home)) {
    const html = renderHomeWorkPhotos(fs.readFileSync(home, 'utf8'), source);
    fs.writeFileSync(path.join(output, 'index.html'), html);
  }
  if (withAdmin) {
    copy('admin', file => fs.statSync(file).isDirectory() || (/\.(?:php|js|css)$/.test(file) || path.basename(file)==='.htaccess') && !file.endsWith('config.example.php'));
    copy('public.php');
  }
  return output;
}
module.exports = {buildPublic};
if (require.main === module) console.log(buildPublic(undefined, process.argv.includes('--with-admin')));
