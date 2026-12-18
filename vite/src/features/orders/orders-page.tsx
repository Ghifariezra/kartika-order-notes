import {
  Calendar,
  Clock,
  Filter,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Search,
  Utensils,
} from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { OrderService } from '@/api/order-services'
import {
  type CateringOrder,
  listCateringOrders,
  type PaginatedResult,
  type SourceChannel,
} from '@/api/orders'
import { PageHeader } from '@/components/common/page-header'
import { MealPeriodBadge, SourceChannelBadge } from '@/components/orders/order-badges'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Pagination, PaginationContent, PaginationItem } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getApiErrorMessage } from '@/lib/api-error'
import {
  formatDateLongId,
  formatDateShortId,
  formatRupiah,
  getMealPeriodAccentClass,
  getServingStyleLabel,
  MEAL_PERIOD_ORDER,
} from '@/lib/formatters'
import { cn } from '@/lib/utils'

interface FlattenedScheduleEntry {
  order: CateringOrder
  service: OrderService
}

interface ActiveFilters {
  q: string
  sourceChannel: SourceChannel | ''
  dateFrom: string
  dateTo: string
}

export function OrdersPage() {
  const [searchInput, setSearchInput] = useState('')
  const [channelInput, setChannelInput] = useState<SourceChannel | ''>('')
  const [dateFromInput, setDateFromInput] = useState('')
  const [dateToInput, setDateToInput] = useState('')
  const [filterError, setFilterError] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const [filters, setFilters] = useState<ActiveFilters>({
    q: '',
    sourceChannel: '',
    dateFrom: '',
    dateTo: '',
  })
  const [page, setPage] = useState(1)
  const [viewMode, setViewMode] = useState<'schedule' | 'orders'>('schedule')
  const [result, setResult] = useState<PaginatedResult<CateringOrder> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError('')

    void listCateringOrders({
      q: filters.q || undefined,
      source_channel: filters.sourceChannel || undefined,
      date_from: filters.dateFrom || undefined,
      date_to: filters.dateTo || undefined,
      page,
      limit: 20,
    })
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
  }, [filters, page])

  const activeFilterCount =
    (filters.sourceChannel ? 1 : 0) + (filters.dateFrom ? 1 : 0) + (filters.dateTo ? 1 : 0)
  const hasAnyFilter = Boolean(filters.q) || activeFilterCount > 0

  function applyFilters(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (dateFromInput && dateToInput && dateFromInput > dateToInput) {
      setFilterError('Tanggal mulai tidak boleh setelah tanggal akhir.')
      return
    }
    setFilterError('')
    setPage(1)
    setFilters({
      q: searchInput.trim(),
      sourceChannel: channelInput,
      dateFrom: dateFromInput,
      dateTo: dateToInput,
    })
  }

  function resetFilters() {
    setSearchInput('')
    setChannelInput('')
    setDateFromInput('')
    setDateToInput('')
    setFilterError('')
    setPage(1)
    setFilters({ q: '', sourceChannel: '', dateFrom: '', dateTo: '' })
  }

  const groupedSchedules = useMemo(() => {
    const items = result?.items ?? []
    const flattened: FlattenedScheduleEntry[] = []

    for (const order of items) {
      for (const service of order.services) {
        if (filters.dateFrom && service.service_date < filters.dateFrom) continue
        if (filters.dateTo && service.service_date > filters.dateTo) continue
        flattened.push({ order, service })
      }
    }

    flattened.sort((a, b) => {
      if (a.service.service_date !== b.service.service_date) {
        return a.service.service_date < b.service.service_date ? -1 : 1
      }
      const periodDiff =
        MEAL_PERIOD_ORDER[a.service.meal_period] - MEAL_PERIOD_ORDER[b.service.meal_period]
      if (periodDiff !== 0) return periodDiff
      return a.service.id.localeCompare(b.service.id, undefined, { numeric: true })
    })

    const groups = new Map<string, FlattenedScheduleEntry[]>()
    for (const entry of flattened) {
      const existing = groups.get(entry.service.service_date) ?? []
      existing.push(entry)
      groups.set(entry.service.service_date, existing)
    }

    return Array.from(groups.entries())
  }, [result, filters.dateFrom, filters.dateTo])

  return (
    <section className="space-y-5">
      <PageHeader
        actions={
          <Button
            className="h-12 w-full gap-2 px-5 text-base sm:w-auto"
            nativeButton={false}
            render={<Link to="/orders/new" />}
            size="lg"
          >
            <MessageSquarePlus aria-hidden="true" className="size-5" />
            <span>Catat dari Chat</span>
          </Button>
        }
        description="Urut tanggal dan jadwal makan (Pagi → Siang → Malam) agar menu dapur tidak tertukar."
        eyebrow={`Operasional Harian · ${(result?.pagination.total ?? 0).toLocaleString('id-ID')} pesanan`}
        helpTab="pesanan"
        title="Daftar Pesanan"
      />

      <div className="rounded-2xl border bg-card p-3 shadow-xs sm:p-4">
        <form className="space-y-3" onSubmit={applyFilters}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="Cari pesanan"
                className="h-12 bg-background pl-11 text-base"
                maxLength={100}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Cari acara, menu, atau alamat..."
                value={searchInput}
              />
            </div>
            <div className="flex gap-2">
              <Button
                aria-expanded={showFilters}
                className="h-12 flex-1 gap-2 px-4 sm:flex-none"
                onClick={() => setShowFilters((value) => !value)}
                size="lg"
                type="button"
                variant="outline"
              >
                <Filter aria-hidden="true" />
                <span>Filter</span>
                {activeFilterCount > 0 ? (
                  <Badge className="ml-0.5 tabular-nums" variant="secondary">
                    {activeFilterCount}
                  </Badge>
                ) : null}
              </Button>
              <Button className="h-12 flex-1 px-5 text-base sm:flex-none" size="lg" type="submit">
                Cari
              </Button>
            </div>
          </div>

          {showFilters ? (
            <div className="grid gap-3 border-t pt-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="filter-channel">Kanal pesanan</Label>
                <NativeSelect
                  className="h-11 w-full"
                  id="filter-channel"
                  onChange={(event) => setChannelInput(event.target.value as SourceChannel | '')}
                  value={channelInput}
                >
                  <NativeSelectOption value="">Semua kanal</NativeSelectOption>
                  <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
                  <NativeSelectOption value="tiktok">TikTok</NativeSelectOption>
                  <NativeSelectOption value="langsung">Langsung</NativeSelectOption>
                  <NativeSelectOption value="lainnya">Lainnya</NativeSelectOption>
                </NativeSelect>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="filter-date-from">Dari tanggal</Label>
                <Input
                  className="h-11 bg-background tabular-nums"
                  id="filter-date-from"
                  onChange={(event) => setDateFromInput(event.target.value)}
                  type="date"
                  value={dateFromInput}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="filter-date-to">Sampai tanggal</Label>
                <Input
                  className="h-11 bg-background tabular-nums"
                  id="filter-date-to"
                  onChange={(event) => setDateToInput(event.target.value)}
                  type="date"
                  value={dateToInput}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
                {filterError ? (
                  <p className="text-xs text-destructive" role="alert">
                    {filterError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Filter tanggal memeriksa tanggal jadwal makan.
                  </p>
                )}
                <Button className="h-11" onClick={resetFilters} type="button" variant="ghost">
                  <RotateCcw aria-hidden="true" />
                  <span>Reset filter</span>
                </Button>
              </div>
            </div>
          ) : null}
        </form>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription className="text-pretty">{error}</AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div aria-label="Memuat pesanan" className="space-y-3" role="status">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : null}

      {!isLoading && !error && result?.items.length === 0 ? (
        <Card>
          <CardContent className="py-10">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>
                  {hasAnyFilter ? 'Pesanan tidak ditemukan' : 'Belum ada pesanan'}
                </EmptyTitle>
                <EmptyDescription className="text-pretty">
                  {hasAnyFilter
                    ? 'Tidak ada pesanan yang cocok dengan kata kunci atau filter tanggal saat ini.'
                    : 'Pesanan yang dicatat dari chat maupun formulir manual akan muncul di sini.'}
                </EmptyDescription>
              </EmptyHeader>
              {hasAnyFilter ? (
                <Button onClick={resetFilters} size="lg" type="button" variant="outline">
                  <RotateCcw aria-hidden="true" />
                  <span>Reset pencarian</span>
                </Button>
              ) : (
                <Button nativeButton={false} render={<Link to="/orders/new" />} size="lg">
                  <MessageSquarePlus aria-hidden="true" />
                  <span>Catat pesanan pertama</span>
                </Button>
              )}
            </Empty>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && !error && result && result.items.length > 0 ? (
        <div className="space-y-4">
          <Tabs
            onValueChange={(value) => setViewMode(value as 'schedule' | 'orders')}
            value={viewMode}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList className="grid h-auto! w-full grid-cols-2 p-1 sm:w-auto">
                <TabsTrigger className="h-10 px-4 text-sm" value="schedule">
                  Jadwal Dapur
                </TabsTrigger>
                <TabsTrigger className="h-10 px-4 text-sm" value="orders">
                  Per Pesanan
                </TabsTrigger>
              </TabsList>
              {hasAnyFilter ? (
                <Button className="h-11" onClick={resetFilters} type="button" variant="ghost">
                  <RotateCcw aria-hidden="true" />
                  <span>Reset pencarian</span>
                </Button>
              ) : null}
            </div>

            <TabsContent className="mt-4 space-y-6" value="schedule">
              {groupedSchedules.length === 0 ? (
                <Card>
                  <CardContent className="py-8">
                    <Empty>
                      <EmptyHeader>
                        <EmptyTitle>Belum ada jadwal makan</EmptyTitle>
                        <EmptyDescription>
                          Pesanan tersedia pada tab Per Pesanan, tetapi belum memiliki jadwal makan.
                        </EmptyDescription>
                      </EmptyHeader>
                      <Button
                        onClick={() => setViewMode('orders')}
                        size="lg"
                        type="button"
                        variant="outline"
                      >
                        Lihat tab Per Pesanan
                      </Button>
                    </Empty>
                  </CardContent>
                </Card>
              ) : (
                groupedSchedules.map(([serviceDate, entries]) => (
                  <section className="space-y-2.5" key={serviceDate}>
                    <div className="sticky top-14 z-10 -mx-4 flex items-center justify-between gap-2 bg-background/95 px-5 py-2 backdrop-blur md:top-16 md:mx-0 md:rounded-xl md:px-3">
                      <div className="flex items-center gap-2 text-base font-semibold text-foreground">
                        <Calendar aria-hidden="true" className="size-5 text-primary" />
                        <h2 className="tabular-nums">{formatDateLongId(serviceDate)}</h2>
                      </div>
                      <Badge className="tabular-nums" variant="secondary">
                        {entries.length} jadwal
                      </Badge>
                    </div>

                    <div className="space-y-3">
                      {entries.map(({ order, service }) => (
                        <Card
                          className={cn(
                            'rounded-2xl py-0 transition-shadow hover:shadow-md',
                            getMealPeriodAccentClass(service.meal_period),
                          )}
                          key={service.id}
                        >
                          <CardContent className="space-y-3 p-4 sm:p-5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <MealPeriodBadge period={service.meal_period} />
                                {service.ready_time ? (
                                  <Badge className="gap-1 tabular-nums" variant="outline">
                                    <Clock aria-hidden="true" className="size-3" />
                                    <span>Siap {service.ready_time}</span>
                                  </Badge>
                                ) : null}
                              </div>
                              <span className="rounded-xl bg-primary/10 px-3 py-1 text-right">
                                <span className="block text-lg leading-tight font-bold text-primary tabular-nums">
                                  {service.portion_count.toLocaleString('id-ID')}
                                </span>
                                <span className="block text-[11px] font-medium text-primary/80">
                                  porsi
                                </span>
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="min-w-0 text-base font-semibold break-words">
                                  {order.event_label || `Pesanan #${order.id}`}
                                </h3>
                                <span className="text-xs font-medium text-muted-foreground">
                                  {getServingStyleLabel(service.serving_style)}
                                  {service.package_name ? ` · ${service.package_name}` : ''}
                                </span>
                              </div>
                              <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                                <MapPin
                                  aria-hidden="true"
                                  className="mt-0.5 size-4 shrink-0 text-muted-foreground/80"
                                />
                                <span className="min-w-0 text-pretty break-words">
                                  {order.delivery_address}
                                </span>
                              </p>
                            </div>

                            {service.menu_items.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 border-t pt-3">
                                {service.menu_items.map((item) => (
                                  <Badge
                                    className="h-auto py-1 font-normal"
                                    key={item.id}
                                    variant="outline"
                                  >
                                    <Utensils aria-hidden="true" className="size-3 text-primary" />
                                    <span>
                                      {item.item_name}
                                      {item.quantity
                                        ? ` (${item.quantity} ${item.quantity_unit ?? ''})`.trimEnd()
                                        : ''}
                                    </span>
                                  </Badge>
                                ))}
                              </div>
                            ) : null}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                              <SourceChannelBadge channel={order.source_channel} />
                              <Button
                                className="h-11 w-full px-4 sm:w-auto"
                                nativeButton={false}
                                render={
                                  <Link to={`/orders/${encodeURIComponent(order.id)}/services`} />
                                }
                                variant="outline"
                              >
                                Kelola jadwal
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </TabsContent>

            <TabsContent className="mt-4 space-y-3" value="orders">
              {result.items.map((order) => {
                const totalPortions = order.services.reduce(
                  (sum, service) => sum + service.portion_count,
                  0,
                )

                return (
                  <Card className="py-0" key={order.id}>
                    <CardContent className="space-y-3 p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-medium text-muted-foreground tabular-nums">
                            ORDER #{order.id} · Dibuat {formatDateShortId(order.created_at)}
                          </p>
                          <h2 className="text-lg font-semibold break-words">
                            {order.event_label || 'Pesanan tanpa label acara'}
                          </h2>
                          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                            <span className="text-pretty">{order.delivery_address}</span>
                          </p>
                        </div>
                        <SourceChannelBadge channel={order.source_channel} />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span>{order.services.length} jadwal</span>
                          <span>{totalPortions.toLocaleString('id-ID')} total porsi</span>
                          <span className="font-semibold text-foreground">
                            {formatRupiah(order.total_amount)}
                          </span>
                        </div>
                        <Button
                          className="h-11 w-full px-4 sm:w-auto"
                          nativeButton={false}
                          render={<Link to={`/orders/${encodeURIComponent(order.id)}/services`} />}
                          variant="outline"
                        >
                          Kelola jadwal
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </TabsContent>
          </Tabs>

          <Pagination className="mx-0 justify-between pt-2">
            <p className="text-xs text-muted-foreground tabular-nums">
              Halaman {result.pagination.page} dari {Math.max(result.pagination.total_pages, 1)}
            </p>
            <PaginationContent>
              <PaginationItem>
                <Button
                  disabled={page <= 1}
                  className="h-11 px-4"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  type="button"
                  variant="outline"
                >
                  Sebelumnya
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  disabled={page >= result.pagination.total_pages}
                  className="h-11 px-4"
                  onClick={() => setPage((value) => value + 1)}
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
