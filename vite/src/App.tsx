import { type FormEvent, useState } from 'react'
import { ApiRequestError } from './api/client'
import { listOrderServices, type OrderService } from './api/order-services'
import './App.css'

const MAX_BIGINT_ID = '9223372036854775807'

function isValidOrderId(value: string): boolean {
  const normalized = value.trim()
  if (!/^[1-9]\d*$/.test(normalized)) return false
  return (
    normalized.length < MAX_BIGINT_ID.length ||
    (normalized.length === MAX_BIGINT_ID.length && normalized <= MAX_BIGINT_ID)
  )
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    const details = error.details.map((detail) => `${detail.field}: ${detail.message}`)
    return details.length > 0 ? `${error.message} ${details.join('; ')}` : error.message
  }

  return error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.'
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

function App() {
  const [orderIdInput, setOrderIdInput] = useState('')
  const [loadedOrderId, setLoadedOrderId] = useState<string | null>(null)
  const [services, setServices] = useState<OrderService[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleFetch(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const orderId = orderIdInput.trim()
    setErrorMessage('')

    if (!isValidOrderId(orderId)) {
      setLoadedOrderId(null)
      setServices([])
      setErrorMessage('Masukkan Order ID berupa BIGINT positif yang valid.')
      return
    }

    setIsLoading(true)
    setLoadedOrderId(null)
    setServices([])

    try {
      const result = await listOrderServices(orderId)
      setServices(result)
      setLoadedOrderId(orderId)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href={import.meta.env.BASE_URL}>
          <span className="brand-mark" aria-hidden="true">
            K
          </span>
          <span>Kartika Order Notes</span>
        </a>
        <span className="topbar-caption">ORDER SERVICES</span>
      </header>

      <section className="intro">
        <p className="eyebrow">DATA PESANAN</p>
        <h1>Jadwal layanan</h1>
        <p className="intro-copy">
          Masukkan Order ID untuk mengambil jadwal layanan dan daftar menu dari Express API.
        </p>
      </section>

      <section className="lookup-panel" aria-labelledby="lookup-title">
        <div className="panel-heading">
          <div>
            <p className="section-label">PENCARIAN PESANAN</p>
            <h2 id="lookup-title">Ambil data pesanan</h2>
          </div>
          <span className="method-label">GET</span>
        </div>

        <form className="lookup-form" onSubmit={(event) => void handleFetch(event)}>
          <label htmlFor="order-id">Order ID</label>
          <div className="lookup-controls">
            <input
              id="order-id"
              name="orderId"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Masukkan Order ID"
              value={orderIdInput}
              onChange={(event) => setOrderIdInput(event.target.value)}
              aria-describedby={errorMessage ? 'fetch-error' : 'order-id-help'}
            />
            <button type="submit" disabled={isLoading}>
              {isLoading ? 'Mengambil dataâ€¦' : 'Ambil data'}
            </button>
          </div>
          <p className="field-help" id="order-id-help">
            Data diambil berdasarkan ID pesanan yang tersedia di database.
          </p>
        </form>

        {errorMessage ? (
          <p className="feedback feedback--error" id="fetch-error" role="alert">
            {errorMessage}
          </p>
        ) : null}
      </section>

      {loadedOrderId !== null ? (
        <section className="results-section" aria-live="polite" aria-labelledby="results-title">
          <div className="results-heading">
            <div>
              <p className="section-label">HASIL PENCARIAN</p>
              <h2 id="results-title">Pesanan #{loadedOrderId}</h2>
            </div>
            <span className="result-count">{services.length} jadwal</span>
          </div>

          {services.length === 0 ? (
            <div className="empty-state">
              <h3>Belum ada jadwal layanan</h3>
              <p>API berhasil dihubungi, tetapi pesanan ini belum memiliki jadwal layanan.</p>
            </div>
          ) : (
            <div className="service-list">
              {services.map((service) => (
                <article className="service-card" key={service.id}>
                  <div className="service-card-header">
                    <div>
                      <p className="service-date">{formatDate(service.service_date)}</p>
                      <h3>{mealPeriodLabel(service.meal_period)}</h3>
                    </div>
                    <span className="portion-count">{service.portion_count} porsi</span>
                  </div>

                  <dl className="service-details">
                    <div>
                      <dt>Jam siap</dt>
                      <dd>{service.ready_time ?? 'Belum ditentukan'}</dd>
                    </div>
                    <div>
                      <dt>Jenis penyajian</dt>
                      <dd>{service.serving_style?.replace('_', ' ') ?? 'Belum ditentukan'}</dd>
                    </div>
                    <div>
                      <dt>Paket</dt>
                      <dd>{service.package_name ?? 'â€”'}</dd>
                    </div>
                    <div>
                      <dt>Total layanan</dt>
                      <dd>{formatCurrency(service.service_amount)}</dd>
                    </div>
                  </dl>

                  <div className="menu-section">
                    <div className="menu-heading">
                      <h4>Daftar menu</h4>
                      <span>{service.menu_items.length} item</span>
                    </div>
                    {service.menu_items.length > 0 ? (
                      <ul className="menu-list">
                        {service.menu_items.map((item) => (
                          <li key={item.id}>
                            <span>{item.item_name}</span>
                            <span>
                              {item.quantity
                                ? `${item.quantity} ${item.quantity_unit ?? ''}`.trim()
                                : 'â€”'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="no-menu">Belum ada item menu untuk jadwal ini.</p>
                    )}
                  </div>

                  {service.notes ? <p className="service-notes">Catatan: {service.notes}</p> : null}
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <footer className="footer">
        <span>Kartika Order Notes</span>
        <span>Data dibaca dari Express API</span>
      </footer>
    </main>
  )
}

export default App
