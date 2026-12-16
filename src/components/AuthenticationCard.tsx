import { ArrowRight } from "lucide-react";
import { GoogleMark, PrimaryButton, SocialLoginButton } from "./auth/AuthPrimitives";

export type AuthenticationCardProps = {
  onPhone: () => void;
  onGoogle: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onOpenLegal: (document: "terms" | "privacy") => void;
  error?: string;
};

export function AuthenticationCard({
  onPhone,
  onGoogle,
  onLogin,
  onSignup,
  onOpenLegal,
  error = "",
}: AuthenticationCardProps) {
  return (
    <section className="auth-card landing-auth-card" aria-labelledby="landing-auth-title">
      <p className="card-kicker">
        <span className="kicker-dot" aria-hidden="true" />
        YOUR SPACE TO SPEAK.
      </p>
      <h2 id="landing-auth-title">Welcome to HUSH</h2>
      <p className="card-subtitle">Speak freely. Connect anonymously.</p>
      <p className="auth-discovery-note">Join HUSH to see what your campus is talking about.</p>

      <div className="auth-actions">
        <PrimaryButton onClick={onPhone}>
          Continue with Phone <ArrowRight size={17} aria-hidden="true" />
        </PrimaryButton>
        <SocialLoginButton onClick={onGoogle}>
          <GoogleMark /> Continue with Google
        </SocialLoginButton>
      </div>

      {error && <p className="auth-error" role="alert">{error}</p>}

      <div className="welcome-account-links">
        <p>Existing account? <button type="button" onClick={onLogin}>Log in.</button></p>
        <p>New user? <button type="button" onClick={onSignup}>Sign up.</button></p>
      </div>

      <p className="privacy-note">
        <span className="privacy-mark" aria-hidden="true">✳</span>
        Your identity is yours. Always.
      </p>

      <p className="auth-footer">
        By continuing, you agree to our{" "}
        <button type="button" className="legal-link" onClick={() => onOpenLegal("terms")}>Terms of Service</button>
        {" "}and{" "}
        <button type="button" className="legal-link" onClick={() => onOpenLegal("privacy")}>Privacy Policy</button>.
      </p>
    </section>
  );
}
