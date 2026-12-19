import {loadCourse} from './data.js';
import {renderNavigation, renderPage} from './screens/content.js';
import {renderTraining} from './screens/training.js';
import {record, recordQuiz, setPreference, state, toggleKnown} from './storage.js';
import {createTrainingSession} from './training-session.js';
import {trainingQuestions} from './training.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');

async function init() {
  try {
    const {catalog, topics} = await loadCourse();
    const currentQuestions = topics.flatMap(trainingQuestions);

    function start(config) {
      const session = createTrainingSession({...config, currentQuestions, preferences: state});
      renderTraining(app, session, {
        onReturn: render,
        onRecord: record,
        onPreference: setPreference,
        onQuizCompleted: recordQuiz
      });
    }

    function render() {
      const route = location.hash.slice(1) || 'home';
      app.replaceChildren();
      renderNavigation(nav, route);
      renderPage(app, route, {
        catalog, topics, currentQuestions, progress: state,
        onStart: start, onToggleKnown: toggleKnown
      });
    }

    render();
    window.addEventListener('hashchange', render);
  } catch (error) {
    app.textContent = 'Не удалось загрузить материалы: ' + error.message;
  }
}

init();
