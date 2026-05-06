import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ThemeToggle } from '#/components/ThemeToggle'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  const [username, setUsername] = useState('')
  const navigate = useNavigate()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = username.trim()
    if (!trimmed) return
    navigate({ to: '/user/$username', params: { username: trimmed } })
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">Reddit Profile Search</h1>
        <p className="mt-2 text-muted-foreground">
          Browse any Reddit user's post and comment history
        </p>
      </div>
      <form onSubmit={handleSubmit} className="flex w-full max-w-sm gap-2">
        <Input
          placeholder="Enter Reddit username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
        />
        <Button type="submit" disabled={!username.trim()}>
          Search
        </Button>
      </form>
    </main>
  )
}
