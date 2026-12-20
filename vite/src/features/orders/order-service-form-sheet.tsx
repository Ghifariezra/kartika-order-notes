import { Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import {
  type CreateOrderMenuItemInput,
  type CreateOrderServiceInput,
  createOrderService,
  type MealPeriod,
  type OrderService,
  type ServingStyle,
  updateOrderService,
} from '@/api/order-services'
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
import { cn } from '@/lib/utils'
import {
  INT_MAX,
  isValidMenuQuantity,
  isValidPortionCount,
  MAX_ITEM_NAME_LENGTH,
  MAX_MENU_QUANTITY,
  MAX_NOTES_LENGTH,
  MAX_PACKAGE_NAME_LENGTH,
  MAX_QUANTITY_UNIT_LENGTH,
} from './order-validation'

interface MenuItemFormRow {
  localId: string
  item_name: string
  quantity: string
  quantity_unit: string
  notes: string
}

interface ServiceFormErrors {
  service_date?: string
  portion_count?: string
  ready_time?: string
  unit_price?: string
  service_amount?: string
  menu_items?: Record<string, string>
}

function makeRowId(): string {
  return Math.random().toString(36).slice(2, 10)
}

function emptyMenuRow(): MenuItemFormRow {
  return {
    localId: makeRowId(),
    item_name: '',
    quantity: '',
    quantity_unit: '',
    notes: '',
  }
}

export function OrderServiceFormSheet({
  orderId,
  open,
  onOpenChange,
  editingService,
  onSaved,
}: {
  orderId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  editingService: OrderService | null
  onSaved: (saved: OrderService, mode: 'create' | 'update') => void
}) {
  const [serviceDate, setServiceDate] = useState('')
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('siang')
  const [readyTime, setReadyTime] = useState('')
  const [portionCount, setPortionCount] = useState('30')
  const [servingStyle, setServingStyle] = useState<ServingStyle | ''>('')
  const [packageName, setPackageName] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [serviceAmount, setServiceAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [menuItems, setMenuItems] = useState<MenuItemFormRow[]>([emptyMenuRow()])
  const [fieldErrors, setFieldErrors] = useState<ServiceFormErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setFieldErrors({})
    setSubmitError('')

    if (editingService) {
      setServiceDate(editingService.service_date)
      setMealPeriod(editingService.meal_period)
      setReadyTime(editingService.ready_time ?? '')
      setPortionCount(String(editingService.portion_count))
      setServingStyle(editingService.serving_style ?? '')
      setPackageName(editingService.package_name ?? '')
      setUnitPrice(editingService.unit_price ?? '')
      setServiceAmount(editingService.service_amount ?? '')
      setNotes(editingService.notes ?? '')
      setMenuItems(
        editingService.menu_items.map((item) => ({
          localId: item.id,
          item_name: item.item_name,
          quantity: item.quantity ?? '',
          quantity_unit: item.quantity_unit ?? '',
          notes: item.notes ?? '',
        })),
      )
    } else {
      setServiceDate('')
      setMealPeriod('siang')
      setReadyTime('')
      setPortionCount('30')
      setServingStyle('')
      setPackageName('')
      setUnitPrice('')
      setServiceAmount('')
      setNotes('')
      setMenuItems([emptyMenuRow()])
    }
  }, [editingService, open])

  function validate(): CreateOrderServiceInput | null {
    const errors: ServiceFormErrors = {}
    const parsedPortion = Number(portionCount)

    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) {
      errors.service_date = 'Tanggal layanan wajib diisi (YYYY-MM-DD).'
    }
    if (!isValidPortionCount(parsedPortion)) {
      errors.portion_count = `Jumlah porsi harus antara 1 sampai ${INT_MAX.toLocaleString('id-ID')}.`
    }
    if (readyTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(readyTime)) {
      errors.ready_time = 'Jam siap harus berformat HH:MM.'
    }

    const parsedUnitPrice = unitPrice.trim() ? Number(unitPrice) : null
    if (parsedUnitPrice !== null && (!Number.isInteger(parsedUnitPrice) || parsedUnitPrice < 0)) {
      errors.unit_price = 'Harga per porsi harus bilangan bulat >= 0.'
    }

    const parsedServiceAmount = serviceAmount.trim() ? Number(serviceAmount) : null
    if (
      parsedServiceAmount !== null &&
      (!Number.isInteger(parsedServiceAmount) || parsedServiceAmount < 0)
    ) {
      errors.service_amount = 'Total jadwal harus bilangan bulat >= 0.'
    }

    const menuErrors: Record<string, string> = {}
    const normalizedItems: CreateOrderMenuItemInput[] = []

    menuItems.forEach((row, index) => {
      const name = row.item_name.trim()
      if (!name) {
        menuErrors[row.localId] = 'Nama menu wajib diisi atau hapus baris ini.'
        return
      }
      if (name.length > MAX_ITEM_NAME_LENGTH) {
        menuErrors[row.localId] = `Nama menu maksimal ${MAX_ITEM_NAME_LENGTH} karakter.`
        return
      }
      const parsedQuantity = row.quantity.trim() ? Number(row.quantity) : null
      if (parsedQuantity !== null && !isValidMenuQuantity(parsedQuantity)) {
        menuErrors[row.localId] =
          'Takaran harus antara 0,01 sampai 99.999.999,99 dengan maksimal 2 angka desimal.'
        return
      }
      const unit = row.quantity_unit.trim()
      if (unit.length > MAX_QUANTITY_UNIT_LENGTH) {
        menuErrors[row.localId] = `Satuan maksimal ${MAX_QUANTITY_UNIT_LENGTH} karakter.`
        return
      }
      normalizedItems.push({
        item_name: name,
        quantity: parsedQuantity,
        quantity_unit: unit || null,
        sort_order: index + 1,
        notes: row.notes.trim() || null,
      })
    })

    if (Object.keys(menuErrors).length > 0) {
      errors.menu_items = menuErrors
    }

    setFieldErrors(errors)
    if (
      errors.service_date ||
      errors.portion_count ||
      errors.ready_time ||
      errors.unit_price ||
      errors.service_amount ||
      errors.menu_items
    ) {
      return null
    }

    return {
      service_date: serviceDate,
      meal_period: mealPeriod,
      ready_time: readyTime.trim() || null,
      portion_count: parsedPortion,
      serving_style: servingStyle || null,
      package_name: packageName.trim() || null,
      unit_price: parsedUnitPrice,
      service_amount: parsedServiceAmount,
      notes: notes.trim() || null,
      menu_items: normalizedItems,
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError('')
    const payload = validate()
    if (!payload) return

    setIsSubmitting(true)
    try {
      if (editingService) {
        const updated = await updateOrderService(orderId, editingService.id, payload)
        onSaved(updated, 'update')
      } else {
        const created = await createOrderService(orderId, payload)
        onSaved(created, 'create')
      }
      onOpenChange(false)
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-lg" side="right">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="text-balance">
            {editingService ? 'Ubah Jadwal Makan' : 'Tambah Jadwal Makan'}
          </SheetTitle>
          <SheetDescription className="text-pretty">
            {editingService
              ? 'Perbarui tanggal, waktu makan, jumlah porsi, atau daftar menu jadwal ini.'
              : `Tambahkan jadwal layanan baru ke Order #${orderId}.`}
          </SheetDescription>
        </SheetHeader>

        <form
          className="space-y-5 p-4 pb-0 sm:p-6 sm:pb-0"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="sheet-service-date">
                Tanggal layanan <span className="text-destructive">*</span>
              </Label>
              <Input
                aria-invalid={Boolean(fieldErrors.service_date)}
                className="h-11 bg-background tabular-nums"
                id="sheet-service-date"
                onChange={(event) => setServiceDate(event.target.value)}
                required
                type="date"
                value={serviceDate}
              />
              {fieldErrors.service_date ? (
                <p className="text-xs text-destructive">{fieldErrors.service_date}</p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sheet-ready-time">Jam siap (opsional)</Label>
              <Input
                aria-invalid={Boolean(fieldErrors.ready_time)}
                className="h-11 bg-background tabular-nums"
                id="sheet-ready-time"
                onChange={(event) => setReadyTime(event.target.value)}
                type="time"
                value={readyTime}
              />
              {fieldErrors.ready_time ? (
                <p className="text-xs text-destructive">{fieldErrors.ready_time}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>
              Jadwal makan <span className="text-destructive">*</span>
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {(['pagi', 'siang', 'malam'] as const).map((period) => (
                <button
                  aria-pressed={mealPeriod === period}
                  className={cn(
                    'min-h-11 rounded-xl border text-sm font-semibold capitalize transition-colors',
                    mealPeriod === period
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-background text-foreground hover:bg-muted',
                  )}
                  key={period}
                  onClick={() => setMealPeriod(period)}
                  type="button"
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="sheet-portion-count">
                Jumlah porsi <span className="text-destructive">*</span>
              </Label>
              <Input
                aria-invalid={Boolean(fieldErrors.portion_count)}
                className="h-11 bg-background tabular-nums"
                id="sheet-portion-count"
                inputMode="numeric"
                max={INT_MAX}
                min={1}
                onChange={(event) => setPortionCount(event.target.value)}
                required
                type="number"
                value={portionCount}
              />
              {fieldErrors.portion_count ? (
                <p className="text-xs text-destructive">{fieldErrors.portion_count}</p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sheet-serving-style">Jenis penyajian</Label>
              <NativeSelect
                className="w-full"
                id="sheet-serving-style"
                onChange={(event) => setServingStyle(event.target.value as ServingStyle | '')}
                value={servingStyle}
              >
                <NativeSelectOption value="">Belum ditentukan</NativeSelectOption>
                <NativeSelectOption value="prasmanan">Prasmanan</NativeSelectOption>
                <NativeSelectOption value="nasi_kotak">Nasi Kotak</NativeSelectOption>
                <NativeSelectOption value="lainnya">Lainnya</NativeSelectOption>
              </NativeSelect>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="sheet-package">Nama paket</Label>
              <Input
                className="h-11 bg-background"
                id="sheet-package"
                maxLength={MAX_PACKAGE_NAME_LENGTH}
                onChange={(event) => setPackageName(event.target.value)}
                placeholder="Paket A"
                value={packageName}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sheet-unit-price">Harga/porsi</Label>
              <Input
                aria-invalid={Boolean(fieldErrors.unit_price)}
                className="h-11 bg-background tabular-nums"
                id="sheet-unit-price"
                inputMode="numeric"
                min={0}
                onChange={(event) => setUnitPrice(event.target.value)}
                placeholder="35000"
                type="number"
                value={unitPrice}
              />
              {unitPrice && !fieldErrors.unit_price ? (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {formatRupiah(unitPrice)}
                </p>
              ) : null}
              {fieldErrors.unit_price ? (
                <p className="text-xs text-destructive">{fieldErrors.unit_price}</p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sheet-service-amount">Subtotal jadwal</Label>
              <Input
                aria-invalid={Boolean(fieldErrors.service_amount)}
                className="h-11 bg-background tabular-nums"
                id="sheet-service-amount"
                inputMode="numeric"
                min={0}
                onChange={(event) => setServiceAmount(event.target.value)}
                placeholder="1750000"
                type="number"
                value={serviceAmount}
              />
              {serviceAmount && !fieldErrors.service_amount ? (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {formatRupiah(serviceAmount)}
                </p>
              ) : null}
              {fieldErrors.service_amount ? (
                <p className="text-xs text-destructive">{fieldErrors.service_amount}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between gap-2">
              <Label>Daftar menu ({menuItems.length})</Label>
              <Button
                className="h-11 gap-2 px-3"
                onClick={() => setMenuItems((rows) => [...rows, emptyMenuRow()])}
                type="button"
                variant="outline"
              >
                <Plus aria-hidden="true" />
                <span>Tambah menu</span>
              </Button>
            </div>

            {menuItems.length === 0 ? (
              <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
                Belum ada item menu. Klik Tambah menu jika ingin mencantumkan rincian lauk.
              </p>
            ) : (
              <div className="space-y-2.5">
                {menuItems.map((row, index) => {
                  const rowError = fieldErrors.menu_items?.[row.localId]
                  return (
                    <div className="space-y-2 rounded-xl border bg-muted/35 p-3" key={row.localId}>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                          #{index + 1}
                        </span>
                        <Input
                          aria-invalid={Boolean(rowError)}
                          aria-label={`Nama menu ${index + 1}`}
                          className="h-11 flex-1 bg-background"
                          maxLength={MAX_ITEM_NAME_LENGTH}
                          onChange={(event) => {
                            const value = event.target.value
                            setMenuItems((prev) =>
                              prev.map((item) =>
                                item.localId === row.localId ? { ...item, item_name: value } : item,
                              ),
                            )
                          }}
                          placeholder="Contoh: Ayam goreng"
                          value={row.item_name}
                        />
                        <Button
                          aria-label={`Hapus item menu ${index + 1}`}
                          onClick={() =>
                            setMenuItems((prev) =>
                              prev.filter((item) => item.localId !== row.localId),
                            )
                          }
                          className="size-11"
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <Trash2 aria-hidden="true" className="text-destructive" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          aria-label={`Jumlah item ${index + 1}`}
                          className="h-11 bg-background tabular-nums"
                          max={MAX_MENU_QUANTITY}
                          min={0.01}
                          onChange={(event) => {
                            const value = event.target.value
                            setMenuItems((prev) =>
                              prev.map((item) =>
                                item.localId === row.localId ? { ...item, quantity: value } : item,
                              ),
                            )
                          }}
                          placeholder="Qty (opsional)"
                          step="0.01"
                          type="number"
                          value={row.quantity}
                        />
                        <Input
                          aria-label={`Satuan item ${index + 1}`}
                          className="h-11 bg-background"
                          maxLength={MAX_QUANTITY_UNIT_LENGTH}
                          onChange={(event) => {
                            const value = event.target.value
                            setMenuItems((prev) =>
                              prev.map((item) =>
                                item.localId === row.localId
                                  ? { ...item, quantity_unit: value }
                                  : item,
                              ),
                            )
                          }}
                          placeholder="Satuan (porsi/ekor)"
                          value={row.quantity_unit}
                        />
                      </div>
                      {rowError ? <p className="text-xs text-destructive">{rowError}</p> : null}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="sheet-notes">Catatan jadwal (opsional)</Label>
            <Textarea
              className="min-h-20 bg-background"
              id="sheet-notes"
              maxLength={MAX_NOTES_LENGTH}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Contoh: Sambal dipisah, alergi udang"
              value={notes}
            />
          </div>

          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription className="text-pretty">{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <SheetFooter className="sticky bottom-0 z-10 -mx-4 mt-2 flex-col-reverse gap-2 border-t bg-popover px-4 sm:-mx-6 sm:px-6 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row">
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
              {isSubmitting
                ? 'Menyimpan...'
                : editingService
                  ? 'Simpan perubahan'
                  : 'Simpan jadwal'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
