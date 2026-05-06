import { formatDistanceToNow } from 'date-fns'
import { Badge } from '#/components/ui/badge'
import { Card, CardContent } from '#/components/ui/card'
import type { RedditPost } from '#/lib/reddit'

export function PostCard({ post }: { post: RedditPost }) {
  const date = new Date(post.created_utc * 1000)
  return (
    <Card className="mb-3">
      <CardContent className="pt-4">
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium hover:underline line-clamp-2 text-sm"
        >
          {post.title}
        </a>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">r/{post.subreddit}</Badge>
          <span>{post.score} pts</span>
          <span>{formatDistanceToNow(date, { addSuffix: true })}</span>
        </div>
      </CardContent>
    </Card>
  )
}
