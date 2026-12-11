import { redirect } from "next/navigation";
import { Workspace } from "@/components/workspace";
import { configured, supabase } from "@/lib/supabase";
import type { Mode, Recipe } from "@/lib/meal";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!configured()) redirect("/login");
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const [recipes, profile] = await Promise.all([
    client.from("recipes").select("*,recipe_ingredients(*)").order("updated_at", { ascending: false }).order("position", { referencedTable: "recipe_ingredients" }),
    client.from("profiles").select("mode").eq("id", user.id).maybeSingle(),
  ]);
  const saved = (recipes.data ?? []).map(({ recipe_ingredients, ...record }) => ({ id: record.id as string, draft: { ...record, ingredients: recipe_ingredients } as Recipe }));
  const signoutFailed = (await searchParams).message === "logout";
  return <Workspace signedIn aiEnabled={!!process.env.OPENAI_API_KEY} initialMode={(profile.data?.mode ?? "personal") as Mode} saved={saved}
    initialNotice={recipes.error || profile.error ? "Some saved data could not load. Refresh to try again." : signoutFailed ? "Could not sign out. Try again." : ""} />;
}
