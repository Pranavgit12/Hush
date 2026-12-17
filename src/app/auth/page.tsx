import { AuthForm } from "./auth-form";

type AuthMode = "signup" | "login" | "reset" | "update-password";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const mode: AuthMode = ["signup", "login", "reset", "update-password"].includes(params.mode ?? "")
    ? params.mode as AuthMode
    : "signup";
  const callbackError = params.error === "confirmation"
    ? "That verification link is invalid or expired. Request a new one and try again."
    : params.error === "configuration"
      ? "Hush authentication is not configured for this environment yet."
      : undefined;
  const candidate = params.returnTo ?? "/app";
  let returnTo = "/app";
  if (candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\")) {
    try {
      const destination = new URL(candidate, "https://hush.invalid");
      if (destination.origin === "https://hush.invalid") returnTo = `${destination.pathname}${destination.search}${destination.hash}`;
    } catch {
      // Keep the safe default destination.
    }
  }
  return <AuthForm mode={mode} callbackError={callbackError} returnTo={returnTo} />;
}

