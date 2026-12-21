import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createReferenceCatalog} from '../js/reference.js';
import {createVerbMatrix} from '../js/verb-matrices.js';
import {allTopicQuestions, trainingQuestions} from '../js/training.js';
import {loadCourse} from '../js/data.js';

const raw = path => readFileSync(new URL('../' + path.replace(/^\.\//,''), import.meta.url));
const read = path => JSON.parse(raw(path));
const catalog = read('data/catalog.json');
const topics = catalog.topics.map(read);
const lesson = topics.find(q=>q.id==='lesson-02');
const definition = read(catalog.verbMatrices[0]);
const matrix = createVerbMatrix(definition, definition.banks.map(b=>read(b.path)), read(definition.focusContrastFile));
const cards = read(catalog.reference.cards), links = read(catalog.reference.links);
const model = createReferenceCatalog(cards, links, {topics, matrices:[matrix]});
const questionIds = qs => qs.map(q=>q.id).sort();
const all = [...topics.flatMap(allTopicQuestions), ...matrix.questions];

test('approved cards have stable unique IDs, valid tables, sources and no lesson containers',()=>{
  assert.equal(cards.status,'approved');assert.equal(links.status,'approved');
  assert.equal(cards.cards.length,9);
  assert.equal(new Set(cards.cards.map(c=>c.id)).size,9);
  assert.equal(new Set(cards.cards.map(c=>c.title)).size,9);
  assert.deepEqual(cards.cards.filter(c=>c.scope==='lesson').map(c=>c.id),links.session.referenceIds);
  assert.deepEqual(cards.cards.filter(c=>c.scope==='approved-pilot').map(c=>c.id),['sam-future','sam-past-imperfect','question-focus']);
  for(const card of cards.cards){
    assert.ok(!/^Урок\s+\d/.test(card.title));
    assert.ok(card.rule);
    assert.equal(model.getCard(card.id),card);
    assert.ok(card.table.rows.every(row=>row.length===card.table.headers.length));
    for(const id of [...(card.relatedIds||[]),...(card.parentId?[card.parentId]:[])])assert.ok(model.getCard(id));
    for(const source of card.sources)assert.ok(model.getSource(source.id));
  }
  for(const source of cards.sources){
    const bytes=raw(source.path);
    const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    assert.equal(sha,source.blobSha,source.path);
  }
  assert.deepEqual(model.cardsFor(['sam','sam','unknown','pronouns']).map(c=>c.id),['sam','pronouns']);
  assert.equal(model.getCard('lesson-02'),null);
});

test('the full lesson, original homework, banks and vocabulary resolve from approved IDs',()=>{
  const session=model.getEntry('sessions',catalog.sessions[0].id);
  const hw=model.getEntry('homework',catalog.homework[0].id);
  assert.equal(session.topicId,lesson.id);
  for(const key of ['id','topicId','title','text'])assert.equal(session[key],catalog.sessions[0][key]);
  for(const key of ['id','topicId','title','text','status'])assert.equal(hw[key],catalog.homework[0][key]);
  assert.deepEqual(session.note.theory,lesson.theory);
  assert.equal(session.note.theory.length,8);
  assert.deepEqual(read(session.note.formsSource.path)[session.note.formsSource.field],lesson.forms);
  assert.equal(read(session.vocabularySource.path)[session.vocabularySource.field].length,58);
  assert.equal(session.homeworkId,hw.id);assert.equal(hw.sessionId,session.id);
  assert.deepEqual(hw.referenceIds,session.referenceIds);
  assert.equal(hw.kind,'assigned-original');
  const p=links.banks.find(b=>b.id===session.practiceBankIds[0]);
  const q=links.banks.find(b=>b.id===session.quizBankIds[0]);
  assert.equal(lesson.practiceQuestions.length,214);assert.equal(lesson.questions.length,20);
  assert.equal(p.track,'lesson');assert.equal(q.track,'lesson');
  assert.deepEqual(p.groups.flatMap(g=>g.questionIds).sort(),questionIds(lesson.practiceQuestions));
  assert.deepEqual(q.questionIds.toSorted(),questionIds(lesson.questions));
  assert.deepEqual(Object.keys(links.lessonQuestionRefs).sort(),questionIds([...lesson.practiceQuestions,...lesson.questions]));
  assert.equal(p.groups.length,7);
  for(const group of p.groups){
    const real=lesson.practiceQuestions.filter(q=>q.group===group.id);
    assert.deepEqual(group.questionIds.toSorted(),questionIds(real));
    assert.equal(group.count,real.length);
    for(const question of real)if(group.resolution==='uniform')assert.equal(model.forQuestion(question)?.card.id??null,group.referenceId);
  }
  assert.equal(model.getEntry('sessions','unknown'),null);
  assert.equal(model.getEntry('homework',session.id),null);
});

test('all 791 current questions resolve by exact ID or matrix position, with explicit null and no collisions',()=>{
  assert.equal(all.length,791);assert.equal(new Set(all.map(q=>q.id)).size,791);
  assert.equal(all.filter(q=>model.forQuestion(q)).length,689);
  assert.equal(all.filter(q=>!model.forQuestion(q)).length,102);
  for(const bank of links.banks.filter(b=>b.kind==='legacy-practice-and-quiz')){
    const topic=topics.find(t=>t.id===bank.topicId);
    assert.equal(bank.track,null);
    assert.deepEqual([...bank.questionIds,...bank.derivedReverseIds].sort(),questionIds(trainingQuestions(topic)));
    assert.deepEqual(bank.quizQuestionIds.toSorted(),questionIds(topic.questions));
    for(const id of [...bank.questionIds,...bank.derivedReverseIds])assert.equal(model.forQuestion(id).card.id,bank.referenceId);
  }
  for(const q of [...lesson.practiceQuestions,...lesson.questions]){
    const id=links.lessonQuestionRefs[q.id];
    assert.equal(model.forQuestion(q)?.card.id??null,id);
  }
  assert.equal(model.forQuestion('l02-name-019').card.id,'polite-address');
  assert.equal(model.forQuestion('l02-question-013').card.id,'kazvam-se');
  assert.equal(model.forQuestion('l02-vocabulary-001'),null);
  assert.equal(model.forQuestion('l02-dialogue-001'),null);
  assert.equal(model.forQuestion('l02-reading-001'),null);
  assert.equal(model.forQuestion('l02-name-999'),null);
  assert.equal(model.forQuestion({id:'unknown',group:'sam'}),null);
  for(const spec of links.matrix.banks){
    const bank=matrix.byCell.get(spec.cellId);
    assert.equal(bank.questions.length,spec.count);
    assert.deepEqual([...new Set(bank.questions.map(q=>q.formId))].sort(),spec.formIds.toSorted());
    for(const q of bank.questions){
      const ref=model.forQuestion(q);
      assert.equal(ref.card.id,spec.referenceId);
      assert.equal(ref.sectionId,spec.sectionId??null);
      assert.equal(model.forQuestion(q.id).card.id,spec.referenceId);
      assert.equal(model.forQuestion({...q,formId:'unknown'}),null);
      assert.equal(model.forQuestion({...q,id:'unknown'}),null);
    }
  }
  assert.deepEqual(links.matrix.focusBank.questionIds.toSorted(),questionIds(matrix.focusQuestions));
  for(const q of matrix.focusQuestions)assert.equal(model.forQuestion(q).card.id,'question-focus');
});

test('ambiguous and malformed links are rejected; an unavailable matrix never removes legacy references',()=>{
  const noMatrix=createReferenceCatalog(cards,links,{topics});
  assert.equal(noMatrix.forQuestion('sam-0').card.id,'sam');
  assert.equal(noMatrix.forQuestion(matrix.questions[0]),null);
  const duplicate=structuredClone(links);
  duplicate.banks[0].questionIds.push(duplicate.banks[0].questionIds[0]);
  assert.throws(()=>createReferenceCatalog(cards,duplicate,{topics,matrices:[matrix]}));
  const unknown=structuredClone(links);
  unknown.lessonQuestionRefs['l02-sam-001']='missing';
  assert.throws(()=>createReferenceCatalog(cards,unknown,{topics,matrices:[matrix]}));
  const draft={...cards,status:'proposal-awaiting-approval'};
  assert.throws(()=>createReferenceCatalog(draft,links,{topics,matrices:[matrix]}));
});

test('reference fetch failure does not break old course, matrix, training or quizzes',async()=>{
  const previous=globalThis.fetch;
  try{
    globalThis.fetch=async path=>({ok:!path.endsWith('cards.json'),status:404,json:async()=>read(path)});
    const course=await loadCourse();
    assert.equal(course.reference,null);assert.ok(course.referenceFailure);
    assert.equal(course.topics.length,3);assert.equal(course.matrices.length,1);
    assert.equal(course.topics.flatMap(allTopicQuestions).length,287);
    assert.ok(course.topics.every(t=>t.questions.length===20));
    globalThis.fetch=async path=>({ok:!path.includes('future-question.json'),status:404,json:async()=>read(path)});
    const partial=await loadCourse();
    assert.equal(partial.matrices.length,0);assert.ok(partial.reference);
    assert.equal(partial.reference.forQuestion('sam-0').card.id,'sam');
    globalThis.fetch=async path=>({ok:true,json:async()=>read(path)});
    const good=await loadCourse();
    assert.equal(good.referenceFailure,null);assert.equal(good.reference.cards.length,9);
  }finally{globalThis.fetch=previous}
});
