import { sessionFetch, type GetToken } from './sessionApi';

export type Turn = { speaker: 'candidate' | 'interviewer'; message: string; created_at: string };
export type Review = {
  relevance: number; evidence: number; clarity: number;
  feedback: string; strengths: string[]; improvements: string[];
};
export type Interview = {
  id: string; status: 'active' | 'completed'; question_number: number;
  transcript: Turn[]; average_score?: number; review?: Review;
};
export type Access = { id: string };

async function request(getToken: GetToken, path: string, body?: object): Promise<Interview> {
  const response = await sessionFetch(getToken, '/interview' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : 'Could not process this turn. Please try again.');
  }
  return data;
}

export function startInterview(getToken: GetToken, name: string, jd_text: string) {
  return request(getToken, '/start', { name, jd_text });
}
export function answerQuestion(getToken: GetToken, access: Access, question_number: number, answer: string) {
  return request(getToken, '/' + access.id + '/respond', { question_number, answer });
}
export async function resumeInterview(getToken: GetToken, access: Access) {
  const session = await request(getToken, '/' + access.id + '/transcript');
  return session.status === 'completed'
    ? request(getToken, '/' + access.id + '/summary') : session;
}
