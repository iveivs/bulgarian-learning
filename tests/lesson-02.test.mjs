import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allTopicQuestions, groupedPracticeQuestions, groupDirections, quizQuestions, trainingQuestions} from '../js/training.js';
import {createTrainingSession} from '../js/training-session.js';
import {matchesAnswer} from '../js/answers.js';

const read = name => JSON.parse(readFileSync(new URL('../data/topics/' + name + '.json', import.meta.url), 'utf8'));
const lesson = read('lesson-02'), sam = read('sam'), pronouns = read('pronouns');
const bank = trainingQuestions(lesson);
const sizes = {sam:32,name:22,vocabulary:64,gender:24,question:40,dialogue:8,reading:24};
const begin = preferences => createTrainingSession({questions:bank, topicId:lesson.id, practiceGroups:lesson.practiceGroups, preferences});
const idSet = questions => new Set(questions.map(q => q.id));

test('approved lesson isolates all 214 practice IDs and 20 quiz IDs from both legacy topics', () => {
  assert.equal(lesson.words.length,58);
  assert.deepEqual(bank,lesson.practiceQuestions);
  assert.equal(bank.length,214);
  assert.equal(lesson.questions.length,20);
  assert.equal(allTopicQuestions(lesson).length,234);
  const combined = [sam,pronouns,lesson].flatMap(allTopicQuestions);
  assert.equal(idSet(combined).size,combined.length);
  for(const topic of [sam,pronouns,lesson]){
    assert.equal(topic.questions.length,20);
    assert.deepEqual(idSet(quizQuestions(topic)),idSet(topic.questions));
  }
  assert.equal(allTopicQuestions(sam).length,25);
  assert.equal(allTopicQuestions(pronouns).length,28);
  assert.ok(bank.every(q=>!idSet(lesson.questions).has(q.id)));
  for(const q of allTopicQuestions(lesson)){
    assert.equal(q.options.filter(o=>matchesAnswer(q,o)).length,1,q.id);
    if(q.type==='sequence'){
      assert.equal(q.items.length,q.correctOrder.length);
      assert.deepEqual(new Set(q.items.map(i=>i.id)),new Set(q.correctOrder));
      assert.ok(matchesAnswer(q,q.correctOrder.join('-')));
    }
    if(q.type==='reading')assert.ok(q.passage&&q.statement&&q.prompt.includes(q.passage)&&q.prompt.includes(q.statement));
  }
});

test('each approved practice group and both vocabulary directions contain exactly their intended questions',()=>{
  const session=begin({practiceOrder:'ordered'});
  assert.equal(session.settings.practiceGroup,'all');
  assert.equal(session.settings.practiceDirection,'both');
  assert.equal(groupedPracticeQuestions(bank,'all','bg-ru').length,214);
  for(const [group,count] of Object.entries(sizes)){
    assert.equal(session.changeSetting('practiceGroup',group),true);
    const pool=groupedPracticeQuestions(bank,group,'both');
    assert.equal(pool.length,count);
    assert.deepEqual(Array.from({length:count},()=>session.nextQuestion().id),pool.map(q=>q.id));
    if(group==='vocabulary'){
      assert.deepEqual(new Set(groupDirections(bank,group)),new Set(['ru-bg','bg-ru']));
      for(const direction of ['ru-bg','bg-ru']){
        assert.equal(session.changeSetting('practiceDirection',direction),true);
        const expected=pool.filter(q=>q.direction===direction);
        assert.equal(expected.length,32);
        assert.deepEqual(Array.from({length:32},()=>session.nextQuestion().id),expected.map(q=>q.id));
      }
    }else{
      assert.equal(session.groupDirections.length,0);
      assert.equal(session.changeSetting('practiceDirection','ru-bg'),false);
    }
  }
  assert.equal(session.progress.completed,0);
  assert.equal(session.changeSetting('practiceGroup','all'),true);
  assert.equal(session.nextQuestion().id,bank[0].id);
});

test('random grouped practice retains mistakes and excludes correct submissions across a direction switch',()=>{
  const s=begin({'practiceGroup:lesson-02':'vocabulary','practiceDirection:lesson-02':'ru-bg',practiceOrder:'random'});
  const wrong=s.nextQuestion();s.submit('wrong');
  const correct=s.nextQuestion();assert.ok(s.submit(correct.answers[0]).ok);
  s.changeSetting('practiceDirection','bg-ru');assert.equal(s.nextQuestion().direction,'bg-ru');
  s.changeSetting('practiceDirection','ru-bg');
  const seen=new Set([correct.id]);
  let retried=false;
  for(let i=0;i<31;i++){
    const q=s.nextQuestion();
    assert.equal(q.direction,'ru-bg');assert.ok(!seen.has(q.id));seen.add(q.id);
    if(q.id===wrong.id)retried=true;
    assert.ok(s.submit(q.answers[0]).ok);
  }
  assert.equal(seen.size,32);assert.ok(retried);
  assert.equal(s.preferenceKey('practiceGroup'),'practiceGroup:lesson-02');
});

test('all lesson practice and quiz answers are accepted without changing the existing evaluator',()=>{
  const s=begin({practiceOrder:'ordered'});
  for(const q of bank){
    assert.equal(s.nextQuestion().id,q.id);
    assert.equal(s.submit(q.answers[0]).ok,true);
    assert.equal(s.submit(q.answers[0]),null);
  }
  assert.equal(s.progress.score,214);
  const quiz=createTrainingSession({questions:quizQuestions(lesson),topicId:lesson.id,practiceGroups:lesson.practiceGroups,quiz:true,
    preferences:{'practiceGroup:lesson-02':'reading',autoCheck:true}});
  assert.equal(quiz.groups.length,0);
  assert.equal(quiz.settings.autoCheck,false);
  const seen=new Set();
  for(let i=0;i<20;i++){const q=quiz.nextQuestion();seen.add(q.id);assert.ok(quiz.submit(q.answers[0]).ok);}
  assert.deepEqual(seen,idSet(lesson.questions));assert.equal(quiz.progress.score,20);assert.ok(quiz.finished);
});
