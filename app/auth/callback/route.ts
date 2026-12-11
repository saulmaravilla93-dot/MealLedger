import { NextRequest, NextResponse } from "next/server";
import { appUrl, configured, supabase } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (configured() && code && !(await (await supabase()).auth.exchangeCodeForSession(code)).error) {
    return NextResponse.redirect(appUrl() + "/dashboard");
  }
  return NextResponse.redirect(appUrl() + "/login?message=Sign-in+link+expired+or+could+not+be+verified.");
}
