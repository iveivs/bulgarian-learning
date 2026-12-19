import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trainingQuestions,samPracticeQuestions,samGroupSetting,samDirectionSetting,practiceOrder} from '../js/training.js';

const readTopic=name=>JSON.parse(readFileSync(new URL('../data/topics/'+name+'.json',import.meta.url),'utf8'));
const sam=readTopic('sam'),pronouns=readTopic('pronouns');
const pool=trainingQuestions(sam);
const ids=items=>items.map(q=>q.id);
const normalize=s=>s.trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ');

test('sam practice defaults to eight forms, retaining valid saved settings',()=>{
 assert.equal(samGroupSetting(undefined),'forms');
 assert.equal(samGroupSetting('invalid'),'forms');
 assert.equal(samGroupSetting('translation'),'translation');
 assert.equal(samDirectionSetting(undefined),'ru-bg');
 assert.equal(samDirectionSetting('invalid'),'ru-bg');
 assert.equal(samDirectionSetting('both'),'both');
 assert.deepEqual(ids(samPracticeQuestions(pool)),ids(sam.questions.slice(0,8)));
});

test('each sam practice group uses only its existing questions',()=>{
 assert.deepEqual(ids(samPracticeQuestions(pool,'forms','both')),ids(sam.questions.slice(0,8)));
 assert.deepEqual(ids(samPracticeQuestions(pool,'context','bg-ru')),ids(sam.questions.slice(8,15)));
 assert.deepEqual(ids(samPracticeQuestions(pool,'translation','ru-bg')),ids(sam.questions.slice(15)));
 assert.deepEqual(samPracticeQuestions(pool,'all','ru-bg'),sam.questions);
 assert.equal(sam.questions.length,20);
});

test('sam translation directions are exclusive or combined, leaving gap questions intact',()=>{
 const forward=samPracticeQuestions(pool,'translation','ru-bg');
 const reverse=samPracticeQuestions(pool,'translation','bg-ru');
 assert.equal(forward.length,5);
 assert.equal(reverse.length,5);
 assert.deepEqual(ids(reverse),ids(forward).map(id=>id+'-reverse'));
 assert.ok(reverse.every(q=>q.answerLang==='ru'&&q.prompt.startsWith('Переведи на русский: ')));
 assert.deepEqual(reverse.map(q=>q.answers[0]),forward.map(q=>q.prompt.slice('Переведи: '.length)));
 assert.equal(reverse[0].prompt,'Переведи на русский: Аз съм музика́нт');
 assert.ok(reverse.every(q=>q.options.some(o=>q.answers.some(a=>normalize(a)===normalize(o)))));
 assert.equal(samPracticeQuestions(pool,'translation','both').length,10);
 assert.deepEqual(ids(samPracticeQuestions(pool,'all','bg-ru')),[
  ...ids(sam.questions.slice(0,15)),...ids(reverse)
 ]);
 assert.equal(samPracticeQuestions(pool,'all','both').length,25);
 assert.equal(new Set(ids(pool)).size,25);
});

test('original questions and pronoun reverse IDs remain intact',()=>{
 assert.deepEqual(pool.slice(0,20),sam.questions);
 const pronPool=trainingQuestions(pronouns);
 assert.deepEqual(pronPool.slice(0,20),pronouns.questions);
 assert.equal(pronPool.length,28);
 assert.deepEqual(ids(pronPool.slice(20)),ids(pronouns.questions.slice(0,8)).map(id=>id+'-reverse'));
 assert.equal(pronPool[25].prompt,'Переведи на русский: ни́е');
 assert.equal(new Set(ids([...pool,...pronPool])).size,53);
});

test('ordered practice cycles through just the selected group',()=>{
 const active=samPracticeQuestions(pool,'context');
 const scheduler=practiceOrder(active);
 assert.deepEqual(Array.from({length:active.length+1},()=>scheduler.next('ordered').id),[...ids(active),active[0].id]);
});

test('random practice removes correct answers and retries mistakes before the next round',()=>{
 for(const group of ['forms','context','translation','all']){
  const active=samPracticeQuestions(pool,group,'both');
  const scheduler=practiceOrder(active);
  const mistake=scheduler.next('random');
  scheduler.answer(mistake,false);
  const answered=new Set();
  for(let i=0;i<active.length-1;i++){
   const q=scheduler.next('random');
   assert.notEqual(q,mistake);
   assert.ok(!answered.has(q));
   answered.add(q);
   scheduler.answer(q,true);
  }
  assert.equal(scheduler.next('random'),mistake);
  scheduler.answer(mistake,true);
  const nextRound=new Set();
  for(let i=0;i<active.length;i++){
   const q=scheduler.next('random');
   assert.ok(!nextRound.has(q));
   nextRound.add(q);
   scheduler.answer(q,true);
  }
  assert.equal(nextRound.size,active.length);
 }
});
