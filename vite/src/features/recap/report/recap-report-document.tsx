import { UtensilsCrossed } from 'lucide-react'
import type { RecapReport, ReportBreakdownRow } from '@/features/recap/report/report-model'
import {
  formatDateShortId,
  formatRupiah,
  getMealPeriodLabel,
  getSourceChannelLabel,
} from '@/lib/formatters'

const MEAL_BAR_COLORS: Record<string, string> = {
  pagi: 'var(--meal-pagi)',
  siang: 'var(--meal-siang)',
  malam: 'var(--meal-malam)',
}

function formatNumber(value: number): string {
  return value.toLocaleString('id-ID')
}

function BreakdownTable({
  title,
  rows,
  colorFor,
}: {
  title: string
  rows: ReportBreakdownRow[]
  colorFor?: (key: string) => string
}) {
  return (
    <section className="report-block">
      <h3 className="report-heading">{title}</h3>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li className="space-y-1" key={row.key}>
            <div className="flex items-baseline justify-between gap-3 text-[12px]">
              <span className="font-medium">{row.label}</span>
              <span className="tabular-nums text-[#5b5149]">
                {formatNumber(row.portions)} porsi · {row.percent}%
              </span>
            </div>
            <div className="report-bar-track">
              <div
                className="report-bar-fill"
                style={{
                  width: `${row.percent}%`,
                  background: colorFor?.(row.key) ?? 'var(--primary)',
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function RecapReportDocument({ report }: { report: RecapReport }) {
  const totalPortions = report.orderRows.reduce((sum, row) => sum + row.portions, 0)

  return (
    <article aria-label={`Laporan rekap ${report.periodLabel}`} className="recap-report">
      <header className="report-header">
        <div className="flex items-center gap-3">
          <span className="report-logo">
            <UtensilsCrossed aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="text-[20px] leading-tight font-bold">Masakan Kartika</p>
            <p className="text-[12px] text-[#5b5149]">Catering Prasmanan & Nasi Kotak</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold tracking-wide text-[#8a3b1f] uppercase">
            Laporan Rekap Pesanan Bulanan
          </p>
          <p className="text-[18px] font-bold">{report.periodLabel}</p>
          <p className="text-[11px] text-[#5b5149]">Dibuat {report.generatedAtLabel}</p>
        </div>
      </header>

      <section aria-label="Ringkasan utama" className="report-kpis">
        <div className="report-kpi">
          <p className="report-kpi-label">Jumlah Pesanan</p>
          <p className="report-kpi-value">{formatNumber(report.kpi.orders)}</p>
        </div>
        <div className="report-kpi">
          <p className="report-kpi-label">Total Porsi</p>
          <p className="report-kpi-value">{formatNumber(report.kpi.portions)}</p>
        </div>
        <div className="report-kpi">
          <p className="report-kpi-label">Total Nominal</p>
          <p className="report-kpi-value">{formatRupiah(report.kpi.nominal, 'Rp 0')}</p>
        </div>
      </section>

      {report.isEmpty ? <p className="report-empty">Tidak ada pesanan pada bulan ini.</p> : null}

      <div className="report-grid">
        <BreakdownTable
          colorFor={(key) => MEAL_BAR_COLORS[key] ?? 'var(--primary)'}
          rows={report.byMealPeriod}
          title="Porsi per Jadwal Makan"
        />
        <BreakdownTable rows={report.byServingStyle} title="Jenis Penyajian" />
        <section className="report-block">
          <h3 className="report-heading">Kanal Pesanan</h3>
          <ul className="space-y-1.5 text-[12px]">
            {report.byChannel.map((row) => (
              <li className="flex justify-between gap-3" key={row.key}>
                <span>{row.label}</span>
                <span className="font-semibold tabular-nums">{formatNumber(row.count)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="report-block report-table-block">
        <h3 className="report-heading">Daftar Pesanan</h3>
        {report.orderRows.length === 0 ? (
          <p className="text-[12px] text-[#5b5149]">Belum ada pesanan untuk ditampilkan.</p>
        ) : (
          <div className="report-table-scroll">
            <table className="report-table">
              <thead>
                <tr>
                  <th className="w-8">No</th>
                  <th>Tanggal</th>
                  <th>Acara / Alamat</th>
                  <th>Jadwal</th>
                  <th className="text-right">Porsi</th>
                  <th className="text-right">Nominal</th>
                  <th>Kanal</th>
                </tr>
              </thead>
              <tbody>
                {report.orderRows.map((row) => (
                  <tr key={row.orderId}>
                    <td className="tabular-nums">{row.no}</td>
                    <td className="whitespace-nowrap tabular-nums">
                      {formatDateShortId(row.earliestDate)}
                    </td>
                    <td>
                      <span className="block font-semibold">
                        {row.eventLabel || `Order #${row.orderId}`}
                      </span>
                      <span className="block text-[#5b5149]">{row.deliveryAddress}</span>
                    </td>
                    <td>
                      {row.serviceCount} jadwal
                      {row.mealPeriods.length > 0
                        ? `: ${row.mealPeriods.map(getMealPeriodLabel).join(', ')}`
                        : ''}
                    </td>
                    <td className="text-right tabular-nums">{formatNumber(row.portions)}</td>
                    <td className="text-right whitespace-nowrap tabular-nums">
                      {formatRupiah(row.nominal, '—')}
                    </td>
                    <td>{getSourceChannelLabel(row.channel)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Total</td>
                  <td className="text-right tabular-nums">{formatNumber(totalPortions)}</td>
                  <td className="text-right whitespace-nowrap tabular-nums">
                    {formatRupiah(report.kpi.nominal, 'Rp 0')}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {report.truncated ? (
          <p className="mt-2 text-[11px] text-[#8a3b1f]">
            Catatan: daftar pesanan dibatasi dan mungkin tidak lengkap. Angka ringkasan tetap
            dihitung penuh oleh server.
          </p>
        ) : null}
      </section>

      <footer className="report-footer">
        <p>
          Bulan dihitung dari tanggal jadwal makan terawal tiap pesanan. Nominal sesuai total yang
          dicatat di aplikasi.
        </p>
        <p>Kartika Order Notes · {report.periodLabel}</p>
      </footer>
    </article>
  )
}
