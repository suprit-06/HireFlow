'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useUser } from '@clerk/nextjs';
import { AccountAvatar, displayName } from './AccountAvatar';

const routes = [['/', 'Home'], ['/features', 'Features'], ['/interview', 'Interview'], ['/#how-it-works', 'How it works'], ['/about', 'About']];

export function Brand() {
  return <Link className="wordmark" href="/" aria-label="HireFlow home">
    <svg viewBox="0 0 40 36" width="35" height="32" fill="currentColor" aria-hidden="true">
      <path d="M0 29 11 7h8L8 29zM12 29 26 1h8L20 29zM24 29l10-20h6L30 29z"/>
    </svg>HireFlow
  </Link>;
}

function AccountLinks() {
  const { isLoaded, user } = useUser();
  if (!isLoaded) return <div className="account-links" aria-busy="true"/>;
  return <div className="account-links">
    {user ? <Link href="/profile" className="profile-link" aria-label="Your profile">
      <AccountAvatar user={user}/>
      <span className="account-name">{displayName(user).split(/\s+/)[0]}</span>
    </Link> : <>
      <Link href="/sign-in">Sign in</Link>
      <Link href="/sign-up" className="nav-action">Sign up</Link>
    </>}
  </div>;
}

export function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 20);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => setOpen(false), [path]);
  return <header className={'site-head' + (scrolled || open ? ' solid' : '')}
    onKeyDown={e => { if (e.key === 'Escape') {setOpen(false); toggle.current?.focus();} }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
    <div className="wrap nav-inner" onClick={e => { if ((e.target as Element).closest('a')) setOpen(false); }}>
      <Brand/>
      <button ref={toggle} className="menu-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'}
        aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <X/> : <Menu/>}
      </button>
      <nav aria-label="Main" id="site-navigation" className={open ? 'expanded' : ''}>
        {routes.map(([href, label]) => <Link href={href} key={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>)}
      </nav>
      <AccountLinks/>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="site-foot">
    <div className="wrap">
      <div className="foot-links">
        <div><Brand/><p>Resume review for your next role.</p></div>
        <div><b>Product</b><Link href="/analyze">Analyze resume</Link><Link href="/interview">Interview practice</Link><Link href="/features">Features</Link><Link href="/#sample">Sample report</Link></div>
        <div><b>HireFlow</b><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/#how-it-works">How it works</Link></div>
      </div>
      <div className="foot-bottom"><span>© {new Date().getFullYear()} HireFlow</span><Link href="/about#privacy">Privacy &amp; data use</Link></div>
    </div>
  </footer>;
}
