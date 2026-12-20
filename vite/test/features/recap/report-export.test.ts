import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RecapReport, ReportServiceRow } from '@/features/recap/report/report-model'

vi.mock('@/lib/download', () => ({ downloadBlob: vi.fn() }))

const writerToBlob = vi.fn(async () => new Blob(['xlsx']))
const writer = vi.fn((_sheets: unknown) => ({ toBlob: writerToBlob }))
vi.mock('write-excel-file/browser', () => ({ default: writer }))

const { downloadBlob } = await import('@/lib/download')
const {
  buildRecapCsv,
  buildRecapXlsxSheets,
  downloadRecapCsv,
  downloadRecapXlsx,
  SERVICE_EXPORT_HEADERS,
} = await import('@/features/recap/report/report-export')

function makeRow(overrides: Partial<ReportServiceRow> = {}): ReportServiceRow {
  return {
    orderId: '7',
    serviceDate: '2026-12-05',
    mealPeriod: 'siang',
    readyTime: '11:30',
    servingStyle: 'prasmanan',
    packageName: 'Paket A',
    portions: 50,
    unitPrice: '25000',
    serviceAmount: '1250000',
    menu: '2 kg Rendang; Sambal',
    eventLabel: 'Syukuran',
    deliveryAddress: 'Jl. Merdeka',
    channel: 'whatsapp',
    orderTotal: '1500000',
    ...overrides,
  }
}

function makeReport(rows: ReportServiceRow[]): RecapReport {
  return {
    month: '2026-12',
    periodLabel: 'Desember 2026',
    generatedAtLabel: '18 Desember 2026 pukul 10.00',
    isEmpty: rows.length === 0,
    kpi: { orders: 1, portions: 50, nominal: '1500000' },
    byMealPeriod: [
      { key: 'pagi', label: 'Pagi', portions: 0, percent: 0 },
      { key: 'siang', label: 'Siang', portions: 50, percent: 100 },
      { key: 'malam', label: 'Malam', portions: 0, percent: 0 },
    ],
    byServingStyle: [
      { key: 'prasmanan', label: 'Prasmanan', portions: 50, percent: 100 },
      { key: 'nasi_kotak', label: 'Nasi Kotak', portions: 0, percent: 0 },
      { key: 'lainnya', label: 'Lainnya', portions: 0, percent: 0 },
      { key: 'tidak_disebutkan', label: 'Tidak disebutkan', portions: 0, percent: 0 },
    ],
    byChannel: [{ key: 'whatsapp', label: 'WhatsApp', count: 1 }],
    orderRows: [],
    serviceRows: rows,
    truncated: false,
  }
}

function parseCsv(text: string): string[][] {
  const records: string[][] = []
  let field = ''
  let record: string[] = []
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"'
        i += 1
      } else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      record.push(field)
      field = ''
    } else if (char === '\r' && text[i + 1] === '\n') {
      record.push(field)
      records.push(record)
      record = []
      field = ''
      i += 1
    } else field += char
  }
  if (field || record.length) {
    record.push(field)
    records.push(record)
  }
  return records
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('buildRecapCsv', () => {
  it('csv starts with BOM and header', () => {
    const csv = buildRecapCsv(makeReport([makeRow()]))
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1).startsWith('No Pesanan,Tanggal Layanan,')).toBe(true)
    expect(parseCsv(csv.slice(1))[0]).toEqual([...SERVICE_EXPORT_HEADERS])
  })

  it('one row per service with plain numbers and labels', () => {
    const csv = buildRecapCsv(
      makeReport([makeRow(), makeRow({ orderId: '8', mealPeriod: 'malam' })]),
    )
    const records = parseCsv(csv.slice(1))
    expect(records).toHaveLength(3)
    expect(records[1]).toEqual([
      '7',
      '2026-12-05',
      'Siang',
      '11:30',
      'Prasmanan',
      'Paket A',
      '50',
      '25000',
      '1250000',
      '2 kg Rendang; Sambal',
      'Syukuran',
      'Jl. Merdeka',
      'WhatsApp',
      '1500000',
    ])
    expect(records[2][2]).toBe('Malam')
  })

  it('escapes comma quote newline', () => {
    const address = 'Jl. Merdeka, No. "5"\nBandung'
    const csv = buildRecapCsv(makeReport([makeRow({ deliveryAddress: address })]))
    expect(csv).toContain('"Jl. Merdeka, No. ""5""\nBandung"')
    const records = parseCsv(csv.slice(1))
    expect(records).toHaveLength(2)
    expect(records[1][11]).toBe(address)
  })

  it('neutralises spreadsheet formulas in text cells', () => {
    const csv = buildRecapCsv(
      makeReport([
        makeRow({
          eventLabel: '=1+1',
          deliveryAddress: '+HYPERLINK("https://evil.example")',
          menu: '@SUM(A1)',
          packageName: '-2+3',
        }),
      ]),
    )
    const row = parseCsv(csv.slice(1))[1]
    expect(row[10]).toBe("'=1+1")
    expect(row[11]).toBe('\'+HYPERLINK("https://evil.example")')
    expect(row[9]).toBe("'@SUM(A1)")
    expect(row[5]).toBe("'-2+3")
    expect(row[6]).toBe('50')
  })

  it('null amounts become empty cells', () => {
    const csv = buildRecapCsv(
      makeReport([
        makeRow({
          unitPrice: null,
          serviceAmount: null,
          orderTotal: null,
          readyTime: null,
          servingStyle: null,
          packageName: null,
          eventLabel: null,
          channel: null,
          menu: '',
        }),
      ]),
    )
    const row = parseCsv(csv.slice(1))[1]
    expect(row[3]).toBe('')
    expect(row[4]).toBe('Tidak disebutkan')
    expect(row[7]).toBe('')
    expect(row[8]).toBe('')
    expect(row[12]).toBe('Tidak disebutkan')
    expect(row[13]).toBe('')
    expect(csv).not.toContain('null')
  })

  it('falls back to string for non-numeric order IDs and neutralises formulas', () => {
    const csv = buildRecapCsv(
      makeReport([makeRow({ orderId: 'ORD-12' }), makeRow({ orderId: '=1+1' })]),
    )
    const records = parseCsv(csv.slice(1))
    expect(records[1][0]).toBe('ORD-12')
    expect(records[2][0]).toBe("'=1+1")
  })
})

describe('buildRecapXlsxSheets', () => {
  it('xlsx sheets', () => {
    const sheets = buildRecapXlsxSheets(makeReport([makeRow()]))
    expect(sheets.map((sheet) => sheet.sheet)).toEqual(['Ringkasan', 'Detail Jadwal'])
    const detail = sheets[1]
    const header = detail.data[0] as { value: string; fontWeight?: string }[]
    expect(header.map((cell) => cell.value)).toEqual([...SERVICE_EXPORT_HEADERS])
    expect(header.every((cell) => cell.fontWeight === 'bold')).toBe(true)
    const row = detail.data[1] as ({ value: unknown; type?: unknown } | null)[]
    expect(row[0]).toMatchObject({ value: 7, type: Number })
    expect(row[8]).toMatchObject({ value: 1250000, type: Number, format: '#,##0' })
    expect(row[1]).toMatchObject({ value: '2026-12-05' })
    expect(detail.columns).toHaveLength(SERVICE_EXPORT_HEADERS.length)
  })

  it('preserves non-numeric orderId as string cell in XLSX detail sheet', () => {
    const detail = buildRecapXlsxSheets(makeReport([makeRow({ orderId: 'ORD-12' })]))[1]
    const row = detail.data[1] as ({ value: unknown; type?: unknown } | null)[]
    expect(row[0]).toMatchObject({ value: 'ORD-12', type: String })
  })

  it('summary sheet contains period, kpi, and numeric 0% formatted percentages', () => {
    const summary = buildRecapXlsxSheets(makeReport([makeRow()]))[0]
    const flat = JSON.stringify(summary.data)
    expect(flat).toContain('Desember 2026')
    expect(flat).toContain('Jumlah Pesanan')
    expect(flat).toContain('1500000')
    expect(summary.data[10]?.[2]).toEqual({ value: 0, type: Number, format: '0%' })
    expect(summary.data[11]?.[2]).toEqual({ value: 1, type: Number, format: '0%' })
  })
})

describe('downloads', () => {
  it('downloadRecapCsv saves csv blob', () => {
    downloadRecapCsv(makeReport([makeRow()]))
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'rekap-masakan-kartika-2026-12.csv')
  })

  it('downloadRecapXlsx lazy loads writer', async () => {
    await downloadRecapXlsx(makeReport([makeRow()]))
    expect(writer).toHaveBeenCalledTimes(1)
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      'rekap-masakan-kartika-2026-12.xlsx',
    )
  })
})
