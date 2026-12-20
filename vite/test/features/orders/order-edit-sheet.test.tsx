import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OrderEditSheet } from '@/features/orders/order-edit-sheet'
import { makeTestOrder } from '../../helpers/orders'

afterEach(cleanup)

describe('OrderEditSheet', () => {
  it('keeps user edits when order prop updates while sheet stays open', async () => {
    const initialOrder = makeTestOrder({
      event_label: 'Acara Awal',
      delivery_address: 'Jl. Awal No. 1',
    })
    const { rerender } = render(
      <OrderEditSheet onOpenChange={vi.fn()} onSaved={vi.fn()} open={true} order={initialOrder} />,
    )

    const labelInput = await screen.findByLabelText(/Label acara/i)
    await userEvent.clear(labelInput)
    await userEvent.type(labelInput, 'Draft Baru')

    rerender(
      <OrderEditSheet
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
        open={true}
        order={makeTestOrder({
          event_label: 'Acara Dari Refetch',
          delivery_address: 'Jl. Refetch No. 2',
        })}
      />,
    )

    expect(labelInput).toHaveValue('Draft Baru')
  })

  it('resets form values to latest order when closed and reopened', async () => {
    const initialOrder = makeTestOrder({
      event_label: 'Acara Awal',
      delivery_address: 'Jl. Awal No. 1',
    })
    const updatedOrder = makeTestOrder({
      event_label: 'Acara Terbaru',
      delivery_address: 'Jl. Terbaru No. 9',
    })
    const { rerender } = render(
      <OrderEditSheet onOpenChange={vi.fn()} onSaved={vi.fn()} open={true} order={initialOrder} />,
    )

    const labelInput = await screen.findByLabelText(/Label acara/i)
    await userEvent.clear(labelInput)
    await userEvent.type(labelInput, 'Draft Sementara')

    rerender(
      <OrderEditSheet onOpenChange={vi.fn()} onSaved={vi.fn()} open={false} order={updatedOrder} />,
    )
    rerender(
      <OrderEditSheet onOpenChange={vi.fn()} onSaved={vi.fn()} open={true} order={updatedOrder} />,
    )

    expect(await screen.findByLabelText(/Label acara/i)).toHaveValue('Acara Terbaru')
  })
})
