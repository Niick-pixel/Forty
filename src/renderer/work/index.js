// The Work space: job applications. Its pages, its navigation and its search.
import { renderJobs } from './jobs.js';
import { renderJob } from './job.js';
import { renderInterviews } from './interviews.js';
import { renderResults } from './results.js';
import { jobForm } from './job-form.js';

export const nav = [
  { id: 'jobs', label: 'Applications', href: '#/work/jobs' },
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
/** The New button. */
export async function add() { const id = await jobForm(); if (id) location.hash = `#/work/job/${id}`; }
