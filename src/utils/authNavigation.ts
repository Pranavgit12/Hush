import { spotlightPosts } from "../data/spotlightPosts";

export function spotlightReturnTo(postId?: string) {
  if (!postId) return "/#spotlight";
  return `/?focus=${encodeURIComponent(postId)}#spotlight`;
}

export function sanitizeReturnTo(value: string | null) {
  if (!value) return "/";

  try {
    const url = new URL(value, "https://hush.invalid");
    if (url.origin !== "https://hush.invalid" || url.pathname !== "/") return "/";
    if (url.hash && url.hash !== "#spotlight") return "/";

    const focus = url.searchParams.get("focus");
    if (url.searchParams.size > 1 || (focus && !spotlightPosts.some((post) => post.id === focus))) return "/";
    return `/${focus ? `?focus=${encodeURIComponent(focus)}` : ""}${url.hash}`;
  } catch {
    return "/";
  }
}

export function getGoogleAuthUrl(returnTo: string) {
  const configuredUrl = process.env.NEXT_PUBLIC_GOOGLE_AUTH_URL;
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl, window.location.origin);
    if (url.protocol !== "https:" && url.origin !== window.location.origin) return null;
    url.searchParams.set("returnTo", returnTo);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("returnTo", returnTo);
    url.searchParams.set("callbackUrl", callback.toString());
    return url.toString();
  } catch {
    return null;
  }
}
