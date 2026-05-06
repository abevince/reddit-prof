import { formatDistanceToNow } from 'date-fns'
import { Badge } from '#/components/ui/badge'
import { Card, CardContent } from '#/components/ui/card'
import type { RedditComment } from '#/lib/reddit'

export function CommentCard({ comment }: { comment: RedditComment }) {
  const date = new Date(comment.created_utc * 1000)
  const truncated =
    comment.body.length > 300 ? comment.body.slice(0, 300) + '…' : comment.body
  return (
    <Card className="mb-3">
      <CardContent className="pt-4">
        {comment.link_title && (
          <p className="text-xs text-muted-foreground mb-1 line-clamp-1">
            on: {comment.link_title}
          </p>
        )}
        <p className="text-sm leading-relaxed whitespace-pre-line">{truncated}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">r/{comment.subreddit}</Badge>
          <span>{comment.score} pts</span>
          <span>{formatDistanceToNow(date, { addSuffix: true })}</span>
          <a
            href={comment.permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline text-primary"
          >
            View
          </a>
        </div>
      </CardContent>
    </Card>
  )
}
