import {loadCourse} from './data.js?v=0.1.23';
import {renderPage, routes} from './screens/content.js?v=0.1.25';
import {renderNavigation, renderReleaseFooter} from './ui/app-shell.js';
import {renderTraining} from './screens/training.js?v=0.1.24';
import {progressReadAvailable, record, recordQuiz, setPreference, state, toggleKnown} from './storage.js?v=0.1.25';
import {createTrainingSession} from './training-session.js?v=0.1.22';
import {allTopicQuestions} from './training.js?v=0.1.21';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const brand = document.querySelector('.brand');
const footer = document.querySelector('#release-footer');

async function init() {
  try {
    const {catalog, topics, matrices, matrixFailures, reference, referenceFailure} = await loadCourse();
    const currentQuestions = [...topics.flatMap(allTopicQuestions), ...matrices.flatMap(matrix => matrix.questions)];

    function start(config) {
      const session = createTrainingSession({...config, currentQuestions, preferences: state});
      renderTraining(app, session, {
        title: config.title || topics.find(topic => topic.id === config.topicId)?.title || 'Работа над ошибками',
        reference,
        onReturn: render,
        onRecord: record,
        onPreference: setPreference,
        onQuizCompleted: recordQuiz
      });
    }

    function currentRoute() {
      return location.hash.slice(1) || 'home';
    }

    let renderedRoute = null;

    // Handle every ordinary navigation click synchronously, including clicks on
    // the current section. Hash changes from back/forward still work normally.
    function navigate(route, event) {
      if (event.defaultPrevented || (event.button !== undefined && event.button !== 0) ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== '#' + route) location.hash = '#' + route;
      render();
    }

    function render() {
      const route = currentRoute();
      renderedRoute = route;
      app.replaceChildren();
      renderNavigation(nav, routes, route.split('/')[0], navigate);
      renderPage(app, route, {
        catalog, topics, matrices, matrixFailures, reference, referenceFailure, currentQuestions, progress: state, progressReadAvailable,
        onStart: start, onToggleKnown: toggleKnown
      });
    }

    renderReleaseFooter(footer, catalog.release);
    brand.onclick = event => navigate('home', event);
    render();
    window.addEventListener('hashchange', () => {
      if (currentRoute() !== renderedRoute) render();
    });
  } catch (error) {
    app.textContent = 'Не удалось загрузить материалы: ' + error.message;
  }
}

init();
