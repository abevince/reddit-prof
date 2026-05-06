import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

export interface RedditPost {
  id: string
  title: string
  subreddit: string
  score: number
  created_utc: number
  url: string
  permalink: string
  is_self: boolean
  selftext?: string
}

export interface RedditComment {
  id: string
  body: string
  subreddit: string
  score: number
  created_utc: number
  link_title: string
  permalink: string
}

export interface RedditPage<T> {
  items: T[]
  after: string | null
}

const REDDIT_BASE = 'https://www.reddit.com'
const ARCTIC_BASE = 'https://arctic-shift.photon-reddit.com/api'
const UA = 'reddit-prof/1.0'
const CACHE_TTL_S = 30 * 60
const MEM_CACHE_MAX = 500

const hasCacheApi =
  typeof (globalThis as any).caches !== 'undefined' &&
  typeof (globalThis as any).caches.default !== 'undefined'

const mem = new Map<string, { value: unknown; expires: number }>()
const inflight = new Map<string, Promise<unknown>>()

async function cacheGet<T>(key: string): Promise<T | undefined> {
  if (hasCacheApi) {
    try {
      const res: Response | undefined = await (globalThis as any).caches.default.match(
        new Request(key),
      )
      if (!res) return undefined
      return (await res.json()) as T
    } catch {
      return undefined
    }
  }
  const entry = mem.get(key)
  if (!entry) return undefined
  if (entry.expires < Date.now()) {
    mem.delete(key)
    return undefined
  }
  mem.delete(key)
  mem.set(key, entry)
  return entry.value as T
}

async function cachePut(key: string, value: unknown): Promise<void> {
  if (hasCacheApi) {
    try {
      await (globalThis as any).caches.default.put(
        new Request(key),
        new Response(JSON.stringify(value), {
          headers: {
            'content-type': 'application/json',
            'cache-control': `public, max-age=${CACHE_TTL_S}`,
          },
        }),
      )
    } catch {
      // Cache API is best-effort
    }
    return
  }
  if (mem.size >= MEM_CACHE_MAX) {
    const oldest = mem.keys().next().value
    if (oldest !== undefined) mem.delete(oldest)
  }
  mem.set(key, { value, expires: Date.now() + CACHE_TTL_S * 1000 })
}

async function cachedFetch<T>(
  url: string,
  mapStatus: (status: number) => string | null,
): Promise<T> {
  const cached = await cacheGet<T>(url)
  if (cached !== undefined) return cached

  const existing = inflight.get(url)
  if (existing) return existing as Promise<T>

  const promise = (async () => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } })
      const errKey = mapStatus(res.status)
      if (errKey) throw new Error(errKey)
      if (!res.ok) throw new Error(`HTTP_${res.status}`)
      const json = (await res.json()) as T
      await cachePut(url, json)
      return json
    } finally {
      inflight.delete(url)
    }
  })()
  inflight.set(url, promise)
  return promise
}

async function fetchReddit<T>(url: string): Promise<T> {
  return cachedFetch<T>(url, (s) =>
    s === 404 ? 'USER_NOT_FOUND' : s === 429 || s === 403 ? 'RATE_LIMITED' : null,
  )
}

async function fetchArctic<T>(url: string): Promise<T> {
  return cachedFetch<T>(url, (s) =>
    s === 429 ? 'RATE_LIMITED' : null,
  )
}

async function postsFromReddit(
  username: string,
  after?: string,
): Promise<RedditPage<RedditPost>> {
  const url = `${REDDIT_BASE}/user/${encodeURIComponent(username)}/submitted.json?limit=100${after ? `&after=${after}` : ''}`
  const json = await fetchReddit<any>(url)
  const children = json.data.children as any[]
  return {
    items: children.map((c) => ({
      id: c.data.id,
      title: c.data.title,
      subreddit: c.data.subreddit,
      score: c.data.score,
      created_utc: c.data.created_utc,
      url: `https://reddit.com${c.data.permalink}`,
      permalink: c.data.permalink,
      is_self: c.data.is_self,
      selftext: c.data.selftext,
    })) satisfies RedditPost[],
    after: (json.data.after as string | null) ?? null,
  }
}

async function commentsFromReddit(
  username: string,
  after?: string,
): Promise<RedditPage<RedditComment>> {
  const url = `${REDDIT_BASE}/user/${encodeURIComponent(username)}/comments.json?limit=100${after ? `&after=${after}` : ''}`
  const json = await fetchReddit<any>(url)
  const children = json.data.children as any[]
  return {
    items: children.map((c) => ({
      id: c.data.id,
      body: c.data.body,
      subreddit: c.data.subreddit,
      score: c.data.score,
      created_utc: c.data.created_utc,
      link_title: c.data.link_title,
      permalink: `https://reddit.com${c.data.permalink}`,
    })) satisfies RedditComment[],
    after: (json.data.after as string | null) ?? null,
  }
}

async function postsFromArctic(
  username: string,
  after?: string,
): Promise<RedditPage<RedditPost>> {
  const url = `${ARCTIC_BASE}/posts/search?author=${encodeURIComponent(username)}&limit=100&sort=desc${after ? `&before=${after}` : ''}`
  const json = await fetchArctic<any>(url)
  const items = (json.data as any[]).map((d) => ({
    id: d.id,
    title: d.title ?? '[deleted]',
    subreddit: d.subreddit,
    score: d.score ?? 0,
    created_utc: d.created_utc,
    url: `https://reddit.com${d.permalink}`,
    permalink: d.permalink,
    is_self: !!d.is_self,
    selftext: d.selftext,
  })) satisfies RedditPost[]
  const last = items[items.length - 1]
  return {
    items,
    after: items.length === 100 && last ? String(last.created_utc) : null,
  }
}

async function commentsFromArctic(
  username: string,
  after?: string,
): Promise<RedditPage<RedditComment>> {
  const url = `${ARCTIC_BASE}/comments/search?author=${encodeURIComponent(username)}&limit=100&sort=desc${after ? `&before=${after}` : ''}`
  const json = await fetchArctic<any>(url)
  const items = (json.data as any[]).map((d) => ({
    id: d.id,
    body: d.body ?? '[deleted]',
    subreddit: d.subreddit,
    score: d.score ?? 0,
    created_utc: d.created_utc,
    link_title: d.link_title ?? '',
    permalink: `https://reddit.com${d.permalink}`,
  })) satisfies RedditComment[]
  const last = items[items.length - 1]
  return {
    items,
    after: items.length === 100 && last ? String(last.created_utc) : null,
  }
}

async function withRedditFallback<T>(
  redditFn: () => Promise<T>,
  arcticFn: () => Promise<T>,
): Promise<T> {
  try {
    return await redditFn()
  } catch (e) {
    const msg = e instanceof Error ? e.message : ''
    if (msg === 'RATE_LIMITED' || msg.startsWith('HTTP_5')) {
      return arcticFn()
    }
    throw e
  }
}

export const fetchUserPosts = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ username: z.string().min(1), after: z.string().optional() }))
  .handler(async ({ data }: { data: { username: string; after?: string } }) => {
    return withRedditFallback(
      () => postsFromReddit(data.username, data.after),
      () => postsFromArctic(data.username, data.after),
    )
  })

export const fetchUserComments = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ username: z.string().min(1), after: z.string().optional() }))
  .handler(async ({ data }: { data: { username: string; after?: string } }) => {
    return withRedditFallback(
      () => commentsFromReddit(data.username, data.after),
      () => commentsFromArctic(data.username, data.after),
    )
  })

export const fetchAllUserPosts = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ username: z.string().min(1), after: z.string().optional() }))
  .handler(async ({ data }: { data: { username: string; after?: string } }) => {
    return postsFromArctic(data.username, data.after)
  })

export const fetchAllUserComments = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ username: z.string().min(1), after: z.string().optional() }))
  .handler(async ({ data }: { data: { username: string; after?: string } }) => {
    return commentsFromArctic(data.username, data.after)
  })
