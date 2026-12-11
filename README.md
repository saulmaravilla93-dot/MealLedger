# MealLedger

Every ingredient counts. A meal-budget and recipe-pricing calculator built with Next.js and Supabase.

The home page runs a guest calculator in memory. Sign in to save recipes. Sample prices are illustrative USD figures.

## Run locally

Use Node.js 22 or newer. From this folder run `npm ci`, then `npm run dev`, and open http://localhost:3000. Run `npm test` for calculation tests and `npm run build` for the production build.

Copy `.env.example` to `.env.local` and enter the Supabase project URL and publishable key. Run `supabase/schema.sql` once in a fresh project's SQL Editor. Run `supabase/verify.sql` as the database administrator to exercise persistence and access control in a transaction that rolls back.

## Host and configure sign-in

1. Import this repository into Vercel as a Next.js project. Add the Supabase URL and publishable key in Environment Variables and set `APP_URL` to the permanent Vercel URL.
2. In Supabase Authentication → URL Configuration, set the Site URL to the permanent Vercel URL. Add that URL followed by `/auth/callback` to Redirect URLs. Add `http://localhost:3000/auth/callback` for local development.
3. Enable the Email provider. Set up custom SMTP for public email confirmation. For a closed demo you can disable Confirm email temporarily in the Email provider settings.
4. To enable Google or Microsoft sign-in, configure the provider credentials in Supabase Authentication → Sign In / Providers. Set the corresponding `ENABLE_GOOGLE_OAUTH` or `ENABLE_AZURE_OAUTH` Vercel variable to `true`.
5. To enable extraction, add `OPENAI_API_KEY` as a sensitive Vercel variable, then redeploy. Users can extract five recipes per hour. The manual calculator works without an API key.

Ingredient checkout cost assumes an empty pantry. Enter one row per separately purchased ingredient or combine duplicate quantities before costing. Business packaging, labor, and overhead are entered per batch. Suggested batch price uses the target margin. Revenue assumes every target serving sells at the cent-rounded serving price.

