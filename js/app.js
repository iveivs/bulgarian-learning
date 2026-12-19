import {state,save,record} from './storage.js';const app=document.querySelector('#app');const routes={home:'Главная',sessions:'Занятия',homework:'Домашка',reference:'Справочник',practice:'Тренажёр',quiz:'Квизы',words:'Словарь',mistakes:'Ошибки',progress:'Прогресс'};const nav=document.querySelector('#nav');const el=(tag,text,parent=app)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n};const card=()=>{const n=el('section','');n.className='card';return n};const btn=(text,fn,parent=app)=>{const n=el('button',text,parent);n.onclick=fn;return n};const norm=s=>s.trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ');let topics=[],catalog;function train(qs,quiz=false,repeat=!quiz){
 let i=0,score=0,completed=0;const results=[];
 let mode=state.answerMode==='write'?'write':'choose';
 // Use updated lesson data when reviewing errors saved in earlier versions.
 qs=qs.map(q=>topics.flatMap(t=>t.questions).find(item=>item.id===q.id)||q);
 const shuffle=items=>{for(let j=items.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[items[j],items[k]]=[items[k],items[j]]}return items};
 function next(){
  app.replaceChildren();
  if(i===qs.length){
   if(repeat&&qs.length){
    const last=qs[qs.length-1];shuffle(qs);
    if(qs.length>1&&qs[0].id===last.id)[qs[0],qs[1]]=[qs[1],qs[0]];
    i=0;
   }else{
    el('h1','Результат: '+score+' / '+qs.length);
    if(quiz){state.quizzes.push({score,total:qs.length,date:new Date().toISOString()});save();for(const r of results)el('p',r.q.prompt+' — '+r.answer+' → '+r.q.answers[0]);}
    btn('Вернуться',render);return;
   }
  }
  const q=qs[i];
  const options=Array.isArray(q.options)?shuffle([...new Set(q.options)]):[];
  const header=el('div','');header.className='training-header';
  el('h1',(quiz?'Квиз':'Тренировка')+' · '+(repeat?completed+1:(i+1)+' / '+qs.length),header);
  if(repeat){const exit=btn('Завершить',()=>{app.replaceChildren();el('h1','Тренировка завершена');el('p','Верных ответов: '+score+' из '+completed);btn('Вернуться',render)},header);exit.className='training-exit'}
  const c=card();c.classList.add('training-card');el('h2',q.prompt,c);
  let answered=false,typed='',selected='';
  const controls=el('div','',c);
  const modes=el('div','',c);modes.className='answer-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Способ ответа');
  function check(answer){
   if(answered||!answer.trim())return;
   answered=true;
   const ok=q.answers.some(a=>norm(a)===norm(answer));score+=Number(ok);record(q,ok);if(quiz)results.push({q,answer});i++;completed++;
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
   if(ok)setTimeout(advance,1250);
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
    const input=el('input','',form);input.required=true;input.placeholder='Ответ';input.value=typed;input.lang='bg';input.autocomplete='off';input.setAttribute('autocapitalize','off');input.setAttribute('aria-label','Ответ');
    input.oninput=()=>{typed=input.value};
    const submit=el('button','Проверить',form);submit.className='answer-submit';submit.type='submit';
    form.onsubmit=e=>{e.preventDefault();check(input.value)};
   }
  }
  draw();
 }
 next();
}
function render(){const route=location.hash.slice(1)||'home';app.replaceChildren();nav.replaceChildren();for(const [id,title] of Object.entries(routes)){const a=el('a',title,nav);a.href='#'+id;if(id===route)a.setAttribute('aria-current','page')}el('h1',routes[route]||routes.home);if(route==='home'){el('p','Твой персональный курс болгарского языка.');for(const t of topics){const c=card();el('h2',t.title,c);btn('Тренироваться',()=>train(t.questions),c)}const release=catalog.release;if(release){const stamp=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'}).format(new Date(release.updatedAt));const footer=el('footer','Версия '+release.version+' · '+stamp+' МСК');footer.className='muted';footer.style.cssText='font-size:13px;border-top:1px solid #dfe5df;margin-top:32px;padding-top:16px;text-align:center'}return}if(route==='reference'){for(const t of topics){const c=card();el('h2',t.title,c);for(const p of t.theory)el('p',p,c);const table=el('table','',c);for(const row of t.forms){const tr=el('tr','',table);for(const cell of row)el('td',cell,tr)}}return}if(route==='practice'||route==='quiz'){for(const t of topics){const c=card();el('h2',t.title,c);btn(route==='quiz'?'20 вопросов':'Начать',()=>{const qs=[...t.questions];for(let i=qs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[qs[i],qs[j]]=[qs[j],qs[i]]}train(route==='quiz'?qs.slice(0,20):qs,route==='quiz')},c)}return}if(route==='words'){for(const t of topics)for(const [word,translation] of t.words){const c=card();el('h2',word,c);const p=el('p','',c);btn('Перевод',()=>p.textContent=p.textContent?'':translation,c);const id=t.id+':'+word;const b=btn(state.known.includes(id)?'Знаю ✓':'Знаю',()=>{state.known=state.known.includes(id)?state.known.filter(x=>x!==id):[...state.known,id];save();b.textContent=state.known.includes(id)?'Знаю ✓':'Знаю'},c)}return}if(route==='mistakes'){const activeIds=new Set(topics.flatMap(t=>t.questions.map(q=>q.id)));const qs=Object.values(state.mistakes).filter(q=>activeIds.has(q.id));if(qs.length)btn('Повторить '+qs.length+' заданий',()=>train(qs,false,false));else el('p','Пока нет ошибок.');return}if(route==='progress'){el('p','Ответов: '+state.answers);el('p','Точность: '+(state.answers?Math.round(state.correct/state.answers*100):0)+'%');el('p','Изучено слов: '+state.known.length);for(const q of state.quizzes)el('p',q.date.slice(0,10)+' · '+q.score+'/'+q.total);return}const entries=catalog[route]||[];if(!entries.length)el('p','Материалы появятся после добавления занятий с репетитором.');for(const item of entries){const c=card();el('h2',item.title,c);el('p',item.text,c)}}async function init(){try{const read=async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error(r.status);return r.json()};catalog=await read('./data/catalog.json');topics=await Promise.all(catalog.topics.map(read));render();window.addEventListener('hashchange',render)}catch(e){app.textContent='Не удалось загрузить материалы: '+e.message}}init();