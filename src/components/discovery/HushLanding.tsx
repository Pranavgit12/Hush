import { ArrowDown, ArrowRight, Clock3, Flame, Heart, MapPin, Menu, MessageCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthWelcomeCard, HushLogo, ParticleAnimation } from "../auth/AuthExperience";
import { ThemeSelector } from "../ThemeSelector";
import { spotlightPosts } from "../../data/spotlightPosts";
import { getGoogleAuthUrl, spotlightReturnTo } from "../../utils/authNavigation";
import "./discovery.css";

export function HushLanding() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusPost = searchParams.get("focus");
  const [googleError, setGoogleError] = useState("");
  const focusedPost = focusPost && spotlightPosts.some((post) => post.id === focusPost) ? focusPost : "";

  useEffect(() => {
    if (!focusedPost) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`spotlight-${focusedPost}`)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "center",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusedPost]);

  function requireAuth(postId?: string, mode: "login" | "signup" | "phone" = "signup") {
    const returnTo = spotlightReturnTo(postId);
    const params = new URLSearchParams({ returnTo });
    if (mode === "phone") params.set("method", "phone");
    else params.set("mode", mode);
    navigate(`/auth?${params.toString()}`);
  }

  function beginGoogleSignIn() {
    setGoogleError("");
    const url = getGoogleAuthUrl(spotlightReturnTo());
    if (!url) {
      setGoogleError("Google sign-in isn’t configured yet. Connect your Google OAuth provider to continue.");
      return;
    }
    window.location.assign(url);
  }

  return (
    <main className="discovery-page">
      <HushNavbar onStart={() => requireAuth()} />
      <HushHero
        error={googleError}
        onGoogle={beginGoogleSignIn}
        onPhone={() => requireAuth(undefined, "phone")}
        onLogin={() => requireAuth(undefined, "login")}
        onSignup={() => requireAuth()}
        onRequireAuth={(postId) => requireAuth(postId)}
        focusedPost={focusedPost}
      />
      <FeedPreviewSection onEnter={() => requireAuth()} />
      <HowItWorks />
      <CommunitySafety />
      <FinalCTA onEnter={() => requireAuth()} />
      <HushFooter />
    </main>
  );
}

export function HushNavbar({ onStart }: { onStart: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="hush-navbar">
      <div className="navbar-inner">
        <HushLogo />
        <nav className={`desktop-navigation${menuOpen ? " navigation-open" : ""}`} aria-label="Main navigation">
          <a href="/#spotlight" onClick={closeMenu}>Explore</a>
          <a href="/#how-it-works" onClick={closeMenu}>About</a>
          <Link to="/auth?mode=login" onClick={closeMenu}>Log in</Link>
          <ThemeSelector />
          <button type="button" className="nav-cta" onClick={() => { closeMenu(); onStart(); }}>Get Started <ArrowRight size={15} aria-hidden="true" /></button>
        </nav>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
        </button>
      </div>
      <nav id="mobile-navigation" className={`mobile-navigation${menuOpen ? " is-open" : ""}`} aria-label="Mobile navigation" aria-hidden={!menuOpen}>
        <a href="/#spotlight" onClick={closeMenu}>Explore</a>
        <a href="/#how-it-works" onClick={closeMenu}>About</a>
        <Link to="/auth?mode=login" onClick={closeMenu}>Log in</Link>
        <ThemeSelector />
        <button type="button" onClick={() => { closeMenu(); onStart(); }}>Get Started <ArrowRight size={15} aria-hidden="true" /></button>
      </nav>
    </header>
  );
}

export function HushHero({ onPhone, onGoogle, onLogin, onSignup, onRequireAuth, focusedPost, error }: {
  onPhone: () => void;
  onGoogle: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onRequireAuth: (postId?: string) => void;
  focusedPost: string;
  error: string;
}) {
  return (
    <section className="discovery-hero">
      <div className="hero-story">
        <HushLogo />
        <div className="hero-story-copy">
          <span className="story-eyebrow"><span aria-hidden="true" /> YOUR CAMPUS, UNCENSORED</span>
          <h1>Your campus.<br />Your secrets.<br />Your stories.</h1>
          <p>Everything happening on campus, without the pressure of revealing who you are.</p>
        </div>
        <FloatingPostCards onRequireAuth={onRequireAuth} focusedPost={focusedPost} compact />
        <div className="hero-story-bottom">
          <ParticleAnimation />
          <a className="hero-scroll" href="#feed-preview">A window into campus life <ArrowDown size={14} aria-hidden="true" /></a>
        </div>
      </div>
      <div className="hero-auth">
        <div className="auth-card discovery-auth-card">
          <AuthWelcomeCard
            error={error}
            onGoogle={onGoogle}
            onPhone={onPhone}
            onLogin={onLogin}
            onSignup={onSignup}
          />
        </div>
        <p className="hero-auth-caption">Made for your campus. Built around your privacy.</p>
      </div>
    </section>
  );
}

export function FloatingPostCards({ onRequireAuth, focusedPost, compact = false }: {
  onRequireAuth: (postId?: string) => void;
  focusedPost: string;
  compact?: boolean;
}) {
  return (
    <div className={`floating-posts${compact ? " floating-posts--hero" : ""}`} id="spotlight" aria-label="Fictional campus post previews">
      <div className="floating-post-track">
        {spotlightPosts.map((post, index) => (
          <FloatingPostCard
            key={post.id}
            index={index}
            isFocused={focusedPost === post.id}
            onRequireAuth={onRequireAuth}
            post={post}
          />
        ))}
      </div>
    </div>
  );
}

function FloatingPostCard({ post, index, isFocused, onRequireAuth }: {
  post: (typeof spotlightPosts)[number];
  index: number;
  isFocused: boolean;
  onRequireAuth: (postId?: string) => void;
}) {
  const TagIcon = post.icon;
  return (
    <article
      className={`float-post-card float-post-card--${post.id}${isFocused ? " is-focused" : ""}`}
      id={`spotlight-${post.id}`}
      style={{ "--post-index": index } as React.CSSProperties}
    >
      <button
        className="post-open"
        type="button"
        onClick={() => onRequireAuth(post.id)}
        aria-label={`Open ${post.category}: ${post.title}`}
      />
      <div className="float-post-motion">
        <div className="post-card-header">
          <span className={`post-avatar post-avatar--${post.mood}`} aria-hidden="true">{post.username.slice(-3, -2)}</span>
          <span className="post-author">
            <strong>{post.username}</strong>
            {post.department && <small>{post.department} · Campus feed</small>}
          </span>
          <time>{post.time}</time>
        </div>
        <div className="post-card-category">
          <span>{TagIcon && <TagIcon size={13} aria-hidden="true" />} {post.category}</span>
          {post.hot && <span className="post-hot"><Flame size={12} aria-hidden="true" /> HOT</span>}
        </div>
        {post.id === "room-search" && <p className="post-location"><MapPin size={13} aria-hidden="true" /> Near campus <span>·</span> ₹5–7k</p>}
        <p className="post-card-copy">{post.title}</p>
        <div className="post-card-footer">
          <span><Heart size={14} aria-hidden="true" /> {post.likes}</span>
          <span><MessageCircle size={14} aria-hidden="true" /> {post.comments}</span>
          <span className="post-sample"><Clock3 size={11} aria-hidden="true" /> SAMPLE</span>
        </div>
      </div>
    </article>
  );
}

export function FeedPreviewSection({ onEnter }: { onEnter: () => void }) {
  const [activeCategory, setActiveCategory] = useState("Trending");
  const categories = ["Trending", "Confessions", "Crushes", "Campus Tea", "Rants", "Questions", "Unpopular Opinions"];

  return (
    <section className="feed-preview-section content-width" id="feed-preview" aria-labelledby="feed-preview-title">
      <div className="feed-preview-copy">
        <span className="section-eyebrow">A SMALL WINDOW INTO HUSH</span>
        <h2 id="feed-preview-title">There’s more happening<br />on your campus.</h2>
        <p>Six fictional samples. A whole campus of stories waiting when you join.</p>
        <button className="auth-primary feed-enter-button" type="button" onClick={onEnter}>Enter HUSH <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
      <div className="feed-preview-categories" aria-label="Feed categories">
        <p>Find your corner of the conversation</p>
        <div>
          {categories.map((category) => (
            <button
              aria-pressed={activeCategory === category}
              className={activeCategory === category ? "active" : ""}
              key={category}
              onClick={() => setActiveCategory(category)}
              type="button"
            >
              {category}
            </button>
          ))}
        </div>
        <span className="category-selection" role="status">Browsing {activeCategory.toLowerCase()}.</span>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section className="how-section" id="how-it-works" aria-labelledby="how-title">
      <div className="content-width">
        <div className="how-heading">
          <span className="section-eyebrow">A DIFFERENT KIND OF SOCIAL</span>
          <h2 id="how-title">The conversation,<br /><span>without the spotlight.</span></h2>
        </div>
        <div className="how-grid">
          <article className="how-item">
            <span className="how-number">01</span>
            <h3>Speak Freely</h3>
            <p>Share thoughts without attaching your public identity.</p>
          </article>
          <article className="how-item">
            <span className="how-number">02</span>
            <h3>Find Your People</h3>
            <p>Discover conversations happening around your campus.</p>
          </article>
          <article className="how-item">
            <span className="how-number">03</span>
            <h3>Join the Conversation</h3>
            <p>Connect through posts, communities and live audio rooms.</p>
          </article>
        </div>
      </div>
    </section>
  );
}

export function FinalCTA({ onEnter }: { onEnter: () => void }) {
  return (
    <section className="final-cta">
      <div className="final-cta-inner">
        <span className="section-eyebrow">YOUR PEOPLE ARE HERE</span>
        <h2>Your campus has<br />a lot to say.</h2>
        <p>Maybe it’s time you heard it.</p>
        <button className="auth-primary final-cta-button" type="button" onClick={onEnter}>
          Enter HUSH <ArrowRight size={17} aria-hidden="true" />
        </button>
        <div className="cta-particles" aria-hidden="true"><ParticleAnimation /></div>
      </div>
    </section>
  );
}

export function CommunitySafety() {
  return (
    <section className="community-safety content-width" aria-labelledby="community-safety-title">
      <span className="section-eyebrow">ANONYMITY WITH CARE</span>
      <h2 id="community-safety-title">Anonymous doesn’t mean consequence-free.</h2>
      <p>HUSH is for honest campus conversation—not doxxing, private information, targeted harassment, or allegations about identifiable people. Protect each other’s privacy.</p>
    </section>
  );
}

export function HushFooter() {
  return (
    <footer className="hush-footer">
      <HushLogo />
      <span>Your campus. Your voice. Your identity stays yours.</span>
      <a href="/#spotlight">Explore HUSH <ArrowRight size={14} aria-hidden="true" /></a>
    </footer>
  );
}
