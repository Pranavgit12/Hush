import { ArrowRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HushLogo } from "./HushBrand";
import { ThemeToggle } from "./ThemeToggle";

export function LandingNav({ onLogin, onGetStarted }: {
  onLogin: () => void;
  onGetStarted: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    const handleResize = () => {
      if (window.innerWidth > 860) setMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="hush-navbar">
      <div className="navbar-inner">
        <HushLogo />
        <nav className="desktop-navigation" aria-label="Main navigation">
          <a href="#explore">Explore</a>
          <a href="#about">About</a>
          <button type="button" className="nav-text-button" onClick={onLogin}>Log in</button>
          <ThemeToggle />
          <button type="button" className="nav-cta" onClick={onGetStarted}>
            Get Started <ArrowRight size={15} aria-hidden="true" />
          </button>
        </nav>
        <div className="mobile-nav-actions">
          <ThemeToggle />
          <button
            ref={toggleRef}
            type="button"
            className="mobile-menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav id="mobile-navigation" className="mobile-navigation" aria-label="Mobile navigation">
          <a href="#explore" onClick={closeMenu}>Explore</a>
          <a href="#about" onClick={closeMenu}>About</a>
          <Link to="/auth?mode=login" onClick={closeMenu}>Log in</Link>
          <button
            type="button"
            className="nav-cta"
            onClick={() => {
              closeMenu();
              onGetStarted();
            }}
          >
            Get Started <ArrowRight size={15} aria-hidden="true" />
          </button>
        </nav>
      )}
    </header>
  );
}
