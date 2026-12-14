import { ArrowRight, BookOpen, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";

export function LandingPage() {
  const [message, setMessage] = useState("");

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <Brand to="/" />
        <button
          className="button button-outline"
          type="button"
          onClick={() => setMessage("Sign-in needs an account service, which is not configured in this demo. You can still explore the local journal.")}
        >
          Sign in
        </button>
      </header>
      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <span className="eyebrow">A little space for yourself</span>
            <h1 className="serif">Make room for <em>your thoughts.</em></h1>
            <p>A calm place to write things down, notice how you feel, and find your way back to moments that matter.</p>
            <div className="hero-actions">
              <Link className="button" to="/app">Start your journal <ArrowRight size={17} aria-hidden="true" /></Link>
              <button
                className="button button-outline"
                type="button"
                onClick={() => setMessage("Sign-in needs an account service, which is not configured in this demo. You can still explore the local journal.")}
              >
                I already have an account
              </button>
            </div>
            {message && <p className="inline-notice" role="status">{message}</p>}
            <div className="hero-note"><Sparkles size={16} aria-hidden="true" /> No pressure to write every day. Just begin where you are.</div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-sun" />
            <article className="paper-preview">
              <span className="preview-date">A note to yourself · Today</span>
              <h2 className="serif">The small things</h2>
              <div className="paper-lines"><span /><span /><span /><span /></div>
              <p>I want to remember that a slower day can still be a good one.</p>
            </article>
            <div className="floating-note">A moment, just for you&nbsp; ✳</div>
          </div>
        </section>
        <section className="benefits" aria-labelledby="benefits-title">
          <span className="eyebrow">A softer kind of routine</span>
          <h2 className="serif" id="benefits-title">Your thoughts have a place here.</h2>
          <div className="benefit-grid">
            <article className="benefit-card"><BookOpen size={22} aria-hidden="true" /><h3>Write it your way</h3><p>Long reflections, quick notes, or a few honest words. There’s no right way to begin.</p></article>
            <article className="benefit-card"><span className="benefit-mood" aria-hidden="true">☼</span><h3>Check in with yourself</h3><p>Mark how you’re feeling when you want to. Your mood is yours to describe.</p></article>
            <article className="benefit-card"><Search size={22} aria-hidden="true" /><h3>Look back gently</h3><p>Search past entries and notice what you chose to capture along the way.</p></article>
          </div>
        </section>
      </main>
      <footer className="landing-footer">Hush is a personal reflection tool, not a medical service.</footer>
    </div>
  );
}
