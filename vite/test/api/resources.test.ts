import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurrentUser, signIn, signOut, signUp } from '@/api/auth'
import { API_BASE_URL } from '@/api/client'
import {
  createOrderService,
  deleteOrderService,
  getOrderService,
  listOrderServices,
  updateOrderService,
} from '@/api/order-services'
import {
  createCateringOrder,
  deleteCateringOrder,
  getCateringOrder,
  listCateringOrders,
  updateCateringOrder,
} from '@/api/orders'
import { createUser, deactivateUser, getUser, listUsers, updateUser } from '@/api/users'
import { callAt, mockFetch, okResponse } from '../helpers/http'

let fetchMock: ReturnType<typeof mockFetch>

beforeEach(() => {
  fetchMock = mockFetch()
  fetchMock.mockImplementation(async () => okResponse({}))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api/auth', () => {
  it('signIn POST /auth/signin dengan body JSON', async () => {
    await signIn({ email: 'a@b.com', password: 'secret-password' })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/auth/signin`)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      email: 'a@b.com',
      password: 'secret-password',
    })
  })

  it('signUp POST /auth/signup', async () => {
    await signUp({ full_name: 'Budi', email: 'a@b.com', password: 'secret-password' })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/auth/signup`)
    expect(init.method).toBe('POST')
  })

  it('getCurrentUser GET /auth/me', async () => {
    await getCurrentUser()
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/auth/me`)
  })

  it('signOut POST /auth/logout', async () => {
    await signOut()

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/auth/logout`)
    expect(init.method).toBe('POST')
  })
})

describe('api/orders', () => {
  it('listCateringOrders tanpa filter -> /orders', async () => {
    await listCateringOrders()
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/orders`)
  })

  it('listCateringOrders menyusun semua filter, melewati yang undefined', async () => {
    await listCateringOrders({ q: 'nasi', source_channel: 'whatsapp', page: 2, limit: 20 })

    expect(callAt(fetchMock).url).toBe(
      `${API_BASE_URL}/orders?q=nasi&source_channel=whatsapp&page=2&limit=20`,
    )
  })

  it('listCateringOrders mengirim rentang tanggal', async () => {
    await listCateringOrders({ date_from: '2026-01-01', date_to: '2026-01-31' })

    expect(callAt(fetchMock).url).toBe(
      `${API_BASE_URL}/orders?date_from=2026-01-01&date_to=2026-01-31`,
    )
  })

  it('getCateringOrder GET /orders/:id dengan encode id', async () => {
    await getCateringOrder('o/1')
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/orders/o%2F1`)
  })

  it('createCateringOrder POST /orders dengan body JSON', async () => {
    await createCateringOrder({
      delivery_address: 'Jl. Melati No. 1',
      services: [
        {
          service_date: '2026-12-20',
          meal_period: 'siang',
          portion_count: 50,
          menu_items: [{ item_name: 'Nasi putih', sort_order: 1 }],
        },
      ],
    })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/orders`)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toMatchObject({
      delivery_address: 'Jl. Melati No. 1',
      services: [{ meal_period: 'siang', portion_count: 50 }],
    })
  })

  it('updateCateringOrder PATCH /orders/:id dengan body JSON', async () => {
    await updateCateringOrder('o/1', {
      event_label: 'Rapat Kerja',
      delivery_address: 'Jl. Kenanga No. 2',
      total_amount: null,
    })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/orders/o%2F1`)
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({
      event_label: 'Rapat Kerja',
      delivery_address: 'Jl. Kenanga No. 2',
      total_amount: null,
    })
  })

  it('deleteCateringOrder DELETE /orders/:id', async () => {
    await deleteCateringOrder('o/1')

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/orders/o%2F1`)
    expect(init.method).toBe('DELETE')
  })
})

describe('api/order-services', () => {
  it('listOrderServices GET /orders/:id/services', async () => {
    await listOrderServices('o1')
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/orders/o1/services`)
  })

  it('meng-encode id yang mengandung karakter spesial', async () => {
    await getOrderService('o/1', 's 2')
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/orders/o%2F1/services/s%202`)
  })

  it('createOrderService POST dengan body', async () => {
    await createOrderService('o1', {
      service_date: '2026-02-01',
      meal_period: 'siang',
      portion_count: 50,
    })

    const { init } = callAt(fetchMock)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toMatchObject({
      meal_period: 'siang',
      portion_count: 50,
    })
  })

  it('updateOrderService PATCH', async () => {
    await updateOrderService('o1', 's1', { portion_count: 75 })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/orders/o1/services/s1`)
    expect(init.method).toBe('PATCH')
  })

  it('deleteOrderService DELETE', async () => {
    await deleteOrderService('o1', 's1')
    expect(callAt(fetchMock).init.method).toBe('DELETE')
  })
})

describe('api/users', () => {
  it('listUsers mengirim is_active=false (bukan di-skip)', async () => {
    await listUsers({ is_active: false, q: 'budi' })
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/users?q=budi&is_active=false`)
  })

  it('getUser meng-encode id', async () => {
    await getUser('a/b')
    expect(callAt(fetchMock).url).toBe(`${API_BASE_URL}/users/a%2Fb`)
  })

  it('createUser POST /users', async () => {
    await createUser({ full_name: 'Budi', email: 'a@b.com', password: 'secret-password' })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/users`)
    expect(init.method).toBe('POST')
  })

  it('updateUser PATCH /users/:id', async () => {
    await updateUser('u1', { is_active: false })

    const { url, init } = callAt(fetchMock)
    expect(url).toBe(`${API_BASE_URL}/users/u1`)
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ is_active: false })
  })

  it('deactivateUser DELETE /users/:id', async () => {
    await deactivateUser('u1')
    expect(callAt(fetchMock).init.method).toBe('DELETE')
  })
})
