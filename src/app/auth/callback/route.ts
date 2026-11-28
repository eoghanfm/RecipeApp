import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/";
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const errorCode = searchParams.get("error_code") ?? searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  if (errorCode) {
    const redirectUrl = new URL(nextPath, origin);
    redirectUrl.searchParams.set("auth_error", errorCode);
    if (errorDescription) {
      redirectUrl.searchParams.set("auth_error_desc", errorDescription);
    }
    return NextResponse.redirect(redirectUrl);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(nextPath, origin));
    }

    const redirectUrl = new URL(nextPath, origin);
    redirectUrl.searchParams.set(
      "auth_error",
      error.code ?? "exchange_failed",
    );
    redirectUrl.searchParams.set("auth_error_desc", error.message);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.redirect(new URL(nextPath, origin));
}
