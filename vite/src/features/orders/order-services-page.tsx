import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Utensils,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteOrderService, type OrderService } from '@/api/order-services'
import { type CateringOrder, deleteCateringOrder, getCateringOrder } from '@/api/orders'
import { PageHeader } from '@/components/common/page-header'
import { MealPeriodBadge, SourceChannelBadge } from '@/components/orders/order-badges'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { OrderEditSheet } from '@/features/orders/order-edit-sheet'
import { OrderServiceFormSheet } from '@/features/orders/order-service-form-sheet'
import { getApiErrorMessage } from '@/lib/api-error'
import {
  formatDateLongId,
  formatDateShortId,
  formatRupiah,
  getMealPeriodAccentClass,
  getServingStyleLabel,
  sortServicesChronologically,
} from '@/lib/formatters'
import { cn } from '@/lib/utils'

const MAX_BIGINT_ID = '9223372036854775807'

function isValidOrderId(value: string): boolean {
  const normalized = value.trim()
  if (!/^[1-9]\d*$/.test(normalized)) return false
  return (
    normalized.length < MAX_BIGINT_ID.length ||
    (normalized.length === MAX_BIGINT_ID.length && normalized <= MAX_BIGINT_ID)
  )
}

export function OrderServicesPage() {
  const { orderId = '' } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState<CateringOrder | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const requestIdRef = useRef(0)

  const [orderEditOpen, setOrderEditOpen] = useState(false)
  const [isDeletingOrder, setIsDeletingOrder] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingService, setEditingService] = useState<OrderService | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const validOrderId = isValidOrderId(orderId)

  const loadOrder = useCallback(async () => {
    const requestId = ++requestIdRef.current
    if (!validOrderId) {
      setOrder(null)
      setErrorMessage('Order ID harus berupa BIGINT positif yang valid.')
      setIsLoading(false)
      return
    }
    setOrder((prev) => (prev?.id === orderId ? prev : null))
    setIsLoading(true)
    setErrorMessage('')
    try {
      const result = await getCateringOrder(orderId)
      if (requestId === requestIdRef.current) {
        setOrder(result)
      }
    } catch (error) {
      if (requestId === requestIdRef.current) {
        setErrorMessage(getApiErrorMessage(error))
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false)
      }
    }
  }, [orderId, validOrderId])

  useEffect(() => {
    void loadOrder()
  }, [loadOrder])

  const services = useMemo(() => sortServicesChronologically(order?.services ?? []), [order])

  const totalPortions = useMemo(
    () => services.reduce((sum, item) => sum + item.portion_count, 0),
    [services],
  )

  function handleOrderUpdated(updated: CateringOrder) {
    setOrder(updated)
    setErrorMessage('')
    setFeedbackMessage('Detail pesanan berhasil diperbarui.')
  }

  async function handleDeleteOrder() {
    if (!order) return
    setIsDeletingOrder(true)
    setErrorMessage('')
    setFeedbackMessage('')
    try {
      await deleteCateringOrder(order.id)
      navigate('/orders', { replace: true })
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
    } finally {
      setIsDeletingOrder(false)
    }
  }

  function openCreateSheet() {
    setEditingService(null)
    setSheetOpen(true)
  }

  function openEditSheet(service: OrderService) {
    setEditingService(service)
    setSheetOpen(true)
  }

  function handleSaved(_saved: OrderService, mode: 'create' | 'update') {
    setFeedbackMessage(
      mode === 'create'
        ? 'Jadwal makan baru berhasil ditambahkan.'
        : 'Perubahan jadwal makan berhasil disimpan.',
    )
    void loadOrder()
  }

  async function handleDelete(serviceId: string) {
    setDeletingId(serviceId)
    setErrorMessage('')
    setFeedbackMessage('')
    try {
      await deleteOrderService(orderId, serviceId)
      setOrder((prev) =>
        prev ? { ...prev, services: prev.services.filter((item) => item.id !== serviceId) } : null,
      )
      setFeedbackMessage('Jadwal makan berhasil dihapus.')
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <Button
          className="-ml-2 h-11 gap-2 px-3"
          nativeButton={false}
          render={<Link to="/orders" />}
          variant="ghost"
        >
          <ArrowLeft aria-hidden="true" />
          <span>Kembali ke pesanan</span>
        </Button>
      </div>

      <PageHeader
        actions={
          validOrderId && order !== null ? (
            <Button
              className="h-12 w-full gap-2 px-5 text-base sm:w-auto"
              onClick={openCreateSheet}
              size="lg"
              type="button"
            >
              <Plus aria-hidden="true" className="size-5" />
              <span>Tambah jadwal</span>
            </Button>
          ) : null
        }
        description="Kelola jadwal makan (Pagi, Siang, Malam) dan rincian menu untuk pesanan ini."
        eyebrow={
          order
            ? `Detail Pesanan · ${services.length} jadwal · ${totalPortions.toLocaleString('id-ID')} porsi`
            : 'Detail Pesanan'
        }
        helpTab="pesanan"
        title={order?.event_label || `Pesanan #${orderId}`}
      />

      {order ? (
        <Card className="rounded-2xl py-0">
          <CardContent className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                ORDER #{order.id} · Dibuat {formatDateShortId(order.created_at)}
              </p>
              <SourceChannelBadge channel={order.source_channel} />
            </div>

            <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPin
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground/80"
              />
              <span className="min-w-0 text-pretty break-words text-foreground">
                {order.delivery_address}
              </span>
            </p>

            <dl className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-3">
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs text-muted-foreground">Total nominal</dt>
                <dd className="mt-0.5 text-lg font-bold tabular-nums">
                  {formatRupiah(order.total_amount, 'Belum ditentukan')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Jumlah jadwal</dt>
                <dd className="mt-0.5 text-sm font-medium tabular-nums">
                  {services.length} jadwal
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Total porsi</dt>
                <dd className="mt-0.5 text-sm font-medium tabular-nums">
                  {totalPortions.toLocaleString('id-ID')} porsi
                </dd>
              </div>
            </dl>

            {order.notes ? (
              <Alert>
                <AlertDescription className="text-pretty text-xs">
                  Catatan pesanan: {order.notes}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="grid grid-cols-2 gap-2 border-t pt-3 sm:flex sm:justify-end">
              <Button
                className="h-11 gap-2 px-4"
                onClick={() => setOrderEditOpen(true)}
                type="button"
                variant="outline"
              >
                <Pencil aria-hidden="true" />
                <span>Edit pesanan</span>
              </Button>

              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button
                      className="h-11 gap-2 px-4"
                      disabled={isDeletingOrder}
                      type="button"
                      variant="destructive"
                    >
                      <Trash2 aria-hidden="true" />
                      <span>{isDeletingOrder ? 'Menghapus...' : 'Hapus pesanan'}</span>
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Hapus seluruh pesanan ini?</AlertDialogTitle>
                    <AlertDialogDescription className="text-pretty">
                      Pesanan {order.event_label || `#${order.id}`} beserta seluruh jadwal makan dan
                      daftar menunya akan dihapus permanen.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => void handleDeleteOrder()}
                      variant="destructive"
                    >
                      Ya, hapus pesanan
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {feedbackMessage ? (
        <Alert className="border-success/35 bg-success-muted text-foreground">
          <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
          <AlertDescription className="text-pretty">{feedbackMessage}</AlertDescription>
        </Alert>
      ) : null}

      {isLoading && order === null ? (
        <div aria-label="Mengambil jadwal layanan" className="space-y-3" role="status">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription className="text-pretty">{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {!isLoading && !errorMessage && order !== null && services.length === 0 ? (
        <Card>
          <CardContent className="py-10">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Belum ada jadwal layanan</EmptyTitle>
                <EmptyDescription className="text-pretty">
                  Pesanan ini belum memiliki jadwal makan. Tambahkan jadwal agar dapur mengetahui
                  menu dan jam siapnya.
                </EmptyDescription>
              </EmptyHeader>
              {validOrderId ? (
                <Button className="h-11 gap-2 px-4" onClick={openCreateSheet} type="button">
                  <Plus aria-hidden="true" />
                  <span>Tambah jadwal pertama</span>
                </Button>
              ) : null}
            </Empty>
          </CardContent>
        </Card>
      ) : null}

      {order !== null && services.length > 0 ? (
        <div className="space-y-4">
          {services.map((service) => (
            <Card
              className={cn('rounded-2xl py-0', getMealPeriodAccentClass(service.meal_period))}
              key={service.id}
            >
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b py-4 sm:py-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <MealPeriodBadge period={service.meal_period} />
                    {service.ready_time ? (
                      <Badge className="gap-1 tabular-nums" variant="outline">
                        <Clock aria-hidden="true" className="size-3" />
                        <span>Siap {service.ready_time}</span>
                      </Badge>
                    ) : null}
                  </div>
                  <CardTitle className="text-lg tabular-nums">
                    {formatDateLongId(service.service_date)}
                  </CardTitle>
                  <CardDescription>
                    {getServingStyleLabel(service.serving_style)}
                    {service.package_name ? ` · ${service.package_name}` : ''}
                  </CardDescription>
                </div>

                <span className="rounded-xl bg-primary/10 px-3 py-1.5 text-right">
                  <span className="block text-xl leading-tight font-bold text-primary tabular-nums">
                    {service.portion_count.toLocaleString('id-ID')}
                  </span>
                  <span className="block text-[11px] font-medium text-primary/80">porsi</span>
                </span>
              </CardHeader>

              <CardContent className="space-y-4 p-4 sm:p-5">
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted-foreground">Jam siap</dt>
                    <dd className="mt-0.5 text-sm font-medium tabular-nums">
                      {service.ready_time ?? 'Belum ditentukan'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Paket</dt>
                    <dd className="mt-0.5 text-sm font-medium">{service.package_name ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Harga/porsi</dt>
                    <dd className="mt-0.5 text-sm font-medium tabular-nums">
                      {formatRupiah(service.unit_price, '—')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Total jadwal</dt>
                    <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                      {formatRupiah(service.service_amount, 'Belum ditentukan')}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2.5 border-t pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                      <Utensils aria-hidden="true" className="size-4 text-primary" />
                      <span>Daftar menu</span>
                    </h2>
                    <Badge className="tabular-nums" variant="outline">
                      {service.menu_items.length} item
                    </Badge>
                  </div>

                  {service.menu_items.length > 0 ? (
                    <ul className="divide-y rounded-xl border bg-background">
                      {service.menu_items.map((item) => (
                        <li
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                          key={item.id}
                        >
                          <div className="min-w-0">
                            <span className="font-medium">{item.item_name}</span>
                            {item.notes ? (
                              <span className="block text-xs text-muted-foreground">
                                {item.notes}
                              </span>
                            ) : null}
                          </div>
                          <span className="text-xs font-medium text-muted-foreground tabular-nums">
                            {item.quantity
                              ? `${item.quantity} ${item.quantity_unit ?? ''}`.trim()
                              : 'Sesuai porsi'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-dashed px-4 py-3 text-xs text-muted-foreground">
                      Belum ada rincian item menu untuk jadwal ini.
                    </p>
                  )}
                </div>

                {service.notes ? (
                  <Alert>
                    <AlertDescription className="text-pretty text-xs">
                      Catatan dapur: {service.notes}
                    </AlertDescription>
                  </Alert>
                ) : null}

                <div className="grid grid-cols-2 gap-2 border-t pt-3 sm:flex sm:justify-end">
                  <Button
                    className="h-11 gap-2 px-4"
                    onClick={() => openEditSheet(service)}
                    type="button"
                    variant="outline"
                  >
                    <Pencil aria-hidden="true" />
                    <span>Edit jadwal</span>
                  </Button>

                  <AlertDialog>
                    <AlertDialogTrigger
                      render={
                        <Button
                          className="h-11 gap-2 px-4"
                          disabled={deletingId === service.id}
                          type="button"
                          variant="destructive"
                        >
                          <Trash2 aria-hidden="true" />
                          <span>{deletingId === service.id ? 'Menghapus...' : 'Hapus'}</span>
                        </Button>
                      }
                    />
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Hapus jadwal makan ini?</AlertDialogTitle>
                        <AlertDialogDescription className="text-pretty">
                          Jadwal {service.meal_period} tanggal{' '}
                          {formatDateLongId(service.service_date)} ({service.portion_count} porsi)
                          beserta daftar menunya akan dihapus permanen.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => void handleDelete(service.id)}
                          variant="destructive"
                        >
                          Ya, hapus jadwal
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {validOrderId ? (
        <OrderServiceFormSheet
          editingService={editingService}
          onOpenChange={setSheetOpen}
          onSaved={handleSaved}
          open={sheetOpen}
          orderId={orderId}
        />
      ) : null}

      {validOrderId ? (
        <OrderEditSheet
          onOpenChange={setOrderEditOpen}
          onSaved={handleOrderUpdated}
          open={orderEditOpen}
          order={order}
        />
      ) : null}
    </section>
  )
}
