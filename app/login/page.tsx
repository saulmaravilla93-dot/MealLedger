import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { configured, supabase } from "@/lib/supabase";
import { emailAuth, oauth } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const ready = configured();
  if (ready && (await (await supabase()).auth.getUser()).data.user) redirect("/dashboard");
  const { message } = await searchParams;
  return <main className="login-shell">
    <Brand />
    <section className="panel login-panel">
      <p className="eyebrow">EVERY INGREDIENT COUNTS</p>
      <h1>Your recipe ledger</h1>
      <p className="muted">Sign in to save recipes and pick up where you left off.</p>
      {(!ready || message) && <p className="notice" role="status">{!ready ? "Email sign-in is unavailable until Supabase is configured." : message}</p>}
      <form action={emailAuth} className="stack">
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={!ready} /></label>
        <label>Password<input name="password" type="password" minLength={8} maxLength={72} required disabled={!ready} /></label>
        <div className="actions">
          <button className="primary" name="intent" value="login" disabled={!ready}>Sign in</button>
          <button className="outline" name="intent" value="signup" disabled={!ready}>Create account</button>
        </div>
      </form>
      <form action={oauth} className="stack social">
        {([["google", "Google", process.env.ENABLE_GOOGLE_OAUTH], ["azure", "Microsoft", process.env.ENABLE_AZURE_OAUTH]] as const).map(([provider, label, enabled]) =>
          <button key={provider} className="outline" name="provider" value={provider} disabled={!ready || enabled !== "true"}>{ready && enabled === "true" ? "Continue with " + label : label + " unavailable"}</button>)}
      </form>
      <Link href="/" className="text-link">← Use the guest calculator</Link>
    </section>
  </main>;
}
