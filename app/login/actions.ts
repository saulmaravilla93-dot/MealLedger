"use server";
import { redirect } from "next/navigation";
import { appUrl, configured, supabase } from "@/lib/supabase";

function feedback(message: string): never {
  redirect("/login?message=" + encodeURIComponent(message));
}

export async function emailAuth(form: FormData) {
  if (!configured()) feedback("Email sign-in is unavailable until Supabase is configured.");
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 72) {
    feedback("Enter a valid email and a password of 8 to 72 characters.");
  }
  const client = await supabase();
  if (form.get("intent") === "signup") {
    const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: appUrl() + "/auth/callback" } });
    if (error) feedback("Could not create an account. Check your details or try again later.");
    if (!data.session) feedback("Check your email for a confirmation link, then sign in.");
  } else {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) feedback("Sign-in failed. Check your email, password and email confirmation.");
  }
  redirect("/dashboard");
}

export async function oauth(form: FormData) {
  const provider = form.get("provider");
  const enabled = provider === "google" ? process.env.ENABLE_GOOGLE_OAUTH : provider === "azure" ? process.env.ENABLE_AZURE_OAUTH : undefined;
  if (!configured() || enabled !== "true" || (provider !== "google" && provider !== "azure")) feedback("This sign-in provider is unavailable.");
  const client = await supabase();
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo: appUrl() + "/auth/callback", scopes: provider === "azure" ? "email" : undefined },
  });
  if (error || !data.url) feedback("Could not start sign-in. Try again later.");
  redirect(data.url);
}

export async function logout() {
  if (configured()) {
    const { error } = await (await supabase()).auth.signOut({ scope: "local" });
    if (error) redirect("/dashboard?message=logout");
  }
  redirect("/");
}
