import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import type { CateringOrder } from '../../src/api/orders'

const NOW = '2026-12-10T08:00:00.000Z'

function service(
  id: string,
  orderId: string,
  date: string,
  meal: 'pagi' | 'siang' | 'malam',
  portions: number,
  style: 'prasmanan' | 'nasi_kotak' | null,
  menu: string[],
): CateringOrder['services'][number] {
  return {
    id,
    order_id: orderId,
    service_date: date,
    meal_period: meal,
    ready_time: meal === 'pagi' ? '07:00' : meal === 'siang' ? '11:30' : '18:00',
    portion_count: portions,
    serving_style: style,
    package_name: style === 'prasmanan' ? 'Paket Prasmanan A' : null,
    unit_price: '25000',
    service_amount: String(portions * 25000),
    notes: null,
    created_at: NOW,
    updated_at: NOW,
    menu_items: menu.map((name, index) => ({
      id: `${id}${index}`,
      service_id: id,
      item_name: name,
      quantity: null,
      quantity_unit: null,
      sort_order: index + 1,
      notes: null,
      created_at: NOW,
    })),
  }
}

export const reportOrders: CateringOrder[] = [
  {
    id: '11',
    user_id: 'u1',
    event_label: 'Syukuran Akhir Semester SDN 2',
    source_channel: 'whatsapp',
    delivery_address: 'SDN 2 Bandung, Jl. Merdeka No. "5", Sumur Bandung',
    total_amount: '2750000',
    notes: null,
    created_at: NOW,
    updated_at: NOW,
    services: [
      service('111', '11', '2026-12-05', 'pagi', 40, 'nasi_kotak', ['Nasi uduk', 'Telur balado']),
      service('112', '11', '2026-12-05', 'siang', 70, 'prasmanan', ['Rendang', 'Sayur asem']),
    ],
  },
  {
    id: '12',
    user_id: 'u1',
    event_label: 'Rapat Komite Sekolah',
    source_channel: 'tiktok',
    delivery_address: 'Aula SMP 4 Cimahi',
    total_amount: '1250000',
    notes: null,
    created_at: NOW,
    updated_at: NOW,
    services: [service('121', '12', '2026-12-12', 'malam', 50, null, ['Ayam bakar'])],
  },
]

export async function expectNoHorizontalOverflow(page: Page) {
  // Emulasi mobile memperlebar layout viewport bila konten meluber, jadi bandingkan dengan
  // lebar viewport yang dikonfigurasi, bukan window.innerWidth.
  const viewportWidth = page.viewportSize()?.width ?? 0
  const contentWidth = await page.evaluate(() =>
    Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, window.innerWidth),
  )
  expect(contentWidth, 'halaman tidak boleh melebar ke samping').toBeLessThanOrEqual(viewportWidth)
}

export async function maybeScreenshot(page: Page, name: string, projectName: string) {
  if (process.env.VISUAL !== '1') return
  await page.screenshot({ path: `test-results/visual/${projectName}-${name}.png`, fullPage: true })
}
