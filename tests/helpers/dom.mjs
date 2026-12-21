import assert from 'node:assert/strict';

// Minimal DOM test double: exercises the actual app event handlers without external dependencies.
// It verifies behavior, not browser layout or keyboard/touch rendering.
export class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.parent=null;this.className='';this.attributes=new Map();this.style={};this.ownText='';this.disabled=false;this.value=''}
 get parentElement(){return this.parent}
 focus(){globalThis.document.activeElement=this}
 get textContent(){return this.ownText+this.children.map(c=>c.textContent).join('')}
 set textContent(value){this.replaceChildren();this.ownText=String(value)}
 get classList(){return {add:(name)=>{this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),name])].join(' ')}}}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node)}}
 replaceChildren(...nodes){for(const node of this.children)node.parent=null;this.children=[];this.ownText='';this.append(...nodes)}
 replaceWith(node){const parent=this.parent;assert.ok(parent);const index=parent.children.indexOf(this);parent.children[index]=node;node.parent=parent;this.parent=null}
 setAttribute(name,value){this.attributes.set(name,String(value))}
 getAttribute(name){return this.attributes.get(name)??null}
 contains(node){return this===node||this.children.some(child=>child.contains(node))}
 matches(selector){return selector.startsWith('.')?this.className.split(/\s+/).includes(selector.slice(1)):selector.startsWith('#')?this.id===selector.slice(1):this.tagName===selector}
 querySelectorAll(selector){
  const all=[];const walk=e=>{for(const child of e.children){all.push(child);walk(child)}};walk(this);
  const selectors=selector.split(',').map(s=>s.trim().split(/\s+/));
  return all.filter(el=>selectors.some(parts=>{
   if(!el.matches(parts.at(-1)))return false;
   let parent=el.parent;
   for(let i=parts.length-2;i>=0;i--){
    while(parent&&!parent.matches(parts[i]))parent=parent.parent;
    if(!parent)return false;
    parent=parent.parent;
   }
   return true;
  }));
 }
 querySelector(selector){return this.querySelectorAll(selector)[0]??null}
}
