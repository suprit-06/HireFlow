// Configuration check only. This script cannot deploy or modify a service.
import {existsSync, readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';

const env = Object.assign({}, ...['frontend/.env.local','backend/.env']
  .filter(existsSync).map(path => parseEnv(readFileSync(path,'utf8'))), process.env);
const blocked = [];
function publicOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value &&
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch { return false; }
}
if (!env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_live_') ||
    !env.CLERK_SECRET_KEY?.startsWith('sk_live_')) blocked.push('Clerk production instance keys are missing.');
if (!publicOrigin(env.HIREFLOW_ORIGIN)) blocked.push('HIREFLOW_ORIGIN needs the deployed HTTPS site origin.');
if (!publicOrigin(env.NEXT_PUBLIC_API_URL)) blocked.push('NEXT_PUBLIC_API_URL still targets a local or invalid origin.');
if (!env.GEMINI_API_KEY?.trim()) blocked.push('The server Gemini API key is missing.');
if (Boolean(env.SUPABASE_URL) !== Boolean(env.SUPABASE_KEY)) blocked.push('Optional Supabase settings are incomplete.');

const origins = (env.CORS_ORIGINS || '').split(',').map(value => value.trim());
if (!origins.every(publicOrigin) || !origins.includes(env.HIREFLOW_ORIGIN)) {
  blocked.push('CORS_ORIGINS must list trusted HTTPS sites including HIREFLOW_ORIGIN.');
}
const hosts = (env.API_ALLOWED_HOSTS || '').split(',').map(value => value.trim());
if (hosts.some(host => !/^[a-z0-9.-]+$/.test(host) || ['localhost','127.0.0.1'].includes(host)) ||
    (publicOrigin(env.NEXT_PUBLIC_API_URL) && !hosts.includes(new URL(env.NEXT_PUBLIC_API_URL).hostname))) {
  blocked.push('API_ALLOWED_HOSTS must include the deployed API hostname without scheme or port.');
}
const key = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
const clerkHost = Buffer.from(key.replace(/^pk_live_/, ''), 'base64').toString().replace(/\$$/, '');
if (!publicOrigin(env.CLERK_ISSUER) || env.CLERK_ISSUER !== 'https://' + clerkHost) {
  blocked.push('CLERK_ISSUER must match the production Clerk Frontend API origin.');
}
for (const item of blocked) console.error('BLOCKED:',item);
if (blocked.length) process.exitCode=1;
else console.log('Basic configuration checks passed. Verify deployed services and run the security checklist before launch.');
