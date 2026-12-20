export type GuideTab = 'ringkasan' | 'catat' | 'pesanan' | 'rekap' | 'privasi'

export const GUIDE_TABS: readonly { value: GuideTab; label: string }[] = [
  { value: 'ringkasan', label: 'Ringkasan' },
  { value: 'catat', label: 'Catat Chat' },
  { value: 'pesanan', label: 'Pesanan & Jadwal' },
  { value: 'rekap', label: 'Rekap & Laporan' },
  { value: 'privasi', label: 'Privasi & FAQ' },
]

const GUIDE_TAB_VALUES = new Set<string>(GUIDE_TABS.map((tab) => tab.value))

export function parseGuideTab(value: string | null): GuideTab {
  return value && GUIDE_TAB_VALUES.has(value) ? (value as GuideTab) : 'ringkasan'
}

export function guideHref(tab: GuideTab): string {
  return `/guide?tab=${tab}`
}
