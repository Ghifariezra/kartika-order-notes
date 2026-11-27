import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { listOrderServices, type OrderService } from '@/api/order-services'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api-error'

const MAX_BIGINT_ID = '9223372036854775807'

function isValidOrderId(value: string): boolean {
  const normalized = value.trim()
  if (!/^[1-9]\d*$/.test(normalized)) return false
  return (
    normalized.length < MAX_BIGINT_ID.length ||
    (normalized.length === MAX_BIGINT_ID.length && normalized <= MAX_BIGINT_ID)
  )
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

function formatCurrency(value: string | null): string {
  if (value === null) return 'Nominal belum tersedia'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value))
}

function mealPeriodLabel(value: OrderService['meal_period']): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function OrderServicesPage() {
  const { orderId = '' } = useParams()
  const [services, setServices] = useState<OrderService[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    setServices([])
    setErrorMessage('')
    if (!isValidOrderId(orderId)) {
      setErrorMessage('Order ID harus berupa BIGINT positif yang valid.')
      setIsLoading(false)
      return () => {
        active = false
      }
    }
    setIsLoading(true)
    void listOrderServices(orderId)
      .then((result) => {
        if (active) setServices(result)
      })
      .catch((error: unknown) => {
        if (active) setErrorMessage(getApiErrorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [orderId])

  return (
    <section className="space-y-5">
      <Button nativeButton={false} render={<Link to="/orders" />} size="sm" variant="ghost">
        ← Kembali ke pesanan
      </Button>
      <div>
        <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground">
          DETAIL PESANAN
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Jadwal layanan</h1>
        <p className="mt-2 text-sm text-muted-foreground">Order ID #{orderId}</p>
      </div>

      {isLoading ? (
        <div aria-label="Mengambil jadwal layanan" className="space-y-3" role="status">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : null}
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      {!isLoading && !errorMessage && services.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Belum ada jadwal layanan</EmptyTitle>
                <EmptyDescription>
                  API berhasil dihubungi, tetapi pesanan ini belum memiliki jadwal layanan.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && !errorMessage && services.length > 0 ? (
        <div className="space-y-4">
          {services.map((service) => (
            <Card className="py-0" key={service.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b py-5">
                <div className="space-y-1">
                  <CardDescription>{formatDate(service.service_date)}</CardDescription>
                  <CardTitle>{mealPeriodLabel(service.meal_period)}</CardTitle>
                </div>
                <Badge className="h-auto px-3 py-1.5" variant="secondary">
                  {service.portion_count} porsi
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5 p-5">
                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                    <dt className="text-xs text-muted-foreground">Jam siap</dt>
                    <dd className="text-sm font-medium">
                      {service.ready_time ?? 'Belum ditentukan'}
                    </dd>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted-foreground">Jenis penyajian</dt>
                    <dd className="text-sm font-medium capitalize">
                      {service.serving_style?.replace('_', ' ') ?? 'Belum ditentukan'}
                    </dd>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted-foreground">Paket</dt>
                    <dd className="text-sm font-medium">{service.package_name ?? '—'}</dd>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted-foreground">Total layanan</dt>
                    <dd className="text-sm font-medium">
                      {formatCurrency(service.service_amount)}
                    </dd>
                  </div>
                </dl>

                <section className="space-y-3 border-t pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">Daftar menu</h3>
                    <Badge variant="outline">{service.menu_items.length} item</Badge>
                  </div>
                  {service.menu_items.length > 0 ? (
                    <ul className="divide-y rounded-xl border">
                      {service.menu_items.map((item) => (
                        <li
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                          key={item.id}
                        >
                          <span className="font-medium">{item.item_name}</span>
                          <span className="text-muted-foreground">
                            {item.quantity
                              ? `${item.quantity} ${item.quantity_unit ?? ''}`.trim()
                              : '—'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Empty className="rounded-xl border p-5">
                      <EmptyHeader>
                        <EmptyTitle className="text-base">Belum ada item menu</EmptyTitle>
                        <EmptyDescription>Belum ada item menu untuk jadwal ini.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </section>
                {service.notes ? (
                  <Alert>
                    <AlertDescription>Catatan: {service.notes}</AlertDescription>
                  </Alert>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
    </section>
  )
}
