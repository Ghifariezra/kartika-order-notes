import { FileDown, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, buttonVariants } from '@/components/ui/button'
import { downloadRecapCsv, downloadRecapXlsx } from '@/features/recap/report/report-export'
import type { RecapReport } from '@/features/recap/report/report-model'
import { cn } from '@/lib/utils'

interface RecapExportPanelProps {
  report: RecapReport | null
  month: string
  disabled: boolean
}

export function RecapExportPanel({ report, month, disabled }: RecapExportPanelProps) {
  const [isExportingXlsx, setIsExportingXlsx] = useState(false)
  const [exportError, setExportError] = useState('')

  const unavailable = disabled || report === null
  const isEmptyMonth = report?.isEmpty ?? false
  const spreadsheetDisabled = unavailable || isEmptyMonth

  function handleCsv() {
    if (!report) return
    setExportError('')
    try {
      downloadRecapCsv(report)
    } catch {
      setExportError('File CSV gagal dibuat. Coba lagi.')
    }
  }

  async function handleXlsx() {
    if (!report) return
    setExportError('')
    setIsExportingXlsx(true)
    try {
      await downloadRecapXlsx(report)
    } catch {
      setExportError('File Excel gagal dibuat. Coba lagi atau gunakan CSV.')
    } finally {
      setIsExportingXlsx(false)
    }
  }

  return (
    <section
      aria-labelledby="recap-export-title"
      className="space-y-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <FileDown aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-base font-semibold" id="recap-export-title">
            Unduh Laporan
          </h2>
          <p className="text-pretty text-sm text-muted-foreground">
            Laporan bulan terpilih untuk dibagikan, dicetak, atau diolah di spreadsheet.
          </p>
        </div>
      </div>

      {unavailable ? (
        <Button className="h-12 w-full gap-2 text-base" disabled>
          <FileText aria-hidden="true" />
          Lihat &amp; Unduh PDF
        </Button>
      ) : (
        <Link
          className={cn(buttonVariants(), 'h-12 w-full gap-2 text-base')}
          to={`/recap/report?month=${month}`}
        >
          <FileText aria-hidden="true" />
          Lihat &amp; Unduh PDF
        </Link>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          className="h-11 gap-2"
          disabled={spreadsheetDisabled}
          onClick={handleCsv}
          variant="outline"
        >
          <FileText aria-hidden="true" />
          CSV
        </Button>
        <Button
          className="h-11 gap-2"
          disabled={spreadsheetDisabled || isExportingXlsx}
          onClick={() => void handleXlsx()}
          variant="outline"
        >
          {isExportingXlsx ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Menyiapkan Excel...
            </>
          ) : (
            <>
              <FileSpreadsheet aria-hidden="true" />
              Excel (.xlsx)
            </>
          )}
        </Button>
      </div>

      <p className="text-pretty text-xs text-muted-foreground">
        Pakai Microsoft Excel? Pilih Excel (.xlsx). CSV cocok untuk Google Sheets.
      </p>
      {!unavailable && isEmptyMonth ? (
        <p className="text-pretty text-xs text-muted-foreground">
          Belum ada pesanan di bulan ini untuk diekspor ke spreadsheet.
        </p>
      ) : null}
      {report?.truncated ? (
        <p className="text-pretty text-xs text-warning">
          Daftar pesanan dibatasi, sehingga file ekspor mungkin tidak memuat semua pesanan.
        </p>
      ) : null}
      {exportError ? (
        <p className="text-sm text-destructive" role="alert">
          {exportError}
        </p>
      ) : null}
    </section>
  )
}
