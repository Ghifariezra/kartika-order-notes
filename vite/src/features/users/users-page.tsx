import { type FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PaginatedResult } from '@/api/orders'
import { listUsers, type UserRecord } from '@/api/users'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Pagination, PaginationContent, PaginationItem } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getApiErrorMessage } from '@/lib/api-error'

export function UsersPage() {
  const [searchInput, setSearchInput] = useState('')
  const [activeSearch, setActiveSearch] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<PaginatedResult<UserRecord> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError('')
    void listUsers({ q: activeSearch || undefined, page, limit: 10 })
      .then((data) => {
        if (active) setResult(data)
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeSearch, page])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setActiveSearch(searchInput.trim())
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground">
            MANAJEMEN AKUN
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Pengguna</h1>
          <p className="mt-2 text-sm text-muted-foreground">Daftar akun pengguna workspace.</p>
        </div>
        <Button nativeButton={false} render={<Link to="/users/new" />} size="lg">
          Tambah pengguna
        </Button>
      </div>

      <Card className="py-0">
        <CardContent className="p-4">
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSearch}>
            <Input
              aria-label="Cari pengguna"
              className="h-10 min-w-0 flex-1 bg-background"
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari nama atau email..."
              value={searchInput}
            />
            <Button className="h-10" size="lg" type="submit">
              Cari pengguna
            </Button>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {isLoading ? (
        <div aria-label="Memuat pengguna" className="space-y-2" role="status">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : null}
      {!isLoading && !error && result?.items.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Tidak ada pengguna</EmptyTitle>
                <EmptyDescription>Tidak ada pengguna yang cocok.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && result && result.items.length > 0 ? (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.items.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <Link
                      className="font-medium text-foreground underline-offset-4 hover:underline"
                      to={`/users/${encodeURIComponent(user.id)}`}
                    >
                      {user.full_name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell>
                    <Badge
                      className={user.is_active ? 'bg-success-muted text-success' : ''}
                      variant={user.is_active ? 'secondary' : 'outline'}
                    >
                      {user.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
            <p className="text-xs text-muted-foreground">
              Halaman {result.pagination.page} dari {Math.max(result.pagination.total_pages, 1)}
            </p>
            <Pagination className="mx-0 w-auto justify-end">
              <PaginationContent>
                <PaginationItem>
                  <Button
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Sebelumnya
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button
                    disabled={page >= result.pagination.total_pages}
                    onClick={() => setPage((value) => value + 1)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Berikutnya
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </Card>
      ) : null}
    </section>
  )
}
