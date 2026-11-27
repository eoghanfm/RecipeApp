# Project Spec: Personal Kitchen & Shareable Recipe App

## Overview & Principles
Build a mobile-first, minimal web app (PWA) for storing personal recipes, cooking from them with built-in timers, logging meal photos, and sharing recipes via frictionless public links.
- **Stack:** Next.js (App Router), TypeScript, Tailwind CSS, Supabase (Postgres, Auth, Storage), and Gemini API (`gemini-2.5-flash` or latest Flash tier) for recipe parsing.
- **UI Philosophy:** Minimal, uncluttered, high contrast, mobile-first. Large tap targets designed for cooking with messy hands. Zero filler dashboards or unnecessary animations.
- **Code Style:** Clean, straightforward, idiomatic code. Avoid over-engineering or unnecessary abstractions.
- **Scope Guard:** Do NOT build a public social feed, user profiles, followers, or comments.

---

## 1. Data Model (Supabase Postgres)
Keep the schema lean so cloning recipes is simple:
- `recipes`:
  - `id` (uuid, PK)
  - `user_id` (uuid, references `auth.users`)
  - `title` (text)
  - `description` (text, nullable)
  - `cover_image_url` (text, nullable)
  - `ingredients` (jsonb array: `{ name, amount, unit, checked? }`)
  - `steps` (jsonb array: `{ order, instruction, timer_seconds? }`)
  - `is_public` (boolean, default `false`)
  - `share_slug` (text, unique, nullable)
  - `forked_from_id` (uuid, nullable, references `recipes.id`)
  - `created_at`, `updated_at` (timestamps)
- `meal_logs`:
  - `id` (uuid, PK), `recipe_id` (uuid, FK), `user_id` (uuid)
  - `photo_url` (text), `notes` (text, e.g., tweaks for next time), `cooked_at` (timestamp)
- `shopping_items`:
  - `id` (uuid, PK), `user_id` (uuid), `name` (text), `amount` (text, nullable), `checked` (boolean, default `false`), `recipe_id` (uuid, nullable)
- `staples`:
  - `id` (uuid, PK), `user_id` (uuid), `name` (text) — static list of always-on-hand items (e.g., salt, oil, soy sauce) so users can filter them out when adding to the shopping list.

---

## 2. Core Features
1. **Recipe Library & Manual Editor:**
   - Clean list/grid of the user's recipes with search.
   - Create, view, edit, and delete recipes with structured ingredients and ordered steps.
2. **AI Recipe Import:**
   - Modal with a text area where the user pastes messy notes, a copied TikTok caption/transcript, or raw recipe text.
   - Server-side API route calls the Gemini API to extract structured JSON (`title`, `ingredients`, `steps`, and `timer_seconds` wherever a duration is mentioned) and pre-fills the recipe editor for review before saving.
3. **Cook Mode:**
   - Full-screen, distraction-free step-by-step view with large text and a quick toggle to peek at ingredients.
   - Use the browser **Screen Wake Lock API** so the phone screen stays awake while cooking.
   - Any step with a duration displays a 1-tap countdown timer (supports multiple running timers, pause/reset, and an audio alert when done).
   - At the final step, show a **"Finished Cooking — Log Photo"** button.
4. **Shopping List & Staples:**
   - Dedicated checkable shopping list with quick manual add and "Clear checked" button.
   - Inside any recipe, an **"Add to Shopping List"** modal pre-selects ingredients (auto-unticking anything matching the user's `staples` list) so they can push missing items in one tap.
5. **Meal Photo Log:**
   - Attach photos + date + short tweak notes to any recipe (accessible both inside the recipe and in a simple chronological "Cooked" gallery tab).
   - Compress images client-side to WebP before uploading to Supabase Storage.

---

## 3. Frictionless Auth, Guest Mode & Sharing
Never show a login wall to a first-time visitor.
1. **Silent Guest Mode:**
   - If an unauthenticated visitor creates a recipe, imports one, or taps **"Save to my kitchen"** on a shared link, silently call `supabase.auth.signInAnonymously()` in the background so their data saves immediately to their device.
2. **1-Tap Account Upgrade (Preserve Data):**
   - Show a subtle, dismissible banner for anonymous users: *"Sign in to back up your recipes across devices and share links."*
   - Support **Continue with Google** (primary) and Email/Password.
   - Link the new login to the existing anonymous session (`supabase.auth.linkIdentity({ provider: 'google' })` or `updateUser()`) so the `user_id` stays identical and all saved recipes carry over. Handle signing into an already-existing account gracefully.
3. **Public Shareable Links (`/r/[slug]`):**
   - Permanent (non-anonymous) users have a **Share** button on their recipes with a **"Public Link"** toggle. Enabling it sets `is_public = true`, generates a short unique `share_slug`, and copies `https://<domain>/r/<slug>`.
   - If an anonymous guest taps Share, prompt them to upgrade their account first.
   - `/r/[slug]` loads with **zero authentication** when `is_public = true`, supports full **Cook Mode** with timers, hides owner edit/delete buttons, includes Open Graph meta tags for clean link previews, and displays a sticky **"Save to my kitchen"** button that clones the recipe into the visitor's own account (`is_public = false`, `forked_from_id` set).

---

## 4. Security (Supabase RLS) & PWA
- **RLS Policies:**
  - `recipes`: Anyone can `SELECT` where `is_public = true`. Authenticated users (including anonymous) can `SELECT/INSERT/UPDATE/DELETE` their own rows (`auth.uid() = user_id`). Block anonymous users from setting `is_public = true` by checking `(auth.jwt()->>'is_anonymous')::boolean IS NOT TRUE`.
  - `meal_logs`, `shopping_items`, `staples`: Strictly private (`auth.uid() = user_id`).
- **PWA:** Include a valid `manifest.json`, app icons, and mobile viewport meta tags so users can "Add to Home Screen" on iOS and Android.

---

## 5. Build Order (Vertical Slices)
Build and verify one slice at a time—do not skip ahead until the current slice runs cleanly:
1. **Slice 1 — Scaffold & Auth:** Init Next.js + Tailwind + Supabase client, database SQL migrations + RLS policies, silent anonymous sign-in helper, and basic bottom-nav layout (`Recipes`, `Shopping`, `Cooked`).
2. **Slice 2 — Recipe CRUD & AI Import:** Create/view/edit/delete recipes + Gemini API import modal.
3. **Slice 3 — Cook Mode & Timers:** Step-by-step view, Screen Wake Lock, multi-timer bar with sound alert.
4. **Slice 4 — Shopping List, Staples & Meal Log:** Ingredient-to-shopping-list flow, staples settings, and WebP meal photo logging.
5. **Slice 5 — Sharing & Account Upgrade:** Owner Share toggle, zero-login `/r/[slug]` viewer + cloning ("Save to my kitchen"), and Google/Email account linking.
6. **Slice 6 — PWA Polish:** `manifest.json`, Open Graph tags on `/r/[slug]`, and final mobile layout pass.