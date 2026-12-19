import {state,save,record} from './storage.js';
import {trainingQuestions,shuffle,practiceOrder,samGroups,samDirections,samGroupSetting,samDirectionSetting,samPracticeQuestions} from './training.js';
const app=document.querySelector('#app');const routes={home:'Главная',sessions:'Занятия',homework:'Домашка',reference:'Справочник',practice:'Тренажёр',quiz:'Квизы',words:'Словарь',mistakes:'Ошибки',progress:'Прогресс'};const nav=document.querySelector('#nav');const el=(tag,text,parent=app)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n};const card=()=>{const n=el('section','');n.className='card';return n};const btn=(text,fn,parent=app)=>{const n=el('button',text,parent);n.onclick=fn;return n};const norm=s=>s.trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ');let topics=[],catalog;
function train(qs,quiz=false,repeat=!quiz,topicId=null){
 let i=0,score=0,completed=0;const results=[];
 let mode=state.answerMode==='write'?'write':'choose';
 let order=state.practiceOrder==='ordered'?'ordered':'random';
 // Use updated lesson data when reviewing errors saved in earlier versions.
 const currentQuestions=topics.flatMap(trainingQuestions);
 qs=qs.map(q=>currentQuestions.find(item=>item.id===q.id)||q);
 const isReverse=q=>q.answerLang==='ru'&&q.id.endsWith('-reverse');
 const samTraining=repeat&&!quiz&&topicId==='sam';
 const canReverse=repeat&&!samTraining&&qs.some(isReverse);
 let reverseEnabled=canReverse&&state.reverseTranslation===true;
 let samGroup=samGroupSetting(state.samPracticeGroup);
 let samDirection=samDirectionSetting(state.samTranslationDirection);
 const originalScheduler=practiceOrder(qs);
 // Keep one unfinished random round for each effective sam selection during this session.
 const samSchedulers=new Map();
 function activePractice(){
  if(!samTraining)return canReverse&&!reverseEnabled?qs.filter(q=>!isReverse(q)):qs;
  return samPracticeQuestions(qs,samGroup,samDirection);
 }
 function schedulerFor(active){
  if(!samTraining)return originalScheduler;
  const key=samGroup+':'+((samGroup==='forms'||samGroup==='context')?'':samDirection);
  if(!samSchedulers.has(key))samSchedulers.set(key,practiceOrder(active));
  return samSchedulers.get(key);
 }
 function next(){
  app.replaceChildren();
  if(!qs.length||(!repeat&&i===qs.length)){
   el('h1','Результат: '+score+' / '+qs.length);
   if(quiz){state.quizzes.push({score,total:qs.length,date:new Date().toISOString()});save();for(const r of results)el('p',r.q.prompt+' — '+r.answer+' → '+r.q.answers[0]);}
   btn('Вернуться',render);return;
  }
  const active=repeat?activePractice():qs;
  const scheduler=repeat?schedulerFor(active):null;
  const q=repeat?scheduler.next(order,active):qs[i];
  if(!q){el('p','В выбранном наборе пока нет заданий.');btn('Вернуться',render);return}
  const options=Array.isArray(q.options)?shuffle([...new Set(q.options)]):[];
  const header=el('div','');header.className='training-header';
  el('h1',(quiz?'Квиз':'Тренировка')+' · '+(repeat?completed+1:(i+1)+' / '+qs.length),header);
  if(repeat){const exit=btn('Завершить',()=>{app.replaceChildren();el('h1','Тренировка завершена');el('p','Верных ответов: '+score+' из '+completed);btn('Вернуться',render)},header);exit.className='training-exit'}
  const c=card();c.classList.add('training-card');el('h2',q.prompt,c);
  let answered=false,typed='',selected='';
  const controls=el('div','',c);
  const settings=el('div','',c);settings.className='training-settings';
  const modes=el('div','',settings);modes.className='answer-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Способ ответа');
  if(repeat){
   const orderModes=el('div','',settings);orderModes.className='answer-modes order-modes';orderModes.setAttribute('role','group');orderModes.setAttribute('aria-label','Порядок заданий');
   for(const [value,title] of [['ordered','По порядку'],['random','Случайно']]){
    const b=btn(title,()=>{order=value;state.practiceOrder=value;save();for(const peer of orderModes.querySelectorAll('button'))peer.setAttribute('aria-pressed',String(peer===b))},orderModes);
    b.type='button';b.setAttribute('aria-pressed',String(order===value));
   }
  }
  if(samTraining){
   // Reuse the existing settings styles and leave the pronoun controls unchanged.
   function addModeGroup(label,items,current,onSelect){
    const group=el('div','',settings);group.className='answer-modes reverse-modes';group.setAttribute('role','group');group.setAttribute('aria-label',label);
    for(const [value,title] of items){
     const b=btn(title,()=>{if(current!==value)onSelect(value)},group);
     b.type='button';b.setAttribute('aria-pressed',String(current===value));
    }
   }
   addModeGroup('Тип заданий',samGroups,samGroup,value=>{
    samGroup=value;state.samPracticeGroup=value;save();next();
   });
   if(samGroup==='translation'||samGroup==='all'){
    addModeGroup('Направление перевода',samDirections,samDirection,value=>{
     samDirection=value;state.samTranslationDirection=value;save();next();
    });
   }
  }
  if(canReverse){
   const reverseModes=el('div','',settings);reverseModes.className='answer-modes reverse-modes';
   const label=()=> 'Обратный перевод: '+(reverseEnabled?'вкл.':'выкл.');
   const toggle=btn(label(),()=>{
    reverseEnabled=!reverseEnabled;state.reverseTranslation=reverseEnabled;save();
    if(!reverseEnabled&&isReverse(q)){next();return}
    toggle.textContent=label();toggle.setAttribute('aria-pressed',String(reverseEnabled));
   },reverseModes);
   toggle.type='button';toggle.setAttribute('aria-pressed',String(reverseEnabled));
  }
  function check(answer){
   if(answered||!answer.trim())return;
   answered=true;
   const ok=q.answers.some(a=>norm(a)===norm(answer));score+=Number(ok);record(q,ok);if(quiz)results.push({q,answer});if(repeat)scheduler.answer(q,ok);else i++;completed++;
   if(quiz){next();return}
   for(const control of c.querySelectorAll('button,input'))control.disabled=true;
   const input=controls.querySelector('input');
   if(input)input.classList.add(ok?'answer-correct':'answer-incorrect');
   for(const b of controls.querySelectorAll('.answer-options button')){
    if(q.answers.some(a=>norm(a)===norm(b.textContent)))b.classList.add('answer-correct');
    else if(b.getAttribute('aria-pressed')==='true')b.classList.add('answer-incorrect');
   }
   const action=controls.querySelector('.answer-submit');
   const feedback=document.createElement('div');feedback.className='answer-feedback '+(ok?'feedback-correct':'feedback-incorrect');
   feedback.setAttribute('role','status');
   el('strong',ok?'✓ Верно!':'✕ Неверно',feedback);
   if(!ok)el('span','Правильный ответ: '+q.answers[0],feedback);
   action.replaceWith(feedback);
   const advance=()=>{if(app.contains(c))next()};
   if(ok)setTimeout(advance,1000);
   else{const b=btn('Далее',advance,controls);b.className='answer-next'}
  }
  function draw(){
   modes.replaceChildren();controls.replaceChildren();
   const choosing=mode==='choose'&&options.length>0;
   modes.hidden=!options.length;
   if(options.length){
    for(const [value,title] of [['choose','Выбрать'],['write','Написать']]){
     const b=btn(title,()=>{mode=value;state.answerMode=value;save();draw()},modes);
     b.type='button';b.setAttribute('aria-pressed',String(mode===value));
    }
   }
   if(choosing){
    const grid=el('div','',controls);grid.className='answer-options';
    const submit=btn('Проверить',()=>check(selected),controls);submit.className='answer-submit';submit.disabled=!selected;
    for(const option of options){
     const b=btn(option,()=>{selected=option;for(const peer of grid.querySelectorAll('button'))peer.setAttribute('aria-pressed',String(peer===b));submit.disabled=false},grid);
     b.type='button';b.setAttribute('aria-pressed',String(selected===option));
    }
   }else{
    const form=el('form','',controls);form.className='answer-form';
    const input=el('input','',form);input.required=true;input.placeholder='Ответ';input.value=typed;input.lang=q.answerLang||'bg';input.autocomplete='off';input.setAttribute('autocapitalize','off');input.setAttribute('aria-label','Ответ');
    input.oninput=()=>{typed=input.value};
    const submit=el('button','Проверить',form);submit.className='answer-submit';submit.type='submit';
    form.onsubmit=e=>{e.preventDefault();check(input.value)};
   }
  }
  draw();
 }
 next();
}
function render(){const route=location.hash.slice(1)||'home';app.replaceChildren();nav.replaceChildren();for(const [id,title] of Object.entries(routes)){const a=el('a',title,nav);a.href='#'+id;if(id===route)a.setAttribute('aria-current','page')}el('h1',routes[route]||routes.home);if(route==='home'){el('p','Твой персональный курс болгарского языка.');for(const t of topics){const c=card();el('h2',t.title,c);btn('Тренироваться',()=>train(trainingQuestions(t),false,true,t.id),c)}const release=catalog.release;if(release){const stamp=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'}).format(new Date(release.updatedAt));const footer=el('footer','Версия '+release.version+' · '+stamp+' МСК');footer.className='muted';footer.style.cssText='font-size:13px;border-top:1px solid #dfe5df;margin-top:32px;padding-top:16px;text-align:center'}return}if(route==='reference'){for(const t of topics){const c=card();el('h2',t.title,c);for(const p of t.theory)el('p',p,c);const table=el('table','',c);for(const row of t.forms){const tr=el('tr','',table);for(const cell of row)el('td',cell,tr)}}return}if(route==='practice'||route==='quiz'){for(const t of topics){const c=card();el('h2',t.title,c);btn(route==='quiz'?'20 вопросов':'Начать',()=>{const qs=route==='quiz'?shuffle([...t.questions]).slice(0,20):trainingQuestions(t);train(qs,route==='quiz',route!=='quiz',t.id)},c)}return}if(route==='words'){for(const t of topics)for(const [word,translation] of t.words){const c=card();el('h2',word,c);const p=el('p','',c);btn('Перевод',()=>p.textContent=p.textContent?'':translation,c);const id=t.id+':'+word;const b=btn(state.known.includes(id)?'Знаю ✓':'Знаю',()=>{state.known=state.known.includes(id)?state.known.filter(x=>x!==id):[...state.known,id];save();b.textContent=state.known.includes(id)?'Знаю ✓':'Знаю'},c)}return}if(route==='mistakes'){const activeIds=new Set(topics.flatMap(trainingQuestions).map(q=>q.id));const qs=Object.values(state.mistakes).filter(q=>activeIds.has(q.id));if(qs.length)btn('Повторить '+qs.length+' заданий',()=>train(qs,false,false));else el('p','Пока нет ошибок.');return}if(route==='progress'){el('p','Ответов: '+state.answers);el('p','Точность: '+(state.answers?Math.round(state.correct/state.answers*100):0)+'%');el('p','Изучено слов: '+state.known.length);for(const q of state.quizzes)el('p',q.date.slice(0,10)+' · '+q.score+'/'+q.total);return}const entries=catalog[route]||[];if(!entries.length)el('p','Материалы появятся после добавления занятий с репетитором.');for(const item of entries){const c=card();el('h2',item.title,c);el('p',item.text,c)}}async function init(){try{const read=async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error(r.status);return r.json()};catalog=await read('./data/catalog.json');topics=await Promise.all(catalog.topics.map(read));render();window.addEventListener('hashchange',render)}catch(e){app.textContent='Не удалось загрузить материалы: '+e.message}}init();
