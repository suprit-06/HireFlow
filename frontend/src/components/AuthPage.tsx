import { SignIn, SignUp } from '@clerk/nextjs';
import { Suspense } from 'react';

export default function AuthPage({ signup = false }: { signup?: boolean }) {
  const fallback = <p className="account-loading" role="status">Connecting to Clerk…</p>;
  return <main className="access-page">
    <section className="access-intro">
      <p className="eyebrow">HireFlow account</p>
      <h1>{signup ? 'Your next role' : 'Welcome back'}<br/>
        <span className="warm-text">{signup ? 'starts here.' : 'to HireFlow.'}</span>
      </h1>
      <p>{signup ? 'Create your profile, review your resume and practice for the interview.'
        : 'Update your profile or practice for the role you have in mind.'}</p>
    </section>
    <div className="access-form">
      <Suspense fallback={fallback}>
        {signup ? <SignUp path="/sign-up" routing="path" signInUrl="/sign-in" fallback={fallback}/>
          : <SignIn path="/sign-in" routing="path" signUpUrl="/sign-up" fallback={fallback}/>}
      </Suspense>
    </div>
  </main>;
}
