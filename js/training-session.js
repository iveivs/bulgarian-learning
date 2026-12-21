import {matchesAnswer} from './answers.js';
import {
  isReverseTranslation, practiceOrder, pronounPracticeQuestions, samDirectionSetting, samGroupSetting,
  samPracticeQuestions
} from './training.js?v=0.1.15';

// Pure training state: no DOM, no localStorage and no timers.
export function createTrainingSession({
  questions, currentQuestions = [], quiz = false, repeat = !quiz, topicId = null, preferences = {}
}) {
  const byId = new Map(currentQuestions.map(q => [q.id, q]));
  const resolved = questions.map(q => byId.get(q.id) || q);
  // Ordinary pronoun practice must contain only the eight translation pairs.
  // Keep the full bank for quizzes and previously recorded mistake review.
  const pronounTraining = repeat && !quiz && topicId === 'pronouns';
  const bank = pronounTraining ? pronounPracticeQuestions(resolved) : resolved;
  const samTraining = repeat && !quiz && topicId === 'sam';
  const canReverse = repeat && !samTraining && bank.some(isReverseTranslation);

  const settings = {
    answerMode: preferences.answerMode === 'write' ? 'write' : 'choose',
    autoCheck: !quiz && preferences.autoCheck !== false,
    practiceOrder: preferences.practiceOrder === 'ordered' ? 'ordered' : 'random',
    reverseTranslation: canReverse && preferences.reverseTranslation === true,
    samPracticeGroup: samGroupSetting(preferences.samPracticeGroup),
    samTranslationDirection: samDirectionSetting(preferences.samTranslationDirection)
  };

  let index = 0;
  let score = 0;
  let completed = 0;
  let current = null;
  let currentScheduler = null;
  let answered = false;
  const results = [];
  const originalScheduler = practiceOrder(bank);
  const modeSchedulers = new Map();

  function activePractice() {
    if (samTraining) {
      return samPracticeQuestions(bank, settings.samPracticeGroup, settings.samTranslationDirection);
    }
    if (canReverse) {
      return bank.filter(q => isReverseTranslation(q) === settings.reverseTranslation);
    }
    return bank;
  }

  function schedulerFor(active) {
    // Separate unfinished rounds for each effective set, including both
    // directions of pronoun translation.
    let key;
    if (samTraining) {
      const group = settings.samPracticeGroup;
      const direction = group === 'forms' || group === 'context' ? '' : settings.samTranslationDirection;
      key = group + ':' + direction;
    } else if (canReverse) {
      key = settings.reverseTranslation ? 'reverse' : 'original';
    } else {
      return originalScheduler;
    }
    if (!modeSchedulers.has(key)) modeSchedulers.set(key, practiceOrder(active));
    return modeSchedulers.get(key);
  }

  function isFinished() {
    return !bank.length || (!repeat && index >= bank.length);
  }

  function nextQuestion() {
    answered = false;
    if (isFinished()) {
      current = null;
      return null;
    }
    if (repeat) {
      const active = activePractice();
      currentScheduler = schedulerFor(active);
      current = currentScheduler.next(settings.practiceOrder, active);
    } else {
      current = bank[index];
    }
    return current;
  }

  function submit(answer) {
    if (!current || answered || typeof answer !== 'string' || !answer.trim()) return null;

    answered = true;
    const ok = matchesAnswer(current, answer);
    score += Number(ok);
    completed++;
    if (quiz) results.push({q: current, answer});
    if (repeat) currentScheduler.answer(current, ok);
    else index++;
    return {question: current, answer, ok};
  }

  function changeSetting(name, value) {
    if (!Object.hasOwn(settings, name)) return false;
    const group = name === 'samPracticeGroup';
    const direction = name === 'samTranslationDirection';
    if ((group || direction) && !samTraining) return false;
    if (name === 'reverseTranslation' && !canReverse) return false;
    if (name === 'answerMode' && !['choose', 'write'].includes(value)) return false;
    if (name === 'autoCheck' && (quiz || typeof value !== 'boolean')) return false;
    if (name === 'practiceOrder' && !['ordered', 'random'].includes(value)) return false;
    if (name === 'reverseTranslation' && typeof value !== 'boolean') return false;
    if (group && samGroupSetting(value) !== value) return false;
    if (direction && samDirectionSetting(value) !== value) return false;
    if (settings[name] === value) return false;
    settings[name] = value;
    return true;
  }

  return {
    quiz, repeat, pronounTraining, samTraining, canReverse,
    get settings() { return {...settings}; },
    get finished() { return isFinished(); },
    get progress() { return {score, completed, index, total: bank.length}; },
    get results() { return [...results]; },
    nextQuestion, submit, changeSetting
  };
}
