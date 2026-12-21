import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const tokens = read('css/tokens.css');
const components = read('css/components.css');
const style = read('css/style.css');
const css = [tokens, components, style].join('\n');
const lightTokens = tokens.split('/* Dark theme')[0];
const darkTokens = tokens.split('/* Dark theme')[1];
const values = new Map([...lightTokens.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([,name,value]) => [name,value.trim()]));

test('design token declarations and stylesheet import order', () => {
  for (const [,name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(values.has(name), name);
  assert.match(style, /@import url\("\.\/tokens\.css(?:\?v=[\d.]+)?"\);\s*@import url\("\.\/components\.css(?:\?v=[\d.]+)?"\);/);
  assert.doesNotMatch(components + style, /#[\da-fA-F]{3,8}\b/);
  assert.equal(values.get('--brand-flag-white'), '#ffffff');
  assert.equal(values.get('--brand-flag-green'), '#00966e');
  assert.equal(values.get('--brand-flag-red'), '#d62612');
  assert.match(style, /\.app-brand-row::after\s*\{/);
  assert.equal(values.get('--target-min'), '44px');
  assert.equal(values.get('--control-height'), '48px');
});

function luminance(hex) {
  const values = hex.slice(1).match(/.{2}/g).map(s => parseInt(s,16)/255);
  const linear = values.map(v => v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
  return linear[0]*0.2126 + linear[1]*0.7152 + linear[2]*0.0722;
}
test('core semantic colors meet specified contrast targets', () => {
  const pairs = [
    ['text','surface',4.5], ['muted','bg',4.5], ['on-primary','primary',4.5],
    ['success','success-bg',4.5], ['error','error-bg',4.5],
    ['control-border','surface',3], ['disabled-text','disabled-bg',4.5],
    ['primary','selected-bg',4.5], ['primary','subtle-bg',4.5]
  ];
  pairs.push(['on-danger','error',4.5], ['primary','surface',4.5], ['muted','surface',4.5], ['focus','surface',3], ['success-border','success-bg',3], ['error-border','error-bg',3]);
  const dark = new Map([...darkTokens.matchAll(/(--color-[\w-]+):\s*([^;]+);/g)].map(([,name,value])=>[name,value.trim()]));
  for (const key of values.keys()) if (key.startsWith('--color-')) assert.ok(dark.has(key), key + ': missing dark token');
  for (const [name,palette] of [['light',values],['dark',dark]]) {
    for (const [a,b,min] of pairs) {
      const l = [a,b].map(n => luminance(palette.get('--color-'+n))).sort((a,b)=>a-b);
      const ratio = (l[1]+0.05)/(l[0]+0.05);
      assert.ok(ratio>=min, name+' '+a+' / '+b+': '+ratio.toFixed(2));
    }
  }
});

test('JavaScript uses shared DOM components rather than inline visual styles', () => {
  const root = new URL('../js/', import.meta.url);
  const scripts = readdirSync(root, {recursive: true}).filter(path => path.endsWith('.js'));
  for (const path of scripts) {
    const source = read('js/' + path);
    assert.doesNotMatch(source, /\.style\b|setAttribute\(\s*['"]style['"]/,
      path + ': inline style');
    if (path !== 'ui/components.js') {
      assert.doesNotMatch(source, /document\.createElement\(/, path + ': bypasses shared DOM factory');
    }
  }
  assert.match(style, /\.release-footer\s*\{/);
});

test('dashboard production layout matches approved isolated CSS, excluding preview-only styling', () => {
  const mock = read('docs/design/dashboard/dashboard.css');
  const approved = mock.split('\n').slice(1).filter(line=>!line.startsWith('.prototype-note')).join('\n').trim();
  const actual = style.split('/* Home dashboard: approved layout from PR #16, isolated from other screens. */')[1].trim();
  assert.equal(actual,approved);
  assert.match(actual,/\.dashboard \.actions \.button \{[^}]*min-height: var\(--target-min\)/);
  assert.match(actual,/\.dashboard \.hero \.button--primary \{ min-height: var\(--control-height\)/);
  assert.match(actual,/grid-template-columns: minmax\(0,1fr\)/);
  assert.match(actual,/@media \(min-width: 48rem\)/);
  assert.match(actual,/\.dashboard \.hero, \.dashboard \.progress \{ grid-column: 1 \/ -1/);
  assert.doesNotMatch(actual,/prototype-note/);
});
