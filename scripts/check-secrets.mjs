// Run from the repository root. Never print a matching value or source line.
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {parseEnv} from 'node:util';

const config = Object.assign({}, ...['frontend/.env.local','backend/.env']
  .filter(existsSync).map(path => parseEnv(readFileSync(path,'utf8'))), process.env);
const privateValues = ['CLERK_SECRET_KEY','SUPABASE_KEY','GEMINI_API_KEY']
  .map(key => config[key]).filter(value => value?.length >= 12);
const privatePattern = /(?:sk_(?:live|test)_|sb_secret_|sbp_|ghp_|github_pat_|AIza)[\w-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
const skipDirs = new Set(['.git','.clerk','node_modules','venv','.venv','.next','__pycache__','.pytest_cache']);
const findings = new Set();
let count = 0;
function scan(dir) {
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path = join(dir,entry.name);
    if (entry.isDirectory() && !skipDirs.has(entry.name)) scan(path);
    if (!entry.isFile() || /^\.env($|\.)/.test(entry.name) ||
        !/\.(?:[mc]?[jt]sx?|py|sql|html|json|map|md|css|yaml|yml|toml|txt|sh|ps1|rsc|xml)$/i.test(entry.name)) continue;
    const content = readFileSync(path,'utf8');
    count++;
    if (privateValues.some(secret => content.includes(secret)) || privatePattern.test(content)) findings.add(path);
  }
}
scan('.');
if (!existsSync('frontend/.next/static')) throw new Error('Build the frontend before checking public assets.');
scan('frontend/.next/static');
for (const key of Object.keys(config)) {
  if (/^NEXT_PUBLIC_.*(?:SECRET|PRIVATE_KEY|SERVICE_ROLE|PASSWORD|ACCESS_TOKEN|GEMINI_API_KEY)/i.test(key)) findings.add(key);
}
console.log('Checked source and static assets:',count,'files.');
if (findings.size) {
  console.error('Review possible private data in:',[...findings].join(', '));
  process.exitCode=1;
} else console.log('No configured private keys or recognized secret patterns found.');
