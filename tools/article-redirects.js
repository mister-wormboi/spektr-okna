const fs = require('node:fs');
const path = require('node:path');
function writeRedirects(root = path.resolve(__dirname, '..')) {
  const articles = JSON.parse(fs.readFileSync(path.join(root, 'content/articles.json'))).articles;
  const routes = new Set(articles.map(a => a.slug));
  const lines = [];
  for (const article of articles) {
    if (!article.legacy_slug) continue;
    for (const slug of [article.slug, article.legacy_slug]) if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error('Unsafe article slug');
    if (routes.has(article.legacy_slug)) throw Error('Redirect cycle or current article collision');
    lines.push(`RedirectMatch 301 ^/articles/${article.legacy_slug}/?$ /articles/${article.slug}/`);
  }
  const file = path.join(root, '.htaccess');
  const source = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const body = '# article-redirects:start\n<IfModule mod_alias.c>\n' + lines.join('\n') + '\n</IfModule>\n# article-redirects:end';
  fs.writeFileSync(file, source.replace(/\n?# article-redirects:start[\s\S]*?# article-redirects:end\n?/, '\n').trimEnd() + '\n\n' + body + '\n');
  return lines.length;
}
module.exports = { writeRedirects };
if (require.main === module) console.log(`Generated ${writeRedirects()} permanent article redirects.`);
