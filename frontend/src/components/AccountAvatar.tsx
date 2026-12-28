import type { useUser } from '@clerk/nextjs';

type Account = NonNullable<ReturnType<typeof useUser>['user']>;

export function displayName(user: Account) {
  const profile = user.unsafeMetadata.hireflow as {name?: unknown} | undefined;
  const name = typeof profile?.name === 'string' ? profile.name.trim().slice(0, 80) : '';
  return name || user.fullName || user.username || user.primaryEmailAddress?.emailAddress.split('@')[0] || 'Profile';
}

export function AccountAvatar({user}: {user: Account}) {
  if (user.hasImage) return <img className="account-avatar" src={user.imageUrl} alt=""/>;
  const initials = displayName(user).split(/\s+/).slice(0,2).map(part => Array.from(part)[0]).join('');
  return <span className="account-avatar" aria-hidden="true">{initials.toUpperCase()}</span>;
}
