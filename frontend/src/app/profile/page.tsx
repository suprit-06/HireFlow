import { profileAccess } from './profileAccess';
import ProfileSettings from './ProfileSettings';
import './profile.css';

export const metadata = { title: 'Your profile', robots: {index: false, follow: false} };

export default async function ProfilePage() {
  const userId = await profileAccess(false);
  return <ProfileSettings key={userId}/>;
}
