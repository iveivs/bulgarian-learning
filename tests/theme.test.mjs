import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const source = readFileSync(new URL('../js/ui/theme.js', import.meta.url), 'utf8');
function setup(saved, dark, unavailable=false) {
  const values = new Map([['zdravey-progress-v1','untouched'],['zdravey-theme-v1',saved]]);
  const root = {dataset:{}};
  const media = {matches:dark,addEventListener(_,fn){this.update=fn}};
  const select = {value:'',addEventListener(_,fn){this.change=fn}};
  const document = {documentElement:root,querySelector:()=>select,addEventListener(_,fn){this.ready=fn}};
  const window = {matchMedia:()=>media,localStorage:{getItem:k=>{if(unavailable)throw Error('blocked');return values.get(k)},setItem:(k,v)=>{if(unavailable)throw Error('blocked');values.set(k,v)}}};
  runInNewContext(source,{window,document});
  return {root,document,media,select,values};
}
test('system theme applies before DOM ready and follows device',()=>{
  const {root,document,media,select}=setup(undefined,true);
  assert.equal(root.dataset.theme,'dark');
  document.ready();assert.equal(select.value,'system');
  media.matches=false;media.update();assert.equal(root.dataset.theme,'light');
});
test('explicit theme persists, ignores OS changes, and preserves learning data',()=>{
  const {root,document,media,select,values}=setup('light',true);
  assert.equal(root.dataset.theme,'light');document.ready();
  select.value='dark';select.change();assert.equal(root.dataset.theme,'dark');
  assert.equal(values.get('zdravey-theme-v1'),'dark');media.matches=false;media.update();
  assert.equal(root.dataset.theme,'dark');
  assert.equal(values.get('zdravey-progress-v1'),'untouched');
  select.value='system';select.change();assert.equal(root.dataset.theme,'light');
  assert.equal(setup(values.get('zdravey-theme-v1'),true).root.dataset.theme,'dark');
});
test('invalid saved mode and blocked storage fall back safely',()=>{
  assert.equal(setup('invalid',false).root.dataset.theme,'light');
  const {root,document,select}=setup('dark',false,true);
  document.ready();select.value='dark';select.change();assert.equal(root.dataset.theme,'dark');
});
