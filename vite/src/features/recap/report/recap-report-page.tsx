import { ArrowLeft, Printer, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getMonthlyRecap, type MonthlyRecapResult } from '@/api/recap'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RecapReportDocument } from '@/features/recap/report/recap-report-document'
import { buildRecapReport } from '@/features/recap/report/report-model'
import { getApiErrorMessage } from '@/lib/api-error'
import { formatMonthLabelId } from '@/lib/formatters'
import { getCurrentYearMonthJakarta, isValidYearMonth } from '@/lib/recap-calculator'
import { cn } from '@/lib/utils'

const EMPTY_BREAKDOWN = {
  byChannel: { whatsapp: 0, tiktok: 0, langsung: 0, lainnya: 0, tidak_disebutkan: 0 },
  orders: [],
}

export function RecapReportPage() {
  const [searchParams] = useSearchParams()
  const monthParam = searchParams.get('month') ?? ''
  const month = isValidYearMonth(monthParam) ? monthParam : getCurrentYearMonthJakarta()

  const [result, setResult] = useState<MonthlyRecapResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const requestIdRef = useRef(0)

  const load = useCallback(async (target: string) => {
    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setErrorMessage('')
    try {
      const data = await getMonthlyRecap({ from: target, to: target })
      if (requestIdRef.current === requestId) setResult(data)
    } catch (error) {
      if (requestIdRef.current === requestId) {
        setResult(null)
        setErrorMessage(getApiErrorMessage(error))
      }
    } finally {
      if (requestIdRef.current === requestId) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(month)
    return () => {
      requestIdRef.current += 1
    }
  }, [load, month])

  useEffect(() => {
    const previousTitle = document.title
    document.title = `Rekap Masakan Kartika - ${formatMonthLabelId(month)}`
    return () => {
      document.title = previousTitle
    }
  }, [month])

  const report = useMemo(() => {
    if (!result) return null
    const item = result.recap.items.find((entry) => entry.month === month) ?? {
      month,
      orders: 0,
      portions: 0,
      nominal: '0',
      by_meal_period: { pagi: 0, siang: 0, malam: 0 },
      by_serving_style: { prasmanan: 0, nasi_kotak: 0, lainnya: 0, tidak_disebutkan: 0 },
    }
    return buildRecapReport({
      month,
      item,
      breakdown: result.breakdownByMonth[month] ?? EMPTY_BREAKDOWN,
      orders: result.ordersByMonth[month] ?? [],
      truncated: result.truncated,
      generatedAt: new Date(),
    })
  }, [result, month])

  return (
    <div className="min-h-dvh bg-muted/60 print:bg-white">
      <div className="print-hidden sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center gap-2 px-4 py-3">
          <Link
            className={cn(buttonVariants({ variant: 'outline' }), 'h-11 gap-2 px-3')}
            to={`/recap?month=${month}`}
          >
            <ArrowLeft aria-hidden="true" />
            Kembali ke Rekap
          </Link>
          <Button
            className="h-11 flex-1 gap-2 px-4 sm:flex-none"
            disabled={!report}
            onClick={() => window.print()}
          >
            <Printer aria-hidden="true" />
            Unduh / Cetak PDF
          </Button>
          <p className="w-full text-pretty text-xs text-muted-foreground sm:w-auto sm:flex-1 sm:text-right">
            Pada jendela cetak, pilih tujuan <strong>Simpan sebagai PDF</strong>.
          </p>
        </div>
      </div>

      <main className="mx-auto max-w-[210mm] px-3 py-4 sm:px-4 sm:py-8 print:p-0">
        {isLoading ? (
          <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : errorMessage ? (
          <div
            className="space-y-3 rounded-2xl border border-destructive/30 bg-background p-5"
            role="alert"
          >
            <p className="flex items-center gap-2 font-semibold text-destructive">
              <TriangleAlert aria-hidden="true" className="size-5" />
              Gagal memuat laporan
            </p>
            <p className="text-sm">{errorMessage}</p>
            <Button className="h-11 gap-2" onClick={() => void load(month)} variant="outline">
              <RefreshCw aria-hidden="true" />
              Coba lagi
            </Button>
          </div>
        ) : report ? (
          <RecapReportDocument report={report} />
        ) : null}
      </main>
    </div>
  )
}
