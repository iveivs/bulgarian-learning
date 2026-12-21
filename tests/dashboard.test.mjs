import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dashboardModel} from '../js/dashboard.js';
import {renderPage} from '../js/screens/content.js';
import {loadCourse} from '../js/data.js';
import {allTopicQuestions, trainingQuestions} from '../js/training.js';
import {loadVerbMatrix} from '../js/verb-matrices.js';
import {Element} from './helpers/dom.mjs';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const catalog = read('data/catalog.json');
const topics = catalog.topics.map(read);
const matrix = await loadVerbMatrix(catalog.verbMatrices[0], async path => read(path));
const currentQuestions = [...topics.flatMap(allTopicQuestions), ...matrix.questions];
const oldQuestion = topics[0].questions[0];
const matrixQuestion = matrix.questions[0];
const emptyProgress = () => ({answers:0,correct:0,mistakes:{},known:[],quizzes:[]});
const filledProgress = () => ({
  answers:7,correct:5,known:['sam:учител'],
  mistakes:{[oldQuestion.id]:oldQuestion,[matrixQuestion.id]:matrixQuestion,obsolete:{id:'obsolete'}},
  quizzes:[{score:15,total:20},{score:21,total:20},{score:2,total:0}]
});
const context = extra => ({catalog,topics,currentQuestions,matrixFailures:[],progressReadAvailable:true,
  progress:filledProgress(),...extra});
function render(ctx) {
  globalThis.document = {createElement: tag => new Element(tag)};
  const root = new Element('main');
  renderPage(root,'home',ctx);
  return root;
}
const links = root => root.querySelectorAll('a').map(a=>a.href);
const metrics = root => root.querySelectorAll('.metric dd').map(el=>el.textContent);

test('dashboard renders real catalog, active legacy and matrix errors, and last valid quiz without writing state',()=>{
  let started;
  const ctx = context({onStart: config=>{started=config}});
  const before = JSON.stringify(ctx);
  const root = render(ctx);
  assert.equal(root.querySelector('h1').textContent,'Главная');
  assert.deepEqual(root.querySelectorAll('.dashboard .card').map(el=>el.querySelector('h2').textContent),
    [catalog.sessions.at(-1).title,'Домашняя работа','Повторение','Твой прогресс']);
  assert.ok(root.querySelector('.hero').textContent.includes(catalog.sessions.at(-1).text));
  assert.equal(root.querySelector('.homework h3').textContent,catalog.homework.at(-1).title);
  assert.ok(root.querySelector('.homework').textContent.includes(catalog.homework.at(-1).status));
  assert.equal(root.querySelector('.homework p').textContent,catalog.homework.at(-1).text.split(' Здесь')[0]);
  assert.equal(root.querySelector('.review-count').textContent,'2');
  assert.deepEqual(metrics(root),['7','71%','1']);
  assert.match(root.querySelector('.progress').textContent,/Последний квиз: 15\/20/);
  assert.deepEqual(links(root),['#sessions','#homework','#mistakes','#progress']);
  const primary = root.querySelectorAll('.button--primary');
  assert.equal(primary.length,1);
  assert.equal(primary[0].textContent,'Тренироваться');
  primary[0].onclick();
  const topic = topics.find(t=>t.id===catalog.sessions.at(-1).topicId);
  assert.deepEqual(started,{questions:trainingQuestions(topic),quiz:false,repeat:true,topicId:topic.id,practiceGroups:topic.practiceGroups});
  assert.equal(JSON.stringify(ctx),before);
});

test('new learner has actual zeros but no accuracy or quiz; existing lesson is available',()=>{
  const root = render(context({progress:emptyProgress()}));
  assert.deepEqual(metrics(root),['0','Нет данных','0']);
  assert.equal(root.querySelector('.review-count').textContent,'0');
  assert.doesNotMatch(root.textContent,/Последний квиз/);
  assert.equal(root.querySelector('.button--primary').textContent,'Тренироваться');
  assert.deepEqual(links(root),['#sessions','#homework','#practice','#progress']);
});

test('empty catalog and no homework are independent of progress and links remain useful',()=>{
  const root = render(context({catalog:{sessions:[],homework:[]},topics:[],currentQuestions:[],progress:emptyProgress()}));
  assert.match(root.textContent,/Пока нет занятий/);
  assert.match(root.textContent,/Пока нет домашней работы/);
  assert.deepEqual(metrics(root),['0','Нет данных','0']);
  assert.equal(root.querySelectorAll('.button--primary').length,1);
  assert.equal(root.querySelector('.button--primary').href,'#practice');
  assert.deepEqual(links(root),['#practice','#homework','#practice','#progress']);
  const noHomework = render(context({catalog:{...catalog,homework:[]}}));
  assert.match(noHomework.textContent,/Пока нет домашней работы/);
  assert.equal(noHomework.querySelector('.review-count').textContent,'2');
  assert.deepEqual(metrics(noHomework),['7','71%','1']);
});

test('latest valid catalog entry chosen in array order; no-bank fallback and verbatim homework status',()=>{
  const session = {...catalog.sessions[0],id:'latest',topicId:'missing',title:'Последняя запись'};
  const homework = {title:'Новое ДЗ',text:'стр. 24, упр. 13. Подробности отдельно.'};
  const ctx = context({catalog:{sessions:[...catalog.sessions,session,null,{id:'invalid'}],
    homework:[...catalog.homework,homework,{title:'invalid'}]}});
  const result = dashboardModel(ctx);
  assert.equal(result.session,session);
  assert.equal(result.practiceTopic,null);
  assert.deepEqual(result.homework,{title:homework.title,text:'стр. 24, упр. 13.',status:'Статус не указан'});
  const root = render(ctx);
  assert.equal(root.querySelector('.button--primary').href,'#practice');
  assert.equal(root.querySelector('.hero h2').textContent,session.title);
  assert.ok(links(root).includes('#sessions'));
  assert.equal(dashboardModel(context({topics:topics.map(t=>({...t,practiceQuestions:[]}))})).practiceTopic,null);
});

test('unreadable progress is distinct from empty progress; valid lesson and homework stay visible',()=>{
  const root = render(context({progress:emptyProgress(),progressReadAvailable:false}));
  assert.match(root.textContent,/Данные об ошибках недоступны/);
  assert.match(root.textContent,/Данные о прогрессе недоступны/);
  assert.equal(root.querySelector('.review-count'),null);
  assert.deepEqual(metrics(root),[]);
  assert.equal(root.querySelector('.button--primary').textContent,'Тренироваться');
  assert.deepEqual(links(root),['#sessions','#homework','#practice','#progress']);
});

test('real matrix loading failure hides only incomplete error count; reference failure does not hide known data',async()=>{
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async path=>path===catalog.verbMatrices[0]
      ? {ok:false,status:404} : {ok:true,json:async()=>read(path)};
    const course = await loadCourse();
    assert.equal(course.matrixFailures.length,1);
    const root = render(context({...course,currentQuestions:course.topics.flatMap(allTopicQuestions)}));
    assert.equal(root.querySelector('.review-count'),null);
    assert.match(root.textContent,/Данные об ошибках недоступны/);
    assert.deepEqual(metrics(root),['7','71%','1']);
    assert.ok(links(root).includes('#practice'));
    globalThis.fetch = async path=>path===catalog.reference.cards
      ? {ok:false,status:404} : {ok:true,json:async()=>read(path)};
    const withNoReference = await loadCourse();
    assert.ok(withNoReference.referenceFailure);
    assert.equal(dashboardModel(context(withNoReference)).errors,2);
  } finally {globalThis.fetch=originalFetch}
});

test('invalid partial metrics do not become fabricated zeros or percentages',()=>{
  const root = render(context({progress:{answers:4,correct:5,mistakes:null,known:null,quizzes:[{score:-1,total:20}]}}));
  assert.deepEqual(metrics(root),['4','Нет данных','Нет данных']);
  assert.equal(root.querySelector('.review-count'),null);
  assert.doesNotMatch(root.textContent,/Последний квиз/);
});

test('storage distinguishes absent record, saved state and failure without writes or schema changes',async()=>{
  const old = globalThis.localStorage;
  try {
    const saved = {...filledProgress(),autoCheck:true};
    const cases = [
      {raw:null,value:emptyProgress(),available:true},
      {raw:JSON.stringify(saved),value:saved,available:true},
      {raw:'{',value:emptyProgress(),available:false},
      {raw:'null',value:emptyProgress(),available:false},
      {denied:true,value:emptyProgress(),available:false}
    ];
    for (const [i,c] of cases.entries()) {
      let reads=0,writes=0;
      globalThis.localStorage = {getItem: key=>{
        assert.equal(key,'zdravey-progress-v1');reads++;
        if(c.denied)throw Error('denied');return c.raw;
      },setItem:()=>{writes++}};
      const storage=await import('../js/storage.js?dashboard-test='+i);
      assert.equal(reads,1);
      assert.deepEqual(storage.state,c.value);
      assert.equal(storage.progressReadAvailable,c.available);
      assert.deepEqual(storage.load(),c.value);
      assert.equal(writes,0);
    }
  } finally {globalThis.localStorage=old}
});

test('whole catalog failure preserves real application error state without placeholder data',async()=>{
  const old = Object.fromEntries(['document','window','location','fetch','localStorage'].map(k=>[k,globalThis[k]]));
  const app = new Element('main');
  let writes=0;
  try {
    globalThis.document={querySelector:s=>s==='#app'?app:new Element('div'),createElement:t=>new Element(t)};
    globalThis.window={addEventListener(){}};
    globalThis.location={hash:'#home'};
    globalThis.localStorage={getItem:()=>null,setItem:()=>{writes++}};
    globalThis.fetch=async()=>({ok:false,status:404});
    await import('../js/app.js?dashboard-catalog-failure');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(app.textContent,'Не удалось загрузить материалы: 404');
    assert.equal(app.querySelector('.dashboard'),null);
    assert.equal(writes,0);
  } finally {Object.assign(globalThis,old)}
});
