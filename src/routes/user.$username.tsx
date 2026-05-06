import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { Switch } from '#/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { CommentCard } from '#/components/CommentCard'
import { PostCard } from '#/components/PostCard'
import { ThemeToggle } from '#/components/ThemeToggle'
import {
  fetchAllUserComments,
  fetchAllUserPosts,
  fetchUserComments,
  fetchUserPosts,
} from '#/lib/reddit'
import type { RedditComment, RedditPost } from '#/lib/reddit'

export const Route = createFileRoute('/user/$username')({
  loader: async ({ params }) => {
    const postsPage = await fetchUserPosts({ data: { username: params.username } })
    return { postsPage }
  },
  staleTime: 30 * 60 * 1000,
  gcTime: 60 * 60 * 1000,
  errorComponent: ProfileError,
  pendingComponent: ProfileLoading,
  component: ProfilePage,
})

type Source = 'reddit' | 'arctic'

interface PostsState {
  status: 'idle' | 'loading' | 'loaded' | 'error'
  items: RedditPost[]
  after: string | null
}

interface CommentsState {
  status: 'idle' | 'loading' | 'loaded' | 'error'
  items: RedditComment[]
  after: string | null
}

function ProfilePage() {
  const { username } = Route.useParams()
  const { postsPage: initialPosts } = Route.useLoaderData()

  const [source, setSource] = useState<Source>('reddit')

  const [redditPosts, setRedditPosts] = useState<PostsState>({
    status: 'loaded',
    items: initialPosts.items,
    after: initialPosts.after,
  })
  const [arcticPosts, setArcticPosts] = useState<PostsState>({
    status: 'idle',
    items: [],
    after: null,
  })
  const [redditComments, setRedditComments] = useState<CommentsState>({
    status: 'idle',
    items: [],
    after: null,
  })
  const [arcticComments, setArcticComments] = useState<CommentsState>({
    status: 'idle',
    items: [],
    after: null,
  })

  const [loadingMorePosts, setLoadingMorePosts] = useState(false)
  const [loadingMoreComments, setLoadingMoreComments] = useState(false)
  const navigate = useNavigate()

  const posts = source === 'reddit' ? redditPosts : arcticPosts
  const comments = source === 'reddit' ? redditComments : arcticComments
  const setPosts = source === 'reddit' ? setRedditPosts : setArcticPosts
  const setComments = source === 'reddit' ? setRedditComments : setArcticComments
  const postsFn = source === 'reddit' ? fetchUserPosts : fetchAllUserPosts
  const commentsFn = source === 'reddit' ? fetchUserComments : fetchAllUserComments

  const handleSourceChange = async (checked: boolean) => {
    const next: Source = checked ? 'arctic' : 'reddit'
    setSource(next)
    if (next === 'arctic' && arcticPosts.status === 'idle') {
      setArcticPosts((s) => ({ ...s, status: 'loading' }))
      try {
        const page = await fetchAllUserPosts({ data: { username } })
        setArcticPosts({ status: 'loaded', items: page.items, after: page.after })
      } catch {
        setArcticPosts((s) => ({ ...s, status: 'error' }))
      }
    }
  }

  const handleCommentsTabActivate = async () => {
    if (comments.status !== 'idle') return
    setComments((s) => ({ ...s, status: 'loading' }))
    try {
      const page = await commentsFn({ data: { username } })
      setComments({ status: 'loaded', items: page.items, after: page.after })
    } catch {
      setComments((s) => ({ ...s, status: 'error' }))
    }
  }

  const loadMorePosts = async () => {
    if (!posts.after || loadingMorePosts) return
    setLoadingMorePosts(true)
    try {
      const page = await postsFn({ data: { username, after: posts.after } })
      setPosts((s) => ({ ...s, items: [...s.items, ...page.items], after: page.after }))
    } finally {
      setLoadingMorePosts(false)
    }
  }

  const loadMoreComments = async () => {
    if (!comments.after || loadingMoreComments) return
    setLoadingMoreComments(true)
    try {
      const page = await commentsFn({ data: { username, after: comments.after } })
      setComments((s) => ({ ...s, items: [...s.items, ...page.items], after: page.after }))
    } finally {
      setLoadingMoreComments(false)
    }
  }

  return (
    <main className="container mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: '/' })}>
          ← Back
        </Button>
        <h1 className="text-2xl font-bold">u/{username}</h1>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-lg border p-3">
        <div>
          <label htmlFor="source-toggle" className="text-sm font-medium">
            Show all (incl. removed & historical)
          </label>
          <p className="text-xs text-muted-foreground">
            {source === 'arctic'
              ? 'Using Arctic Shift archive — bypasses Reddit\'s 1000-item cap, includes deleted/removed content'
              : 'Using Reddit API — capped at ~1000 most recent items, public only'}
          </p>
        </div>
        <Switch
          id="source-toggle"
          checked={source === 'arctic'}
          onCheckedChange={handleSourceChange}
        />
      </div>

      <Tabs
        defaultValue="posts"
        onValueChange={(v) => v === 'comments' && handleCommentsTabActivate()}
      >
        <TabsList className="mb-4">
          <TabsTrigger value="posts">Posts ({posts.items.length})</TabsTrigger>
          <TabsTrigger value="comments">
            Comments{comments.status === 'loaded' ? ` (${comments.items.length})` : ''}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="posts">
          {posts.status === 'loading' ? (
            <SkeletonList />
          ) : posts.status === 'error' ? (
            <p className="text-destructive text-sm">Failed to load posts.</p>
          ) : posts.items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No posts found.</p>
          ) : (
            <>
              {posts.items.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
              {posts.after && (
                <div className="mt-4 flex justify-center">
                  <Button onClick={loadMorePosts} disabled={loadingMorePosts} variant="outline">
                    {loadingMorePosts ? 'Loading…' : 'Load More'}
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="comments">
          {comments.status === 'idle' || comments.status === 'loading' ? (
            <SkeletonList />
          ) : comments.status === 'error' ? (
            <p className="text-destructive text-sm">Failed to load comments.</p>
          ) : comments.items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No comments found.</p>
          ) : (
            <>
              {comments.items.map((c) => (
                <CommentCard key={c.id} comment={c} />
              ))}
              {comments.after && (
                <div className="mt-4 flex justify-center">
                  <Button
                    onClick={loadMoreComments}
                    disabled={loadingMoreComments}
                    variant="outline"
                  >
                    {loadingMoreComments ? 'Loading…' : 'Load More'}
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </main>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  )
}

function ProfileError({ error }: { error: Error }) {
  const { username } = Route.useParams()
  const navigate = useNavigate()

  let message = 'Something went wrong fetching this profile.'
  if (error.message === 'USER_NOT_FOUND')
    message = `User "u/${username}" was not found.`
  else if (error.message === 'RATE_LIMITED')
    message = 'Reddit rate limited the request. Try again in a moment.'

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <p className="text-destructive">{message}</p>
      <Button variant="outline" onClick={() => navigate({ to: '/' })}>
        Back to search
      </Button>
    </main>
  )
}

function ProfileLoading() {
  return (
    <main className="container mx-auto max-w-3xl p-6 space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-10 w-64" />
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </main>
  )
}
