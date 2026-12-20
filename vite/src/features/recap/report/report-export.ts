import {
  getRecapReportFileBase,
  type RecapReport,
  type ReportServiceRow,
} from '@/features/recap/report/report-model'
import { downloadBlob } from '@/lib/download'
import { getMealPeriodLabel, getServingStyleLabel, getSourceChannelLabel } from '@/lib/formatters'

export const SERVICE_EXPORT_HEADERS = [
  'No Pesanan',
  'Tanggal Layanan',
  'Jadwal Makan',
  'Jam Siap',
  'Jenis Penyajian',
  'Paket',
  'Porsi',
  'Harga per Porsi',
  'Nominal Jadwal',
  'Menu',
  'Acara',
  'Alamat',
  'Kanal',
  'Total Pesanan',
] as const

type CellValue = string | number | null

export interface XlsxCell {
  value: string | number
  type?: StringConstructor | NumberConstructor
  format?: string
  fontWeight?: 'bold'
}

export interface XlsxSheetSpec {
  sheet: string
  data: (XlsxCell | null)[][]
  columns: { width: number }[]
  stickyRowsCount?: number
}

const COLUMN_WIDTHS = [11, 15, 13, 10, 16, 16, 8, 15, 16, 40, 24, 36, 16, 16]
const MONEY_COLUMNS = new Set([7, 8, 13])

function toNumberOrNull(value: string | null): number | null {
  if (value === null || value === '') return null
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function toOrderIdCell(orderId: string): number | string | null {
  const trimmed = orderId.trim()
  if (trimmed === '') return null
  const numeric = Number(trimmed)
  return Number.isSafeInteger(numeric) ? numeric : trimmed
}

function serviceRowValues(row: ReportServiceRow): CellValue[] {
  return [
    toOrderIdCell(row.orderId),
    row.serviceDate,
    getMealPeriodLabel(row.mealPeriod),
    row.readyTime,
    row.servingStyle ? getServingStyleLabel(row.servingStyle) : 'Tidak disebutkan',
    row.packageName,
    row.portions,
    toNumberOrNull(row.unitPrice),
    toNumberOrNull(row.serviceAmount),
    row.menu || null,
    row.eventLabel,
    row.deliveryAddress,
    getSourceChannelLabel(row.channel),
    toNumberOrNull(row.orderTotal),
  ]
}

// Teks yang diawali karakter ini dibaca Excel/Sheets sebagai rumus (CSV/formula injection).
const FORMULA_PREFIX = /^[=+\-@\t\r]/

function escapeCsv(value: CellValue): string {
  if (value === null) return ''
  const raw = String(value)
  const text = typeof value === 'string' && FORMULA_PREFIX.test(raw) ? `'${raw}` : raw
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function buildRecapCsv(report: RecapReport): string {
  const lines = [
    SERVICE_EXPORT_HEADERS.map(escapeCsv).join(','),
    ...report.serviceRows.map((row) => serviceRowValues(row).map(escapeCsv).join(',')),
  ]
  return `﻿${lines.join('\r\n')}\r\n`
}

function headerCell(value: string): XlsxCell {
  return { value, type: String, fontWeight: 'bold' }
}

function textCell(value: string | null): XlsxCell | null {
  return value === null || value === '' ? null : { value, type: String }
}

function numberCell(value: number | null, money = false): XlsxCell | null {
  if (value === null) return null
  return money ? { value, type: Number, format: '#,##0' } : { value, type: Number }
}

function percentCell(percent: number): XlsxCell {
  return { value: percent / 100, type: Number, format: '0%' }
}

function buildSummarySheet(report: RecapReport): XlsxSheetSpec {
  const data: (XlsxCell | null)[][] = [
    [headerCell('Laporan Rekap Pesanan Bulanan — Masakan Kartika')],
    [textCell('Periode'), textCell(report.periodLabel)],
    [textCell('Dibuat'), textCell(report.generatedAtLabel)],
    [],
    [headerCell('Ringkasan'), headerCell('Nilai')],
    [textCell('Jumlah Pesanan'), numberCell(report.kpi.orders)],
    [textCell('Total Porsi'), numberCell(report.kpi.portions)],
    [textCell('Total Nominal (Rp)'), numberCell(toNumberOrNull(report.kpi.nominal), true)],
    [],
    [headerCell('Jadwal Makan'), headerCell('Porsi'), headerCell('Persen')],
    ...report.byMealPeriod.map((row) => [
      textCell(row.label),
      numberCell(row.portions),
      percentCell(row.percent),
    ]),
    [],
    [headerCell('Jenis Penyajian'), headerCell('Porsi'), headerCell('Persen')],
    ...report.byServingStyle.map((row) => [
      textCell(row.label),
      numberCell(row.portions),
      percentCell(row.percent),
    ]),
    [],
    [headerCell('Kanal Pesanan'), headerCell('Jumlah Pesanan')],
    ...report.byChannel.map((row) => [textCell(row.label), numberCell(row.count)]),
  ]
  if (report.truncated) {
    data.push([], [textCell('Catatan: daftar pesanan melebihi batas ekspor dan tidak lengkap.')])
  }
  return { sheet: 'Ringkasan', data, columns: [{ width: 34 }, { width: 22 }, { width: 10 }] }
}

function buildDetailSheet(report: RecapReport): XlsxSheetSpec {
  const rows = report.serviceRows.map((row) =>
    serviceRowValues(row).map((value, index) => {
      if (typeof value === 'number') {
        return numberCell(value, MONEY_COLUMNS.has(index))
      }
      return textCell(value === null ? null : String(value))
    }),
  )
  return {
    sheet: 'Detail Jadwal',
    data: [SERVICE_EXPORT_HEADERS.map(headerCell), ...rows],
    columns: COLUMN_WIDTHS.map((width) => ({ width })),
    stickyRowsCount: 1,
  }
}

export function buildRecapXlsxSheets(report: RecapReport): XlsxSheetSpec[] {
  return [buildSummarySheet(report), buildDetailSheet(report)]
}

export function downloadRecapCsv(report: RecapReport): void {
  const blob = new Blob([buildRecapCsv(report)], { type: 'text/csv;charset=utf-8' })
  downloadBlob(blob, `${getRecapReportFileBase(report.month)}.csv`)
}

export async function downloadRecapXlsx(report: RecapReport): Promise<void> {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const blob = await writeExcelFile(buildRecapXlsxSheets(report)).toBlob()
  downloadBlob(blob, `${getRecapReportFileBase(report.month)}.xlsx`)
}
