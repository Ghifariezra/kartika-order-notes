import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { MockupModeBanner, SourceChannelBadge } from '@/components/orders/order-badges'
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
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { RECAP_MONTHS } from '@/features/recap/mock-recap-data'
import { formatDateShortId, formatMonthLabelId, formatRupiah } from '@/lib/formatters'

const chartConfig = {
  portions: {
    label: 'Jumlah Porsi',
    color: 'var(--primary)',
  },
} satisfies ChartConfig

export function RecapPage() {
  const [selectedIndex, setSelectedIndex] = useState(2)
  const current = RECAP_MONTHS[selectedIndex] ?? RECAP_MONTHS[0]

  const chartData = [
    { period: 'Pagi', portions: current.byMealPeriod.pagi, fill: 'var(--meal-pagi)' },
    { period: 'Siang', portions: current.byMealPeriod.siang, fill: 'var(--meal-siang)' },
    { period: 'Malam', portions: current.byMealPeriod.malam, fill: 'var(--meal-malam)' },
  ]

  const totalServing =
    current.byServingStyle.prasmanan +
    current.byServingStyle.nasi_kotak +
    current.byServingStyle.lainnya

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
            disabled={selectedIndex <= 0}
            onClick={() => setSelectedIndex((idx) => Math.max(0, idx - 1))}
            size="icon-lg"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <NativeSelect
            aria-label="Pilih bulan rekap"
            className="flex-1 sm:w-48"
            onChange={(event) => {
              const idx = RECAP_MONTHS.findIndex((item) => item.month === event.target.value)
              if (idx !== -1) setSelectedIndex(idx)
            }}
            value={current.month}
          >
            {RECAP_MONTHS.map((item) => (
              <NativeSelectOption key={item.month} value={item.month}>
                {formatMonthLabelId(item.month)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button
            aria-label="Bulan berikutnya"
            disabled={selectedIndex >= RECAP_MONTHS.length - 1}
            onClick={() => setSelectedIndex((idx) => Math.min(RECAP_MONTHS.length - 1, idx + 1))}
            size="icon-lg"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>

      <MockupModeBanner
        description="Endpoint GET /api/v1/orders/recap belum aktif di backend Express. Angka di bawah memakai dataset simulasi (termasuk Oktober 2026 kosong bernilai 0)."
        title="Mode Mockup — Menunggu Endpoint Rekap"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="py-0">
          <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Jumlah Pesanan</p>
              <p className="text-2xl font-semibold tabular-nums sm:text-3xl">
                {current.orders.toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-muted-foreground">{formatMonthLabelId(current.month)}</p>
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
                <EmptyTitle>Belum ada pesanan di {formatMonthLabelId(current.month)}</EmptyTitle>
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
              <CardDescription>Proporsi porsi prasmanan vs nasi kotak</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="space-y-3">
                {[
                  { label: 'Prasmanan', value: current.byServingStyle.prasmanan },
                  { label: 'Nasi Kotak', value: current.byServingStyle.nasi_kotak },
                  { label: 'Lainnya', value: current.byServingStyle.lainnya },
                ].map((row) => {
                  const pct = totalServing > 0 ? Math.round((row.value / totalServing) * 100) : 0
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
                <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div className="rounded-xl border p-2.5">
                    <p className="text-xs text-muted-foreground">WhatsApp</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {current.byChannel.whatsapp}
                    </p>
                  </div>
                  <div className="rounded-xl border p-2.5">
                    <p className="text-xs text-muted-foreground">TikTok</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {current.byChannel.tiktok}
                    </p>
                  </div>
                  <div className="rounded-xl border p-2.5">
                    <p className="text-xs text-muted-foreground">Langsung</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {current.byChannel.langsung}
                    </p>
                  </div>
                  <div className="rounded-xl border p-2.5">
                    <p className="text-xs text-muted-foreground">Lainnya</p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums">
                      {current.byChannel.lainnya}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {current.items.length > 0 ? (
        <Card className="py-0">
          <CardHeader className="border-b py-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck aria-hidden="true" className="size-4 text-primary" />
              <span>Rincian Pesanan {formatMonthLabelId(current.month)}</span>
            </CardTitle>
            <CardDescription>
              Dihitung berdasarkan tanggal jadwal makan terawal tiap pesanan.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {current.items.map((item) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                key={item.id}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">{item.event_label}</p>
                    <SourceChannelBadge channel={item.source_channel} />
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Order #{item.id} · Mulai {formatDateShortId(item.earliest_date)}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <Badge className="tabular-nums" variant="outline">
                    {item.portion_count.toLocaleString('id-ID')} porsi
                  </Badge>
                  <span className="min-w-24 text-sm font-semibold tabular-nums">
                    {formatRupiah(item.total_amount, 'Rp0')}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </section>
  )
}
