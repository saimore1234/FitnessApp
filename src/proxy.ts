import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { HAS_SUPABASE, SUPABASE_ANON_KEY, SUPABASE_URL } from "./lib/env";

/** Refreshes the Supabase session and keeps signed-out visitors on /login. */
export async function proxy(request: NextRequest) {
  if (!HAS_SUPABASE) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const redirect = (to: string) => {
    const res = NextResponse.redirect(new URL(to, request.url));
    for (const cookie of response.cookies.getAll()) res.cookies.set(cookie);
    return res;
  };
  if (!data.user && path !== "/login") return redirect("/login");
  if (data.user && path === "/login") return redirect("/");
  return response;
}

export const config = {
  // API routes authenticate themselves; static and PWA files are public.
  matcher: ["/((?!api/|_next/|icons/|sw\\.js|manifest\\.webmanifest|offline|favicon\\.ico|icon|apple-icon).*)"],
};
