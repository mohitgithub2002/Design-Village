# Design Village - AI Powered LMS Platform

A modern, full‑stack learning platform built with React, Vite, TypeScript, Tailwind CSS, shadcn/ui, React Router, React Query, and Supabase. It includes role‑based dashboards (Instructor vs Learner), course management, payments via Stripe, and an AI Learning Assistant powered by OpenAI through Supabase Edge Functions.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite, React Router v6, @tanstack/react-query
- **UI**: Tailwind CSS, shadcn/ui (Radix primitives), lucide-react icons
- **Backend/DB**: Supabase (Auth, Postgres, Row Level Security, Functions)
- **Payments**: Stripe (Checkout Sessions)
- **AI**: OpenAI Chat Completions via Supabase Edge Functions

## Features
- **Authentication**: Email/password with session persistence using Supabase
- **Role-based UI**: `instructor` and `learner` views in the sidebar and layout
- **Courses**: Create, edit, view, learn; sections, lessons, progress tracking
- **Catalog**: Browse published courses
- **Payments**: Stripe Checkout for paid courses, with post-payment enrollment
- **AI Assistant**: Context-aware chat helper for lessons (Supabase function: `ai-learning-assistant`)
- **Analytics & Students**: Instructor pages for insights and management

## Project Structure
```
root
├─ src/
│  ├─ components/
│  │  ├─ AppLayout.tsx         # Auth gate, header, layout shell
│  │  ├─ AppSidebar.tsx        # Role-aware navigation
│  │  └─ AILearningAssistant.tsx
│  │     └─ ui/                # shadcn/ui components
│  ├─ hooks/
│  │  ├─ use-auth.tsx          # Supabase auth provider
│  │  ├─ use-profile.tsx       # Profile fetching (role, display name)
│  │  └─ use-toast.ts
│  ├─ integrations/supabase/
│  │  ├─ client.ts             # Supabase client init
│  │  └─ types.ts              # Generated DB types
│  ├─ pages/                   # Route screens (dashboard, courses, catalog, learn, etc.)
│  ├─ App.tsx                  # Router + providers
│  └─ main.tsx                 # App bootstrap
├─ supabase/
│  ├─ functions/
│  │  ├─ ai-learning-assistant/index.ts  # OpenAI chat proxy
│  │  ├─ create-payment/index.ts         # Start Stripe checkout
│  │  └─ verify-payment/index.ts         # Confirm payment, enroll user
│  └─ migrations/                        # SQL schema migrations
├─ tailwind.config.ts
├─ vite.config.ts
└─ index.html
```

## Environment Variables
Set these in your local `.env` (Vite will expose variables prefixed with `VITE_` if you use them directly; here we rely on `src/integrations/supabase/client.ts`). For Supabase Edge Functions, set variables in the Supabase project dashboard or `supabase/config.toml`.

Frontend/runtime:
- Supabase client is configured in `src/integrations/supabase/client.ts` using hardcoded URL/key in this repo. For production, replace with environment-driven values.

Edge Functions (required):
- `OPENAI_API_KEY` for `ai-learning-assistant`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` for functions that need anonymous auth context
- `SUPABASE_SERVICE_ROLE_KEY` for server-side writes in `verify-payment`
- `STRIPE_SECRET_KEY` for Stripe

Stripe URLs:
- Success URL is built from the request origin: `${origin}/payment-success?courseId=...&session_id=...`

## Getting Started (Local)
1. Install dependencies
```bash
npm install
```

2. Run the dev server (Vite)
```bash
npm run dev
```
The app serves on port 8080 per `vite.config.ts`.

3. Tailwind/shadcn are already configured. Styles are picked from `src/index.css` and component classes.

## Supabase Setup
1. Create a Supabase project and note:
   - Project URL
   - anon public key
   - service role key

2. Update `src/integrations/supabase/client.ts`
   - Replace `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with your project values (preferably via env). For example:
```ts
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
```

3. Apply database schema
   - Use the SQL in `supabase/migrations/` to create tables and functions (or manage via the Supabase CLI/migrations).

4. Configure Auth
   - Email/password is used. Ensure email confirmations are enabled if required.

## Edge Functions
This project ships three Supabase Edge Functions.

- `ai-learning-assistant`:
  - Proxies chat to OpenAI using `gpt-4o-mini`.
  - Requires `OPENAI_API_KEY`.

- `create-payment`:
  - Validates auth, fetches course, creates a Stripe Checkout Session.
  - Requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STRIPE_SECRET_KEY`.

- `verify-payment`:
  - Validates auth, retrieves Stripe session, and enrolls the user using service role.
  - Requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`.

### Deploying Functions
Use the Supabase CLI or dashboard. Example with CLI:
```bash
supabase functions deploy ai-learning-assistant
supabase functions deploy create-payment
supabase functions deploy verify-payment
```
Set required env vars for each function:
```bash
supabase secrets set --env-file functions.env
```
Where `functions.env` contains keys like `OPENAI_API_KEY=...` etc.

### Invoking from the App
- AI assistant:
  - `supabase.functions.invoke('ai-learning-assistant', { body: { message, context } })`
- Payments:
  - Start: `supabase.functions.invoke('create-payment', { body: { courseId } })`
  - Verify: `supabase.functions.invoke('verify-payment', { body: { sessionId, courseId } })`

## Routing Overview
Defined in `src/App.tsx` using React Router v6:
- `/auth` (Auth)
- `/` (Dashboard)
- `/catalog` (CourseCatalog)
- `/courses` (Courses)
- `/courses/create` (CreateCourse)
- `/courses/:courseId/edit` (EditCourse)
- `/courses/:courseId/content` (CourseContent)
- `/courses/:courseId` (ViewCourse)
- `/learn/:courseId` (LearnCourse)
- `/payment-success` (PaymentSuccess)
- `/profile` (Profile)
- `/analytics` (Analytics)
- `/students` (Students)
- `*` (NotFound)

`AppLayout` protects all routes under `/*` with `use-auth` and `use-profile`; unauthenticated users are redirected to `/auth`.

## Development Notes
- **React Query** powers server state; `QueryClientProvider` is set in `App.tsx`.
- **Toasts**: `@/components/ui/toaster` and `sonner` are mounted at the app root.
- **Sidebar**: Uses shadcn/ui’s sidebar primitives with role‑based items.
- **Type Safety**: Supabase types are in `src/integrations/supabase/types.ts` and applied to the client.
- **Aliases**: `@` maps to `./src` (see `vite.config.ts`).

## Security & Keys
- The repo currently contains a publishable Supabase key in `src/integrations/supabase/client.ts` for convenience. Replace with your own and consider using `VITE_` env vars in `.env`.
- Never expose the Service Role key in the frontend. It is only used inside Supabase Edge Functions.

## Scripts
```json
{
  "dev": "vite",
  "build": "vite build",
  "build:dev": "vite build --mode development",
  "lint": "eslint .",
  "preview": "vite preview"
}
```

## Requirements
- Node 18+
- Supabase project (URL, anon key, service role key)
- Stripe account and secret key
- OpenAI API key (for AI assistant)

## License
Proprietary — internal project for Design Village (update as needed).
