import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getGoogleAuthUrl, sanitizeReturnTo } from "../../utils/authNavigation";
import { AuthenticationCard } from "../AuthenticationCard";
import { LegalDialog, type LegalDocumentKind } from "../LegalDialog";
import { HushLogo, ParticleAnimation } from "../HushBrand";
import { ThemeToggle } from "../ThemeToggle";
import { GoogleMark, PrimaryButton, SocialLoginButton } from "./AuthPrimitives";
import "./auth.css";

type AuthStep = "welcome" | "login" | "phone" | "signup" | "otp" | "complete";
type PhonePurpose = "login" | "signup";
type SignupFields = {
  fullName: string;
  collegeEmail: string;
  phone: string;
  college: string;
  customCollege: string;
  anonymousUsername: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
};
type OtpContext = {
  channel: "email" | "phone";
  purpose: PhonePurpose;
  destination: string;
  next: "complete" | "send-phone-otp" | "create-account";
};
type AuthResult = { authenticated?: boolean; verified?: boolean; requiresOtp?: boolean };

const emptySignup: SignupFields = {
  fullName: "",
  collegeEmail: "",
  phone: "",
  college: "",
  customCollege: "",
  anonymousUsername: "",
  password: "",
  confirmPassword: "",
  acceptedTerms: false,
};

const countries = [
  { code: "+91", name: "India" },
  { code: "+1", name: "United States" },
  { code: "+44", name: "United Kingdom" },
  { code: "+61", name: "Australia" },
];

const colleges = [
  "SMRU Hyderabad",
  "SRM Institute of Science and Technology",
  "VIT Vellore",
  "Delhi Technological University",
  "Christ University",
  "Symbiosis International University",
  "Amity University",
  "Other",
];

const authApiUrl = import.meta.env.VITE_AUTH_API_URL?.replace(/\/+$/, "");

function initialStep(method: string | null, mode: string | null): AuthStep {
  if (method === "phone") return "phone";
  if (mode === "login") return "login";
  if (mode === "signup") return "signup";
  return "welcome";
}

export function AuthExperience() {
  const [searchParams] = useSearchParams();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  const [step, setStep] = useState<AuthStep>(() => initialStep(searchParams.get("method"), searchParams.get("mode")));
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [phonePurpose, setPhonePurpose] = useState<PhonePurpose>("login");
  const [signup, setSignup] = useState<SignupFields>(emptySignup);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);
  const [otpContext, setOtpContext] = useState<OtpContext | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [legalDocument, setLegalDocument] = useState<LegalDocumentKind | null>(null);
  const closeLegal = useCallback(() => setLegalDocument(null), []);

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (step !== "complete") return;
    const timer = window.setTimeout(() => window.location.replace(returnTo), 900);
    return () => window.clearTimeout(timer);
  }, [returnTo, step]);

  const phoneDigits = phone.replace(/\D/g, "");
  const fullPhone = `${countryCode}${phoneDigits}`;
  const signupPhoneDigits = signup.phone.replace(/\D/g, "");
  const signupFullPhone = `${countryCode}${signupPhoneDigits}`;
  const signupCollege = signup.college === "Other" ? signup.customCollege.trim() : signup.college;

  function changeStep(next: AuthStep) {
    setError("");
    setStep(next);
  }

  function openPhoneLogin(purpose: PhonePurpose = "login") {
    setError("");
    setPhonePurpose(purpose);
    setStep("phone");
  }

  async function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setError("Enter a valid phone number to continue.");
      return;
    }
    if (!authApiUrl) {
      setError("Phone sign-in isn’t configured yet. Ask your HUSH administrator to connect an OTP provider to continue.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${authApiUrl}/otp/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: fullPhone, purpose: phonePurpose }),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "We couldn’t send your code. Please try again."));
        return;
      }
      setOtpContext({ channel: "phone", purpose: phonePurpose, destination: fullPhone, next: "complete" });
      setResendSeconds(30);
      setStep("otp");
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (signup.fullName.trim().length < 2) {
      setError("Enter your full name to continue. It is never shown on your posts.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(signup.collegeEmail.trim())) {
      setError("Enter a valid college email address.");
      return;
    }
    if (signupPhoneDigits.length < 7 || signupPhoneDigits.length > 15) {
      setError("Enter a valid phone number to continue.");
      return;
    }
    if (!signupCollege) {
      setError("Select your college or university to continue.");
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(signup.anonymousUsername.trim())) {
      setError("Choose an anonymous username with 3–20 letters, numbers or underscores.");
      return;
    }
    if (signup.password.length < 10) {
      setError("Choose a password with at least 10 characters.");
      return;
    }
    if (signup.password !== signup.confirmPassword) {
      setError("Your passwords don’t match.");
      return;
    }
    if (!signup.acceptedTerms) {
      setError("Accept the Terms of Service and Privacy Policy to continue.");
      return;
    }
    if (!authApiUrl) {
      setError("Sign up isn’t configured yet. Connect a production authentication service to continue.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${authApiUrl}/otp/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: signupFullPhone,
          email: signup.collegeEmail.trim(),
          channel: "email",
          purpose: "signup",
        }),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "We couldn’t send your email verification code. Please try again."));
        return;
      }
      setOtpContext({
        channel: "email",
        purpose: "signup",
        destination: signup.collegeEmail.trim(),
        next: "send-phone-otp",
      });
      setResendSeconds(30);
      setStep("otp");
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function sendSignupPhoneCode() {
    if (!authApiUrl) return;
    const response = await fetch(`${authApiUrl}/otp/send`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: signupFullPhone, purpose: "signup" }),
    });
    if (!response.ok) {
      setError(await getProviderError(response, "Your email is verified, but we couldn’t send the phone code. Please try again."));
      return;
    }
    setOtpContext({
      channel: "phone",
      purpose: "signup",
      destination: signupFullPhone,
      next: "create-account",
    });
    setResendSeconds(30);
  }

  async function createAccount() {
    if (!authApiUrl) return;
    const response = await fetch(`${authApiUrl}/signup`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: signup.fullName.trim(),
        collegeEmail: signup.collegeEmail.trim(),
        phone: signupFullPhone,
        college: signupCollege,
        anonymousUsername: signup.anonymousUsername.trim(),
        password: signup.password,
        acceptedTerms: signup.acceptedTerms,
      }),
    });
    if (!response.ok) {
      setError(await getProviderError(response, "We couldn’t create your account. Check your details and try again."));
      return;
    }
    const result = await readAuthResult(response);
    setSignup((current) => ({ ...current, password: "", confirmPassword: "" }));

    if (result?.requiresOtp === true) {
      const otpResponse = await fetch(`${authApiUrl}/otp/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: signupFullPhone, purpose: "signup" }),
      });
      if (!otpResponse.ok) {
        setError(await getProviderError(otpResponse, "We couldn’t send your final verification code. Please try again."));
        return;
      }
      setOtpContext({ channel: "phone", purpose: "signup", destination: signupFullPhone, next: "complete" });
      setResendSeconds(30);
      return;
    }
    if (result?.authenticated === true && await hasSecureSession()) {
      setStep("complete");
      return;
    }
    setError("The sign-up service didn’t establish a secure session. Please try again.");
  }

  async function verifyOtp(code: string) {
    if (!otpContext) return;
    setError("");
    if (!authApiUrl) {
      setError("Phone sign-in isn’t configured yet. Ask your HUSH administrator to connect an OTP provider to continue.");
      return;
    }

    setLoading(true);
    try {
      const payload = otpContext.channel === "email"
        ? {
            phoneNumber: signupFullPhone,
            email: otpContext.destination,
            channel: "email",
            purpose: "signup",
            code,
          }
        : { phoneNumber: otpContext.destination, purpose: otpContext.purpose, code };

      const response = await fetch(`${authApiUrl}/otp/verify`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "That code didn’t work. Check it and try again."));
        return;
      }

      const result = await readAuthResult(response);
      if (result?.verified !== true) {
        setError("That code didn’t work. Check it and try again.");
        return;
      }

      if (otpContext.next === "send-phone-otp") {
        await sendSignupPhoneCode();
        return;
      }
      if (otpContext.next === "create-account") {
        await createAccount();
        return;
      }
      if (!await hasSecureSession()) {
        setError("Your code was verified, but the service didn’t establish a secure session. Please contact support.");
        return;
      }
      setStep("complete");
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    if (!otpContext || loading) return;
    setError("");
    if (!authApiUrl) {
      setError("Phone sign-in isn’t configured yet. Ask your HUSH administrator to connect an OTP provider to continue.");
      return;
    }
    setLoading(true);
    try {
      const payload = otpContext.channel === "email"
        ? {
            phoneNumber: signupFullPhone,
            email: otpContext.destination,
            channel: "email",
            purpose: "signup",
          }
        : { phoneNumber: otpContext.destination, purpose: otpContext.purpose };
      const response = await fetch(`${authApiUrl}/otp/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "We couldn’t resend your code. Please try again."));
        return;
      }
      setResendSeconds(30);
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function goBack() {
    setError("");
    if (step === "otp") {
      if (otpContext?.purpose === "signup") {
        setOtpContext(null);
        setStep("signup");
        return;
      }
      setOtpContext(null);
      setStep("phone");
      return;
    }
    setStep("welcome");
  }

  function beginGoogleSignIn() {
    setError("");
    const url = getGoogleAuthUrl(returnTo);
    if (!url) {
      setError("Google sign-in isn’t configured yet. Ask your HUSH administrator to connect Google OAuth.");
      return;
    }
    window.location.assign(url);
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError("Enter your phone or college email and password.");
      return;
    }
    if (!authApiUrl) {
      setError("Login isn’t configured yet. Connect a production authentication service to continue.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${authApiUrl}/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "We couldn’t sign you in. Check your details and try again."));
        return;
      }
      const result = await readAuthResult(response);
      if (result?.authenticated !== true || !await hasSecureSession()) {
        setError("The sign-in service didn’t establish a secure session. Please try again.");
        return;
      }
      setPassword("");
      setStep("complete");
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function hasSecureSession() {
    if (!authApiUrl) return false;
    try {
      const response = await fetch(`${authApiUrl}/session`, { credentials: "include", cache: "no-store" });
      if (!response.ok) return false;
      const result = await readAuthResult(response);
      return result?.authenticated === true;
    } catch {
      return false;
    }
  }

  return (
    <main className="hush-auth">
      <section className="hush-story" aria-label="About HUSH">
        <HushLogo />
        <div className="story-copy">
          <span className="story-eyebrow"><span aria-hidden="true" /> YOUR CAMPUS, UNCENSORED.</span>
          <h1>Your campus.<br />Your voice.</h1>
          <p>Your identity stays yours.</p>
        </div>
        <ParticleAnimation />
        <span className="story-caption">A little more honest. A little more you.</span>
      </section>

      <section className="hush-auth-panel" aria-label="Sign in to HUSH">
        <div className="auth-panel-top">
          <HushLogo className="auth-mobile-logo" />
          <ThemeToggle className="auth-theme-toggle" />
        </div>

        {step === "welcome" ? (
          <div className="auth-panel-inner">
            <AuthenticationCard
              error={error}
              onGoogle={beginGoogleSignIn}
              onLogin={() => changeStep("login")}
              onOpenLegal={setLegalDocument}
              onPhone={() => openPhoneLogin("login")}
              onSignup={() => changeStep("signup")}
            />
            <p className="panel-note">A space for your campus, made for you.</p>
          </div>
        ) : (
          <div className={`auth-card auth-card--${step}`}>
            {step !== "complete" && (
              <button className="auth-back" type="button" onClick={goBack} aria-label="Go back">
                <ArrowLeft size={17} aria-hidden="true" />
              </button>
            )}

            {step === "login" && (
              <LoginForm
                error={error}
                identifier={identifier}
                loading={loading}
                onGoogle={beginGoogleSignIn}
                onIdentifier={setIdentifier}
                onPassword={setPassword}
                onPhone={() => openPhoneLogin("login")}
                onSignup={() => changeStep("signup")}
                onSubmit={submitLogin}
                onTogglePassword={() => { setError(""); setShowPasswordLogin((open) => !open); }}
                password={password}
                showPassword={showPasswordLogin}
              />
            )}

            {step === "signup" && (
              <SignupForm
                countryCode={countryCode}
                error={error}
                fields={signup}
                loading={loading}
                onChange={(field, value) => setSignup((current) => ({ ...current, [field]: value }))}
                onCountryCode={setCountryCode}
                onGoogle={beginGoogleSignIn}
                onLogin={() => changeStep("login")}
                onOpenLegal={setLegalDocument}
                onSubmit={submitSignup}
              />
            )}

            {step === "phone" && (
              <PhoneLogin
                countryCode={countryCode}
                phone={phone}
                purpose={phonePurpose}
                error={error}
                loading={loading}
                onCountryCode={setCountryCode}
                onPhone={(value) => setPhone(value.replace(/\D/g, "").slice(0, 15))}
                onGoogle={beginGoogleSignIn}
                onLogin={() => changeStep("login")}
                onSubmit={submitPhone}
              />
            )}

            {step === "otp" && otpContext && (
              <OTPVerification
                key={`${otpContext.channel}-${otpContext.next}-${otpContext.destination}`}
                channel={otpContext.channel}
                destination={otpContext.destination}
                error={error}
                loading={loading}
                resendSeconds={resendSeconds}
                onVerify={verifyOtp}
                onResend={resendOtp}
              />
            )}

            {step === "complete" && <CompletionScreen onContinue={() => window.location.replace(returnTo)} />}

            {step !== "complete" && <AuthFooter onOpenLegal={setLegalDocument} />}
          </div>
        )}
      </section>

      <LegalDialog kind={legalDocument} onClose={closeLegal} />
    </main>
  );
}

function LoginForm({ error, identifier, loading, onGoogle, onIdentifier, onPassword, onPhone, onSignup, onSubmit, onTogglePassword, password, showPassword }: {
  error: string;
  identifier: string;
  loading: boolean;
  onGoogle: () => void;
  onIdentifier: (value: string) => void;
  onPassword: (value: string) => void;
  onPhone: () => void;
  onSignup: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onTogglePassword: () => void;
  password: string;
  showPassword: boolean;
}) {
  return (
    <>
      <div className="card-kicker"><span aria-hidden="true" /> WELCOME BACK</div>
      <h2>Log in to HUSH</h2>
      <p className="card-subtitle">Pick up where your campus left off.</p>

      <div className="auth-actions">
        <PrimaryButton onClick={onPhone}>Continue with Phone <ArrowRight size={17} aria-hidden="true" /></PrimaryButton>
        <SocialLoginButton onClick={onGoogle}><GoogleMark /> Continue with Google</SocialLoginButton>
      </div>
      <p className="auth-support-note">We’ll text you a one-time code. Your number is never shown to other students.</p>
      {error && <ErrorMessage>{error}</ErrorMessage>}

      <div className="auth-divider"><span>or use your password</span></div>
      {!showPassword ? (
        <button className="auth-secondary-link" type="button" onClick={onTogglePassword}>
          Log in with college email &amp; password
        </button>
      ) : (
        <form className="auth-form account-form" onSubmit={onSubmit}>
          <label htmlFor="login-identifier">Phone number or college email</label>
          <input
            id="login-identifier"
            autoComplete="username"
            className="auth-input"
            onChange={(event) => onIdentifier(event.target.value)}
            required
            value={identifier}
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            autoComplete="current-password"
            className="auth-input"
            onChange={(event) => onPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          <PrimaryButton disabled={loading} type="submit">
            {loading ? "Signing in…" : <>Log in <ArrowRight size={16} aria-hidden="true" /></>}
          </PrimaryButton>
        </form>
      )}

      <p className="auth-switch">New to HUSH? <button type="button" onClick={onSignup}>Create an account</button></p>
    </>
  );
}

function SignupForm({ countryCode, error, fields, loading, onChange, onCountryCode, onGoogle, onLogin, onOpenLegal, onSubmit }: {
  countryCode: string;
  error: string;
  fields: SignupFields;
  loading: boolean;
  onChange: (field: keyof SignupFields, value: string | boolean) => void;
  onCountryCode: (code: string) => void;
  onGoogle: () => void;
  onLogin: () => void;
  onOpenLegal: (document: LegalDocumentKind) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <>
      <div className="card-kicker"><span aria-hidden="true" /> YOUR CAMPUS, YOUR VOICE</div>
      <h2>Create your HUSH account</h2>
      <p className="card-subtitle">Your real name and email are never shown on HUSH. Only your anonymous username is.</p>

      <form className="auth-form account-form signup-form" onSubmit={onSubmit} noValidate>
        <div className="auth-field">
          <label htmlFor="signup-name">Full name <span className="field-hint">Never shown publicly</span></label>
          <input
            id="signup-name"
            autoComplete="name"
            className="auth-input"
            maxLength={100}
            onChange={(event) => onChange("fullName", event.target.value)}
            placeholder="For verification only"
            required
            value={fields.fullName}
          />
        </div>

        <div className="auth-field">
          <label htmlFor="signup-email">College email <span className="field-hint">We’ll verify this</span></label>
          <input
            id="signup-email"
            autoComplete="email"
            className="auth-input"
            inputMode="email"
            onChange={(event) => onChange("collegeEmail", event.target.value)}
            placeholder="you@college.edu"
            required
            type="email"
            value={fields.collegeEmail}
          />
        </div>

        <div className="auth-field">
          <label htmlFor="signup-phone">Phone number</label>
          <div className="phone-input">
            <select aria-label="Country calling code" value={countryCode} onChange={(event) => onCountryCode(event.target.value)}>
              {countries.map((country) => <option value={country.code} key={country.code}>{country.code} {country.name}</option>)}
            </select>
            <span className="input-divider" aria-hidden="true" />
            <input
              id="signup-phone"
              autoComplete="tel-national"
              inputMode="tel"
              onChange={(event) => onChange("phone", event.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="Phone number"
              required
              value={fields.phone}
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-college">College / University</label>
          <select
            id="signup-college"
            className="auth-input auth-select"
            onChange={(event) => onChange("college", event.target.value)}
            required
            value={fields.college}
          >
            <option value="">Select your college</option>
            {colleges.map((college) => <option value={college} key={college}>{college}</option>)}
          </select>
          {fields.college === "Other" && (
            <input
              aria-label="Enter your college name"
              className="auth-input auth-input-extra"
              maxLength={140}
              onChange={(event) => onChange("customCollege", event.target.value)}
              placeholder="Enter your college name"
              value={fields.customCollege}
            />
          )}
        </div>

        <div className="auth-field">
          <label htmlFor="signup-username">Anonymous username <span className="field-hint">Visible on posts</span></label>
          <div className="username-input">
            <span aria-hidden="true">@</span>
            <input
              id="signup-username"
              autoComplete="off"
              className="auth-input"
              maxLength={20}
              onChange={(event) => onChange("anonymousUsername", event.target.value.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20))}
              placeholder="quiet_signal"
              required
              value={fields.anonymousUsername}
            />
          </div>
        </div>

        <div className="auth-field-row">
          <div className="auth-field">
            <label htmlFor="signup-password">Password <span className="field-hint">10+ characters</span></label>
            <input
              id="signup-password"
              autoComplete="new-password"
              className="auth-input"
              minLength={10}
              onChange={(event) => onChange("password", event.target.value)}
              required
              type="password"
              value={fields.password}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="signup-confirm">Confirm password</label>
            <input
              id="signup-confirm"
              autoComplete="new-password"
              className="auth-input"
              onChange={(event) => onChange("confirmPassword", event.target.value)}
              required
              type="password"
              value={fields.confirmPassword}
            />
          </div>
        </div>

        <div className="terms-row">
          <input
            id="signup-terms"
            type="checkbox"
            checked={fields.acceptedTerms}
            onChange={(event) => onChange("acceptedTerms", event.target.checked)}
            required
          />
          <label htmlFor="signup-terms">I agree to the Terms of Service and Privacy Policy.</label>
        </div>
        <p className="terms-links">
          <button type="button" className="legal-link" onClick={() => onOpenLegal("terms")}>Read Terms of Service</button>
          <span aria-hidden="true">·</span>
          <button type="button" className="legal-link" onClick={() => onOpenLegal("privacy")}>Read Privacy Policy</button>
        </p>

        {error && <ErrorMessage>{error}</ErrorMessage>}
        <PrimaryButton disabled={loading} type="submit">
          {loading ? <><span className="loading-spinner" aria-hidden="true" /> Sending code…</> : <>Verify college email <ArrowRight size={16} aria-hidden="true" /></>}
        </PrimaryButton>
      </form>

      <div className="auth-divider"><span>or</span></div>
      <SocialLoginButton onClick={onGoogle} disabled={loading}><GoogleMark /> Continue with Google</SocialLoginButton>
      <p className="auth-switch">Already on HUSH? <button type="button" onClick={onLogin}>Log in</button></p>
    </>
  );
}

export function PhoneLogin({ countryCode, phone, purpose = "login", error, loading, onCountryCode, onPhone, onGoogle, onLogin, onSubmit }: {
  countryCode: string;
  phone: string;
  purpose?: PhonePurpose;
  error: string;
  loading: boolean;
  onCountryCode: (code: string) => void;
  onPhone: (phone: string) => void;
  onGoogle?: () => void;
  onLogin?: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <>
      <div className="card-kicker"><span aria-hidden="true" /> {purpose === "signup" ? "SIGN UP WITH PHONE" : "STEP 1 OF 2"}</div>
      <h2>Your number,<br />your way in.</h2>
      <p className="card-subtitle">We’ll text you a one-time code. Your number is never shown to other students.</p>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <label htmlFor="phone-number">Phone number</label>
        <div className="phone-input">
          <select aria-label="Country calling code" value={countryCode} onChange={(event) => onCountryCode(event.target.value)}>
            {countries.map((country) => <option value={country.code} key={country.code}>{country.code} {country.name}</option>)}
          </select>
          <span className="input-divider" aria-hidden="true" />
          <input
            autoComplete="tel-national"
            id="phone-number"
            inputMode="tel"
            onChange={(event) => onPhone(event.target.value)}
            placeholder="Phone number"
            value={phone}
          />
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <PrimaryButton type="submit" disabled={loading}>
          {loading ? <><span className="loading-spinner" aria-hidden="true" /> Sending code…</> : <>Send verification code <ArrowRight size={17} aria-hidden="true" /></>}
        </PrimaryButton>
      </form>
      {onGoogle && (
        <>
          <div className="auth-divider"><span>or</span></div>
          <SocialLoginButton onClick={onGoogle} disabled={loading}><GoogleMark /> Continue with Google</SocialLoginButton>
        </>
      )}
      {onLogin && <p className="auth-switch">Remembered your password? <button type="button" onClick={onLogin}>Log in another way</button></p>}
      <p className="fine-print">Standard message and data rates may apply.</p>
    </>
  );
}

export function OTPVerification({ destination, channel, error, loading, resendSeconds, onVerify, onResend }: {
  destination: string;
  channel: "email" | "phone";
  error: string;
  loading: boolean;
  resendSeconds: number;
  onVerify: (code: string) => void;
  onResend: () => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ""));
  const code = digits.join("");
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function updateDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    setDigits((current) => current.map((existing, position) => (position === index ? digit : existing)));
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === "ArrowLeft" && index > 0) { event.preventDefault(); inputRefs.current[index - 1]?.focus(); }
    if (event.key === "ArrowRight" && index < 5) { event.preventDefault(); inputRefs.current[index + 1]?.focus(); }
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    setDigits(Array.from({ length: 6 }, (_, index) => pasted[index] ?? ""));
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== 6) return;
    onVerify(code);
  }

  return (
    <>
      <div className="card-kicker"><span aria-hidden="true" /> {channel === "email" ? "VERIFY COLLEGE EMAIL" : "VERIFY YOUR PHONE"}</div>
      <h2>{channel === "email" ? <>Check your<br />inbox.</> : <>Check your<br />messages.</>}</h2>
      <p className="card-subtitle">
        Enter the 6-digit code we sent to <strong>{destination}</strong>.
        {channel === "email" ? " Next, we’ll verify your phone number." : ""}
      </p>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="otp-digit-0">Verification code</label>
        <div className="otp-inputs" onPaste={handlePaste} role="group" aria-label="6-digit verification code">
          {Array.from({ length: 6 }, (_, index) => (
            <input
              aria-label={`Digit ${index + 1} of 6`}
              autoComplete={index === 0 ? "one-time-code" : "off"}
              autoFocus={index === 0}
              inputMode="numeric"
              key={index}
              maxLength={1}
              onChange={(event) => updateDigit(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              ref={(element) => { inputRefs.current[index] = element; }}
              type="text"
              value={code[index] || ""}
            />
          ))}
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <PrimaryButton type="submit" disabled={loading || code.length !== 6}>
          {loading ? <><span className="loading-spinner" aria-hidden="true" /> Verifying…</> : <>Verify code <ArrowRight size={17} aria-hidden="true" /></>}
        </PrimaryButton>
      </form>
      <p className="resend-note">
        Didn’t get a code?{" "}
        {resendSeconds > 0
          ? <span>Resend in 00:{String(resendSeconds).padStart(2, "0")}</span>
          : <button type="button" onClick={onResend} disabled={loading}>Resend code</button>}
      </p>
    </>
  );
}

export function AuthFooter({ onOpenLegal }: { onOpenLegal?: (document: LegalDocumentKind) => void }) {
  return (
    <p className="auth-footer">
      By continuing, you agree to our{" "}
      {onOpenLegal
        ? <button type="button" className="legal-link" onClick={() => onOpenLegal("terms")}>Terms of Service</button>
        : <span>Terms of Service</span>}
      {" "}and{" "}
      {onOpenLegal
        ? <button type="button" className="legal-link" onClick={() => onOpenLegal("privacy")}>Privacy Policy</button>
        : <span>Privacy Policy</span>}.
    </p>
  );
}

function CompletionScreen({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="completion-screen">
      <div className="completion-icon" aria-hidden="true"><Check size={21} /></div>
      <div className="card-kicker"><span aria-hidden="true" /> SECURE SIGN-IN</div>
      <h2>You’re in.</h2>
      <p className="card-subtitle">Your secure sign-in is complete. Taking you back to your campus conversation.</p>
      <p className="completion-note">Your anonymous identity is yours to shape.</p>
      <button className="auth-primary completion-action" onClick={onContinue} type="button">
        Continue to HUSH <ArrowRight size={17} aria-hidden="true" />
      </button>
    </div>
  );
}

export function GoogleAuthCallback() {
  const [searchParams] = useSearchParams();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function confirmSession() {
      if (!authApiUrl) {
        setError("Google sign-in isn’t configured yet. Please try phone sign-in or contact support.");
        setLoading(false);
        return;
      }
      try {
        const response = await fetch(`${authApiUrl}/session`, { credentials: "include", cache: "no-store" });
        const result = response.ok ? await readAuthResult(response) : null;
        if (!active) return;
        if (result?.authenticated !== true) {
          setError("Google sign-in didn’t establish a secure session. Please try again.");
          setLoading(false);
          return;
        }
        window.location.replace(returnTo);
      } catch {
        if (active) {
          setError("We couldn’t reach the sign-in service. Check your connection and try again.");
          setLoading(false);
        }
      }
    }
    void confirmSession();
    return () => { active = false; };
  }, [returnTo]);

  return (
    <main className="auth-callback-screen">
      <HushLogo />
      {loading ? (<p><span className="loading-spinner" aria-hidden="true" /> Finishing secure sign-in…</p>) : (
        <>
          <p className="auth-error" role="alert">{error}</p>
          <Link className="auth-callback-back" to="/auth"><ArrowLeft size={16} aria-hidden="true" /> Back to sign in</Link>
        </>
      )}
    </main>
  );
}

function ErrorMessage({ children }: { children: ReactNode }) {
  return <p className="auth-error" role="alert">{children}</p>;
}

async function getProviderError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { message?: string; error?: string };
    if (typeof body.message === "string" && body.message.trim()) return body.message;
    if (typeof body.error === "string" && body.error.trim()) return body.error;
    return fallback;
  } catch {
    return fallback;
  }
}

async function readAuthResult(response: Response): Promise<AuthResult | null> {
  try {
    const result = await response.json();
    return result && typeof result === "object" ? result as AuthResult : null;
  } catch {
    return null;
  }
}
