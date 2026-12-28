import Link from 'next/link';
import { Mail, ShieldCheck } from 'lucide-react';
import ContactForm from '../../components/ContactForm';

export const metadata = {title:'Contact'};

export default function Contact() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return <main className="wrap section contact-layout">
    <div className="detail-copy">
      <span className="eyebrow">Contact</span>
      <h1>Talk to us about <span className="warm-text">HireFlow.</span></h1>
      <p>Describe what you were trying to do and what happened. Leave out your resume, API keys and private job details.</p>
      {email && <a href={'mailto:' + email} className="text-link"><Mail size={18}/>{email}</a>}
      <Link className="text-link" href="/about#privacy"><ShieldCheck size={18}/>Privacy and data use</Link>
    </div>
    <ContactForm email={email}/>
  </main>;
}
