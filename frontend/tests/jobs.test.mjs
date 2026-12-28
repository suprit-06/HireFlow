import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importJobs, listingUrl } from '../src/lib/jobs.ts';

const row = {company:'Example', role:'Developer', location:'Remote', status:'open',
  checked:new Date().toISOString().slice(0,10), url:'https://www.linkedin.com/jobs/view/123/',
  description:'Build APIs', reasons:['API experience'], resume:'Built APIs'};

test('ten different roles retain their own resume', () => {
  const rows = Array.from({length:10}, (_,i) => ({
    ...row, url:'https://www.linkedin.com/jobs/view/role-' + (100+i), resume:'Draft ' + i
  }));
  const jobs = importJobs(JSON.stringify(rows));
  assert.equal(jobs.length, 10);
  assert.equal(jobs[9].draft.resume, 'Draft 9');
  assert.throws(() => importJobs(JSON.stringify([...rows,row])));
});

test('blocked or stale listings require a fresh description', () => {
  for (const change of [{status:'inaccessible'}, {checked:'2000-01-01'}]) {
    const [job] = importJobs(JSON.stringify([{...row,...change}]));
    assert.equal(job.description, '');
    assert.equal(job.draft, undefined);
    assert.equal(job.checked, '');
  }
});

test('only distinct LinkedIn job links can be imported', () => {
  assert.throws(() => listingUrl('https://linkedin.com.invalid/jobs/view/123'));
  assert.throws(() => listingUrl('javascript:alert(1)'));
  assert.throws(() => importJobs(JSON.stringify([row, {...row, url:'https://in.linkedin.com/jobs/view/role-123?tracking=abc'}])));
  assert.throws(() => importJobs(JSON.stringify([{...row, status:'closed'}])));
});
