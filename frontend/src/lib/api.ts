import type { Draft, Screening } from '../types';

import { sessionFetch, type GetToken } from './sessionApi';

export function review(getToken: GetToken, file: File, job: string): Promise<Screening>;
export function review(getToken: GetToken, file: File, job: string, revision: string): Promise<Draft>;
export async function review(getToken: GetToken, file: File, job: string, revision?: string) {
  const form = new FormData();
  form.append('file', file);
  form.append('jd_text', job.trim());
  if (revision !== undefined) form.append('revised_resume', revision);
  const route = revision === undefined ? '/resume/analyze' : '/resume/tailor';
  const response = await sessionFetch(getToken, route, { method: 'POST', body: form });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'Could not finish the review. Please retry.');
  }
  return data;
}

export async function exportFile(getToken: GetToken, name: string, text: string, format: string) {
  const response = await sessionFetch(getToken, '/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, format }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'Could not export this document. Please retry.');
  }
  saveBlob(name + '.' + format, await response.blob());
}

export function download(name: string, body: string) {
  saveBlob(name, new Blob([body], { type: 'text/plain;charset=utf-8' }));
}

function saveBlob(name: string, blob: Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
