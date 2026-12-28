import { profileAccess } from '../profileAccess';
import CompleteProfile from './CompleteProfile';
import '../profile.css';
import './complete.css';

export const metadata = {title: 'Complete your profile', robots:{index:false,follow:false}};

export default async function CompletePage() {
  const id = await profileAccess(true);
  return <CompleteProfile key={id} userId={id}/>;
}
