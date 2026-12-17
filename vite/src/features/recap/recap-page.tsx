import {
  AlertTriangle,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Database,
  MessageSquarePlus,
  RefreshCw,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { getMonthlyRecap, type MonthlyRecapResult, RECAP_DATA_SOURCE } from '@/api/recap'
import { SourceChannelBadge } from '@/components/orders/order-badges'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api-error'
import { formatDateShortId, formatMonthLabelId, formatRupiah } from '@/lib/formatters'
import {
  getCurrentYearMonthJakarta,
  isValidYearMonth,
  shiftYearMonth,
} from '@/lib/recap-calculator'
import { cn } from '@/lib/utils'

const chartConfig = {
  portions: {
    label: 'Jumlah Porsi',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

export function RecapPage() {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonthJakarta)
  const [recapResult, setRecapResult] = useState<MonthlyRecapResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const requestIdRef = useRef(0)
  const hasUserSelectedMonthRef = useRef(false)
  const hasAutoSelectedRef = useRef(false)

  const loadRecap = useCallback(async (month: string) => {
    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setErrorMessage('')
    try {
      const result = await getMonthlyRecap({ from: month, to: month })
      if (requestIdRef.current !== requestId) return

      const currentItem = result.recap.items[0]
      if (
        !hasAutoSelectedRef.current &&
        !hasUserSelectedMonthRef.current &&
        (!currentItem || currentItem.orders === 0) &&
        result.availableMonths.length > 0
      ) {
        hasAutoSelectedRef.current = true
        setSelectedMonth(result.availableMonths[0])
        return
      }

      hasAutoSelectedRef.current = true
      setRecapResult(result)
    } catch (error) {
      if (requestIdRef.current !== requestId) return
      setRecapResult(null)
      setErrorMessage(getApiErrorMessage(error))
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    void loadRecap(selectedMonth)
    return () => {
      requestIdRef.current += 1
    }
  }, [loadRecap, selectedMonth])

  function selectMonthManually(nextMonth: string) {
    hasUserSelectedMonthRef.current = true
    setSelectedMonth(nextMonth)
  }

  const availableMonths = recapResult ? recapResult.availableMonths.slice(0, 6) : []

  const current = recapResult?.recap.items[0] ?? {
    month: selectedMonth,
    orders: 0,
    portions: 0,
    nominal: '0',
    by_meal_period: { pagi: 0, siang: 0, malam: 0 },
    by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
  }

  const breakdown = recapResult?.breakdownByMonth[selectedMonth] ?? {
    byChannel: { whatsapp: 0, tiktok: 0, langsung: 0, lainnya: 0, tidak_disebutkan: 0 },
    orders: [],
  }

  const chartData = [
    { period: 'Pagi', portions: current.by_meal_period.pagi, fill: 'var(--meal-pagi)' },
    { period: 'Siang', portions: current.by_meal_period.siang, fill: 'var(--meal-siang)' },
    { period: 'Malam', portions: current.by_meal_period.malam, fill: 'var(--meal-malam)' },
  ]

  const servingRows = [
    { label: 'Prasmanan', value: current.by_serving_style.prasmanan },
    { label: 'Nasi Kotak', value: current.by_serving_style.nasi_kotak },
    { label: 'Lainnya', value: current.by_serving_style.lainnya },
    { label: 'Tidak disebutkan', value: current.by_serving_style.tidak_disebutkan },
  ]

  const totalServing = current.portions

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase text-primary">Ringkasan Bulanan</p>
          <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Rekap Bulanan</h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Rekap jumlah pesanan, total porsi, dan total nominal per bulan.
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button
            aria-label="Bulan sebelumnya"
            onClick={() => selectMonthManually(shiftYearMonth(selectedMonth, -1))}
            size="icon-lg"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Input
            aria-label="Pilih bulan rekap"
            className="h-10 flex-1 bg-background tabular-nums sm:w-44"
            onChange={(event) => {
              const nextValue = event.target.value
              if (isValidYearMonth(nextValue)) {
                selectMonthManually(nextValue)
              }
            }}
            type="month"
            value={selectedMonth}
          />
          <Button
            aria-label="Bulan berikutnya"
            onClick={() => selectMonthManually(shiftYearMonth(selectedMonth, 1))}
            size="icon-lg"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
          <Button
            aria-label="Muat ulang data rekap"
            disabled={isLoading}
            onClick={() => void loadRecap(selectedMonth)}
            size="icon-lg"
            type="button"
            variant="outline"
          >
            <RefreshCw aria-hidden="true" className={cn(isLoading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {RECAP_DATA_SOURCE === 'orders_client_aggregation' ? (
        <Alert className="border-primary/25 bg-primary/5 text-foreground">
          <Database aria-hidden="true" className="size-4 text-primary" />
          <AlertTitle className="text-sm font-semibold">
            Data Pesanan Asli · Agregasi Sementara di Frontend
          </AlertTitle>
          <AlertDescription className="text-pretty text-xs text-foreground/80">
            Angka rekap dihitung langsung dari pesanan asli Anda (GET /api/v1/orders) sesuai aturan
            kontrak GET /api/v1/orders/recap yang masih dalam pengembangan di backend.
            {recapResult?.truncated
              ? ` Menampilkan agregasi dari ${recapResult.maxAggregatedOrders.toLocaleString('id-ID')} pesanan terbaru.`
              : ''}
          </AlertDescription>
        </Alert>
      ) : null}

      {availableMonths.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Bulan dengan pesanan:</span>
          {availableMonths.map((month) => (
            <Button
              key={month}
              onClick={() => selectMonthManually(month)}
              size="sm"
              type="button"
              variant={month === selectedMonth ? 'default' : 'outline'}
            >
              {formatMonthLabelId(month)}
            </Button>
          ))}
        </div>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" className="size-4" />
          <AlertTitle>Gagal memuat data rekap bulanan</AlertTitle>
          <AlertDescription className="space-y-3 text-pretty">
            <p>{errorMessage}</p>
            <Button
              onClick={() => void loadRecap(selectedMonth)}
              size="sm"
              type="button"
              variant="outline"
            >
              <RefreshCw aria-hidden="true" />
              <span>Coba lagi</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {['orders', 'portions', 'nominal'].map((key) => (
              <Card className="py-0" key={key}>
                <CardContent className="space-y-2 p-4 sm:p-5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-3 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="py-0">
            <CardContent className="p-6">
              <Skeleton className="h-48 w-full" />
            </CardContent>
          </Card>
        </div>
      ) : recapResult && !errorMessage ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="py-0">
              <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Jumlah Pesanan</p>
                  <p className="text-2xl font-semibold tabular-nums sm:text-3xl">
                    {current.orders.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatMonthLabelId(current.month)}
                  </p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <ShoppingBag aria-hidden="true" className="size-5" />
                </span>
              </CardContent>
            </Card>

            <Card className="py-0">
              <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Total Porsi</p>
                  <p className="text-2xl font-semibold tabular-nums sm:text-3xl">
                    {current.portions.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-muted-foreground">porsi terlayani</p>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-meal-siang-muted text-meal-siang">
                  <Users aria-hidden="true" className="size-5" />
                </span>
              </CardContent>
            </Card>

            <Card className="py-0">
              <CardContent className="flex items-start justify-between gap-2 p-4 sm:p-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Total Nominal</p>
                  <p className="text-xl font-semibold tabular-nums sm:text-2xl">
                    {formatRupiah(current.nominal, 'Rp0')}
                  </p>
                  <p className="text-xs text-muted-foreground">nominal tercatat</p>
                </div>
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-muted text-success">
                  <Wallet aria-hidden="true" className="size-4" />
                </span>
              </CardContent>
            </Card>
          </div>

          {current.orders === 0 ? (
            <Card>
              <CardContent className="py-10">
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>
                      Belum ada pesanan di {formatMonthLabelId(current.month)}
                    </EmptyTitle>
                    <EmptyDescription className="text-pretty">
                      Bulan tanpa pesanan tetap ditampilkan dengan nilai 0 agar mudah diperiksa.
                    </EmptyDescription>
                  </EmptyHeader>
                  <Button nativeButton={false} render={<Link to="/orders/new" />} size="lg">
                    <MessageSquarePlus aria-hidden="true" />
                    <span>Catat pesanan baru</span>
                  </Button>
                </Empty>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="py-0">
                <CardHeader className="border-b py-4">
                  <CardTitle className="text-base">Distribusi Porsi per Jadwal Makan</CardTitle>
                  <CardDescription>Perbandingan porsi Pagi, Siang, dan Malam</CardDescription>
                </CardHeader>
                <CardContent className="p-4 sm:p-5">
                  <ChartContainer className="h-56 w-full" config={chartConfig}>
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid vertical={false} />
                      <XAxis axisLine={false} dataKey="period" tickLine={false} tickMargin={8} />
                      <YAxis axisLine={false} tickLine={false} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="portions" isAnimationActive={false} radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>

              <Card className="py-0">
                <CardHeader className="border-b py-4">
                  <CardTitle className="text-base">Jenis Penyajian & Kanal</CardTitle>
                  <CardDescription>
                    Proporsi porsi berdasarkan jenis penyajian dan jumlah pesanan per kanal
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="space-y-3">
                    {servingRows.map((row) => {
                      const pct =
                        totalServing > 0 ? Math.round((row.value / totalServing) * 100) : 0
                      return (
                        <div className="space-y-1.5" key={row.label}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">{row.label}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {row.value.toLocaleString('id-ID')} porsi ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="border-t pt-4">
                    <p className="mb-2.5 text-xs font-semibold uppercase text-muted-foreground">
                      Pesanan Masuk per Kanal
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                      <div className="rounded-xl border p-2.5">
                        <p className="text-xs text-muted-foreground">WhatsApp</p>
                        <p className="mt-0.5 text-base font-semibold tabular-nums">
                          {breakdown.byChannel.whatsapp}
                        </p>
                      </div>
                      <div className="rounded-xl border p-2.5">
                        <p className="text-xs text-muted-foreground">TikTok</p>
                        <p className="mt-0.5 text-base font-semibold tabular-nums">
                          {breakdown.byChannel.tiktok}
                        </p>
                      </div>
                      <div className="rounded-xl border p-2.5">
                        <p className="text-xs text-muted-foreground">Langsung</p>
                        <p className="mt-0.5 text-base font-semibold tabular-nums">
                          {breakdown.byChannel.langsung}
                        </p>
                      </div>
                      <div className="rounded-xl border p-2.5">
                        <p className="text-xs text-muted-foreground">Lainnya</p>
                        <p className="mt-0.5 text-base font-semibold tabular-nums">
                          {breakdown.byChannel.lainnya}
                        </p>
                      </div>
                      <div className="col-span-2 rounded-xl border p-2.5 sm:col-span-1">
                        <p className="text-xs text-muted-foreground">Sumber belum dicatat</p>
                        <p className="mt-0.5 text-base font-semibold tabular-nums">
                          {breakdown.byChannel.tidak_disebutkan}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {breakdown.orders.length > 0 ? (
            <Card className="py-0">
              <CardHeader className="border-b py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarCheck aria-hidden="true" className="size-4 text-primary" />
                  <span>Rincian Pesanan {formatMonthLabelId(current.month)}</span>
                </CardTitle>
                <CardDescription>
                  Dihitung berdasarkan tanggal jadwal makan terawal tiap pesanan. Klik untuk melihat
                  detail jadwal.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {breakdown.orders.map((item) => (
                  <Link
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5"
                    key={item.id}
                    to={`/orders/${item.id}/services`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">
                          {item.event_label || item.delivery_address}
                        </p>
                        <SourceChannelBadge channel={item.source_channel} />
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Order #{item.id} · Mulai {formatDateShortId(item.earliest_date)} ·{' '}
                        {item.service_count} jadwal
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      <Badge className="tabular-nums" variant="outline">
                        {item.portion_count.toLocaleString('id-ID')} porsi
                      </Badge>
                      <div className="min-w-24">
                        <span className="block text-sm font-semibold tabular-nums">
                          {formatRupiah(item.total_amount, 'Rp0')}
                        </span>
                        {item.total_amount === null ? (
                          <span className="block text-[10px] text-muted-foreground">
                            Nominal belum dicatat
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
