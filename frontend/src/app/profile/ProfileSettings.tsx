'use client';

import { useClerk, useUser } from '@clerk/nextjs';
import { AccountAvatar, displayName } from '../../components/AccountAvatar';
import { ArrowUpRight, BriefcaseBusiness, Camera, Check, ChevronRight, LogOut, MapPin, Pencil, ShieldCheck } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';

import ProfileFields from '../../components/ProfileFields';
import { readProfile, type Profile } from '../../lib/profile';

export default function ProfileSettings() {
  const { user, isLoaded } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const [draft, setDraft] = useState<Profile>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const edit = useRef<HTMLButtonElement>(null);

  if (!isLoaded || !user) return <main className="account-loading" role="status">Opening your profile…</main>;
  const email = user.primaryEmailAddress?.emailAddress;
  const saved = readProfile(user.unsafeMetadata.hireflow, displayName(user));
  const details = draft || saved;
  const skills = [...new Set(details.skills.split(',').map(s => s.trim()).filter(Boolean))];

  async function perform(action: () => Promise<void>, failure: string) {
    setSaving(true); setError(''); setStatus('');
    try { await action(); }
    catch { setError(failure); }
    finally { setSaving(false); }
  }

  function closeEditor() {
    setDraft(undefined);
    setError('');
    requestAnimationFrame(() => edit.current?.focus({preventScroll:true}));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || !draft.name.trim() || saving) return;
    await perform(async () => {
      const profile = readProfile(draft, '');
      profile.skills = skills.join(', ');
      if (profile.skills.length > 160) profile.skills = draft.skills.trim();
      await user.update({unsafeMetadata: {...user.unsafeMetadata, hireflow:profile}});
      closeEditor();
      setStatus('Profile saved.');
    }, 'Could not save your profile. Your changes are still here. Please try again.');
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const image = event.target.files?.[0];
    event.target.value = '';
    if (!image) return;
    if (!['image/jpeg','image/png','image/webp'].includes(image.type) || image.size > 5 * 1024 * 1024) {
      setStatus(''); setError('Choose a JPG, PNG or WebP image up to 5 MB.'); return;
    }
    await perform(async () => {
      await user.setProfileImage({file: image});
      setStatus('Profile photo updated.');
    }, 'Could not upload this photo. Please try another image.');
  }

  return <main className="profile-page">
    <div className="profile-heading">
      <h1>Your profile</h1>
      <button disabled={saving} onClick={() => perform(async () => {
        await signOut({redirectUrl:'/'});
      }, 'Could not sign out. Please try again.')}><LogOut size={16}/> Sign out</button>
    </div>
    <article className="profile-card">
      <div className="profile-cover"/>
      <div className="profile-content">
        <div className="profile-top">
          <div className="avatar-wrap">
            <AccountAvatar user={user}/>
            <button type="button" title="Change profile photo" aria-label="Change profile photo"
              disabled={saving} onClick={() => file.current?.click()}><Camera size={17}/></button>
            <input ref={file} hidden type="file" aria-label="Profile picture" accept="image/png,image/jpeg,image/webp" onChange={upload}/>
          </div>
          {!draft && <button ref={edit} className="cta alt" disabled={saving} onClick={() => {
            setDraft(saved); setStatus(''); setError('');
          }}><Pencil size={15}/> Edit profile</button>}
        </div>
        <h2>{details.name.trim() || 'Your name'}</h2>
        {(details.role || details.location) && <div className="profile-facts">
          {details.role && <span><BriefcaseBusiness size={16}/>{details.role}</span>}
          {details.location && <span><MapPin size={16}/>{details.location}</span>}
        </div>}
        {details.bio && <p className="profile-bio">{details.bio}</p>}
        {skills.length > 0 && <ul aria-label="Skills and tools">{skills.map(skill => <li key={skill}>{skill}</li>)}</ul>}
        {!draft && !saved.role && !saved.location && !saved.bio && !skills.length &&
          <p className="profile-bio">Add your target role, location and skills to complete your profile.</p>}
        {draft && <form className="profile-editor" onSubmit={submit}>
          <ProfileFields draft={draft} disabled={saving} onChange={setDraft} autoFocus/>
          <div>
            <button type="button" disabled={saving} onClick={closeEditor}>Cancel</button>
            <button className="cta" disabled={saving || !draft.name.trim()}><Check size={17}/>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>}
        {error && <p role="alert">{error}</p>}
        {status && <p role="status">{status}</p>}
      </div>
    </article>
    <button className="account-security" onClick={() => openUserProfile()} disabled={saving}>
      <ShieldCheck size={23}/><span><b>Account &amp; security</b><small>{email || 'Manage your sign-in methods and sessions'}</small></span>
      <ChevronRight size={18}/>
    </button>
    <div className="profile-tools">
      <a href="/analyze">Analyze resume <ArrowUpRight size={15}/></a>
      <a href="/interview">Practice interview <ArrowUpRight size={15}/></a>
    </div>
  </main>;
}
