// The pelvic floor guide in a window of its own.
import { mount } from './stand/guide.js';

mount(document.getElementById('guide'));
window.rest.onTheme((name) => { document.documentElement.dataset.theme = name; });
document.documentElement.tabIndex = 0; // the arrow keys scroll it, also before anything has been clicked
