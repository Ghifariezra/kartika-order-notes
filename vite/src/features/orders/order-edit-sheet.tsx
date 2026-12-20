import { type FormEvent, useEffect, useRef, useState } from 'react'
import {
  type CateringOrder,
  type SourceChannel,
  type UpdateCateringOrderInput,
  updateCateringOrder,
} from '@/api/orders'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/api-error'
import { formatRupiah } from '@/lib/formatters'
import {
  isValidNonNegativeInt,
  MAX_DELIVERY_ADDRESS_LENGTH,
  MAX_EVENT_LABEL_LENGTH,
  MAX_NOTES_LENGTH,
} from './order-validation'

interface OrderEditErrors {
  delivery_address?: string
  total_amount?: string
}

export function OrderEditSheet({
  order,
  open,
  onOpenChange,
  onSaved,
}: {
  order: CateringOrder | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (updated: CateringOrder) => void
}) {
  const [eventLabel, setEventLabel] = useState('')
  const [sourceChannel, setSourceChannel] = useState<SourceChannel | ''>('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [totalAmount, setTotalAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [fieldErrors, setFieldErrors] = useState<OrderEditErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current
    wasOpenRef.current = open
    if (!justOpened || !order) return
    setFieldErrors({})
    setSubmitError('')
    setEventLabel(order.event_label ?? '')
    setSourceChannel(order.source_channel ?? '')
    setDeliveryAddress(order.delivery_address)
    setTotalAmount(order.total_amount ?? '')
    setNotes(order.notes ?? '')
  }, [open, order])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!order) return

    const errors: OrderEditErrors = {}
    const trimmedAddress = deliveryAddress.trim()
    if (!trimmedAddress) {
      errors.delivery_address = 'Alamat pengiriman wajib diisi.'
    } else if (trimmedAddress.length > MAX_DELIVERY_ADDRESS_LENGTH) {
      errors.delivery_address = `Alamat maksimal ${MAX_DELIVERY_ADDRESS_LENGTH} karakter.`
    }

    const trimmedTotal = totalAmount.trim()
    let parsedTotal: number | null = null
    if (trimmedTotal) {
      const numericTotal = Number(trimmedTotal)
      if (!isValidNonNegativeInt(numericTotal)) {
        errors.total_amount = 'Total nominal harus berupa bilangan bulat >= 0.'
      } else {
        parsedTotal = numericTotal
      }
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload: UpdateCateringOrderInput = {
      event_label: eventLabel.trim() || null,
      source_channel: sourceChannel || null,
      delivery_address: trimmedAddress,
      total_amount: parsedTotal,
      notes: notes.trim() || null,
    }

    setIsSubmitting(true)
    setSubmitError('')
    try {
      const updated = await updateCateringOrder(order.id, payload)
      onSaved(updated)
      onOpenChange(false)
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg" side="right">
        <SheetHeader className="border-b pb-4">
          <SheetTitle>Edit Detail Pesanan</SheetTitle>
          <SheetDescription className="text-pretty">
            Perbarui label acara, kanal, alamat pengiriman, nominal total, atau catatan umum
            pesanan.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex flex-1 flex-col gap-4 p-4 pb-0"
          onSubmit={(e) => void handleSubmit(e)}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="order-edit-label">Label acara (tanpa nama pribadi)</Label>
            <Input
              className="h-11 bg-background"
              id="order-edit-label"
              maxLength={MAX_EVENT_LABEL_LENGTH}
              onChange={(event) => setEventLabel(event.target.value)}
              placeholder="Contoh: Rapat Kerja / Seminar Sekolah"
              value={eventLabel}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="order-edit-channel">Kanal asal pesanan</Label>
              <NativeSelect
                className="w-full"
                id="order-edit-channel"
                onChange={(event) => setSourceChannel(event.target.value as SourceChannel | '')}
                value={sourceChannel}
              >
                <NativeSelectOption value="">Belum dicatat</NativeSelectOption>
                <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
                <NativeSelectOption value="tiktok">TikTok</NativeSelectOption>
                <NativeSelectOption value="langsung">Langsung</NativeSelectOption>
                <NativeSelectOption value="lainnya">Lainnya</NativeSelectOption>
              </NativeSelect>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="order-edit-total">Total nominal (Rp, opsional)</Label>
              <Input
                aria-invalid={Boolean(fieldErrors.total_amount)}
                className="h-11 bg-background tabular-nums"
                id="order-edit-total"
                inputMode="numeric"
                min={0}
                onChange={(event) => setTotalAmount(event.target.value)}
                placeholder="1500000"
                type="number"
                value={totalAmount}
              />
              {totalAmount && !fieldErrors.total_amount ? (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              ) : null}
              {fieldErrors.total_amount ? (
                <p className="text-xs text-destructive">{fieldErrors.total_amount}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="order-edit-address">Alamat / lokasi pengiriman *</Label>
            <Textarea
              aria-invalid={Boolean(fieldErrors.delivery_address)}
              className="min-h-20 bg-background"
              id="order-edit-address"
              maxLength={MAX_DELIVERY_ADDRESS_LENGTH}
              onChange={(event) => setDeliveryAddress(event.target.value)}
              placeholder="Contoh: Gedung Serbaguna Contoh, Jl. Melati No. 12"
              required
              value={deliveryAddress}
            />
            {fieldErrors.delivery_address ? (
              <p className="text-xs text-destructive">{fieldErrors.delivery_address}</p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="order-edit-notes">Catatan pesanan (opsional)</Label>
            <Textarea
              className="min-h-20 bg-background"
              id="order-edit-notes"
              maxLength={MAX_NOTES_LENGTH}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Catatan umum untuk seluruh pesanan"
              value={notes}
            />
          </div>

          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription className="text-pretty">{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <SheetFooter className="sticky bottom-0 z-10 -mx-4 mt-auto flex-col-reverse gap-2 border-t bg-popover px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row">
            <Button
              className="h-11"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              Batal
            </Button>
            <Button className="h-12 text-base" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Menyimpan...' : 'Simpan perubahan'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
