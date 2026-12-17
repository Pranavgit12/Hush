import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

function safeNext(value: string | null, origin: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/app";
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin) return "/app";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/app";
  }
}

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.redirect(new URL("/auth?error=configuration", request.url));

  const cookieStore = await cookies();
  const supabase = createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        for (const { name, value, options } of items) cookieStore.set(name, value, options);
      },
    },
  });

  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const rawType = request.nextUrl.searchParams.get("type");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/auth?error=confirmation", request.url));
  } else if (tokenHash && ["signup", "email", "recovery", "invite", "magiclink", "email_change"].includes(rawType ?? "")) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType as "signup" | "email" | "recovery" | "invite" | "magiclink" | "email_change",
    });
    if (error) return NextResponse.redirect(new URL("/auth?error=confirmation", request.url));
  } else {
    return NextResponse.redirect(new URL("/auth?error=confirmation", request.url));
  }

  const destination = safeNext(request.nextUrl.searchParams.get("next"), request.nextUrl.origin);
  return NextResponse.redirect(new URL(destination, request.url));
}

