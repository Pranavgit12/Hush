import Link from "next/link";

export default function InstallGuidePage() {
  return (
    <main className="install-guide">
      <Link className="next-auth-brand" href="/">Hush</Link>
      <span className="install-eyebrow">Hush on iPhone</span>
      <h1>Add Hush to your Home Screen</h1>
      <p>Hush opens as a web app in standalone mode. It still uses Safari and the same Hush account as your laptop.</p>
      <ol>
        <li>Open this page in <strong>Safari</strong> on your iPhone.</li>
        <li>Tap the <strong>Share</strong> button.</li>
        <li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
      </ol>
      <p className="install-note">iPhone web apps have browser limits. Push notifications, background activity, and some media behavior can differ from Android or a native app. You can manage Hush notification preferences in your account.</p>
      <Link className="install-back" href="/">Back to Hush</Link>
    </main>
  );
}

