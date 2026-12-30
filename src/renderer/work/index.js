// The Work space: job applications. Its pages, its navigation and its search.
import { renderJobs } from './jobs.js';
import { renderJob } from './job.js';
import { renderInterviews } from './interviews.js';
import { renderResults } from './results.js';
import { jobForm } from './job-form.js';

export const nav = [
  { id: 'jobs', label: 'Jobs', href: '#/work/jobs' },
  { id: 'interviews', label: 'Interviews', href: '#/work/interviews' },
  { id: 'results', label: 'Reports', href: '#/work/results' },
];
export const routes = [
  [/^\/work\/jobs$/, 'jobs', renderJobs],
  [/^\/work\/job\/([a-z0-9-]+)$/, 'jobs', renderJob],
  [/^\/work\/interviews$/, 'interviews', renderInterviews],
  [/^\/work\/results$/, 'results', renderResults],
];
export const search = (q) => window.api.work.find(q);
/** The New button. A new job lands on the board, where you see it stand. */
export async function add() { await jobForm(); }

// Ctrl+V on any Work page reads what you copied, as long as you aren't typing somewhere
document.addEventListener('paste', (e) => {
  if (document.documentElement.dataset.space !== 'work' || !location.hash.startsWith('#/work') || document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, [contenteditable]')) return;
  const text = e.clipboardData?.getData('text/plain')?.trim(); if (!text || !(/^https?:\/\/\S+$/i.test(text) || text.length > 80)) return; e.preventDefault(); jobForm(null, { text }).catch(() => {});
});
