import { ArrowLeft, ArrowUpRight, ArrowRight, Apple } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import "./auth.css";

type AuthStep = "welcome" | "phone" | "otp" | "complete";

const particles = [
  [42, 133], [75, 96], [110, 150], [146, 104], [180, 161], [216, 115], [251, 151], [288, 92],
  [322, 143], [358, 106], [393, 161], [427, 113], [462, 148], [500, 94], [535, 131], [65, 198],
  [123, 214], [194, 202], [267, 213], [339, 199], [410, 218], [484, 202], [153, 57], [370, 53],
];

const connections = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10],
  [10, 11], [11, 12], [12, 13], [13, 14], [0, 15], [2, 16], [4, 17], [6, 18],
  [8, 19], [10, 20], [12, 21], [3, 22], [10, 23], [15, 16], [16, 17], [17, 18],
  [18, 19], [19, 20], [20, 21], [22, 3], [23, 9],
];

const countries = [
  { code: "+91", name: "India" },
  { code: "+1", name: "United States" },
  { code: "+44", name: "United Kingdom" },
  { code: "+61", name: "Australia" },
];

const authApiUrl = import.meta.env.VITE_AUTH_API_URL?.replace(/\/+$/, "");
const appleAuthUrl = import.meta.env.VITE_APPLE_AUTH_URL;

export function AuthExperience() {
  const [step, setStep] = useState<AuthStep>("welcome");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const fullPhone = `${countryCode}${phone.replace(/\D/g, "")}`;

  async function sendOtp(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setError("");

    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      setError("Enter a valid phone number to continue.");
      return;
    }
    if (!authApiUrl) {
      setError("Phone sign-in is not configured yet. Connect an OTP provider to continue.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${authApiUrl}/otp/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: fullPhone }),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "We couldn’t send your code. Please try again."));
        return;
      }
      setStep("otp");
      setResendSeconds(30);
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(code: string) {
    setError("");
    if (!authApiUrl) {
      setError("Phone sign-in is not configured yet. Connect an OTP provider to continue.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${authApiUrl}/otp/verify`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: fullPhone, code }),
      });
      if (!response.ok) {
        setError(await getProviderError(response, "That code didn’t work. Check it and try again."));
        return;
      }

      let result: { verified?: boolean };
      try {
        result = await response.json() as { verified?: boolean };
      } catch {
        setError("The sign-in service returned an invalid response. Please try again.");
        return;
      }
      if (!result || typeof result !== "object" || result.verified !== true) {
        setError("That code didn’t work. Check it and try again.");
        return;
      }
      setStep("complete");
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function goBack() {
    setError("");
    setStep((current) => current === "otp" ? "phone" : "welcome");
  }

  return (
    <main className="hush-auth">
      <section className="hush-story" aria-label="About HUSH">
        <HushLogo />
        <div className="story-copy">
          <span className="story-eyebrow"><span aria-hidden="true" /> YOUR CAMPUS, UNCENSORED</span>
          <h1>Your campus.<br />Your voice.</h1>
          <p>Your identity stays yours.</p>
        </div>
        <ParticleAnimation />
        <span className="story-caption">A little more honest. A little more you.</span>
      </section>

      <section className="hush-auth-panel" aria-label="Sign in">
        <div className="auth-card">
          <div className="mobile-brand">
            <HushLogo />
            {step === "welcome" && <ParticleAnimation />}
          </div>
          {step !== "welcome" && step !== "complete" && (
            <button className="auth-back" type="button" onClick={goBack} aria-label="Go back">
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
          )}
          {step === "welcome" && (
            <WelcomeScreen onPhone={() => { setError(""); setStep("phone"); }} />
          )}
          {step === "phone" && (
            <PhoneLogin
              countryCode={countryCode}
              phone={phone}
              error={error}
              loading={loading}
              onCountryCode={setCountryCode}
              onPhone={(value) => setPhone(value.replace(/\D/g, "").slice(0, 15))}
              onSubmit={sendOtp}
            />
          )}
          {step === "otp" && (
            <OTPVerification
              phone={fullPhone}
              error={error}
              loading={loading}
              resendSeconds={resendSeconds}
              onVerify={verifyOtp}
              onResend={() => sendOtp()}
            />
          )}
          {step === "complete" && <CompletionScreen phone={fullPhone} />}
          <AuthFooter />
        </div>
        {step === "welcome" && <p className="panel-note">A space for your campus, made for you.</p>}
      </section>
    </main>
  );
}

export function HushLogo() {
  return (
    <a className="hush-logo" href="/" aria-label="HUSH home">
      <span className="logo-symbol" aria-hidden="true"><i /><i /><i /></span>
      <span>hush</span>
    </a>
  );
}

export function ParticleAnimation() {
  return (
    <div className="particle-field" aria-hidden="true">
      <svg viewBox="0 0 576 270" role="presentation">
        <g className="particle-lines">
          {connections.map(([from, to]) => (
            <line
              key={`${from}-${to}`}
              x1={particles[from][0]}
              y1={particles[from][1]}
              x2={particles[to][0]}
              y2={particles[to][1]}
            />
          ))}
        </g>
        <g>
          {particles.map(([cx, cy], index) => (
            <circle className="particle-dot" key={`${cx}-${cy}`} cx={cx} cy={cy} r={index % 5 === 0 ? 2 : 1.4} style={{ animationDelay: `${(index % 8) * -0.55}s` }} />
          ))}
        </g>
      </svg>
    </div>
  );
}

function WelcomeScreen({ onPhone }: { onPhone: () => void }) {
  return (
    <>
      <div className="card-kicker"><span /> YOUR SPACE TO SPEAK</div>
      <h2>Welcome to HUSH</h2>
      <p className="card-subtitle">Speak freely. Connect anonymously.</p>
      <div className="auth-actions">
        <PrimaryButton onClick={onPhone}>Continue with Phone <ArrowRight size={17} aria-hidden="true" /></PrimaryButton>
        <Link className="auth-social demo-login" to="/app">
          Continue with demo account <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <p className="demo-login-note">Temporary demo access. Your journal stays in this browser.</p>
        {appleAuthUrl && (
          <SocialLoginButton onClick={() => window.location.assign(appleAuthUrl)}>
            <Apple size={18} fill="currentColor" aria-hidden="true" /> Continue with Apple
          </SocialLoginButton>
        )}
      </div>
      <p className="privacy-note"><span className="privacy-mark" aria-hidden="true">✳</span> Your identity is yours. Always.</p>
    </>
  );
}

export function PrimaryButton({ children, onClick, disabled, type = "button" }: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return <button className="auth-primary" type={type} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function SocialLoginButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button className="auth-social" type="button" onClick={onClick}>{children}</button>;
}

export function PhoneLogin({ countryCode, phone, error, loading, onCountryCode, onPhone, onSubmit }: {
  countryCode: string;
  phone: string;
  error: string;
  loading: boolean;
  onCountryCode: (code: string) => void;
  onPhone: (phone: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <>
      <div className="card-kicker"><span /> STEP 1 OF 2</div>
      <h2>Your number,<br />your way in.</h2>
      <p className="card-subtitle">We’ll text you a one-time code. Your number is never shown to other students.</p>
      <form className="auth-form" onSubmit={onSubmit}>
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
      <p className="fine-print">Standard message and data rates may apply.</p>
    </>
  );
}

export function OTPVerification({ phone, error, loading, resendSeconds, onVerify, onResend }: {
  phone: string;
  error: string;
  loading: boolean;
  resendSeconds: number;
  onVerify: (code: string) => void;
  onResend: () => void;
}) {
  const [code, setCode] = useState("");
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function updateDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = code.split("");
    next[index] = digit;
    const updated = next.join("").slice(0, 6);
    setCode(updated);
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !code[index] && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === "ArrowLeft" && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === "ArrowRight" && index < 5) inputRefs.current[index + 1]?.focus();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    setCode(pasted);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== 6) return;
    onVerify(code);
  }

  return (
    <>
      <div className="card-kicker"><span /> STEP 2 OF 2</div>
      <h2>Check your<br />messages.</h2>
      <p className="card-subtitle">Enter the 6-digit code we sent to <strong>{phone}</strong>.</p>
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="otp-digit-0">Verification code</label>
        <div className="otp-inputs" onPaste={handlePaste} role="group" aria-label="6-digit verification code">
          {Array.from({ length: 6 }, (_, index) => (
            <input
              aria-label={`Digit ${index + 1} of 6`}
              autoComplete={index === 0 ? "one-time-code" : "off"}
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
          {loading ? <><span className="loading-spinner" aria-hidden="true" /> Verifying…</> : <>Verify number <ArrowRight size={17} aria-hidden="true" /></>}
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

export function AuthFooter() {
  return <p className="auth-footer">By continuing, you agree to our <span>Terms</span> &amp; <span>Privacy Policy</span>.</p>;
}

function CompletionScreen({ phone }: { phone: string }) {
  return (
    <div className="completion-screen">
      <div className="completion-icon" aria-hidden="true"><ArrowUpRight size={23} /></div>
      <div className="card-kicker"><span /> NUMBER VERIFIED</div>
      <h2>You’re in.</h2>
      <p className="card-subtitle">Your number {phone} is verified. Next up: finding your campus community.</p>
      <Link className="auth-primary completion-action" to="/app">Explore campus <ArrowRight size={17} aria-hidden="true" /></Link>
      <p className="completion-note">Your anonymous identity is yours to shape.</p>
    </div>
  );
}

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return <p className="auth-error" role="alert">{children}</p>;
}

async function getProviderError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { message?: string };
    return typeof body.message === "string" && body.message.trim() ? body.message : fallback;
  } catch {
    return fallback;
  }
}
