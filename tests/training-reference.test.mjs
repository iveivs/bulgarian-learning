import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Element} from './helpers/dom.mjs';
import {createReferenceCatalog} from '../js/reference.js';
import {createVerbMatrix, matrixPracticeConfig} from '../js/verb-matrices.js';
import {allTopicQuestions, trainingQuestions} from '../js/training.js';
import {createTrainingSession} from '../js/training-session.js';
import {renderTraining} from '../js/screens/training.js';
import {loadCourse} from '../js/data.js';

const read = path => JSON.parse(readFileSync(new URL('../' + path.replace(/^\.\//,''),import.meta.url),'utf8'));
const catalog=read('data/catalog.json');
const topics=catalog.topics.map(read);
const [sam,pronouns,lesson]=['sam','pronouns','lesson-02'].map(id=>topics.find(t=>t.id===id));
const definition=read(catalog.verbMatrices[0]);
const matrix=createVerbMatrix(definition,definition.banks.map(b=>read(b.path)),read(definition.focusContrastFile));
const reference=createReferenceCatalog(read(catalog.reference.cards),read(catalog.reference.links),{topics,matrices:[matrix]});
const currentQuestions=[...topics.flatMap(allTopicQuestions),...matrix.questions];
const lookup=id=>currentQuestions.find(q=>q.id===id);
const cardData=id=>reference.getCard(id);

function harness(config,fn,model=reference){
  const previous={document:globalThis.document,location:globalThis.location,setTimeout:globalThis.setTimeout};
  const root=new Element('main'), timers=[], records=[], preferences={}, quizzes=[];
  globalThis.document={createElement:tag=>new Element(tag),activeElement:null};
  globalThis.location={hash:'#practice'};
  globalThis.setTimeout=(callback,delay)=>{assert.equal(delay,1000);timers.push(callback)};
  const session=createTrainingSession({currentQuestions,preferences:{practiceOrder:'ordered',autoCheck:false},...config});
  const get=(text,scope=root)=>scope.querySelectorAll('button').find(b=>b.textContent===text);
  const click=(text,scope=root)=>{const b=get(text,scope);assert.ok(b,text);assert.equal(b.disabled,false);b.onclick();return b};
  const prompt=()=>root.querySelector('.training-card h2').textContent;
  const region=()=>root.querySelector('.training-reference-body');
  function closed(){
    const toggle=get('Шпаргалка');
    assert.ok(toggle);assert.equal(toggle.getAttribute('aria-expanded'),'false');
    assert.ok(region().hidden);assert.equal(region().children.length,0);
  }
  function noSheet(){
    assert.equal(get('Шпаргалка'),undefined);
    assert.equal(region(),null);
  }
  function open(id,sectionId=null){
    const snapshot={prompt:prompt(),progress:session.progress,settings:session.settings,records:records.length,timers:timers.length,prefs:{...preferences},hash:location.hash};
    const toggle=click('Шпаргалка');
    const body=region(), rule=cardData(id);
    assert.equal(toggle.type,'button');
    assert.equal(toggle.getAttribute('aria-controls'),body.id);
    assert.equal(toggle.getAttribute('aria-expanded'),'true');
    assert.equal(body.hidden,false);
    assert.equal(body.querySelector('h3').textContent,rule.title);
    assert.ok(body.textContent.includes(rule.rule));
    assert.deepEqual(body.querySelectorAll('th').map(th=>th.textContent),rule.table.headers);
    assert.deepEqual(body.querySelectorAll('tbody tr').map(row=>row.querySelectorAll('td').map(td=>td.textContent)),rule.table.rows);
    for(const section of rule.sections||[]){
      assert.equal(body.textContent.includes(section.rule),!sectionId||section.id===sectionId);
      for(const example of section.examples||[])assert.equal(body.textContent.includes(example),!sectionId||section.id===sectionId);
    }
    for(const example of rule.examples||[])assert.ok(body.textContent.includes(example));
    assert.equal(body.querySelectorAll('a').length,0,'no link may leave the training');
    assert.deepEqual({prompt:prompt(),progress:session.progress,settings:session.settings,records:records.length,timers:timers.length,prefs:{...preferences},hash:location.hash},snapshot);
    return body;
  }
  function close(){
    const progress=session.progress, before=timers.length;
    const toggle=get('Шпаргалка');
    click('Закрыть шпаргалку');
    closed();
    assert.equal(globalThis.document.activeElement,toggle);
    assert.deepEqual(session.progress,progress);assert.equal(timers.length,before);
  }
  function choose(answer){click(answer,root.querySelector('.answer-options'));click('Проверить')}
  function advance(){assert.equal(timers.length,1);timers.shift()()}
  try{
    renderTraining(root,session,{title:'Проверка',reference:model,onReturn:()=>{},onRecord:(q,ok)=>records.push([q.id,ok]),onPreference:(key,value)=>{preferences[key]=value},onQuizCompleted:(score,total)=>quizzes.push({score,total})});
    fn({root,session,timers,records,preferences,quizzes,get,click,prompt,region,closed,noSheet,open,close,choose,advance});
  }finally{Object.assign(globalThis,previous)}
}

test('sam cheat sheet repeatedly opens without replacing selected answer, text or controls; feedback timer is unchanged',()=>{
  harness({questions:trainingQuestions(sam),topicId:'sam'},h=>{
    assert.equal(h.prompt(),'аз ___');h.closed();
    const option=h.get('съм',h.root.querySelector('.answer-options'));
    option.onclick();
    const check=h.get('Проверить');
    const settings=h.root.querySelector('.training-settings');
    for(let i=0;i<10;i++){
      h.open('sam');
      assert.equal(h.get('съм',h.root.querySelector('.answer-options')),option);
      assert.equal(option.getAttribute('aria-pressed'),'true');
      assert.equal(h.get('Проверить'),check);assert.equal(check.disabled,false);
      assert.equal(h.root.querySelector('.training-settings'),settings);
      if(i%2===0)h.close();
      else {h.click('Шпаргалка');h.closed()}
    }
    assert.equal(h.records.length,0);assert.equal(h.timers.length,0);
    h.click('Проверить');assert.deepEqual(h.records,[['sam-0',true]]);
    const feedback=h.root.querySelector('.answer-feedback');
    assert.equal(h.timers.length,1);
    h.open('sam');
    assert.equal(h.root.querySelector('.answer-feedback'),feedback);
    h.close();h.open('sam');
    h.advance();assert.equal(h.prompt(),'ти ___');h.closed();
    assert.equal(h.records.length,1);
    h.click('Написать');
    const input=h.root.querySelector('.answer-form input');
    input.value='си';input.oninput();
    h.open('sam');h.close();
    assert.equal(h.root.querySelector('.answer-form input'),input);
    assert.equal(input.value,'си');
    h.root.querySelector('form').onsubmit({preventDefault(){}});
    assert.deepEqual(h.records,[['sam-0',true],['sam-1',true]]);
    h.advance();h.closed();
    assert.equal(h.prompt(),'той ___');
  });
});

test('pronouns reverse immediately changes question and closes old hint even for same rule; wrong feedback survives toggling',()=>{
  harness({questions:trainingQuestions(pronouns),topicId:'pronouns'},h=>{
    const bank=trainingQuestions(pronouns).filter(q=>q.id.startsWith('pron-translate-'));
    const current=(reverse)=>bank.find(q=>q.id.endsWith('-reverse')===reverse && q.prompt.replace(/^Переведи(?: на русский)?:\s*/, '').replace(/^./u,c=>c.toUpperCase())===h.prompt());
    assert.ok(current(false));
    const reverse=h.get('Обратный перевод: выкл.');
    for(let i=0;i<10;i++){
      h.open('pronouns');
      const stale=h.get('Закрыть шпаргалку');
      reverse.onclick();h.closed();
      assert.ok(current(i%2===0));
      // A detached close callback is not allowed to affect a fresh card.
      h.open('pronouns');stale.onclick();assert.equal(h.region().hidden,false);
      h.close();
      assert.equal(h.records.length,0);assert.equal(h.timers.length,0);
    }
    const q=current(false);
    h.choose(q.options.find(o=>!q.answers.includes(o)));
    const notice=h.root.querySelector('.answer-feedback'),next=h.get('Далее');
    h.open('pronouns');h.close();
    assert.equal(h.root.querySelector('.answer-feedback'),notice);
    assert.equal(h.get('Далее'),next);assert.equal(h.timers.length,0);
    h.open('pronouns');h.click('Далее');h.closed();
    assert.equal(h.records.length,1);
  });
});

test('lesson group switches and null mappings never display an old card; normal answer remains usable',()=>{
  harness({questions:trainingQuestions(lesson),topicId:lesson.id,practiceGroups:lesson.practiceGroups},h=>{
    const group=id=>lesson.practiceGroups.find(g=>g.id===id).title;
    h.open('sam');h.click(group('vocabulary'));h.noSheet();
    h.click('RU → BG');h.noSheet();
    h.click('BG → RU');h.noSheet();
    h.click(group('name'));h.open('kazvam-se');
    h.click(group('question'));h.closed();h.open('question-words');
    h.click(group('gender'));h.closed();h.open('profession-gender-number');
    h.click(group('dialogue'));h.noSheet();
    h.click(group('reading'));h.noSheet();
    const q=lesson.practiceQuestions.find(q=>q.group==='reading');
    h.choose(q.answers[0]);assert.deepEqual(h.records,[[q.id,true]]);h.advance();h.noSheet();
    h.click(group('sam'));h.open('sam');h.close();
    assert.equal(h.preferences['practiceGroup:lesson-02'],'sam');
  });
});

test('mixed mistake review resolves each exact ID, includes reverse and matrix, filters matrix section and clears absent links',()=>{
  const questions=[
    lookup('l02-name-018'),lookup('l02-name-019'),lookup('l02-name-020'),
    lookup('l02-vocabulary-001'),lookup('tr-0-reverse'),
    matrix.byCell.get(definition.matrix.cells.find(c=>c.tenseId==='present'&&c.speechAct==='negative').id).questions[0],
    matrix.byCell.get(definition.matrix.cells.find(c=>c.tenseId==='past-imperfect'&&c.speechAct==='affirmative').id).questions[0],
    matrix.focusQuestions[0]
  ];
  harness({questions,repeat:false,quiz:false},h=>{
    const expected=[['kazvam-se'],['polite-address'],['kazvam-se'],null,['sam'],['sam','negative'],['sam-past-imperfect'],['question-focus']];
    for(const [i,q] of questions.entries()){
      if(expected[i]){h.closed();h.open(...expected[i])}
      else h.noSheet();
      h.choose(q.options.find(o=>q.answers.includes(o)));
      assert.equal(h.records.at(-1)[0],q.id);
      h.advance();
    }
    assert.equal(h.records.length,questions.length);
    assert.match(h.root.textContent,/Результат: 8 \/ 8/);
    h.noSheet();assert.deepEqual(h.quizzes,[]);
  });
});

test('matrix direct direction switch during correct feedback invalidates old timer, updates section and does not change progress',()=>{
  const cell=definition.matrix.cells.find(c=>c.tenseId==='present'&&c.speechAct==='question');
  harness(matrixPracticeConfig(matrix,{cellId:cell.id,formId:cell.rows[0].id}),h=>{
    h.open('sam','question');h.click('RU → BG');
    h.closed();h.open('sam','question');
    const q=matrix.byCell.get(cell.id).questions.find(q=>q.formId===cell.rows[0].id && q.direction==='ru-bg'&&q.sourceText===h.prompt());
    h.choose(q.options.find(o=>q.answers.includes(o)));
    assert.equal(h.timers.length,1);
    h.click('BG → RU');h.closed();h.open('sam','question');
    const before=h.prompt(),panel=h.region();
    h.advance();assert.equal(h.prompt(),before);assert.equal(h.region(),panel);
    assert.equal(panel.hidden,false);assert.equal(h.records.length,1);
  });
});

test('autocheck and random practice keep their normal round while a hint is open',()=>{
  harness({questions:trainingQuestions(pronouns),topicId:'pronouns',preferences:{practiceOrder:'random',autoCheck:true}},h=>{
    const bank=trainingQuestions(pronouns).filter(q=>/^pron-translate-\d+$/.test(q.id));
    const seen=new Set();
    for(let i=0;i<8;i++){
      const q=bank.find(q=>q.prompt.replace(/^Переведи: /,'').replace(/^./u,c=>c.toUpperCase())===h.prompt());
      assert.ok(q);assert.ok(!seen.has(q.id));seen.add(q.id);
      h.open('pronouns');
      const control=h.get(q.answers[0],h.root.querySelector('.answer-options'));
      control.onclick();control.onclick();
      assert.equal(h.records.length,i+1);assert.equal(h.timers.length,1);
      h.close();h.advance();h.closed();
    }
    assert.equal(seen.size,8);assert.ok(h.records.every(([,ok])=>ok));
  });
});

test('quiz contains no cheat-sheet controls or rule content for any mapped question',()=>{
  harness({questions:sam.questions,quiz:true,repeat:false,topicId:'sam'},h=>{
    for(const q of sam.questions){
      h.noSheet();assert.equal(h.root.querySelector('.training-reference'),null);
      h.choose(q.answers[0]);
    }
    assert.equal(h.records.length,20);
    assert.deepEqual(h.quizzes,[{score:20,total:20}]);assert.equal(h.timers.length,0);
  });
});

test('actual reference load failure and unknown ID do not block practice or change evaluation',async()=>{
  const old=globalThis.fetch;
  try{
    globalThis.fetch=async path=>({ok:!path.endsWith('cards.json'),status:404,json:async()=>read(path)});
    const course=await loadCourse();
    assert.equal(course.reference,null);assert.ok(course.referenceFailure);
    harness({questions:sam.questions,topicId:'sam'},h=>{
      h.noSheet();h.choose('съм');h.advance();assert.equal(h.prompt(),'ти ___');h.noSheet();
    },course.reference);
    harness({questions:[{...sam.questions[0],id:'unknown-reference'}],repeat:false},h=>{
      h.noSheet();h.choose('съм');h.advance();assert.match(h.root.textContent,/Результат: 1 \/ 1/);
    });
  }finally{globalThis.fetch=old}
});
