"use client";
import Link from "next/link";
import { ArrowUpRight, Banknote, Calculator, ChefHat, ClipboardList, House, BriefcaseBusiness, Plus, ShoppingBasket, Sparkles, Trash2, Utensils } from "lucide-react";
import { useState } from "react";
import { Brand } from "./brand";
import { logout } from "@/app/login/actions";
import { deleteRecipe, saveMode, saveRecipe } from "@/app/dashboard/actions";
import { blankIngredient, calculate, emptyRecipe, sample, units, type Draft, type Mode, type Recipe } from "@/lib/meal";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const decimal = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 });
const money = (value: number | null) => value === null ? "—" : usd.format(value);
type Saved = { id: string; draft: Recipe };

function NumberField({ title, value, onChange, min = 0, max = 1e8, step = "any" }: {
  title: string; value: number | null; onChange: (value: number | null) => void; min?: number; max?: number; step?: number | "any";
}) {
  return <label>{title}<input type="number" min={min} max={max} step={step} value={value ?? ""} onChange={event => onChange(event.currentTarget.value === "" ? null : event.currentTarget.valueAsNumber)} /></label>;
}

export function Workspace({ signedIn = false, aiEnabled = false, initialMode = "personal", saved = [], initialNotice = "" }: {
  signedIn?: boolean; aiEnabled?: boolean; initialMode?: Mode; saved?: Saved[]; initialNotice?: string;
}) {
  const [mode, setMode] = useState(initialMode);
  const [draft, setDraft] = useState<Draft>(sample);
  const [id, setId] = useState<string | null>(null);
  const [isSample, setIsSample] = useState(true);
  const [notice, setNotice] = useState(initialNotice);
  const [busy, setBusy] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [text, setText] = useState("");
  const [review, setReview] = useState(false);
  const [showRecipes, setShowRecipes] = useState(false);
  const results = calculate(draft, mode);

  function load(value: Draft, recipeId: string | null = null, example = false) {
    setDraft(value); setId(recipeId); setIsSample(example); setNotice(""); setReview(false);
  }
  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
  }
  function itemChange(index: number, patch: Partial<Draft["ingredients"][number]>) {
    setDraft(current => ({ ...current, ingredients: current.ingredients.map((item, i) => i === index ? { ...item, ...patch } : item) }));
  }
  async function run(action: () => Promise<void>) {
    setBusy(true); setNotice("");
    try { await action(); }
    catch { setNotice("Something went wrong. Try again."); }
    finally { setBusy(false); }
  }
  function selectMode(value: Mode) {
    if (value === mode) return;
    if (!signedIn) { setMode(value); return; }
    void run(async () => {
      const result = await saveMode(value);
      if (result.error) setNotice(result.error);
      else setMode(value);
    });
  }
  function extract() {
    void run(async () => {
      const response = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const data = await response.json();
      if (!response.ok) { setNotice(data.error); return; }
      load({ ...emptyRecipe, name: data.name, original_servings: data.servings, target_servings: data.servings,
        ingredients: data.ingredients.map((item: { name: string; quantity: number | null; unit: Draft["ingredients"][number]["unit"] | null }) => ({
          ...blankIngredient, ...item, quantity: item.unit ? item.quantity : null, unit: item.unit ?? "g", package_unit: item.unit ?? "g",
        })) });
      setText(""); setPasteOpen(false); setReview(true);
    });
  }

  return <>
    <header className="top"><div className="top-inner"><Brand />
      <nav aria-label="Account" className="actions">
        {signedIn ? <><button className="ghost" aria-expanded={showRecipes} onClick={() => setShowRecipes(!showRecipes)}>Saved recipes</button><form action={logout}><button className="outline">Sign out</button></form></>
          : <Link className="outline" href="/login">Sign in <ArrowUpRight size={15} aria-hidden="true" /></Link>}
      </nav>
    </div></header>
    <main className="shell">
      <section className="hero">
        <div><p className="eyebrow"><span className="dot" /> {signedIn ? "YOUR WORKSPACE" : "GUEST CALCULATOR"}</p>
          <h1>Recipe calculator</h1><p>{signedIn ? "Every ingredient counts." : "Every ingredient counts. Guest edits are cleared on reload."}</p></div>
        <div className="segmented" aria-label="Calculator mode">
          <button disabled={busy} aria-pressed={mode === "personal"} onClick={() => selectMode("personal")}><House size={16} aria-hidden="true" /> Personal</button>
          <button disabled={busy} aria-pressed={mode === "business"} onClick={() => selectMode("business")}><BriefcaseBusiness size={16} aria-hidden="true" /> Business</button>
        </div>
      </section>
      {showRecipes && <section className="panel library"><h2>Saved recipes</h2>
        {saved.length === 0 && <p className="muted">Your saved recipes will appear here.</p>}
        {saved.map(record => <button key={record.id} className="outline" disabled={busy} onClick={() => { load(record.draft, record.id); setShowRecipes(false); }}>{record.draft.name}</button>)}</section>}
      <div className="summary" aria-label="Cost summary">
        {([
          [Utensils, "Ingredients used", results.consumed, "Value of the amounts in the recipe"],
          [ShoppingBasket, "Shopping total", results.shopping, "Whole packages with an empty pantry"],
          [Calculator, mode === "business" ? "Production total" : "Total meal cost", results.total, mode === "business" ? "Ingredients, packaging, labor and overhead" : "Total value of ingredients used"],
          [Banknote, "Cost per serving", results.perServing, "Based on target servings"],
        ] as const).map(([Icon, title, value, caption], index) => <article key={title} className={"metric " + (index === 1 ? "feature" : "")}>
          <span className="metric-icon"><Icon size={19} aria-hidden="true" /></span><h2>{title}</h2><strong>{money(value)}</strong><p>{caption}</p>
        </article>)}
      </div>
      <div className="workspace">
        <section className="panel editor" aria-labelledby="recipe-heading">
          <div className="section-head">
            <div><h2 id="recipe-heading"><ChefHat size={22} aria-hidden="true" /> Recipe details</h2>{isSample && <p className="sample">Sample recipe · Illustrative USD prices</p>}</div>
            <div className="actions">
              <button className="outline" disabled={busy} onClick={() => load(emptyRecipe)}><Plus size={15} aria-hidden="true" /> New</button>
              <button className="ghost" disabled={busy} onClick={() => load(sample, null, true)}>Load sample</button>
            </div>
          </div>
          <fieldset disabled={busy} className="editor-fields">
            <div className="recipe-fields">
              <label>Recipe name<input maxLength={100} value={draft.name} onChange={e => change("name", e.target.value)} placeholder="Name your recipe" /></label>
              <NumberField title="Original servings" value={draft.original_servings} onChange={v => change("original_servings", v)} min={1} max={1000} step={1} />
              <NumberField title="Target servings" value={draft.target_servings} onChange={v => change("target_servings", v)} min={1} max={1000} step={1} />
            </div>
            {signedIn && aiEnabled && <button className="outline" aria-expanded={pasteOpen} onClick={() => setPasteOpen(!pasteOpen)}><Sparkles size={16} aria-hidden="true" /> Paste recipe with AI</button>}
            {signedIn && !aiEnabled && <p className="muted compact">AI extraction is unavailable. Enter ingredients below.</p>}
            {pasteOpen && <div className="paste stack"><label>Recipe text<textarea rows={5} maxLength={6000} value={text} onChange={e => setText(e.target.value)} /></label>
              <p className="muted compact">Import replaces the current draft. Recipe text is sent to OpenAI for extraction.</p>
              <button className="outline" disabled={text.trim().length < 10} onClick={extract}>Extract ingredients</button></div>}
            {review && <p className="notice">Review the original servings and quantities, then enter package details and prices. Fill in any missing or unsupported measurements.</p>}
            <div className="ingredient-heading"><h3><ClipboardList size={18} aria-hidden="true" /> Ingredients</h3><span>USD</span></div>
            {draft.ingredients.map((item, i) => <div key={i} className="ingredient">
              <div className="ingredient-title"><label>Ingredient {i + 1}<input maxLength={100} value={item.name} onChange={e => itemChange(i, { name: e.target.value })} placeholder="Ingredient name" /></label>
                <button className="icon-button" disabled={draft.ingredients.length <= 1} aria-label={"Remove ingredient " + (i + 1)} onClick={() => change("ingredients", draft.ingredients.filter((_, index) => index !== i))}><Trash2 size={17} /></button></div>
              <div className="ingredient-fields">
                <NumberField title="Quantity" value={item.quantity} min={0.000001} onChange={value => itemChange(i, { quantity: value })} />
                <label>Unit<select value={item.unit} onChange={e => itemChange(i, { unit: e.target.value as typeof item.unit })}>{units.map(u => <option key={u}>{u}</option>)}</select></label>
                <NumberField title="Package size" value={item.package_quantity} min={0.000001} onChange={value => itemChange(i, { package_quantity: value })} />
                <label>Package unit<select value={item.package_unit} onChange={e => itemChange(i, { package_unit: e.target.value as typeof item.unit })}>{units.map(u => <option key={u}>{u}</option>)}</select></label>
                <NumberField title="Package price" value={item.package_price} onChange={value => itemChange(i, { package_price: value })} />
              </div>
              <p className="row-result">{results.rows[i].scaled !== null && <span>{decimal.format(results.rows[i].scaled!)} {item.unit} needed</span>}
                {results.rows[i].issue ? <span className="warning">{results.rows[i].issue}</span> : <><span>{money(results.rows[i].consumed)} used</span><span>{results.rows[i].packages} package(s) · {money(results.rows[i].shopping)} at checkout</span></>}</p>
            </div>)}
            <button className="outline add" disabled={draft.ingredients.length >= 50} onClick={() => change("ingredients", [...draft.ingredients, blankIngredient])}><Plus size={17} aria-hidden="true" /> Add ingredient</button>
          </fieldset>
          <div className="editor-footer actions">
            {signedIn ? <><button className="primary" disabled={busy} onClick={() => void run(async () => { const result = await saveRecipe(id, draft); if (result.id) { setId(result.id); setIsSample(false); setNotice("Recipe saved."); } else setNotice(result.error ?? "Could not save the recipe."); })}>Save recipe</button>
              {id && <button className="danger" disabled={busy} onClick={() => { if (window.confirm("Delete this recipe permanently?")) void run(async () => { const result = await deleteRecipe(id); if (result.error) setNotice(result.error); else { load(emptyRecipe); setNotice("Recipe deleted."); } }); }}>Delete recipe</button>}</>
              : <Link className="text-link" href="/login">Sign in to save your own recipes <ArrowUpRight size={15} /></Link>}
          </div>
          {notice && <p role="status" className="notice">{notice}</p>}
        </section>
        <aside className="panel finances">
          <h2>{mode === "personal" ? <House size={21} aria-hidden="true" /> : <BriefcaseBusiness size={21} aria-hidden="true" />}{mode === "personal" ? "Meal budget" : "Business pricing"}</h2>
          {mode === "personal" ? <>
            <p className="muted">Compare your budget against the cost of buying whole packages.</p>
            <NumberField title="Budget (USD)" value={draft.budget} onChange={v => change("budget", v)} />
            <div className="budget"><span>{results.budgetLeft !== null && results.budgetLeft < 0 ? "Over budget" : "Budget remaining"}</span><strong>{money(results.budgetLeft === null ? null : Math.abs(results.budgetLeft))}</strong></div>
          </> : <>
            <p className="muted">Enter the added costs for the full batch.</p>
            <div className="business-fields">
              <NumberField title="Packaging (USD)" value={draft.packaging} onChange={v => change("packaging", v)} />
              <NumberField title="Labor (USD)" value={draft.labor} onChange={v => change("labor", v)} />
              <NumberField title="Overhead (USD)" value={draft.overhead} onChange={v => change("overhead", v)} />
              <NumberField title="Target margin (%)" value={draft.margin} onChange={v => change("margin", v)} max={99.99} step={0.01} />
            </div>
            <dl className="pricing">
              <div><dt>Suggested batch price</dt><dd>{money(results.price)}</dd></div>
              <div><dt>Selling price per serving</dt><dd>{money(results.revenue !== null && draft.target_servings ? results.revenue / draft.target_servings : null)}</dd></div>
              <div><dt>Revenue at full sell-through</dt><dd>{money(results.revenue)}</dd></div>
              <div><dt>Gross profit</dt><dd>{money(results.profit)}</dd></div>
            </dl>
            <p className="muted compact">Selling price per serving rounds up to the next cent.</p>
          </>}
        </aside>
      </div>
    </main>
    <footer className="footer">MealLedger <span>Every ingredient counts.</span></footer>
  </>;
}
