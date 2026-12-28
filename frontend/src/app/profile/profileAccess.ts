import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

export async function profileAccess(setup: boolean) {
  const {userId, redirectToSignIn} = await auth();
  if (!userId) return redirectToSignIn();
  const user = await currentUser();
  if (!user) return redirectToSignIn();
  // Career fields are editable by the user. Only the server marks setup complete.
  const complete = user.privateMetadata.profileComplete === true;
  if (setup && complete) redirect('/profile');
  if (!setup && !complete) redirect('/profile/complete');
  return userId;
}
