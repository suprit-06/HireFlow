'use client';

import { useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { download } from '../lib/api';

export default function ContactForm({email}: {email?: string}) {
  const [status, setStatus] = useState('');

  function prepare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) || '').trim();
    if (!value('name') || !value('message')) {
      setStatus('Enter your name and a message.');
      return;
    }
    const body = [value('message'), '', value('name'), value('email')].join('\n');
    if (email) {
      window.location.href = 'mailto:' + email + '?subject=HireFlow%20feedback&body=' + encodeURIComponent(body);
      setStatus('Review and send the draft in your email app. If it did not open, use the address on this page.');
    } else {
      download('hireflow-feedback.txt', body);
      setStatus('Draft prepared for download. Nothing was sent.');
    }
  }
  return <form className="contact-form" onSubmit={prepare} onChange={() => setStatus('')}>
    <label>Name<input name="name" autoComplete="name" maxLength={100} required/></label>
    <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required/></label>
    <label>Message<textarea name="message" rows={6} maxLength={1500} required/></label>
    <p>{email ? 'You’ll review the message in your email app before sending.' : 'No contact inbox is connected. Save a draft to share later.'}</p>
    <button className="cta">{email ? <>Open email draft <ArrowUpRight size={17}/></> : <>Download draft <Download size={17}/></>}</button>
    <p role="status">{status}</p>
  </form>;
}
