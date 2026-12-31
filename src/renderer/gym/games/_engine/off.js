// What stands in the middle when a game can't begin, such as a picture quiz that has never been online.
import { h } from '../../../ui/dom.js';
import { icon } from '../../../ui/icons.js';

export const cantStart = (err) => h('div', { class: 'qz-off', role: 'alert' }, icon('image'), h('p', {}, err.message));
