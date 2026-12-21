import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const source = readFileSync(new URL('../js/ui/theme.js', import.meta.url), 'utf8');
function setup(saved, dark, unavailable=false) {
  const values = new Map([['zdravey-progress-v1','untouched'],['zdravey-theme-v1',saved]]);
  const root = {dataset:{}};
  const media = {matches:dark};
  const toggle = {attrs:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(_,fn){this.click=fn}};
  const document = {documentElement:root,querySelector:()=>toggle,addEventListener(_,fn){this.ready=fn}};
  const window = {matchMedia:()=>media,localStorage:{getItem:k=>{if(unavailable)throw Error('blocked');return values.get(k)},setItem:(k,v)=>{if(unavailable)throw Error('blocked');values.set(k,v)}}};
  runInNewContext(source,{window,document});
  return {root,document,media,toggle,values};
}
test('initial theme uses device preference, including legacy system setting',()=>{
  for(const saved of [undefined,'system','invalid']) {
    const {root,document,toggle}=setup(saved,true);
    assert.equal(root.dataset.theme,'dark');
    document.ready();assert.equal(toggle.attrs['aria-label'],'Включить светлую тему');
  }
});
test('single icon toggles both themes repeatedly and preserves learning data',()=>{
  const {root,document,toggle,values}=setup('light',true);
  assert.equal(root.dataset.theme,'light');document.ready();
  for(let i=0;i<10;i++){
    toggle.click();const expected=i%2===0?'dark':'light';
    assert.equal(root.dataset.theme,expected);
    assert.equal(values.get('zdravey-theme-v1'),expected);
    assert.equal(toggle.title,expected==='dark'?'Включить светлую тему':'Включить тёмную тему');
    assert.equal(toggle.attrs['aria-label'],toggle.title);
  }
  assert.equal(values.get('zdravey-progress-v1'),'untouched');
  assert.equal(setup(values.get('zdravey-theme-v1'),true).root.dataset.theme,'light');
});
test('blocked storage does not prevent theme switch',()=>{
  const {root,document,toggle}=setup('dark',false,true);
  document.ready();toggle.click();assert.equal(root.dataset.theme,'dark');
});
test('sidebar contains a single theme button, not a dropdown',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html, /<nav id="nav"><\/nav>\s*<button id="theme-control"/);
  assert.doesNotMatch(html, /<select id="theme-control"/);
  const css=readFileSync(new URL('../css/style.css',import.meta.url),'utf8');
  assert.match(css, /\.theme-toggle \{ align-self: flex-start; margin-block-start: auto; \}/);
});
