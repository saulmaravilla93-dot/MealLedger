"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mode, recipe, type Mode } from "@/lib/meal";
import { configured, supabase } from "@/lib/supabase";

async function authorized() {
  if (!configured()) return null;
  const client = await supabase();
  const { data } = await client.auth.getUser();
  return data.user ? { client, user: data.user } : null;
}
const idSchema = z.string().uuid();

export async function saveRecipe(id: string | null, input: unknown) {
  const parsed = recipe.safeParse(input);
  if (!parsed.success || (id !== null && !idSchema.safeParse(id).success)) return { error: "Check the recipe name, quantities, prices and servings." };
  const session = await authorized();
  if (!session) return { error: "Sign in to save your recipe." };
  const { data, error } = await session.client.rpc("save_meal_recipe", { recipe_id: id, draft: parsed.data });
  if (error || typeof data !== "string") return { error: "Could not save the recipe. Try again." };
  revalidatePath("/dashboard");
  return { id: data };
}

export async function deleteRecipe(id: string) {
  if (!idSchema.safeParse(id).success) return { error: "Invalid recipe." };
  const session = await authorized();
  if (!session) return { error: "Sign in to delete recipes." };
  const { data, error } = await session.client.from("recipes").delete().eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: "Could not delete the recipe." };
  revalidatePath("/dashboard");
  return {};
}

export async function saveMode(value: Mode) {
  if (!mode.safeParse(value).success) return { error: "Invalid mode." };
  const session = await authorized();
  if (!session) return { error: "Sign in to save your preferred mode." };
  const { error } = await session.client.from("profiles").upsert({ id: session.user.id, mode: value });
  return error ? { error: "Could not save your preferred mode." } : {};
}
