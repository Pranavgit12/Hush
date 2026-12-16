import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export type LegalDocumentKind = "terms" | "privacy";

const documents: Record<LegalDocumentKind, { title: string; intro: string; sections: { heading: string; body: string }[] }> = {
  terms: {
    title: "Terms of Service",
    intro: "HUSH is a space for honest campus conversation without exposing who you are. Using HUSH means agreeing to these simple rules.",
    sections: [
      { heading: "Be honest, not harmful", body: "Share your own thoughts and experiences. Do not post private information, dox anyone, impersonate others, or target identifiable people with harassment or allegations." },
      { heading: "Your anonymous identity", body: "Your real name, phone number and college email are used only to verify that you are a student. They are never shown on your posts, replies or profile." },
      { heading: "Keep it human", body: "Disagree with ideas, not people. Content that threatens, bullies or exposes someone may be removed, and accounts that repeatedly break these rules may be suspended." },
      { heading: "Demo content", body: "Posts shown on the public landing page are fictional demonstrations written to illustrate the product. They are not real student submissions." },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "Your identity is yours. Always. HUSH is built so you can speak freely without your name being attached to what you say.",
    sections: [
      { heading: "What we collect", body: "To verify your campus account we ask for your phone number or college email, your college, and a password. You then choose an anonymous username that other students see instead of your real name." },
      { heading: "What stays private", body: "Your real name, phone number and college email are never displayed publicly and are not included in public post payloads. Posts are attributed only to your anonymous username." },
      { heading: "How we use it", body: "Verification details are used for sign-in, account recovery and keeping the community safe. We do not sell personal information." },
      { heading: "Your choices", body: "You can update or delete your account details at any time. If you have questions about your data, contact your campus HUSH administrator." },
    ],
  },
};

export function LegalDialog({ kind, onClose }: { kind: LegalDocumentKind | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!kind) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [kind, onClose]);

  if (!kind) return null;
  const document_ = documents[kind];

  return (
    <div className="legal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div
        className="legal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-dialog-title"
        ref={dialogRef}
      >
        <div className="legal-dialog-header">
          <span className="card-kicker"><span aria-hidden="true" /> HUSH LEGAL</span>
          <button ref={closeRef} type="button" className="legal-close" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <h2 id="legal-dialog-title">{document_.title}</h2>
        <p className="legal-intro">{document_.intro}</p>
        <div className="legal-sections">
          {document_.sections.map((section) => (
            <section key={section.heading}>
              <h3>{section.heading}</h3>
              <p>{section.body}</p>
            </section>
          ))}
        </div>
        <p className="legal-updated">Last updated: December 2026</p>
      </div>
    </div>
  );
}
