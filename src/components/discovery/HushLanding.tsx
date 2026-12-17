import { ArrowDown, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuthenticationCard } from "../AuthenticationCard";
import { FloatingPostCards } from "../FloatingPostCards";
import { HushLogo, ParticleAnimation } from "../HushBrand";
import { LandingNav } from "../LandingNav";
import { LegalDialog, type LegalDocumentKind } from "../LegalDialog";
import { PostCard } from "../PostCard";
import { spotlightPosts } from "../../data/spotlightPosts";
import { getGoogleAuthUrl, spotlightReturnTo } from "../../utils/authNavigation";
import "./discovery.css";

type AuthMode = "login" | "signup" | "phone";

export function HushLanding() {
  const [searchParams] = useSearchParams();
  const focusPost = searchParams.get("focus");
  const focusedPost = focusPost && spotlightPosts.some((post) => post.id === focusPost) ? focusPost : "";
  const [googleError, setGoogleError] = useState("");
  const [legalDocument, setLegalDocument] = useState<LegalDocumentKind | null>(null);
  const closeLegal = useCallback(() => setLegalDocument(null), []);

  useEffect(() => {
    if (!focusedPost) return;
    const frame = window.requestAnimationFrame(() => {
      const reducedMotion = typeof window.matchMedia === "function"
        && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(`spotlight-${focusedPost}`)?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "center",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusedPost]);

  const requireAuth = useCallback((postId?: string, mode: AuthMode = "signup") => {
    const returnTo = spotlightReturnTo(postId);
    const params = new URLSearchParams({ returnTo });
    if (mode === "phone") params.set("method", "phone");
    else params.set("mode", mode);
    window.location.assign(`/auth?${params.toString()}`);
  }, []);

  const beginGoogleSignIn = useCallback(() => {
    setGoogleError("");
    const url = getGoogleAuthUrl(spotlightReturnTo());
    if (!url) {
      setGoogleError("Google sign-in isn’t configured yet. Ask your HUSH administrator to connect Google OAuth.");
      return;
    }
    window.location.assign(url);
  }, []);

  const openPost = useCallback((postId: string) => requireAuth(postId, "signup"), [requireAuth]);
  const openSignup = useCallback(() => requireAuth(undefined, "signup"), [requireAuth]);
  const openLogin = useCallback(() => requireAuth(undefined, "login"), [requireAuth]);

  return (
    <div className="discovery-page">
      <LandingNav onLogin={openLogin} onGetStarted={openSignup} />
      <main>
        <HushHero
          error={googleError}
          focusedPost={focusedPost}
          onGoogle={beginGoogleSignIn}
          onLogin={openLogin}
          onOpenLegal={setLegalDocument}
          onOpenPost={openPost}
          onPhone={() => requireAuth(undefined, "phone")}
          onSignup={openSignup}
        />
        <ExploreSection onOpenPost={openPost} onSignup={openSignup} />
        <HowItWorks />
        <CommunitySafety />
        <FinalCTA onSignup={openSignup} />
      </main>
      <HushFooter onLogin={openLogin} onOpenLegal={setLegalDocument} />
      <LegalDialog kind={legalDocument} onClose={closeLegal} />
    </div>
  );
}

function HushHero({ onPhone, onGoogle, onLogin, onSignup, onOpenPost, onOpenLegal, focusedPost, error }: {
  onPhone: () => void;
  onGoogle: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onOpenPost: (postId: string) => void;
  onOpenLegal: (document: LegalDocumentKind) => void;
  focusedPost: string;
  error: string;
}) {
  return (
    <section className="discovery-hero" aria-labelledby="hero-title">
      <div className="hero-story">
        <div className="hero-topline">
          <HushLogo className="hero-logo" />
          <span className="hero-live"><span aria-hidden="true" /> Campus feed preview</span>
        </div>

        <div className="hero-story-copy">
          <span className="story-eyebrow"><span aria-hidden="true" /> YOUR CAMPUS, UNCENSORED.</span>
          <h1 id="hero-title">Your campus.<br />Your voice.</h1>
          <p className="hero-tagline">Your identity stays yours.</p>
          <p className="hero-description">Speak freely, connect anonymously, and discover what your campus is really talking about.</p>
        </div>

        <FloatingPostCards onOpen={onOpenPost} focusedPost={focusedPost} />

        <div className="hero-story-bottom">
          <ParticleAnimation />
          <a className="hero-scroll" href="#explore">
            A window into campus life <ArrowDown size={14} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="hero-auth">
        <AuthenticationCard
          error={error}
          onGoogle={onGoogle}
          onLogin={onLogin}
          onOpenLegal={onOpenLegal}
          onPhone={onPhone}
          onSignup={onSignup}
        />
        <p className="hero-auth-caption">Made for your campus. Built around your privacy.</p>
      </div>
    </section>
  );
}

const exploreCategories = ["All", ...Array.from(new Set(spotlightPosts.map((post) => post.category)))];

function ExploreSection({ onOpenPost, onSignup }: {
  onOpenPost: (postId: string) => void;
  onSignup: () => void;
}) {
  const [activeCategory, setActiveCategory] = useState("All");
  const visiblePosts = activeCategory === "All"
    ? spotlightPosts
    : spotlightPosts.filter((post) => post.category === activeCategory);

  return (
    <section className="explore-section content-width" id="explore" aria-labelledby="explore-title">
      <div className="explore-header">
        <div>
          <span className="section-eyebrow">EXPLORE HUSH</span>
          <h2 id="explore-title">A window into campus life.</h2>
          <p>Pick a corner of campus and see what people are quietly saying.</p>
        </div>
        <button className="auth-primary explore-enter" type="button" onClick={onSignup}>
          Get Started <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="explore-categories" role="group" aria-label="Filter sample posts by category">
        {exploreCategories.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={activeCategory === category}
            className={activeCategory === category ? "active" : ""}
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="explore-posts" aria-live="polite">
        {visiblePosts.map((post, index) => (
          <PostCard key={post.id} post={post} index={index} onOpen={onOpenPost} />
        ))}
      </div>
      <p className="explore-disclaimer">Fictional demonstration posts, not actual student submissions.</p>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section className="how-section" id="about" aria-labelledby="about-title">
      <div className="content-width">
        <div className="how-heading">
          <span className="section-eyebrow">A DIFFERENT KIND OF SOCIAL</span>
          <h2 id="about-title">The conversation,<br /><span>without the spotlight.</span></h2>
        </div>
        <div className="how-grid">
          <article className="how-item">
            <span className="how-number">01</span>
            <h3>Speak freely</h3>
            <p>Share what you actually think without attaching your name to it.</p>
          </article>
          <article className="how-item">
            <span className="how-number">02</span>
            <h3>Find your people</h3>
            <p>Follow the confessions, jokes and questions moving through your campus.</p>
          </article>
          <article className="how-item">
            <span className="how-number">03</span>
            <h3>Stay unknown</h3>
            <p>Your real identity is never shown on posts — only your anonymous name.</p>
          </article>
        </div>
      </div>
    </section>
  );
}

export function CommunitySafety() {
  return (
    <section className="community-safety content-width" aria-labelledby="community-safety-title">
      <div>
        <span className="section-eyebrow">ANONYMITY WITH CARE</span>
        <h2 id="community-safety-title">Anonymous doesn’t mean consequence-free.</h2>
        <p>HUSH is for honest campus conversation — not doxxing, private information, targeted harassment, or allegations about identifiable people. Protect each other’s privacy.</p>
      </div>
      <p className="safety-principle"><span aria-hidden="true">✳</span> Your identity is yours. Always.</p>
    </section>
  );
}

export function FinalCTA({ onSignup }: { onSignup: () => void }) {
  return (
    <section className="final-cta">
      <div className="final-cta-inner">
        <span className="section-eyebrow">YOUR PEOPLE ARE HERE</span>
        <h2>Your campus has<br />a lot to say.</h2>
        <p>Maybe it’s time you heard it.</p>
        <button className="auth-primary final-cta-button" type="button" onClick={onSignup}>
          Get Started <ArrowRight size={17} aria-hidden="true" />
        </button>
        <div className="cta-particles" aria-hidden="true"><ParticleAnimation /></div>
      </div>
    </section>
  );
}

export function HushFooter({ onLogin, onOpenLegal }: {
  onLogin: () => void;
  onOpenLegal: (document: LegalDocumentKind) => void;
}) {
  return (
    <footer className="hush-footer">
      <div className="hush-footer-inner">
        <div className="hush-footer-brand">
          <HushLogo />
          <span>Your campus. Your voice. Your identity stays yours.</span>
        </div>
        <nav className="hush-footer-links" aria-label="Footer navigation">
          <a href="#explore">Explore</a>
          <a href="#about">About</a>
          <a href="/install">Install on iPhone</a>
          <button type="button" onClick={onLogin}>Log in</button>
          <button type="button" onClick={() => onOpenLegal("terms")}>Terms</button>
          <button type="button" onClick={() => onOpenLegal("privacy")}>Privacy</button>
        </nav>
      </div>
      <p className="hush-footer-note">Posts shown are fictional demonstrations, not actual student submissions. © 2026 HUSH.</p>
    </footer>
  );
}
