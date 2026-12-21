import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trainingQuestions} from '../js/training.js';

// Minimal DOM test double: exercises the actual app event handlers without external dependencies.
// It verifies behavior, not browser layout or keyboard/touch rendering.
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.parent=null;this.className='';this.attributes=new Map();this.style={};this.ownText='';this.disabled=false;this.value=''}
 get parentElement(){return this.parent}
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
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const sam=read('data/topics/sam.json'),pronouns=read('data/topics/pronouns.json'),lesson=read('data/topics/lesson-02.json');

test('sam selector flow, saved preferences, mistake review and original quiz',async()=>{
 const shell=new Element('main'),app=new Element('div'),footer=new Element('footer'),nav=new Element('nav'),brand=new Element('a');
 footer.className='release-footer muted';footer.hidden=true;brand.href='#home';
 shell.append(app,footer);
 const elements={'#app':app,'#nav':nav,'.brand':brand,'#release-footer':footer};
 globalThis.document={querySelector:s=>elements[s]??null,createElement:t=>new Element(t)};
 globalThis.location={hash:'#home'};
 let routeChanged;
 globalThis.window={addEventListener:(name,fn)=>{if(name==='hashchange')routeChanged=fn}};
 globalThis.fetch=async path=>({ok:true,json:async()=>read(path.replace(/^\.\//,''))});
 const key='zdravey-progress-v1';
 const seed={answers:3,correct:2,mistakes:{'sam-0':sam.questions[0]},known:['sam:учител'],quizzes:[{score:15,total:20,date:'2026-12-18T10:00:00.000Z'}],practiceOrder:'ordered',answerMode:'choose',reverseTranslation:false};
 const store=new Map([[key,JSON.stringify(seed)]]);
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const realSetTimeout=globalThis.setTimeout,timers=[];
 globalThis.setTimeout=(fn,delay)=>{assert.equal(delay,1000);timers.push(fn)};
 const state=()=>JSON.parse(store.get(key));
 const button=(label,root=app)=>root.querySelectorAll('button').find(b=>b.textContent===label);
 const click=(label,root=app)=>{const b=button(label,root);assert.ok(b,'missing button '+label);assert.equal(b.disabled,false);b.onclick()};
 const checkFooter=()=>{
  assert.equal(footer.hidden,false);
  assert.match(footer.textContent,new RegExp('Версия '+read('data/catalog.json').release.version.replaceAll('.','\\.')+' · .* МСК'));
  assert.equal(shell.querySelectorAll('footer').length,1);
  assert.equal(app.querySelector('footer'),null);
 };
 const go=hash=>{if(location.hash==='#'+hash)activate(navLink(hash));else {location.hash='#'+hash;routeChanged()}checkFooter()};
 // Native hash navigation emits no hashchange when clicking the current href.
 const activate=(link,modifiers={})=>{
  let prevented=false;
  link.onclick({button:0,preventDefault(){prevented=true},...modifiers});
  if(!prevented&&!Object.values(modifiers).some(Boolean)&&location.hash!==link.href){
   location.hash=link.href;routeChanged();
  }
  checkFooter();
  return prevented;
 };
 const navLink=id=>nav.querySelectorAll('a').find(link=>link.href==='#'+id);
 const prompt=()=>app.querySelector('.training-card h2').textContent;
 const group=label=>app.querySelectorAll('div').find(el=>!el.hidden&&el.getAttribute('aria-label')===label);
 const active=(name,label)=>assert.equal(button(label,group(name)).getAttribute('aria-pressed'),'true');
 const choose=text=>{const before=state().answers;click(text,app.querySelector('.answer-options'));assert.equal(state().answers,before);click('Проверить')};
 const checkBox=()=>app.querySelector('.checkbox-control input');
 const setAuto=value=>{const control=checkBox();assert.ok(control);assert.equal(control.type,'checkbox');assert.equal(control.parent.hidden,false);assert.equal(control.disabled,false);control.checked=value;control.onchange();assert.equal(state().autoCheck,value)};
 const write=text=>{const input=app.querySelector('input');input.value=text;input.oninput();app.querySelector('form').onsubmit({preventDefault(){}})};
 const advance=()=>{assert.equal(timers.length,1);timers.shift()()};
 const feedback=()=>app.querySelector('.answer-feedback').textContent;
 try{
  await import('../js/app.js');
  for(let i=0;i<20&&!routeChanged;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.ok(routeChanged,'app initialized');
  // Shared UI components are used on all regular screens.
  assert.equal(nav.querySelectorAll('a').length,10);
  assert.ok(navLink('matrix'));
  assert.ok(app.querySelectorAll('a').some(a=>a.href==='#matrix'));
  assert.equal(nav.querySelectorAll('a')[0].getAttribute('aria-current'),'page');
  checkFooter();
  assert.equal(footer.style.cssText,undefined);
  assert.ok(readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<footer id="release-footer"/));
  // Regression: starting on #home, then clicking Main or brand again must exit.
  click('Тренироваться');assert.ok(app.querySelector('.training-card'));checkFooter();
  assert.equal(activate(navLink('home')),true);assert.ok(button('Тренироваться'));assert.equal(app.querySelector('.training-card'),null);
  click('Тренироваться');assert.equal(activate(brand),true);assert.ok(button('Тренироваться'));
  click('Тренироваться');assert.equal(activate(navLink('home'),{metaKey:true}),false);assert.ok(app.querySelector('.training-card'));
  assert.equal(activate(navLink('home')),true);assert.equal(state().answers,3);
  assert.match(button('Тренироваться').className,/button--primary/);
  assert.match(button('Тренироваться').className,/button--full/);
  go('reference');
  const approved=read('data/reference/cards.json').cards;
  const links=read('data/reference/learning-links.json');
  const referenceCards=app.querySelectorAll('details');
  assert.equal(referenceCards.length,9);
  assert.deepEqual(referenceCards.map(c=>c.querySelector('summary').textContent),approved.map(c=>c.title));
  assert.ok(referenceCards.every(c=>c.getAttribute('open')===null));
  assert.ok(referenceCards.every(c=>!c.querySelector('summary').textContent.startsWith('Урок ')));
  for(const [i,c] of approved.entries()){
    assert.equal(referenceCards[i].id,'reference-'+c.id);
    assert.ok(referenceCards[i].textContent.includes(c.rule));
    assert.deepEqual(referenceCards[i].querySelectorAll('th').map(th=>th.textContent),c.table.headers);
    assert.equal(referenceCards[i].querySelectorAll('tbody tr').length,c.table.rows.length);
    for(const example of c.examples||[])assert.ok(referenceCards[i].textContent.includes(example));
    for(const section of c.sections||[]){
      assert.ok(referenceCards[i].textContent.includes(section.rule));
      for(const example of section.examples||[])assert.ok(referenceCards[i].textContent.includes(example));
    }
  }
  assert.equal(app.querySelectorAll('.table-scroll').length,9);
  assert.equal(app.querySelectorAll('table').length,9);
  assert.ok(!referenceCards[1].textContent.includes(pronouns.theory[0]));
  const follow=href=>{
    const a=app.querySelectorAll('a').find(a=>a.href===href);
    assert.ok(a,'missing link '+href);location.hash=a.href;routeChanged();checkFooter();
  };
  go('sessions');assert.ok(app.textContent.includes(lesson.title));assert.ok(button('Тренироваться'));assert.ok(button('Квиз · 20 вопросов'));
  for(const paragraph of lesson.theory)assert.ok(app.textContent.includes(paragraph));
  assert.equal(app.querySelectorAll('tbody tr').length,lesson.forms.length);
  assert.deepEqual(app.querySelectorAll('a').filter(a=>a.href.startsWith('#reference/')).map(a=>a.href),links.session.referenceIds.map(id=>'#reference/'+id));
  follow('#reference/kazvam-se');
  assert.equal(navLink('reference').getAttribute('aria-current'),'page');
  assert.deepEqual(app.querySelectorAll('details').filter(c=>c.getAttribute('open')!==null).map(c=>c.id),['reference-kazvam-se']);
  follow('#reference/pronouns');
  assert.deepEqual(app.querySelectorAll('details').filter(c=>c.getAttribute('open')!==null).map(c=>c.id),['reference-pronouns']);
  go('reference');assert.ok(app.querySelectorAll('details').every(c=>c.getAttribute('open')===null));
  go('sessions');follow('#words/lesson-02');
  assert.equal(navLink('words').getAttribute('aria-current'),'page');
  assert.equal(app.querySelectorAll('.card').length,58);
  follow('#words'); assert.equal(app.querySelectorAll('.card').length,sam.words.length+pronouns.words.length+58);
  go('homework');assert.match(app.textContent,/Домашняя работа №2/);assert.match(app.textContent,/стр. 23, упр. 9, 12/);assert.match(app.textContent,/не проверена/);
  assert.ok(!app.textContent.includes(lesson.theory[0]));
  assert.deepEqual(app.querySelectorAll('a').filter(a=>a.href.startsWith('#reference/')).map(a=>a.href),links.homework.referenceIds.map(id=>'#reference/'+id));
  assert.ok(button('Тренироваться'));assert.ok(button('Квиз · 20 вопросов'));
  assert.deepEqual(state(),seed,'opening reference links does not change saved progress');

  go('words');
  assert.equal(app.querySelectorAll('.card').length,sam.words.length+pronouns.words.length+58);
  for(const [word] of lesson.words)assert.ok(app.querySelectorAll('.card').some(c=>c.querySelector('h2').textContent===word));
  const firstWord=app.querySelector('.card');
  assert.ok(firstWord.querySelector('.cluster'));
  const reveal=button('Перевод',firstWord);
  assert.match(reveal.className,/button--secondary/);
  click('Перевод',firstWord);assert.equal(reveal.getAttribute('aria-pressed'),'true');
  assert.equal(firstWord.querySelector('p').textContent,sam.words[0][1]);
  click('Перевод',firstWord);assert.equal(firstWord.querySelector('p').textContent,'');
  click('Знаю ✓',firstWord);assert.ok(!state().known.includes(seed.known[0]));
  click('Знаю',firstWord);assert.deepEqual(state().known,seed.known);
  go('progress');assert.match(app.textContent,/Ответов: 3/);assert.match(app.textContent,/15\/20/);
  go('home');
  click('Тренироваться');
  assert.equal(prompt(),'аз ___');
  assert.equal(checkBox().checked,true,'old progress without preference defaults to auto');
  assert.equal(checkBox().parent.textContent,'Проверять сразу');
  assert.equal(button('Проверить'),undefined);
  setAuto(false);assert.equal(state().answers,3);
  assert.equal(app.querySelector('.training-header h1').textContent,sam.title);
  assert.match(app.querySelector('.training-counter').textContent,/Тренировка · 1/);
  active('Тип заданий','Без контекста');
  assert.match(group('Тип заданий').className,/segmented/);
  assert.match(button('Без контекста').className,/button--quiet/);
  assert.match(button('Проверить').className,/button--full/);
  assert.equal(button('Проверить').type,'button');
  assert.equal(group('Направление перевода'),undefined);
  choose('съм');assert.match(feedback(),/Верно/);
  assert.match(app.querySelector('.answer-feedback').className,/feedback--success/);
  assert.equal(app.querySelector('.answer-feedback').getAttribute('role'),'status');
  advance();
  assert.equal(prompt(),'ти ___');
  assert.equal(state().answers,4);assert.equal(state().correct,3);assert.ok(!state().mistakes['sam-0']);
  click('С контекстом');assert.equal(prompt(),'Аз ___ учи́тел.');
  choose('са');assert.match(feedback(),/Неверно.*Правильный ответ: съм/);
  assert.match(app.querySelector('.answer-feedback').className,/feedback--error/);
  assert.match(button('Далее').className,/button--full/);
  assert.equal(button('Без контекста').disabled,false);
  click('Далее');assert.equal(prompt(),'Ти ___ музика́нт.');assert.ok(state().mistakes['affirm-0']);
  click('Без контекста');assert.equal(prompt(),'той ___');
  click('Перевод');assert.equal(prompt(),'Переведи: Я музыкант.');active('Направление перевода','RU → BG');
  click('BG → RU');assert.equal(prompt(),'Переведи на русский: Аз съм музика́нт');
  choose('Ты студент.');assert.match(feedback(),/Неверно/);click('Далее');
  assert.equal(prompt(),'Переведи на русский: Ти си студе́нт');
  click('Написать');write('Ты студент');assert.match(feedback(),/Верно/);advance();
  assert.equal(prompt(),'Переведи на русский: Ни́е сме прия́тели');
  click('Оба');assert.equal(prompt(),'Переведи: Я музыкант.');
  click('Все');assert.equal(prompt(),'аз ___');assert.ok(group('Направление перевода'));
  click('Перевод');click('BG → RU');click('Завершить');
  assert.match(app.textContent,/Верных ответов: 2 из 4/);
  assert.deepEqual(state().known,seed.known);assert.deepEqual(state().quizzes,seed.quizzes);
  assert.equal(state().samPracticeGroup,'translation');assert.equal(state().samTranslationDirection,'bg-ru');
  // New session restores settings and no answer is scored for merely switching modes.
  go('home');click('Тренироваться');active('Тип заданий','Перевод');active('Направление перевода','BG → RU');active('Способ ответа','Написать');
  assert.equal(prompt(),'Переведи на русский: Аз съм музика́нт');assert.equal(state().answers,7);
  assert.equal(checkBox().checked,false);assert.equal(checkBox().parent.hidden,true);
  // Reverse errors remain accessible independently of selected practice group/direction.
  go('mistakes');click('Повторить 2 заданий');assert.equal(prompt(),'Аз ___ учи́тел.');
  write('съм');advance();assert.equal(prompt(),'Переведи на русский: Аз съм музика́нт');
  write('Я музыкант');advance();assert.match(app.textContent,/Результат: 2 \/ 2/);assert.deepEqual(state().mistakes,{});
  go('practice');
  app.querySelectorAll('button').filter(b=>b.textContent==='Начать')[1].onclick();
  const pronounBank=trainingQuestions(pronouns).filter(q=>q.id.startsWith('pron-translate-'));
  const word=q=>q.prompt.replace(/^Переведи(?: на русский)?: /,'').replace(/^./u,c=>c.toUpperCase());
  const currentWordQuestion=reverse=>pronounBank.find(q=>q.id.endsWith('-reverse')===reverse&&word(q)===prompt());
  assert.equal(prompt(),word(pronounBank[0]));
  assert.equal(app.querySelector('.training-header h1').textContent,pronouns.title);
  assert.equal(group('Тип заданий'),undefined);
  click('Выбрать');
  assert.equal(checkBox().checked,false);assert.equal(checkBox().parent.hidden,false);
  const beforeDirection=state().answers;
  const toggle=button('Обратный перевод: выкл.');
  for(let i=0;i<10;i++){
   const reversed=i%2===0;
   assert.equal(toggle.disabled,false);
   toggle.onclick();
   assert.equal(state().reverseTranslation,reversed);
   assert.equal(toggle.getAttribute('aria-pressed'),String(reversed));
   assert.equal(button('Обратный перевод: '+(reversed?'вкл.':'выкл.')),toggle);
   const question=currentWordQuestion(reversed);
   assert.ok(question,'wrong language: '+prompt());
   assert.equal(app.querySelectorAll('.answer-options button').length,8);
   assert.ok(button(question.answers[0],app.querySelector('.answer-options')));
   assert.equal(state().answers,beforeDirection);
  }
  // Reverse remains available during feedback; an old timer cannot advance a new card.
  choose(currentWordQuestion(false).answers[0]);
  assert.match(feedback(),/Верно/);
  assert.equal(toggle.disabled,false);
  toggle.onclick();
  assert.ok(currentWordQuestion(true));
  const afterSwitch=prompt();
  advance();assert.equal(prompt(),afterSwitch);
  assert.equal(app.querySelector('.answer-feedback'),null);
  const wrong=currentWordQuestion(true).options.find(option=>option!==currentWordQuestion(true).answers[0]);
  choose(wrong);assert.match(feedback(),/Неверно/);
  assert.equal(toggle.disabled,false);
  const oldNext=button('Далее');
  toggle.onclick();assert.ok(currentWordQuestion(false));
  const newPrompt=prompt();
  oldNext.onclick();assert.equal(prompt(),newPrompt);
  assert.equal(app.querySelector('.answer-feedback'),null);
  assert.equal(state().answers,beforeDirection+2);
  // Home is synchronous from a different hash, even before hashchange fires.
  assert.equal(activate(navLink('home')),true);assert.ok(button('Тренироваться'));
  assert.equal(location.hash,'#home');
  click('Тренироваться');
  routeChanged();assert.ok(app.querySelector('.training-card'));
  assert.equal(activate(navLink('home')),true);assert.ok(button('Тренироваться'));
  go('practice');
  app.querySelectorAll('button').filter(b=>b.textContent==='Начать')[1].onclick();
  assert.equal(activate(navLink('practice')),true);assert.ok(button('Начать'));
  go('quiz');click('20 вопросов');
  assert.equal(group('Тип заданий'),undefined);assert.equal(group('Направление перевода'),undefined);click('Выбрать');
  const bank=new Map(sam.questions.map(q=>[q.prompt,q]));const seen=new Set();
  for(let i=0;i<20;i++){const text=prompt(),q=bank.get(text);assert.ok(q);assert.ok(!seen.has(text));seen.add(text);choose(q.answers[0])}
  assert.equal(seen.size,20);assert.match(app.textContent,/Результат: 20 \/ 20/);
  assert.equal(state().quizzes.at(-1).score,20);assert.equal(state().quizzes.at(-1).total,20);
  checkFooter();
  // Leaving during the one-second success feedback must not reopen an old session.
  go('home');click('Тренироваться');assert.match(prompt(),/^Переведи на русский: /);
  choose('Я музыкант.');assert.match(feedback(),/Верно/);
  assert.equal(activate(navLink('home')),true);assert.ok(button('Тренироваться'));
  advance();assert.ok(button('Тренироваться'));assert.equal(app.querySelector('.training-card'),null);
  // The existing two conjugation banks are now explicitly named and can
  // be switched immediately, even while feedback is still visible.
  click('Тренироваться');
  click('Без контекста'); assert.equal(prompt(),'аз ___');
  choose('съм');assert.match(feedback(),/Верно/);
  click('С контекстом');assert.equal(prompt(),'Аз ___ учи́тел.');
  advance();assert.equal(prompt(),'Аз ___ учи́тел.');
  for(let i=0;i<5;i++){
   click('Без контекста');assert.match(prompt(),/^\S+ ___$/);
   click('С контекстом');assert.match(prompt(),/___ .+\.$/);
  }
  click('Перевод');
  for(let i=0;i<5;i++){
   click('RU → BG');assert.match(prompt(),/^Переведи: /);
   click('BG → RU');assert.match(prompt(),/^Переведи на русский: /);
  }
  assert.equal(activate(brand),true);assert.ok(button('Тренироваться'));
  // FEATURE-013: enabling auto-check on an existing selection never scores it.
  click('Тренироваться');click('Без контекста');
  const beforeAuto=state().answers, correctBefore=state().correct;
  const priorOption=button('съм',app.querySelector('.answer-options'));
  priorOption.onclick();
  const priorSubmit=button('Проверить');
  assert.equal(priorSubmit.disabled,false);
  setAuto(true);
  assert.equal(button('Проверить'),undefined);
  priorOption.onclick();priorSubmit.onclick();
  assert.equal(state().answers,beforeAuto);
  assert.equal(prompt(),'аз ___');

  // One tap checks immediately; repeated clicks of the same or another answer
  // during feedback do not mutate progress or schedule another timer.
  const right=button('съм',app.querySelector('.answer-options'));
  const other=button('са',app.querySelector('.answer-options'));
  right.onclick();
  assert.match(feedback(),/Верно/);
  assert.match(right.className,/answer-correct/);
  assert.equal(state().answers,beforeAuto+1);
  assert.equal(state().correct,correctBefore+1);
  assert.equal(checkBox().disabled,true);
  assert.equal(right.disabled,true);assert.equal(other.disabled,true);
  right.onclick();other.onclick();assert.equal(state().answers,beforeAuto+1);
  assert.equal(timers.length,1);assert.equal(prompt(),'аз ___');
  advance();assert.equal(prompt(),'ти ___');
  right.onclick();assert.equal(state().answers,beforeAuto+1);

  const wrongAuto=button('са',app.querySelector('.answer-options'));
  wrongAuto.onclick();
  assert.match(feedback(),/Неверно.*Правильный ответ: си/);
  assert.match(wrongAuto.className,/answer-incorrect/);
  assert.match(button('си',app.querySelector('.answer-options')).className,/answer-correct/);
  assert.equal(timers.length,0);assert.equal(prompt(),'ти ___');
  assert.equal(state().answers,beforeAuto+2);assert.equal(state().correct,correctBefore+1);
  wrongAuto.onclick();assert.equal(state().answers,beforeAuto+2);
  const oldContinue=button('Далее');
  click('Далее');assert.equal(prompt(),'той ___');
  oldContinue.onclick();assert.equal(prompt(),'той ___');

  click('Написать');assert.equal(checkBox().parent.hidden,true);
  assert.ok(button('Проверить'));const written=app.querySelector('input');
  written.value='е';written.oninput();assert.equal(state().answers,beforeAuto+2);
  write('е');assert.equal(state().answers,beforeAuto+3);advance();
  click('Выбрать');assert.equal(checkBox().checked,true);
  assert.equal(button('Проверить'),undefined);
  click('е',app.querySelector('.answer-options'));assert.match(feedback(),/Верно/);
  click('С контекстом');assert.equal(prompt(),'Аз ___ учи́тел.');
  advance();assert.equal(prompt(),'Аз ___ учи́тел.');
  click('съм',app.querySelector('.answer-options'));assert.match(feedback(),/Верно/);
  assert.equal(activate(navLink('home')),true);advance();
  assert.ok(button('Тренироваться'));assert.equal(app.querySelector('.training-card'),null);
  assert.equal(state().autoCheck,true);
  click('Тренироваться');assert.equal(checkBox().checked,true);
  assert.equal(button('Проверить'),undefined);
  // A saved true setting must not auto-submit in a 20-question quiz.
  go('quiz');click('20 вопросов');
  assert.equal(checkBox(),null);
  const quizBefore=state().answers;
  const question=bank.get(prompt());
  click(question.answers[0],app.querySelector('.answer-options'));
  assert.equal(state().answers,quizBefore);
  click('Проверить');assert.equal(state().answers,quizBefore+1);
  const seenAutoQuiz=new Set([question.id]);
  for(let i=1;i<20;i++){
   const q=bank.get(prompt());assert.ok(q);assert.ok(!seenAutoQuiz.has(q.id));
   seenAutoQuiz.add(q.id);choose(q.answers[0]);
  }
  assert.equal(seenAutoQuiz.size,20);
  assert.match(app.textContent,/Результат: 20 \/ 20/);
  assert.equal(state().quizzes.at(-1).total,20);
  assert.equal(state().answers,quizBefore+20);
  assert.equal(state().autoCheck,true);
  go('home');click('Тренироваться');assert.equal(checkBox().checked,true);
  setAuto(false);assert.ok(button('Проверить'));
  go('home');click('Тренироваться');assert.equal(checkBox().checked,false);
  assert.deepEqual(state().known,seed.known);
  assert.deepEqual(state().quizzes[0],seed.quizzes[0]);
  // The new topic is reachable from the lesson/homework cards, independent of legacy groups.
  go('sessions');click('Тренироваться');assert.equal(app.querySelector('.training-header h1').textContent,lesson.title);
  const titleOf=id=>lesson.practiceGroups.find(g=>g.id===id).title;
  active('Группа заданий','Все');assert.equal(group('Направление перевода'),undefined);
  assert.equal(group('Группа заданий').querySelectorAll('button').length,8);
  click(titleOf('vocabulary'));active('Направление перевода','Оба');
  click('RU → BG');assert.equal(prompt(),lesson.practiceQuestions.find(q=>q.group==='vocabulary'&&q.direction==='ru-bg').prompt);
  click('BG → RU');assert.equal(prompt(),lesson.practiceQuestions.find(q=>q.group==='vocabulary'&&q.direction==='bg-ru').prompt);
  assert.equal(state()['practiceDirection:lesson-02'],'bg-ru');
  click('Написать');assert.equal(app.querySelector('.answer-form input').lang,'ru');
  click('Выбрать');
  // Select actual replies, undo, verify, wait for feedback; no numeric options.
  click(titleOf('dialogue'));
  assert.equal(group('Направление перевода'),undefined);
  assert.equal(group('Способ ответа'),undefined);
  assert.equal(checkBox().parent.hidden,true);
  const dialogue=lesson.practiceQuestions.find(q=>q.group==='dialogue');
  const replyRoot=()=>app.querySelectorAll('div').find(el=>el.getAttribute('aria-label')==='Реплики');
  const selectOrder=(q,ids)=>{for(const id of ids)click(q.items.find(item=>item.id===id).text,replyRoot())};
  const countBeforeDialogue=state().answers;
  assert.equal(button('Проверить').disabled,true);
  selectOrder(dialogue,[dialogue.correctOrder[0]]);
  assert.equal(app.querySelector('.sequence-order').children.length,1);
  click('Отменить последнюю реплику');assert.equal(app.querySelector('.sequence-order').children.length,0);
  selectOrder(dialogue,[...dialogue.correctOrder].reverse());assert.equal(state().answers,countBeforeDialogue);
  click('Проверить');assert.match(feedback(),/Неверно/);assert.equal(state().answers,countBeforeDialogue+1);
  assert.ok(state().mistakes[dialogue.id]);assert.equal(timers.length,0);
  assert.ok(feedback().includes(dialogue.items.find(item=>item.id===dialogue.correctOrder[0]).text));
  click('Далее');
  const nextDialogue=lesson.practiceQuestions.filter(q=>q.group==='dialogue')[1];
  selectOrder(nextDialogue,nextDialogue.correctOrder);click('Проверить');assert.match(feedback(),/Верно/);
  // Switching group cancels the pending advancement.
  click(titleOf('reading'));const reading=lesson.practiceQuestions.find(q=>q.group==='reading');
  const readingBlock=app.querySelector('.reading-context');
  assert.equal(readingBlock.hidden,false);assert.ok(readingBlock.textContent.includes(reading.passage));
  assert.ok(readingBlock.textContent.includes(reading.statement));advance();
  assert.ok(readingBlock.textContent.includes(reading.passage));
  choose(reading.answers[0]);advance();
  click(titleOf('vocabulary'));active('Направление перевода','BG → RU');
  go('homework');click('Тренироваться');active('Группа заданий',titleOf('vocabulary'));active('Направление перевода','BG → RU');
  // New mistakes, including structured questions, are reviewable by stable ID.
  const pendingMistakes=Object.values(state().mistakes);
  go('mistakes');click('Повторить '+pendingMistakes.length+' заданий');
  for(const q of pendingMistakes){
   if(q.type==='sequence'){selectOrder(q,q.correctOrder);click('Проверить')}
   else choose(q.answers[0]);
   advance();
  }
  assert.equal(state().mistakes[dialogue.id],undefined);
  assert.deepEqual(state().mistakes,{});
  // Verify a full new 20-question quiz, with two interactive dialogues and
  // two readable passages; no training ID may enter this result.
  go('homework');click('Квиз · 20 вопросов');
  const lessonSeen=new Set();
  for(let n=0;n<20;n++){
   let q;
   if(replyRoot()){
    const texts=replyRoot().querySelectorAll('button').map(b=>b.textContent);
    q=lesson.questions.find(q=>q.type==='sequence'&&q.items.every(item=>texts.includes(item.text)));
    assert.ok(q);selectOrder(q,q.correctOrder);click('Проверить');
   }else if(!app.querySelector('.reading-context').hidden){
    q=lesson.questions.find(q=>q.type==='reading'&&app.querySelector('.reading-context').textContent===q.passage+q.statement);
    assert.ok(q);choose(q.answers[0]);
   }else{
    q=lesson.questions.find(q=>q.prompt===prompt());assert.ok(q);choose(q.answers[0]);
   }
   assert.ok(!lessonSeen.has(q.id));lessonSeen.add(q.id);
  }
  assert.equal(lessonSeen.size,20);assert.match(app.textContent,/Результат: 20 \/ 20/);
  assert.equal(state().quizzes.at(-1).total,20);assert.equal(state().quizzes.at(-1).score,20);
  assert.deepEqual(state().known,seed.known);
  assert.deepEqual(state().quizzes[0],seed.quizzes[0]);
  // The new route uses the approved axes and all 81 form details without
  // touching the legacy topic preference keys or quiz results.
  const matrix=read('data/verb-matrices/sam.json');
  const matrixBanks=matrix.banks.map(b=>read(b.path.replace(/^\.\//,'')));
  const focusBank=read(matrix.focusContrastFile.replace(/^\.\//,''));
  const priorQuizzes=state().quizzes, priorKnown=state().known;
  const priorLesson=state()['practiceDirection:lesson-02'], priorSam=state().samPracticeGroup;
  go('matrix');
  const grid=app.querySelector('.matrix-grid');
  assert.equal(grid.querySelectorAll('.matrix-row').length,3);
  assert.equal(grid.querySelectorAll('button').length,9);
  const matrixPersons=group('Лицо в матрице');
  assert.equal(matrixPersons.querySelectorAll('button').length,9);
  for(const person of matrix.persons){
   click(person.bg+' — '+person.ru+(person.polite?' (вежливо)':''),matrixPersons);
   assert.deepEqual(grid.querySelectorAll('.matrix-pattern').map(p=>p.textContent),
    matrix.matrix.rowOrder.flatMap(tense=>matrix.matrix.columnOrder.map(act=>
     matrix.matrix.cells.find(c=>c.tenseId===tense&&c.speechAct===act).rows.find(r=>r.personId===person.id).primaryPattern)));
  }
  const titleOfCell=cell=>matrix.tenses.find(t=>t.id===cell.tenseId).label+' · '+matrix.speechActs.find(a=>a.id===cell.speechAct).label;
  const selectCell=cell=>grid.querySelectorAll('button').find(b=>b.getAttribute('aria-label')?.startsWith(titleOfCell(cell)+' · ')).onclick();
  for(const cell of matrix.matrix.cells){
   selectCell(cell);
   const forms=app.querySelectorAll('.matrix-detail .matrix-form');
   assert.equal(forms.length,9);assert.equal(app.querySelectorAll('.matrix-detail .matrix-example').length,27);
   for(const [index,row] of cell.rows.entries()){
    assert.ok(forms[index].textContent.includes(row.primaryPattern));
    assert.ok(forms[index].textContent.includes(row.ruPattern));
    assert.ok(forms[index].textContent.includes(matrix.persons.find(p=>p.id===row.personId).bg));
   }
  }
  const cell=matrix.matrix.cells.find(c=>c.tenseId==='future'&&c.speechAct==='affirmative');
  const cellBank=matrixBanks.find(b=>b.cellId===cell.id);
  selectCell(cell);
  click('Тренировать эту форму',app.querySelectorAll('.matrix-form')[0]);
  active('Направление перевода','Оба');
  const formQuestions=cellBank.questions.filter(q=>q.formId===cell.rows[0].id);
  assert.equal(formQuestions.length,6);
  assert.equal(prompt(),formQuestions[0].sourceText);
  assert.ok(app.textContent.includes(formQuestions[0].contextRu));
  assert.equal(app.textContent.split(formQuestions[0].contextRu).length,2);
  assert.match(app.querySelector('.training-header h1').textContent,/Будущее · Утверждение/);
  click('RU → BG');assert.equal(prompt(),formQuestions[0].sourceText);
  click('Написать');assert.equal(app.querySelector('.answer-form input').lang,'bg');
  const futureAlternative=formQuestions[0].answers.find(a=>a.includes('ще съм'));
  assert.ok(futureAlternative);
  write(futureAlternative);assert.match(feedback(),/Верно/);
  const reverseDirection=button('BG → RU',group('Направление перевода'));
  assert.equal(reverseDirection.disabled,false);reverseDirection.onclick();
  assert.equal(prompt(),formQuestions[1].sourceText);
  assert.equal(app.querySelector('.answer-form input').lang,'ru');
  const switched=prompt();advance();assert.equal(prompt(),switched);
  for(let n=0;n<10;n++){
   const direct=n%2===0;
   click(direct?'RU → BG':'BG → RU');
   assert.equal(app.querySelector('.answer-form input').lang,direct?'bg':'ru');
   assert.ok(formQuestions.some(q=>q.direction===(direct?'ru-bg':'bg-ru')&&q.sourceText===prompt()));
  }
  assert.equal(state()['practiceDirection:verb-matrix-sam'],'bg-ru');
  assert.equal(state()['practiceDirection:lesson-02'],priorLesson);
  assert.equal(state().samPracticeGroup,priorSam);
  click('Выбрать');setAuto(true);
  const q=formQuestions.find(q=>q.direction==='bg-ru'&&q.sourceText===prompt());
  const wrongAnswer=q.options.find(o=>!q.answers.includes(o));
  const beforeWrong=state().answers;
  const wrongControl=button(wrongAnswer,app.querySelector('.answer-options'));
  wrongControl.onclick();wrongControl.onclick();
  assert.equal(state().answers,beforeWrong+1);
  assert.match(feedback(),/Неверно/);assert.ok(state().mistakes[q.id]);
  go('mistakes');click('Повторить 1 заданий');
  assert.equal(prompt(),q.sourceText);
  click(q.answers[0],app.querySelector('.answer-options'));assert.match(feedback(),/Верно/);
  advance();assert.equal(state().mistakes[q.id],undefined);
  go('matrix');click('Тренировать все 9 ячеек');
  active('Направление перевода','BG → RU');
  assert.equal(prompt(),matrixBanks[0].questions.find(q=>q.direction==='bg-ru').sourceText);
  assert.ok(!focusBank.questions.some(q=>q.sourceText===prompt()));
  click('Завершить');click('Вернуться');assert.ok(app.querySelector('.matrix-grid'));
  click('Тренировать ячейку');
  assert.match(app.querySelector('.training-header h1').textContent,/Будущее · Вопрос/);
  assert.ok(matrixBanks[0].questions.some(q=>q.sourceText===prompt()));
  go('matrix');click('Тренировать фокус вопроса');
  assert.match(app.querySelector('.training-header h1').textContent,/Фокус вопроса/);
  const focusQuestion=focusBank.questions.find(q=>q.direction==='bg-ru');
  assert.equal(prompt(),focusQuestion.sourceText);
  click(focusQuestion.answers[0],app.querySelector('.answer-options'));assert.match(feedback(),/Верно/);
  assert.equal(activate(navLink('home')),true);advance();
  assert.ok(button('Тренироваться'));assert.equal(app.querySelector('.training-card'),null);
  assert.deepEqual(state().quizzes,priorQuizzes);
  assert.deepEqual(state().known,priorKnown);
  checkFooter();
 }finally{globalThis.setTimeout=realSetTimeout}
});
