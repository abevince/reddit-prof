# Reddit Profile Search App

## Context

Build a web app that lets you search for a Reddit username and browse their full post and comment history. Fresh directory, greenfield project using TanStack Start as a fullstack React framework with TailwindCSS + shadcn/ui.

Data source: Reddit's unofficial JSON API (`/user/{username}/submitted.json`, `/user/{username}/comments.json`) — no OAuth needed for read-only access but requires a proper `User-Agent` header. Calls are proxied server-side via TanStack Start's `createServerFn` to avoid CORS and browser UA restrictions. Reddit caps results at ~1000 items via cursor-based pagination.

---

## Stack

- **TanStack Start v1** (Vite + Nitro, file-based routing, SSR)
- **TailwindCSS v4** (ships with TanStack Start template)
- **shadcn/ui** (Button, Input, Card, Badge, Tabs, Skeleton)
- **TypeScript**
- **date-fns** (date formatting)
- **zod** (server function input validation)

---

## Setup Commands

```bash
cd /home/vince/Dev/reddit-prof
npm create tanstack@latest .        # pick: Start, TypeScript, file-based routing
npm install
npm install date-fns zod
npx shadcn@latest init              # answer yes to Tailwind v4 when prompted
npx shadcn@latest add button input card badge tabs separator skeleton
npm run dev
```

---

## File Structure

```
app/
  routes/
    __root.tsx                # Scaffold default — minor tweaks only
    index.tsx                 # Home: search form
    user.$username.tsx        # Profile: posts + comments tabs
  lib/
    reddit.ts                 # Types, raw fetcher, createServerFn functions
  components/
    PostCard.tsx
    CommentCard.tsx
```

---

## Implementation Plan

### 1. `app/lib/reddit.ts`

Types:
```ts
export interface RedditPost { id, title, subreddit, score, created_utc, url, permalink }
export interface RedditComment { id, body, subreddit, score, created_utc, link_permalink, permalink }
export interface RedditPage<T> { items: T[]; after: string | null }
```

Raw helper (server-only, not a server fn):
```ts
const UA = "reddit-prof/1.0"
async function fetchReddit<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { "User-Agent": UA } })
  if (res.status === 404) throw new Error("USER_NOT_FOUND")
  if (res.status === 429) throw new Error("RATE_LIMITED")
  if (!res.ok) throw new Error(`HTTP_${res.status}`)
  return res.json()
}
```

Two `createServerFn` exports:
- `fetchUserPosts({ username, after? })` → `RedditPage<RedditPost>`
- `fetchUserComments({ username, after? })` → `RedditPage<RedditComment>`

Each uses `.validator(z.object(...))` + `.handler(async ({ data }) => ...)`, maps `json.data.children` to typed objects.

### 2. `app/routes/index.tsx`

Controlled form. On submit, navigate to `/user/$username`. No loader needed.

```ts
export const Route = createFileRoute("/")({ component: HomePage })
// navigate({ to: "/user/$username", params: { username } })
```

### 3. `app/routes/user.$username.tsx`

Loader (SSR, runs on server):
```ts
loader: async ({ params }) => Promise.all([
  fetchUserPosts({ data: { username: params.username } }),
  fetchUserComments({ data: { username: params.username } }),
])
```

Component state: hold `items[]` and `after` cursor for each tab. "Load More" button calls server fn client-side and appends results. Hide button when `after === null`.

Special route components:
- `pendingComponent`: Skeleton cards
- `errorComponent`: Human-readable messages for `USER_NOT_FOUND` / `RATE_LIMITED` / generic

### 4. `app/components/PostCard.tsx`

Card with: linked title, `r/subreddit` badge, score, relative date (`formatDistanceToNow`).

### 5. `app/components/CommentCard.tsx`

Card with: truncated body (300 chars), `r/subreddit` badge, score, relative date, "View" link to permalink.

---

## Key Design Decisions

- **`createServerFn` over API routes**: type-safe, co-located, no manual URL contract
- **Loader for initial data**: SSR means no flash of loading on first render; load-more is client-side
- **Error bubbling**: throw named errors in `fetchReddit`, let them propagate to `errorComponent` — no try/catch in loader
- **Server-side proxy**: only way to set `User-Agent` (browsers block it); also avoids CORS

---

## Verification

1. `npm run dev` — dev server starts on localhost
2. Enter a Reddit username (e.g. `spez`) — navigates to `/user/spez`
3. Posts and Comments tabs load with real data
4. Click "Load More" — additional items append
5. Enter a nonexistent username — error message shown
6. Check network tab: Reddit API calls originate from server, not browser
