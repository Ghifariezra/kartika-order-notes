import {
  AlertTriangle,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ChevronRight as ChevronRightSmall,
  MessageSquarePlus,
  RefreshCw,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts'
import { getMonthlyRecap, type MonthlyRecapResult } from '@/api/recap'
import { PageHeader } from '@/components/common/page-header'
import { StatCard } from '@/components/common/stat-card'
import { SourceChannelBadge } from '@/components/orders/order-badges'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { RecapExportPanel } from '@/features/recap/recap-export-panel'
import { buildRecapReport } from '@/features/recap/report/report-model'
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

function SectionCard({
  title,
  description,
  children,
  className,
}: {
  title: React.ReactNode
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('min-w-0 rounded-2xl border bg-card shadow-xs', className)}>
      <header className="space-y-0.5 border-b px-4 py-3.5 sm:px-5">
        <h2 className="text-base font-semibold">{title}</h2>
        {description ? (
          <p className="text-pretty text-sm text-muted-foreground">{description}</p>
        ) : null}
      </header>
      {children}
    </section>
  )
}

export function RecapPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialMonthParam = searchParams.get('month')
  const initialFromQuery = initialMonthParam !== null && isValidYearMonth(initialMonthParam)
  const [selectedMonth, setSelectedMonth] = useState(() =>
    initialFromQuery ? initialMonthParam : getCurrentYearMonthJakarta(),
  )
  const [recapResult, setRecapResult] = useState<MonthlyRecapResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const requestIdRef = useRef(0)
  const hasUserSelectedMonthRef = useRef(initialFromQuery)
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
    setSearchParams({ month: nextMonth }, { replace: true })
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

  const report = useMemo(() => {
    if (!recapResult) return null
    const item = recapResult.recap.items[0] ?? current
    const month = item.month
    return buildRecapReport({
      month,
      item,
      breakdown: recapResult.breakdownByMonth[month] ?? breakdown,
      orders: recapResult.ordersByMonth?.[month] ?? [],
      truncated: recapResult.truncated,
      generatedAt: new Date(),
    })
  }, [recapResult, current, breakdown])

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

  const channelRows = [
    { label: 'WhatsApp', value: breakdown.byChannel.whatsapp },
    { label: 'TikTok', value: breakdown.byChannel.tiktok },
    { label: 'Langsung', value: breakdown.byChannel.langsung },
    { label: 'Lainnya', value: breakdown.byChannel.lainnya },
    { label: 'Sumber belum dicatat', value: breakdown.byChannel.tidak_disebutkan },
  ]

  const totalServing = current.portions
  const showData = Boolean(recapResult) && !errorMessage && !isLoading

  return (
    <section className="space-y-5">
      <PageHeader
        description="Jumlah pesanan, total porsi, dan total nominal per bulan."
        eyebrow="Ringkasan Bulanan"
        helpTab="rekap"
        title="Rekap Bulanan"
      />

      <div className="space-y-3 rounded-2xl border bg-card p-3 shadow-xs sm:p-4">
        <div className="flex items-center gap-2">
          <Button
            aria-label="Bulan sebelumnya"
            className="size-11 shrink-0"
            onClick={() => selectMonthManually(shiftYearMonth(selectedMonth, -1))}
            size="icon"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Button>
          <div className="relative min-w-0 flex-1">
            <Input
              aria-label="Pilih bulan rekap"
              className="h-11 w-full bg-background text-center text-base font-semibold tabular-nums"
              onChange={(event) => {
                const nextValue = event.target.value
                if (isValidYearMonth(nextValue)) {
                  selectMonthManually(nextValue)
                }
              }}
              type="month"
              value={selectedMonth}
            />
          </div>
          <Button
            aria-label="Bulan berikutnya"
            className="size-11 shrink-0"
            onClick={() => selectMonthManually(shiftYearMonth(selectedMonth, 1))}
            size="icon"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </Button>
          <Button
            aria-label="Muat ulang data rekap"
            className="size-11 shrink-0"
            disabled={isLoading}
            onClick={() => void loadRecap(selectedMonth)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <RefreshCw aria-hidden="true" className={cn('size-5', isLoading && 'animate-spin')} />
          </Button>
        </div>

        {availableMonths.length > 0 ? (
          <div className="-mx-3 overflow-x-auto px-3 sm:-mx-4 sm:px-4">
            <div className="flex w-max items-center gap-2">
              <span className="text-xs font-medium whitespace-nowrap text-muted-foreground">
                Bulan dengan pesanan:
              </span>
              {availableMonths.map((month) => (
                <Button
                  className="h-10 rounded-full px-4"
                  key={month}
                  onClick={() => selectMonthManually(month)}
                  type="button"
                  variant={month === selectedMonth ? 'default' : 'outline'}
                >
                  {formatMonthLabelId(month)}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {recapResult?.truncated ? (
        <Alert className="border-primary/25 bg-primary/5 text-foreground">
          <AlertTriangle aria-hidden="true" className="size-4 text-primary" />
          <AlertTitle className="text-sm font-semibold">Daftar Rincian Pesanan Dibatasi</AlertTitle>
          <AlertDescription className="text-pretty text-sm text-foreground/80">
            Angka ringkasan dan grafik dihitung penuh oleh server. Daftar rincian pesanan di bawah
            menampilkan hingga {recapResult.maxAggregatedOrders.toLocaleString('id-ID')} pesanan
            terbaru.
          </AlertDescription>
        </Alert>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" className="size-4" />
          <AlertTitle>Gagal memuat data rekap bulanan</AlertTitle>
          <AlertDescription className="space-y-3 text-pretty">
            <p>{errorMessage}</p>
            <Button
              className="h-11"
              onClick={() => void loadRecap(selectedMonth)}
              type="button"
              variant="outline"
            >
              <RefreshCw aria-hidden="true" />
              <span>Coba lagi</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          {isLoading ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {['orders', 'portions', 'nominal'].map((key) => (
                  <Skeleton className="h-[5.5rem] rounded-2xl" key={key} />
                ))}
              </div>
              <Skeleton className="h-64 rounded-2xl" />
            </div>
          ) : showData ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <StatCard
                  hint={formatMonthLabelId(current.month)}
                  icon={ShoppingBag}
                  label="Jumlah Pesanan"
                  value={current.orders.toLocaleString('id-ID')}
                />
                <StatCard
                  hint="porsi terlayani"
                  icon={Users}
                  label="Total Porsi"
                  tone="info"
                  value={current.portions.toLocaleString('id-ID')}
                />
                <StatCard
                  hint="nominal tercatat"
                  icon={Wallet}
                  label="Total Nominal"
                  tone="success"
                  value={formatRupiah(current.nominal, 'Rp0')}
                />
              </div>

              {current.orders === 0 ? (
                <div className="rounded-2xl border bg-card py-10 shadow-xs">
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>
                        Belum ada pesanan di {formatMonthLabelId(current.month)}
                      </EmptyTitle>
                      <EmptyDescription className="text-pretty">
                        Bulan tanpa pesanan tetap ditampilkan dengan nilai 0 agar mudah diperiksa.
                      </EmptyDescription>
                    </EmptyHeader>
                    <Link className={cn(buttonVariants(), 'h-11 gap-2 px-4')} to="/orders/new">
                      <MessageSquarePlus aria-hidden="true" />
                      <span>Catat pesanan baru</span>
                    </Link>
                  </Empty>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <SectionCard
                    description="Perbandingan porsi Pagi, Siang, dan Malam"
                    title="Porsi per Jadwal Makan"
                  >
                    <div className="p-4 sm:p-5">
                      <ChartContainer className="h-56 w-full" config={chartConfig}>
                        <BarChart
                          data={chartData}
                          margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid vertical={false} />
                          <XAxis
                            axisLine={false}
                            dataKey="period"
                            tickLine={false}
                            tickMargin={8}
                          />
                          <YAxis axisLine={false} tickLine={false} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Bar dataKey="portions" isAnimationActive={false} radius={[8, 8, 0, 0]}>
                            {chartData.map((entry) => (
                              <Cell fill={entry.fill} key={entry.period} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ChartContainer>
                    </div>
                  </SectionCard>

                  <SectionCard
                    description="Proporsi porsi per jenis penyajian dan pesanan per kanal"
                    title="Jenis Penyajian & Kanal"
                  >
                    <div className="space-y-4 p-4 sm:p-5">
                      <div className="space-y-3">
                        {servingRows.map((row) => {
                          const pct =
                            totalServing > 0 ? Math.round((row.value / totalServing) * 100) : 0
                          return (
                            <div className="space-y-1.5" key={row.label}>
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="font-medium">{row.label}</span>
                                <span className="text-muted-foreground tabular-nums">
                                  {row.value.toLocaleString('id-ID')} porsi ({pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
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
                        <p className="mb-2.5 text-xs font-semibold text-muted-foreground uppercase">
                          Pesanan Masuk per Kanal
                        </p>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {channelRows.map((row, index) => (
                            <div
                              className={cn(
                                'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5',
                                index === channelRows.length - 1 && 'col-span-2',
                              )}
                              key={row.label}
                            >
                              <span className="text-muted-foreground">{row.label}</span>
                              <span className="text-base font-semibold tabular-nums">
                                {row.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {breakdown.orders.length > 0 ? (
                <SectionCard
                  description="Dihitung dari tanggal jadwal makan terawal tiap pesanan. Ketuk untuk melihat detail."
                  title={
                    <span className="flex items-center gap-2">
                      <CalendarCheck aria-hidden="true" className="size-4 text-primary" />
                      <span>Rincian Pesanan {formatMonthLabelId(current.month)}</span>
                    </span>
                  }
                >
                  <div className="divide-y">
                    {breakdown.orders.map((item) => (
                      <Link
                        className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:px-5"
                        key={item.id}
                        to={`/orders/${item.id}/services`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="min-w-0 text-sm font-semibold break-words">
                              {item.event_label || item.delivery_address}
                            </p>
                            <SourceChannelBadge channel={item.source_channel} />
                          </div>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            Order #{item.id} · Mulai {formatDateShortId(item.earliest_date)} ·{' '}
                            {item.service_count} jadwal ·{' '}
                            {item.portion_count.toLocaleString('id-ID')} porsi
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-sm font-semibold tabular-nums">
                            {formatRupiah(item.total_amount, 'Rp0')}
                          </span>
                          {item.total_amount === null ? (
                            <span className="block text-[11px] text-muted-foreground">
                              Nominal belum dicatat
                            </span>
                          ) : null}
                        </div>
                        <ChevronRightSmall
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </Link>
                    ))}
                  </div>
                </SectionCard>
              ) : null}
            </>
          ) : null}
        </div>

        {errorMessage ? null : (
          <div className="lg:sticky lg:top-24">
            <RecapExportPanel disabled={isLoading} month={current.month} report={report} />
          </div>
        )}
      </div>
    </section>
  )
}
