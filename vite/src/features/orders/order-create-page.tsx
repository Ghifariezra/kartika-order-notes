import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  FileEdit,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import type { MealPeriod, ServingStyle } from '@/api/order-services'
import type { SourceChannel } from '@/api/orders'
import { MealPeriodBadge, MockupModeBanner } from '@/components/orders/order-badges'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  buildCreateOrderPayload,
  CHAT_PRESETS,
  createEmptyMenuItem,
  createEmptyOrderDraft,
  createEmptyServiceDraft,
  type DraftValidationErrors,
  type OrderDraft,
  simulateParseOrderChat,
  validateOrderDraft,
} from '@/features/orders/mock-order-draft'
import { formatRupiah, getMealPeriodAccentClass } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  INT_MAX,
  MAX_ITEM_NAME_LENGTH,
  MAX_MENU_QUANTITY,
  MAX_PACKAGE_NAME_LENGTH,
  MAX_QUANTITY_UNIT_LENGTH,
} from './order-validation'

const CHANNEL_OPTIONS: Array<{ value: SourceChannel; label: string }> = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'langsung', label: 'Langsung' },
  { value: 'lainnya', label: 'Lainnya' },
]

export function OrderCreatePage() {
  const [step, setStep] = useState<'paste' | 'review' | 'saved'>('paste')
  const [rawChat, setRawChat] = useState('')
  const [simulateAiDown, setSimulateAiDown] = useState(false)
  const [isParsing, setIsParsing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [entrySource, setEntrySource] = useState<'ai' | 'manual'>('ai')

  const [draft, setDraft] = useState<OrderDraft>(createEmptyOrderDraft)
  const [validationErrors, setValidationErrors] = useState<DraftValidationErrors>({})
  const [savedPayload, setSavedPayload] = useState<ReturnType<
    typeof buildCreateOrderPayload
  > | null>(null)

  async function handleParseChat() {
    if (!rawChat.trim()) {
      setParseError('Tempel teks chat pesanan terlebih dahulu, atau pilih Isi Manual.')
      return
    }
    setParseError('')
    setIsParsing(true)
    try {
      const response = await simulateParseOrderChat(rawChat, simulateAiDown)
      setDraft(response.draft)
      setWarnings(response.warnings)
      setValidationErrors({})
      setEntrySource('ai')
      setStep('review')
      window.scrollTo({ top: 0 })
    } catch (error) {
      setParseError(
        error instanceof Error
          ? error.message
          : 'Layanan AI tidak merespons. Gunakan formulir manual di bawah.',
      )
    } finally {
      setIsParsing(false)
    }
  }

  function handleOpenManualForm() {
    setParseError('')
    setWarnings([])
    setValidationErrors({})
    setDraft(createEmptyOrderDraft())
    setEntrySource('manual')
    setStep('review')
    window.scrollTo({ top: 0 })
  }

  function handleSaveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = validateOrderDraft(draft)
    setValidationErrors(result.errors)
    if (!result.isValid) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const payload = buildCreateOrderPayload(draft)
    setSavedPayload(payload)
    setStep('saved')
    window.scrollTo({ top: 0 })
  }

  function resetAll() {
    setRawChat('')
    setParseError('')
    setWarnings([])
    setValidationErrors({})
    setSavedPayload(null)
    setDraft(createEmptyOrderDraft())
    setStep('paste')
  }

  const hasValidationError =
    Boolean(validationErrors.delivery_address) ||
    Boolean(validationErrors.total_amount) ||
    Boolean(validationErrors.services && Object.keys(validationErrors.services).length > 0)

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase text-primary">Catat Pesanan Baru</p>
          <h1 className="text-balance text-2xl font-semibold sm:text-3xl">
            {step === 'paste'
              ? 'Tempel Chat Pesanan'
              : step === 'review'
                ? 'Periksa & Koreksi Pesanan'
                : 'Simulasi Pesanan Tersimpan'}
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Tempel teks chat pelanggan untuk dibaca otomatis, koreksi kolomnya, lalu simpan.
          </p>
        </div>

        <Badge variant="outline">Langkah {step === 'paste' ? '1' : '2'} dari 2</Badge>
      </div>

      <MockupModeBanner
        description="Endpoint POST /api/v1/orders/parse-chat dan POST /api/v1/orders belum aktif di backend Express. Halaman ini menggunakan simulasi lokal untuk persetujuan alur dan desain UI."
        title="Mode Mockup — Menunggu Endpoint Backend"
      />

      {step === 'paste' ? (
        <div className="space-y-4">
          <Card className="py-0">
            <CardHeader className="border-b py-4 sm:py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardPaste aria-hidden="true" className="size-4 text-primary" />
                    <span>1. Tempel Teks Chat</span>
                  </CardTitle>
                  <CardDescription className="text-pretty">
                    Pilih contoh cepat untuk demonstrasi atau tempel chat pesanan langsung.
                  </CardDescription>
                </div>

                <div className="flex min-h-10 items-center gap-2.5 rounded-xl border bg-muted/40 px-3 py-1.5">
                  <Switch
                    checked={simulateAiDown}
                    id="simulate-ai-down-switch"
                    onCheckedChange={(checked) => setSimulateAiDown(checked)}
                    size="sm"
                  />
                  <Label
                    className="cursor-pointer text-xs font-medium"
                    htmlFor="simulate-ai-down-switch"
                  >
                    Simulasi AI Gagal
                  </Label>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-4 sm:p-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Contoh chat dummy:</p>
                <div className="flex flex-wrap gap-2">
                  {CHAT_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      onClick={() => {
                        setRawChat(preset.text)
                        setParseError('')
                      }}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="raw-chat-textarea">Teks chat pesanan</Label>
                <Textarea
                  aria-invalid={Boolean(parseError)}
                  className="min-h-44 bg-background leading-relaxed"
                  id="raw-chat-textarea"
                  onChange={(event) => {
                    setRawChat(event.target.value)
                    if (parseError) setParseError('')
                  }}
                  placeholder="Contoh: Pesan prasmanan 50 porsi hari Sabtu 12 Des jam 12 siang, nasi putih, soto ayam, di Jl. Melati No. 12..."
                  value={rawChat}
                />
                <p className="text-xs text-muted-foreground">
                  Teks chat hanya dipakai untuk pembacaan sementara dan tidak disimpan ke database.
                </p>
              </div>

              {parseError ? (
                <Alert variant="destructive">
                  <AlertTriangle aria-hidden="true" className="size-4" />
                  <AlertTitle>Pembacaan AI tidak tersedia</AlertTitle>
                  <AlertDescription className="space-y-3 text-pretty">
                    <p>{parseError}</p>
                    <Button
                      onClick={handleOpenManualForm}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <FileEdit aria-hidden="true" />
                      <span>Isi Formulir Secara Manual</span>
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                <Button
                  className="h-11 flex-1"
                  disabled={isParsing}
                  onClick={() => void handleParseChat()}
                  size="lg"
                  type="button"
                >
                  {isParsing ? <Spinner /> : <Sparkles aria-hidden="true" />}
                  <span>{isParsing ? 'Membaca isi chat...' : 'Baca Chat dengan AI'}</span>
                </Button>
                <Button
                  className="h-11 sm:w-auto"
                  disabled={isParsing}
                  onClick={handleOpenManualForm}
                  size="lg"
                  type="button"
                  variant="outline"
                >
                  <FileEdit aria-hidden="true" />
                  <span>Isi Manual</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {step === 'review' ? (
        <form className="space-y-5" noValidate onSubmit={handleSaveDraft}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button onClick={() => setStep('paste')} size="sm" type="button" variant="ghost">
              <ArrowLeft aria-hidden="true" />
              <span>Kembali tempel chat</span>
            </Button>
            <Badge variant="secondary">
              {entrySource === 'ai' ? 'Hasil Pembacaan AI (Bisa Diedit)' : 'Mode Isi Manual'}
            </Badge>
          </div>

          {warnings.length > 0 ? (
            <Alert className="border-warning/40 bg-warning-muted text-foreground">
              <AlertTriangle aria-hidden="true" className="size-4 text-warning" />
              <AlertTitle>Mohon periksa kolom berikut sebelum simpan</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {warnings.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          {hasValidationError ? (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" className="size-4" />
              <AlertTitle>Ada kolom wajib yang belum lengkap</AlertTitle>
              <AlertDescription className="text-pretty text-xs">
                Periksa kolom yang ditandai merah di bawah ini sebelum menyimpan pesanan.
              </AlertDescription>
            </Alert>
          ) : null}

          <Card className="py-0">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-base">Informasi Pesanan</CardTitle>
              <CardDescription>
                Lengkapi lokasi pengiriman, kanal, dan nominal total.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="draft-event-label">Label acara (tanpa nama pribadi)</Label>
                  <Input
                    className="h-11 bg-background"
                    id="draft-event-label"
                    maxLength={160}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, event_label: event.target.value }))
                    }
                    placeholder="Contoh: Pelatihan Guru / Arisan"
                    value={draft.event_label}
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="draft-total-amount">Total nominal (Rp)</Label>
                  <Input
                    aria-invalid={Boolean(validationErrors.total_amount)}
                    className="h-11 bg-background tabular-nums"
                    id="draft-total-amount"
                    inputMode="numeric"
                    min={0}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, total_amount: event.target.value }))
                    }
                    placeholder="Contoh: 2400000"
                    type="number"
                    value={draft.total_amount}
                  />
                  {draft.total_amount && !validationErrors.total_amount ? (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Terbaca: {formatRupiah(draft.total_amount)}
                    </p>
                  ) : null}
                  {validationErrors.total_amount ? (
                    <p className="text-xs text-destructive">{validationErrors.total_amount}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>Kanal asal pesanan</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CHANNEL_OPTIONS.map((option) => (
                    <button
                      aria-pressed={draft.source_channel === option.value}
                      className={cn(
                        'min-h-10 rounded-xl border px-3 text-sm font-medium transition-colors',
                        draft.source_channel === option.value
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background hover:bg-muted',
                      )}
                      key={option.value}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          source_channel: prev.source_channel === option.value ? '' : option.value,
                        }))
                      }
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="draft-delivery-address">
                  Alamat / lokasi pengiriman <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  aria-invalid={Boolean(validationErrors.delivery_address)}
                  className="min-h-20 bg-background"
                  id="draft-delivery-address"
                  maxLength={500}
                  onChange={(event) => {
                    const value = event.target.value
                    setDraft((prev) => ({ ...prev, delivery_address: value }))
                    if (validationErrors.delivery_address && value.trim()) {
                      setValidationErrors((prev) => ({ ...prev, delivery_address: undefined }))
                    }
                  }}
                  placeholder="Contoh: Aula SMA Contoh, Jl. Melati No. 12"
                  value={draft.delivery_address}
                />
                {validationErrors.delivery_address ? (
                  <p className="text-xs text-destructive">{validationErrors.delivery_address}</p>
                ) : null}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="draft-order-notes">Catatan pesanan (opsional)</Label>
                <Input
                  className="h-11 bg-background"
                  id="draft-order-notes"
                  maxLength={2000}
                  onChange={(event) => setDraft((prev) => ({ ...prev, notes: event.target.value }))}
                  placeholder="Catatan umum pesanan"
                  value={draft.notes}
                />
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Jadwal Makan ({draft.services.length})</h2>
              <Button
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    services: [...prev.services, createEmptyServiceDraft()],
                  }))
                }
                size="sm"
                type="button"
                variant="outline"
              >
                <Plus aria-hidden="true" />
                <span>Tambah jadwal</span>
              </Button>
            </div>

            {draft.services.map((service, sIndex) => {
              const sErr = validationErrors.services?.[service.localId]

              return (
                <Card
                  className={cn('py-0', getMealPeriodAccentClass(service.meal_period))}
                  key={service.localId}
                >
                  <CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                        Jadwal #{sIndex + 1}
                      </span>
                      <MealPeriodBadge period={service.meal_period} />
                    </div>
                    {draft.services.length > 1 ? (
                      <Button
                        aria-label={`Hapus jadwal ${sIndex + 1}`}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            services: prev.services.filter(
                              (item) => item.localId !== service.localId,
                            ),
                          }))
                        }
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 aria-hidden="true" className="text-destructive" />
                        <span className="text-destructive">Hapus</span>
                      </Button>
                    ) : null}
                  </CardHeader>

                  <CardContent className="space-y-4 p-4 sm:p-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor={`service-date-${service.localId}`}>
                          Tanggal layanan <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          aria-invalid={Boolean(sErr?.service_date)}
                          className="h-11 bg-background tabular-nums"
                          id={`service-date-${service.localId}`}
                          onChange={(event) => {
                            const value = event.target.value
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, service_date: value }
                                  : item,
                              ),
                            }))
                          }}
                          type="date"
                          value={service.service_date}
                        />
                        {sErr?.service_date ? (
                          <p className="text-xs text-destructive">{sErr.service_date}</p>
                        ) : null}
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor={`ready-time-${service.localId}`}>Jam siap (opsional)</Label>
                        <Input
                          aria-invalid={Boolean(sErr?.ready_time)}
                          className="h-11 bg-background tabular-nums"
                          id={`ready-time-${service.localId}`}
                          onChange={(event) => {
                            const value = event.target.value
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, ready_time: value }
                                  : item,
                              ),
                            }))
                          }}
                          type="time"
                          value={service.ready_time}
                        />
                        {sErr?.ready_time ? (
                          <p className="text-xs text-destructive">{sErr.ready_time}</p>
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
                            aria-pressed={service.meal_period === period}
                            className={cn(
                              'min-h-11 rounded-xl border text-sm font-semibold capitalize transition-colors',
                              service.meal_period === period
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-input bg-background hover:bg-muted',
                            )}
                            key={period}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                services: prev.services.map((item) =>
                                  item.localId === service.localId
                                    ? { ...item, meal_period: period as MealPeriod }
                                    : item,
                                ),
                              }))
                            }
                            type="button"
                          >
                            {period}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="grid gap-1.5">
                        <Label htmlFor={`portion-${service.localId}`}>
                          Jumlah porsi <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          aria-invalid={Boolean(sErr?.portion_count)}
                          className="h-11 bg-background tabular-nums"
                          id={`portion-${service.localId}`}
                          inputMode="numeric"
                          max={INT_MAX}
                          min={1}
                          onChange={(event) => {
                            const value = event.target.value
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, portion_count: value }
                                  : item,
                              ),
                            }))
                          }}
                          type="number"
                          value={service.portion_count}
                        />
                        {sErr?.portion_count ? (
                          <p className="text-xs text-destructive">{sErr.portion_count}</p>
                        ) : null}
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor={`style-${service.localId}`}>Jenis penyajian</Label>
                        <NativeSelect
                          className="w-full"
                          id={`style-${service.localId}`}
                          onChange={(event) => {
                            const value = event.target.value as ServingStyle | ''
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, serving_style: value }
                                  : item,
                              ),
                            }))
                          }}
                          value={service.serving_style}
                        >
                          <NativeSelectOption value="">Belum ditentukan</NativeSelectOption>
                          <NativeSelectOption value="prasmanan">Prasmanan</NativeSelectOption>
                          <NativeSelectOption value="nasi_kotak">Nasi Kotak</NativeSelectOption>
                          <NativeSelectOption value="lainnya">Lainnya</NativeSelectOption>
                        </NativeSelect>
                      </div>

                      <div className="grid gap-1.5">
                        <Label htmlFor={`pkg-${service.localId}`}>Paket (opsional)</Label>
                        <Input
                          className="h-11 bg-background"
                          id={`pkg-${service.localId}`}
                          maxLength={MAX_PACKAGE_NAME_LENGTH}
                          onChange={(event) => {
                            const value = event.target.value
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, package_name: value }
                                  : item,
                              ),
                            }))
                          }}
                          placeholder="Paket A / Custom"
                          value={service.package_name}
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <Label>Daftar Menu ({service.menu_items.length})</Label>
                        <Button
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? {
                                      ...item,
                                      menu_items: [...item.menu_items, createEmptyMenuItem()],
                                    }
                                  : item,
                              ),
                            }))
                          }
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          <Plus aria-hidden="true" />
                          <span>Tambah menu</span>
                        </Button>
                      </div>

                      <div className="space-y-2">
                        {service.menu_items.map((menuItem, mIndex) => {
                          const menuError = sErr?.menu_items?.[menuItem.localId]
                          return (
                            <div
                              className="space-y-2 rounded-xl border bg-muted/35 p-3"
                              key={menuItem.localId}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                                  #{mIndex + 1}
                                </span>
                                <Input
                                  aria-invalid={Boolean(menuError)}
                                  aria-label={`Nama menu ${mIndex + 1}`}
                                  className="h-10 flex-1 bg-background"
                                  maxLength={MAX_ITEM_NAME_LENGTH}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    setDraft((prev) => ({
                                      ...prev,
                                      services: prev.services.map((svc) =>
                                        svc.localId === service.localId
                                          ? {
                                              ...svc,
                                              menu_items: svc.menu_items.map((row) =>
                                                row.localId === menuItem.localId
                                                  ? { ...row, item_name: value }
                                                  : row,
                                              ),
                                            }
                                          : svc,
                                      ),
                                    }))
                                  }}
                                  placeholder="Nama lauk / hidangan"
                                  value={menuItem.item_name}
                                />
                                <Button
                                  aria-label={`Hapus menu ${mIndex + 1}`}
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      services: prev.services.map((svc) =>
                                        svc.localId === service.localId
                                          ? {
                                              ...svc,
                                              menu_items: svc.menu_items.filter(
                                                (row) => row.localId !== menuItem.localId,
                                              ),
                                            }
                                          : svc,
                                      ),
                                    }))
                                  }
                                  size="icon-sm"
                                  type="button"
                                  variant="ghost"
                                >
                                  <Trash2 aria-hidden="true" className="text-destructive" />
                                </Button>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <Input
                                  aria-label={`Takaran menu ${mIndex + 1}`}
                                  className="h-9 bg-background text-sm tabular-nums"
                                  max={MAX_MENU_QUANTITY}
                                  min={0.01}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    setDraft((prev) => ({
                                      ...prev,
                                      services: prev.services.map((svc) =>
                                        svc.localId === service.localId
                                          ? {
                                              ...svc,
                                              menu_items: svc.menu_items.map((row) =>
                                                row.localId === menuItem.localId
                                                  ? { ...row, quantity: value }
                                                  : row,
                                              ),
                                            }
                                          : svc,
                                      ),
                                    }))
                                  }}
                                  placeholder="Qty khusus (opsional)"
                                  step="0.01"
                                  type="number"
                                  value={menuItem.quantity}
                                />
                                <Input
                                  aria-label={`Satuan menu ${mIndex + 1}`}
                                  className="h-9 bg-background text-sm"
                                  maxLength={MAX_QUANTITY_UNIT_LENGTH}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    setDraft((prev) => ({
                                      ...prev,
                                      services: prev.services.map((svc) =>
                                        svc.localId === service.localId
                                          ? {
                                              ...svc,
                                              menu_items: svc.menu_items.map((row) =>
                                                row.localId === menuItem.localId
                                                  ? { ...row, quantity_unit: value }
                                                  : row,
                                              ),
                                            }
                                          : svc,
                                      ),
                                    }))
                                  }}
                                  placeholder="Satuan (porsi/ekor)"
                                  value={menuItem.quantity_unit}
                                />
                              </div>
                              {menuError ? (
                                <p className="text-xs text-destructive">{menuError}</p>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <Button
              className="h-11"
              onClick={() => setStep('paste')}
              size="lg"
              type="button"
              variant="outline"
            >
              Kembali
            </Button>
            <Button className="h-11" size="lg" type="submit">
              Simpan Pesanan (Simulasi)
            </Button>
          </div>
        </form>
      ) : null}

      {step === 'saved' && savedPayload ? (
        <Card className="py-0">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-muted text-success">
                <CheckCircle2 aria-hidden="true" className="size-5" />
              </span>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">Validasi Form Lolos & Siap Dikirim</h2>
                <p className="text-pretty text-sm text-muted-foreground">
                  Payload di bawah sudah sesuai kontrak `createCateringOrderSchema` Express dan siap
                  dikirim begitu endpoint `POST /api/v1/orders` aktif.
                </p>
              </div>
            </div>

            <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/50 p-3 text-xs">
              {JSON.stringify(savedPayload, null, 2)}
            </pre>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button className="h-11 flex-1" onClick={resetAll} size="lg" type="button">
                Catat Pesanan Lain
              </Button>
              <Button
                className="h-11 flex-1"
                nativeButton={false}
                render={<Link to="/orders" />}
                size="lg"
                variant="outline"
              >
                Kembali ke Daftar Pesanan
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </section>
  )
}
