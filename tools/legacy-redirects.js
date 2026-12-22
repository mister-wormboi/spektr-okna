const fs = require('node:fs');
const path = require('node:path');
const redirects = Object.entries(require('../content/legacy-redirects.json'));

function renderLegacyRedirects(config) {
  const marker = /^  # legacy-redirects:start\n[\s\S]*?^  # legacy-redirects:end$/m;
  if (!marker.test(config)) throw new Error('Missing legacy redirect section in .htaccess');
  const rules = redirects.map(([from, to]) => (
    `  RewriteRule ^${from.slice(1, -1)}/?$ ${to} [R=301,END,NE,QSD]`
  ));
  return config.replace(marker, () => ['  # legacy-redirects:start', ...rules, '  # legacy-redirects:end'].join('\n'));
}

function legacyRedirectsForRelease(publishedPaths) {
  return redirects
    .filter(([, to]) => publishedPaths.has(to.split(/[?#]/, 1)[0]))
    .flatMap(([from, to]) => [[from, to], [from.slice(0, -1), to]]);
}

module.exports = { renderLegacyRedirects, legacyRedirectsForRelease };

if (require.main === module) {
  const config = path.join(__dirname, '../.htaccess');
  fs.writeFileSync(config, renderLegacyRedirects(fs.readFileSync(config, 'utf8')));
}
