import { Bento, Closing, Walkthrough } from '../../components/Sections';
import Showcase from '../../components/Showcase';

export const metadata = { title: 'Features' };

export default function Features() {
  return <main className="features-page">
    <section className="page-intro wrap">
      <span className="eyebrow">Features</span>
      <h1>From first scan to <span className="warm-text">final draft.</span></h1>
      <p>Explore the sample review. Switch sections to see how a single project can read differently after a rewrite.</p>
    </section>
    <Showcase/>
    <section className="section wrap" aria-label="Features"><Bento/></section>
    <Walkthrough/>
    <Closing/>
  </main>;
}
