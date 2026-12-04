import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const assets = {};
async function asset(file, path, type) {
  assets[path] = { content: await readFile(file, 'utf8'), type };
}
await asset('public/index.html', '/index.html', 'text/html; charset=utf-8');
await asset('public/styles.css', '/styles.css', 'text/css; charset=utf-8');
for (const directory of ['client', 'shared']) {
  for (const file of await readdir(directory)) {
    if (file.endsWith('.js')) await asset(`${directory}/${file}`, `/${directory}/${file}`, 'text/javascript; charset=utf-8');
  }
}

const modules = [
  ['config', 'shared/config.js'],
  ['http', 'server/http.js'],
  ['validation', 'server/validation.js'],
  ['auth', 'server/auth.js'],
  ['retailers', 'server/retailers.js'],
  ['productMarkup', 'server/productMarkup.js'],
  ['productMetadata', 'server/productMetadata.js'],
  ['products', 'server/products.js'],
  ['media', 'server/media.js'],
  ['data', 'server/data.js'],
  ['entrypoint', 'server/index.js'],
];
const bundle = [
  "import { pbkdf2, timingSafeEqual } from 'node:crypto';",
  `const assets = ${JSON.stringify(assets)};`,
];
for (const [name, file] of modules) {
  const exported = [];
  const source = (await readFile(file, 'utf8'))
    .replace(/^import .*from '(?:node:crypto|\.\/assets\.generated\.js)';\r?\n/gm, '')
    .replace(/^import (\{.*?\}|\* as \w+) from '.*\/(\w+)\.js';$/gm, (_line, bindings, target) =>
      `const ${bindings.replace(/^\* as /, '')} = modules_${target};`)
    .replace(/^export (?=(?:async )?(?:function|const|class) (\w+))/gm, (_line, symbol) => {
      exported.push(symbol);
      return '';
    })
    .replace(/^export default /m, 'return ');
  if (/^(?:import|export) /m.test(source)) throw new Error(`Unbundled module statement in ${file}`);
  bundle.push(`const modules_${name} = (() => {\n${source}\n${exported.length ? `return { ${exported.join(', ')} };` : ''}\n})();`);
}
bundle.push('export default modules_entrypoint;');
await mkdir('dist/server', { recursive: true });
await writeFile('dist/server/index.js', bundle.join('\n\n'));
