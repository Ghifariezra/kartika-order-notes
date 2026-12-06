import { Lock, RotateCcw, Search, UserPlus } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiRequestError } from '@/api/client'
import type { PaginatedResult } from '@/api/orders'
import { listUsers, type UserRecord } from '@/api/users'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
  const [isUsersApiDisabled, setIsUsersApiDisabled] = useState(false)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError('')
    setIsUsersApiDisabled(false)

    void listUsers({ q: activeSearch || undefined, page, limit: 10 })
      .then((data) => {
        if (active) setResult(data)
      })
      .catch((loadError: unknown) => {
        if (!active) return
        if (loadError instanceof ApiRequestError && loadError.code === 'USERS_API_DISABLED') {
          setIsUsersApiDisabled(true)
          return
        }
        setError(getApiErrorMessage(loadError))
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
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase text-primary">Manajemen Akun</p>
          <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Pengguna</h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Daftar akun pengguna yang terdaftar di backend Express.
          </p>
        </div>

        <Button
          className="h-11 w-full sm:w-auto"
          nativeButton={false}
          render={<Link to="/users/new" />}
          size="lg"
        >
          <UserPlus aria-hidden="true" />
          <span>Tambah pengguna</span>
        </Button>
      </div>

      <Card className="py-0">
        <CardContent className="p-4">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={handleSearch}>
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="Cari pengguna"
                className="h-11 bg-background pl-9"
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Cari nama atau email..."
                value={searchInput}
              />
            </div>
            <Button className="h-11 sm:w-auto" size="lg" type="submit">
              Cari
            </Button>
          </form>
        </CardContent>
      </Card>

      {isUsersApiDisabled ? (
        <Alert>
          <Lock aria-hidden="true" className="size-4" />
          <AlertTitle>Users API dinonaktifkan</AlertTitle>
          <AlertDescription className="text-pretty">
            Endpoint <code>/api/v1/users</code> ditutup secara default demi keamanan (403
            USERS_API_DISABLED). Untuk mengujinya saat development lokal, jalankan Express dengan{' '}
            <code>ENABLE_OPEN_API=true</code>.
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription className="text-pretty">{error}</AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div aria-label="Memuat pengguna" className="space-y-3" role="status">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : null}

      {!isLoading && !error && !isUsersApiDisabled && result?.items.length === 0 ? (
        <Card>
          <CardContent className="py-10">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>
                  {activeSearch ? 'Pengguna tidak ditemukan' : 'Belum ada pengguna'}
                </EmptyTitle>
                <EmptyDescription>
                  {activeSearch
                    ? 'Tidak ada akun yang cocok dengan kata kunci tersebut.'
                    : 'Belum ada pengguna yang terdaftar.'}
                </EmptyDescription>
              </EmptyHeader>
              {activeSearch ? (
                <Button
                  onClick={() => {
                    setSearchInput('')
                    setActiveSearch('')
                    setPage(1)
                  }}
                  size="lg"
                  type="button"
                  variant="outline"
                >
                  <RotateCcw aria-hidden="true" />
                  <span>Reset pencarian</span>
                </Button>
              ) : (
                <Button nativeButton={false} render={<Link to="/users/new" />} size="lg">
                  <UserPlus aria-hidden="true" />
                  <span>Tambah pengguna</span>
                </Button>
              )}
            </Empty>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && !isUsersApiDisabled && result && result.items.length > 0 ? (
        <div className="space-y-3">
          <div className="space-y-2.5 md:hidden">
            {result.items.map((user) => (
              <Card className="py-0" key={user.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <Link
                      className="block truncate text-sm font-semibold text-foreground underline-offset-4 hover:underline"
                      to={`/users/${encodeURIComponent(user.id)}`}
                    >
                      {user.full_name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      className={user.is_active ? 'bg-success-muted text-success' : ''}
                      variant={user.is_active ? 'secondary' : 'outline'}
                    >
                      {user.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                    <Button
                      nativeButton={false}
                      render={<Link to={`/users/${encodeURIComponent(user.id)}`} />}
                      size="sm"
                      variant="outline"
                    >
                      Detail
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="hidden py-0 md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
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
                    <TableCell className="text-right">
                      <Button
                        nativeButton={false}
                        render={<Link to={`/users/${encodeURIComponent(user.id)}`} />}
                        size="sm"
                        variant="ghost"
                      >
                        Detail
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Pagination className="mx-0 justify-between pt-1">
            <p className="text-xs text-muted-foreground tabular-nums">
              Halaman {result.pagination.page} dari {Math.max(result.pagination.total_pages, 1)}
            </p>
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
      ) : null}
    </section>
  )
}
