import { Closing } from '../../components/Sections';
import Eclipse from '../../components/Eclipse';

export const metadata = { title: 'About' };

export default function About() {
  return <main>
    <section className="hero about-hero">
      <Eclipse/>
      <div className="hero-copy">
        <span className="eyebrow">About HireFlow</span>
        <h1>Your experience,<span className="warm-text">in your words.</span></h1>
        <p>We built HireFlow to help people explain what they’ve done in terms that matter to the team hiring them.</p>
      </div>
    </section>
    <div className="reading wrap">
      <section className="reveal">
        <h2>Why one role at a time?</h2>
        <p>A short bullet about a redesign can hide the most useful part of the story. A team hiring for onboarding might care most about the first session, while a research team wants to know how you tested the design.</p>
        <p>HireFlow compares a resume with a specific job description, suggests where to expand a point and flags questions you can answer. The score is an estimate. Only the employer knows how they evaluate applications.</p>
      </section>
      <section className="reveal">
        <h2>You choose what to keep.</h2>
        <p>Review every claim and confirm the figures in each draft. A missing term is a reason to check your experience, never a reason to add a skill you haven't used. HireFlow does not submit applications.</p>
      </section>
      <section id="privacy" className="reveal">
        <h2>Privacy and data use</h2>
        <p>Clerk manages sign-in, your profile photo and the career details you choose to save. Keep sensitive information out of your bio. You can edit your profile and manage signed-in devices under Account &amp; security.</p>
        <p>The analyzer extracts text from your PDF and sends it with the job description to Gemini. Tailoring also sends the revised draft. Remove information you prefer to keep private before uploading.</p>
        <p>The analyzer does not save your files or reports in Supabase. Download your drafts before leaving the analyzer. Exports are prepared in memory. The browser remembers your analyzer theme.</p>
        <p>Practice interviews send the job description and conversation, including your first name, to Gemini. HireFlow keeps the text in server memory for up to two hours of inactivity and stores the interview ID in this tab. Your browser may send speech to its recognition service. HireFlow does not record or store audio.</p>
        <p>The optional Cowork brief includes your revised resume and search preferences. You decide whether to share it and your original PDF with Claude Cowork.</p>
      </section>
    </div>
    <Closing/>
  </main>;
}
