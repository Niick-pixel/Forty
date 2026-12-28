// Your year's goals and your projects are one page with two sides.
import { segmented } from '../ui/kit.js';

export const goalTabs = (now) => segmented({ label: 'Goals or projects', options: [['year', 'Goals'], ['projects', 'Projects']], value: now, onChange: (v) => { if (v !== now) location.hash = `#/life/${v}`; } });
