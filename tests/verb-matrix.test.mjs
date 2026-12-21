import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createVerbMatrix, matrixPracticeConfig, loadVerbMatrix} from '../js/verb-matrices.js';
import {createTrainingSession} from '../js/training-session.js';
import {allTopicQuestions, quizQuestions} from '../js/training.js';
import {matchesAnswer} from '../js/answers.js';
import {loadCourse} from '../js/data.js';

const read = path => JSON.parse(readFileSync(new URL('../' + path.replace(/^\.\//,''), import.meta.url), 'utf8'));
const definition = read('data/verb-matrices/sam.json');
const banks = definition.banks.map(bank => read(bank.path));
const focus = read(definition.focusContrastFile);
const model = createVerbMatrix(definition,banks,focus);
const legacy = ['sam','pronouns','lesson-02'].map(name=>read('data/topics/'+name+'.json'));
const ids = arr=>new Set(arr.map(x=>x.id));

test('matrix data preserves all authored axes, forms, examples, unique IDs and links',()=>{
  assert.equal(definition.matrix.rowOrder.length,3);
  assert.equal(definition.matrix.columnOrder.length,3);
  assert.equal(model.cells.size,9);
  assert.equal(model.persons.size,9);
  assert.equal(definition.persons.filter(p=>p.polite).length,1);
  assert.equal(model.examples.size,243);
  assert.equal(model.mainQuestions.length,486);
  assert.equal(model.focusQuestions.length,18);
  assert.equal(model.questions.length,504);
  assert.equal(ids(model.questions).size,504);
  const previous = legacy.flatMap(allTopicQuestions);
  assert.equal(previous.length,287);
  assert.equal(ids([...previous,...model.questions]).size,791);
  for(const topic of legacy){
    assert.equal(topic.questions.length,20);
    assert.deepEqual(ids(quizQuestions(topic)),ids(topic.questions));
  }
  const formIds = new Set();
  for(const cell of definition.matrix.cells){
    assert.equal(cell.rows.length,9);
    const bank=model.byCell.get(cell.id);
    assert.equal(bank.examples.length,27);assert.equal(bank.questions.length,54);
    for(const row of cell.rows){
      assert.ok(!formIds.has(row.id));formIds.add(row.id);
      assert.equal(row.exampleIds.length,3);
      assert.equal(model.persons.get(row.personId).id,row.personId);
      assert.equal(row.primaryPattern.includes('{сказуемое}'),true);
      const questions=bank.questions.filter(q=>q.formId===row.id);
      assert.equal(questions.length,6);
      for(const exampleId of row.exampleIds){
        const e=model.examples.get(exampleId);
        assert.equal(e.formId,row.id);
        const pair=questions.filter(q=>q.exampleId===exampleId);
        assert.equal(pair.length,2);
        assert.deepEqual(new Set(pair.map(q=>q.direction)),new Set(['ru-bg','bg-ru']));
        assert.deepEqual(ids(pair),new Set(e.questionIds));
        assert.ok(pair.every(q=>q.personId===row.personId&&q.cellId===cell.id&&q.contextRu===e.contextRu));
      }
    }
  }
  assert.equal(formIds.size,81);
  assert.equal(focus.examples.length,9);
  for(const e of focus.examples) assert.deepEqual(ids(focus.questions.filter(q=>q.exampleId===e.id)),new Set(e.questionIds));
  assert.ok(model.mainQuestions.every(q=>!model.focusQuestions.some(f=>f.id===q.id)));
});

test('each approved answer bank accepts all authored variants and exactly one answer choice',()=>{
  for(const q of model.questions){
    assert.equal(q.options.length,4,q.id);
    assert.equal(q.options.filter(o=>matchesAnswer(q,o)).length,1,q.id);
    assert.ok(q.answers.every(a=>matchesAnswer(q,a)),q.id);
    assert.equal(q.answerLang,q.direction==='ru-bg'?'bg':'ru');
    assert.ok(q.prompt.includes(q.sourceText)&&q.prompt.includes(q.contextRu));
    assert.ok(q.contextRu&&!q.options.some(o=>o.includes('{сказуемое}')));
  }
  const first=(tense,act)=>model.mainQuestions.find(q=>q.tenseId===tense&&q.speechAct===act&&q.personId==='p1sg'&&q.direction==='ru-bg');
  const present=first('present','question');
  assert.ok(present.answers.some(a=>a.includes('ли съм')));
  assert.ok(!matchesAnswer(present,'Аз ли съм в спи́съка сега́?'));
  const future=first('future','affirmative');
  assert.ok(future.answers.some(a=>a.includes('ще бъ́да')));
  assert.ok(future.answers.some(a=>a.includes('ще съм')));
  assert.ok(future.answers.some(a=>a.startsWith('Ще съм')));
  const negative=first('future','negative');
  assert.ok(negative.answers.some(a=>a.includes('ня́ма да бъ́да')));
  assert.ok(negative.answers.some(a=>a.includes('ня́ма да съм')));
  const past=first('past-imperfect','affirmative');
  assert.ok(past.answers.some(a=>a.includes('бях')));
  assert.ok(past.contextRu.includes('Русский род'));
  const polite=model.mainQuestions.find(q=>q.personId==='p2pol');
  assert.ok(polite.contextRu.includes('Вежливое обращение'));
  const neuter=model.mainQuestions.find(q=>q.personId==='p3sg-n');
  assert.ok(neuter.contextRu.includes('письме'));
});

test('all nine cells, 81 forms and the separate contrast bank produce isolated training scopes',()=>{
  const config=matrixPracticeConfig(model);
  assert.equal(config.questions.length,486);
  assert.equal(config.topicId,definition.id);
  for(const cell of definition.matrix.cells){
    const c=matrixPracticeConfig(model,{cellId:cell.id});
    assert.equal(c.questions.length,54);
    assert.ok(c.questions.every(q=>q.cellId===cell.id));
    for(const row of cell.rows){
      const f=matrixPracticeConfig(model,{cellId:cell.id,formId:row.id});
      assert.equal(f.questions.length,6);
      assert.ok(f.questions.every(q=>q.formId===row.id));
    }
  }
  assert.equal(matrixPracticeConfig(model,{focus:true}).questions.length,18);
  assert.throws(()=>matrixPracticeConfig(model,{focus:true,cellId:definition.matrix.cells[0].id}));
  const session=createTrainingSession({...config, preferences:{practiceOrder:'ordered'}});
  for(const q of config.questions){
    assert.equal(session.nextQuestion().id,q.id);
    assert.ok(session.submit(q.answers[0]).ok);
    assert.equal(session.submit(q.answers[0]),null);
  }
  assert.equal(session.progress.score,486);
  const contrast=createTrainingSession({...matrixPracticeConfig(model,{focus:true}),preferences:{practiceOrder:'ordered'}});
  for(const q of focus.questions){
    assert.equal(contrast.nextQuestion().id,q.id);
    assert.ok(contrast.submit(q.answers[0]).ok);
  }
  assert.equal(contrast.progress.completed,18);
});

test('matrix direction switches immediately, saves independently and keeps wrong answers in random rounds',()=>{
  const cell=definition.matrix.cells[0];
  const config=matrixPracticeConfig(model,{cellId:cell.id,formId:cell.rows[0].id});
  const pref={practiceOrder:'random','practiceDirection:verb-matrix-sam':'ru-bg','practiceDirection:lesson-02':'bg-ru'};
  const s=createTrainingSession({...config,preferences:pref});
  assert.equal(s.preferenceKey('practiceDirection'),'practiceDirection:verb-matrix-sam');
  assert.deepEqual(new Set(s.groupDirections),new Set(['ru-bg','bg-ru']));
  const wrong=s.nextQuestion();assert.equal(wrong.direction,'ru-bg');s.submit('wrong');
  const correct=s.nextQuestion();assert.ok(s.submit(correct.answers[0]).ok);
  const seen=new Set([correct.id]);
  for(let i=0;i<10;i++){
    const d=i%2===0?'bg-ru':'ru-bg';
    assert.ok(s.changeSetting('practiceDirection',d));
    const q=s.nextQuestion();assert.equal(q.direction,d);
    if(d==='ru-bg')assert.notEqual(q.id,correct.id);
  }
  let retried=false;
  for(let i=0;i<2;i++){
    const q=s.nextQuestion();
    assert.ok(!seen.has(q.id));seen.add(q.id);
    if(q.id===wrong.id)retried=true;
    assert.ok(s.submit(q.answers[0]).ok);
  }
  assert.equal(seen.size,3);assert.ok(retried);
  assert.equal(pref['practiceDirection:lesson-02'],'bg-ru');
  const old=createTrainingSession({questions:legacy[0].questions,topicId:'sam',preferences:pref});
  assert.equal(old.changeSetting('practiceDirection','bg-ru'),false);
});

test('loader isolates an unavailable matrix without dropping legacy topics or quizzes',async()=>{
  const original=globalThis.fetch;
  try{
    globalThis.fetch=async path=>({ok:!path.includes('future-question.json'),status:404,json:async()=>read(path)});
    const course=await loadCourse();
    assert.equal(course.topics.length,3);
    assert.deepEqual(course.topics.map(t=>t.questions.length),[20,20,20]);
    assert.equal(course.matrices.length,0);
    assert.equal(course.matrixFailures.length,1);
    globalThis.fetch=async path=>({ok:true,json:async()=>read(path)});
    const good=await loadCourse();
    assert.equal(good.matrices[0].questions.length,504);
    assert.equal(good.matrixFailures.length,0);
  }finally{globalThis.fetch=original}
});
