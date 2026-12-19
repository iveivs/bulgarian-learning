import {loadCourse} from './data.js';
import {renderPage, routes} from './screens/content.js';
import {renderNavigation, renderReleaseFooter} from './ui/app-shell.js';
import {renderTraining} from './screens/training.js';
import {record, recordQuiz, setPreference, state, toggleKnown} from './storage.js';
import {createTrainingSession} from './training-session.js';
import {trainingQuestions} from './training.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const brand = document.querySelector('.brand');
const footer = document.querySelector('#release-footer');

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

    function currentRoute() {
      return location.hash.slice(1) || 'home';
    }

    // Clicking the current hash does not emit hashchange. Render it directly
    // so the active training can always be left via its originating section.
    function navigate(route, event) {
      if (event.defaultPrevented || (event.button !== undefined && event.button !== 0) ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (route === currentRoute()) {
        event.preventDefault();
        render();
      }
      // Other links use normal hash navigation and its browser history.
    }

    function render() {
      const route = currentRoute();
      app.replaceChildren();
      renderNavigation(nav, routes, route, navigate);
      renderPage(app, route, {
        catalog, topics, currentQuestions, progress: state,
        onStart: start, onToggleKnown: toggleKnown
      });
    }

    renderReleaseFooter(footer, catalog.release);
    brand.onclick = event => navigate('home', event);
    render();
    window.addEventListener('hashchange', render);
  } catch (error) {
    app.textContent = 'Не удалось загрузить материалы: ' + error.message;
  }
}

init();
