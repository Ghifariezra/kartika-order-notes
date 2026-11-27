import { type FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { type CateringOrder, listCateringOrders, type PaginatedResult } from '@/api/orders'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Pagination, PaginationContent, PaginationItem } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api-error'

function formatCurrency(value: string | null): string {
  if (value === null) return 'Belum ditentukan'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value))
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

export function OrdersPage() {
  const [searchInput, setSearchInput] = useState('')
  const [activeSearch, setActiveSearch] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<PaginatedResult<CateringOrder> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError('')
    void listCateringOrders({ q: activeSearch || undefined, page, limit: 10 })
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
            OPERASIONAL
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Pesanan</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Daftar pesanan katering dan jadwal layanan.
          </p>
        </div>
        <Badge className="h-auto px-3 py-1.5" variant="outline">
          {result?.pagination.total ?? 0} pesanan
        </Badge>
      </div>

      <Card className="py-0">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <form className="flex w-full flex-col gap-3 sm:flex-row" onSubmit={handleSearch}>
            <Input
              aria-label="Cari pesanan"
              className="h-10 flex-1 bg-background"
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari acara, alamat, atau menu..."
              value={searchInput}
            />
            <Button className="h-10" size="lg" type="submit">
              Cari pesanan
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
        <div aria-label="Memuat pesanan" className="space-y-3" role="status">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : null}
      {!isLoading && !error && result?.items.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Belum ada pesanan</EmptyTitle>
                <EmptyDescription>Tidak ada data yang cocok dengan pencarian ini.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && result && result.items.length > 0 ? (
        <div className="space-y-3">
          {result.items.map((order) => (
            <Card className="py-0" key={order.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                      ORDER #{order.id}
                    </p>
                    <h2 className="mt-1 truncate text-lg font-semibold">
                      {order.event_label || 'Pesanan tanpa label acara'}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">{order.delivery_address}</p>
                  </div>
                  <Badge className="h-auto capitalize" variant="secondary">
                    {order.source_channel ?? 'Sumber tidak diketahui'}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                    <span>{order.services.length} jadwal layanan</span>
                    <span>{formatCurrency(order.total_amount)}</span>
                    <span>Dibuat {formatDate(order.created_at)}</span>
                  </div>
                  <Button
                    nativeButton={false}
                    render={<Link to={`/orders/${encodeURIComponent(order.id)}/services`} />}
                    size="lg"
                    variant="outline"
                  >
                    Lihat jadwal
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          <Pagination className="mx-0 justify-between">
            <p className="text-xs text-muted-foreground">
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
