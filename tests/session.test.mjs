import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchesAnswer} from '../js/answers.js';
import {createTrainingSession} from '../js/training-session.js';
import {trainingQuestions} from '../js/training.js';

const read = name => JSON.parse(readFileSync(new URL('../data/topics/' + name + '.json', import.meta.url), 'utf8'));
const sam = read('sam');
const pronouns = read('pronouns');
const bank = trainingQuestions(sam);

test('session has no storage side effects and prevents double/empty submissions', () => {
  const preferences = {practiceOrder: 'ordered', answerMode: 'choose'};
  const session = createTrainingSession({questions: bank, topicId: 'sam', preferences});
  const first = session.nextQuestion();
  assert.equal(first.id, 'sam-0');
  assert.equal(session.submit('   '), null);
  assert.deepEqual(session.progress, {score: 0, completed: 0, index: 0, total: 25});
  assert.equal(session.submit('СЪМ.').ok, true);
  assert.equal(session.submit('съм'), null);
  assert.deepEqual(session.progress, {score: 1, completed: 1, index: 0, total: 25});
  assert.equal(session.nextQuestion().id, 'sam-1');
  assert.equal(session.submit('са').ok, false);
  assert.equal(session.progress.completed, 2);
  assert.equal(session.changeSetting('answerMode', 'write'), true);
  assert.equal(session.settings.answerMode, 'write');
  assert.equal(preferences.answerMode, 'choose');
  assert.equal(session.changeSetting('answerMode', 'bad'), false);
  assert.equal(session.changeSetting('answerMode', 'write'), false);
});

test('each sam selection preserves its independent round and score', () => {
  const session = createTrainingSession({questions: bank, topicId: 'sam', preferences: {practiceOrder: 'ordered'}});
  assert.equal(session.nextQuestion().id, 'sam-0');
  session.submit('съм');
  assert.equal(session.changeSetting('samPracticeGroup', 'context'), true);
  assert.equal(session.nextQuestion().id, 'affirm-0');
  session.submit('са');
  assert.equal(session.changeSetting('samPracticeGroup', 'forms'), true);
  assert.equal(session.nextQuestion().id, 'sam-1');
  assert.equal(session.changeSetting('samPracticeGroup', 'translation'), true);
  assert.equal(session.changeSetting('samTranslationDirection', 'bg-ru'), true);
  assert.equal(session.nextQuestion().id, 'tr-0-reverse');
  assert.deepEqual(session.progress, {score: 1, completed: 2, index: 0, total: 25});
});

test('quiz uses original questions, keeps result details, and finishes at 20', () => {
  const session = createTrainingSession({
    questions: sam.questions, quiz: true, repeat: false, topicId: 'sam',
    preferences: {samPracticeGroup: 'translation', samTranslationDirection: 'both'}
  });
  assert.equal(session.samTraining, false);
  assert.equal(session.canReverse, false);
  assert.equal(session.changeSetting('samPracticeGroup', 'forms'), false);
  for (const q of sam.questions) {
    assert.equal(session.nextQuestion().id, q.id);
    assert.equal(session.submit(q.answers[0]).ok, true);
  }
  assert.equal(session.finished, true);
  assert.equal(session.nextQuestion(), null);
  assert.equal(session.submit('x'), null);
  assert.deepEqual(session.progress, {score: 20, completed: 20, index: 20, total: 20});
  assert.equal(session.results.length, 20);
});

test('reverse errors are reviewable even if normal practice reverse is disabled', () => {
  const reverse = trainingQuestions(pronouns).at(-1);
  const old = {...reverse, prompt: 'Old prompt'};
  const session = createTrainingSession({questions: [old], currentQuestions: [reverse], repeat: false});
  assert.equal(session.canReverse, false);
  assert.deepEqual(session.nextQuestion(), reverse);
  assert.equal(session.submit(reverse.answers[0]).ok, true);
  assert.equal(session.finished, true);
});

test('existing answer evaluation policy remains unchanged', () => {
  const question = {answers: ['Аз съм музикант', 'Музикант съм']};
  assert.ok(matchesAnswer(question, '  АЗ   СЪМ музикант. '));
  assert.ok(matchesAnswer(question, 'Музикант съм'));
  assert.equal(matchesAnswer(question, 'Аз съм музика́нт'), false);
  assert.equal(matchesAnswer(question, 'Аз си музикант'), false);
});

test('pronoun switch immediately uses only the chosen direction and keeps independent ordered rounds', () => {
  const pool = trainingQuestions(pronouns);
  const session = createTrainingSession({
    questions: pool, topicId: 'pronouns', preferences: {practiceOrder: 'ordered'}
  });
  assert.equal(session.nextQuestion().id, pronouns.questions[0].id);
  assert.equal(session.changeSetting('reverseTranslation', true), true);
  assert.ok(session.nextQuestion().id.endsWith('-reverse'));
  for (let i = 0; i < 10; i++) {
    assert.ok(session.nextQuestion().id.endsWith('-reverse'));
  }
  assert.equal(session.changeSetting('reverseTranslation', false), true);
  assert.equal(session.nextQuestion().id, pronouns.questions[1].id);
  assert.equal(session.progress.completed, 0);
});

test('pronoun reverse random round covers its eight variants without forward questions', () => {
  const pool = trainingQuestions(pronouns);
  const session = createTrainingSession({
    questions: pool, topicId: 'pronouns', preferences: {reverseTranslation: true, practiceOrder: 'random'}
  });
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    const question = session.nextQuestion();
    assert.ok(question.id.endsWith('-reverse'));
    assert.ok(!seen.has(question.id));
    seen.add(question.id);
    assert.ok(session.submit(question.answers[0]).ok);
  }
  assert.equal(seen.size, 8);
  assert.equal(session.changeSetting('reverseTranslation', false), true);
  assert.ok(!session.nextQuestion().id.endsWith('-reverse'));
});

test('pronoun practice never includes contextual descriptions or sentence gaps, in either direction', () => {
  const pool = trainingQuestions(pronouns);
  const direct = pronouns.questions.filter(q => q.id.startsWith('pron-translate-'));
  assert.equal(direct.length, 8);
  for (const reverseTranslation of [false, true]) {
    const expected = new Set(direct.map(q => q.id + (reverseTranslation ? '-reverse' : '')));
    for (const practiceOrder of ['ordered', 'random']) {
      const session = createTrainingSession({
        questions: pool, topicId: 'pronouns', preferences: {reverseTranslation, practiceOrder}
      });
      // Cover two full rounds: no omitted or duplicated cards within each round.
      for (let round = 0; round < 2; round++) {
        const seen = new Set();
        for (let n = 0; n < 8; n++) {
          const question = session.nextQuestion();
          assert.ok(expected.has(question.id), 'unexpected prompt: ' + question.prompt);
          assert.ok(!seen.has(question.id));
          assert.ok(question.prompt.startsWith(reverseTranslation ? 'Переведи на русский: ' : 'Переведи: '));
          assert.equal(question.options.length, 8);
          seen.add(question.id);
          assert.equal(session.submit(question.answers[0]).ok, true);
        }
        assert.deepEqual(seen, expected);
      }
    }
  }
});

test('pronoun quiz and previously recorded mistakes remain compatible', () => {
  const session = createTrainingSession({questions: pronouns.questions, quiz: true, repeat: false, topicId: 'pronouns'});
  for (const question of pronouns.questions) {
    assert.equal(session.nextQuestion().id, question.id);
    assert.ok(session.submit(question.answers[0]).ok);
  }
  assert.equal(session.finished, true);
  assert.equal(session.progress.completed, 20);
  const oldMistake = pronouns.questions.find(q => q.id === 'pron-context-2');
  const review = createTrainingSession({questions: [oldMistake], repeat: false});
  assert.equal(review.nextQuestion().id, oldMistake.id);
});


test('auto-check preference is backward compatible, boolean, restored and disabled for quizzes', () => {
  for (const [preferences, expected] of [[{}, true], [{autoCheck:true}, true], [{autoCheck:false}, false], [{autoCheck:'false'}, true]]) {
    const session = createTrainingSession({questions: bank, topicId: 'sam', preferences});
    assert.equal(session.settings.autoCheck, expected);
    assert.equal(session.changeSetting('autoCheck', 'true'), false);
    assert.equal(session.changeSetting('autoCheck', !expected), true);
    assert.equal(session.settings.autoCheck, !expected);
    assert.equal(session.progress.completed, 0);
    assert.equal(session.changeSetting('answerMode', 'write'), true);
    assert.equal(session.settings.autoCheck, !expected);
  }
  const quiz = createTrainingSession({questions:sam.questions, quiz:true, preferences:{autoCheck:true}});
  assert.equal(quiz.settings.autoCheck,false);
  assert.equal(quiz.changeSetting('autoCheck',true),false);
  assert.equal(quiz.progress.completed,0);
});
