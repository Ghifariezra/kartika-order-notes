import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Database,
  FileEdit,
  Info,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { MealPeriod, ServingStyle } from '@/api/order-services'
import { type CateringOrder, createCateringOrder, type SourceChannel } from '@/api/orders'
import {
  classifyParseChatError,
  PARSE_CHAT_MODE,
  PARSE_CHAT_RAW_CHAT_MAX,
  type ParseChatErrorInfo,
  type ParseChatSimulationMode,
  parseOrderChat,
} from '@/api/parse-chat'
import {
  MealPeriodBadge,
  MockupModeBanner,
  SourceChannelBadge,
} from '@/components/orders/order-badges'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import {
  buildCreateOrderPayload,
  CHAT_PRESETS,
  computeOrderTotalFromServices,
  computeServiceSubtotal,
  createEmptyMenuItem,
  createEmptyOrderDraft,
  createEmptyServiceDraft,
  type DraftValidationErrors,
  hydrateParsedDraft,
  type OrderDraft,
  validateOrderDraft,
} from '@/features/orders/mock-order-draft'
import { getApiErrorMessage } from '@/lib/api-error'
import {
  formatDateShortId,
  formatRupiah,
  getMealPeriodAccentClass,
  sortServicesChronologically,
} from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  INT_MAX,
  MAX_DELIVERY_ADDRESS_LENGTH,
  MAX_EVENT_LABEL_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_MENU_QUANTITY,
  MAX_NOTES_LENGTH,
  MAX_PACKAGE_NAME_LENGTH,
  MAX_QUANTITY_UNIT_LENGTH,
} from './order-validation'

const CHANNEL_OPTIONS: Array<{ value: SourceChannel; label: string }> = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'langsung', label: 'Langsung' },
  { value: 'lainnya', label: 'Lainnya' },
]

function UncertainFieldTag() {
  return (
    <Badge
      className="border-warning/50 bg-warning-muted px-1.5 py-0 text-[10px] font-medium text-warning"
      variant="outline"
    >
      Perlu dicek
    </Badge>
  )
}

export function OrderCreatePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const startsInManualMode = searchParams.get('mode') === 'manual'

  const [step, setStep] = useState<'paste' | 'review' | 'saved'>(() =>
    startsInManualMode ? 'review' : 'paste',
  )
  const [rawChat, setRawChat] = useState('')
  const [sourceChannelHint, setSourceChannelHint] = useState<SourceChannel | undefined>(undefined)
  const [simulationMode, setSimulationMode] = useState<ParseChatSimulationMode>('normal')
  const [isParsing, setIsParsing] = useState(false)
  const [parseErrorInfo, setParseErrorInfo] = useState<ParseChatErrorInfo | null>(null)
  const [clarificationWarnings, setClarificationWarnings] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [uncertainKeys, setUncertainKeys] = useState<Set<string>>(() => new Set())
  const [entrySource, setEntrySource] = useState<'ai' | 'manual'>(() =>
    startsInManualMode ? 'manual' : 'ai',
  )
  const [manualFallbackReason, setManualFallbackReason] = useState('')
  const [showChatReference, setShowChatReference] = useState(true)

  const [draft, setDraft] = useState<OrderDraft>(createEmptyOrderDraft)
  const [validationErrors, setValidationErrors] = useState<DraftValidationErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [savedOrder, setSavedOrder] = useState<CateringOrder | null>(null)

  function clearUncertain(key: string) {
    setUncertainKeys((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })
  }

  async function handleParseChat() {
    const trimmed = rawChat.trim()
    if (!trimmed) {
      setParseErrorInfo({
        kind: 'validation',
        title: 'Input chat tidak valid',
        message: 'Tempel teks chat pesanan terlebih dahulu, atau pilih Isi Manual.',
        showManualFallback: false,
        showRetry: false,
        inlineOnly: true,
      })
      setClarificationWarnings([])
      return
    }
    if (trimmed.length > PARSE_CHAT_RAW_CHAT_MAX) {
      setParseErrorInfo({
        kind: 'validation',
        title: 'Input chat melebihi batas karakter',
        message: `Teks chat maksimal ${PARSE_CHAT_RAW_CHAT_MAX.toLocaleString('id-ID')} karakter (saat ini ${trimmed.length.toLocaleString('id-ID')} karakter).`,
        showManualFallback: false,
        showRetry: false,
        inlineOnly: true,
      })
      setClarificationWarnings([])
      return
    }

    setParseErrorInfo(null)
    setClarificationWarnings([])
    setIsParsing(true)
    try {
      const result = await parseOrderChat(
        {
          raw_chat: rawChat,
          ...(sourceChannelHint ? { source_channel_hint: sourceChannelHint } : {}),
        },
        { simulationMode },
      )

      if (result.outcome === 'needs_clarification') {
        setClarificationWarnings(
          result.warnings.length > 0
            ? result.warnings
            : [
                'Informasi pesanan pada chat belum cukup lengkap. Lengkapi teks chat atau isi formulir manual.',
              ],
        )
        return
      }

      const hydrated = hydrateParsedDraft(result.draft, result.uncertain_fields)
      setDraft(hydrated.draft)
      setUncertainKeys(hydrated.uncertainKeys)
      setWarnings(result.warnings)
      setValidationErrors({})
      setSaveError('')
      setManualFallbackReason('')
      setEntrySource('ai')
      setStep('review')
      window.scrollTo({ top: 0 })
    } catch (error) {
      setParseErrorInfo(classifyParseChatError(error))
    } finally {
      setIsParsing(false)
    }
  }

  function handleOpenManualForm(reason = '') {
    setParseErrorInfo(null)
    setClarificationWarnings([])
    setWarnings([])
    setUncertainKeys(new Set())
    setValidationErrors({})
    setSaveError('')
    setManualFallbackReason(reason)
    setShowChatReference(true)
    const emptyDraft = createEmptyOrderDraft()
    setDraft(
      sourceChannelHint
        ? {
            ...emptyDraft,
            source_channel: sourceChannelHint,
          }
        : emptyDraft,
    )
    setEntrySource('manual')
    setStep('review')
    window.scrollTo({ top: 0 })
  }

  async function handleSaveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = validateOrderDraft(draft)
    setValidationErrors(result.errors)
    if (!result.isValid) {
      setSaveError('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    setIsSaving(true)
    setSaveError('')
    try {
      const payload = buildCreateOrderPayload(draft)
      const created = await createCateringOrder(payload)
      setSavedOrder(created)
      setStep('saved')
      window.scrollTo({ top: 0 })
    } catch (error) {
      setSaveError(getApiErrorMessage(error))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setIsSaving(false)
    }
  }

  function resetAll() {
    setRawChat('')
    setSourceChannelHint(undefined)
    setSimulationMode('normal')
    setParseErrorInfo(null)
    setClarificationWarnings([])
    setWarnings([])
    setUncertainKeys(new Set())
    setValidationErrors({})
    setSaveError('')
    setSavedOrder(null)
    setManualFallbackReason('')
    setShowChatReference(true)
    setDraft(createEmptyOrderDraft())
    setEntrySource('ai')
    setStep('paste')
    if (searchParams.get('mode') === 'manual') {
      setSearchParams({}, { replace: true })
    }
  }

  const trimmedChatLength = rawChat.trim().length
  const isChatTooLong = trimmedChatLength > PARSE_CHAT_RAW_CHAT_MAX

  const hasValidationError =
    Boolean(validationErrors.event_label) ||
    Boolean(validationErrors.delivery_address) ||
    Boolean(validationErrors.total_amount) ||
    Boolean(validationErrors.notes) ||
    Boolean(validationErrors.services_root) ||
    Boolean(validationErrors.services && Object.keys(validationErrors.services).length > 0)

  const computedTotalFromServices = computeOrderTotalFromServices(draft.services)
  const allServicesHaveAmount =
    draft.services.length > 0 && draft.services.every((s) => s.service_amount.trim() !== '')
  const serviceAmountSum = allServicesHaveAmount
    ? draft.services.reduce((acc, s) => acc + Number(s.service_amount), 0)
    : null
  const showTotalDifferenceHint =
    draft.total_amount.trim() !== '' &&
    !validationErrors.total_amount &&
    serviceAmountSum !== null &&
    Number.isFinite(serviceAmountSum) &&
    Number(draft.total_amount) !== serviceAmountSum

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
                : 'Pesanan Berhasil Disimpan'}
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Tempel teks chat pelanggan untuk dibaca otomatis, koreksi kolomnya, lalu simpan ke
            daftar pesanan.
          </p>
        </div>

        <Badge variant="outline">Langkah {step === 'paste' ? '1' : '2'} dari 2</Badge>
      </div>

      <MockupModeBanner
        description="Tombol Simpan langsung menyimpan pesanan ke database via POST /api/v1/orders. Bagian Baca Chat AI masih memakai simulasi lokal (dummy) sampai endpoint POST /api/v1/orders/parse-chat tersedia."
        title="Simpan Pesanan Aktif (API Asli) · Pembacaan AI Masih Simulasi Dummy"
      />

      {step === 'paste' ? (
        <div className="space-y-4">
          <Card className="py-0">
            <CardHeader className="border-b py-4 sm:py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <ClipboardPaste aria-hidden="true" className="size-4 text-primary" />
                      <span>1. Tempel Teks Chat</span>
                    </CardTitle>
                    {PARSE_CHAT_MODE === 'dummy' ? (
                      <Badge
                        className="border-warning/50 bg-warning-muted text-warning"
                        variant="outline"
                      >
                        Simulasi AI (Dummy)
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription className="text-pretty">
                    Pilih contoh cepat untuk demonstrasi atau tempel chat pesanan langsung.
                  </CardDescription>
                </div>

                <div className="flex flex-col gap-1 sm:items-end">
                  <Label
                    className="text-xs text-muted-foreground"
                    htmlFor="simulate-ai-mode-select"
                  >
                    Mode Simulasi AI (Dummy)
                  </Label>
                  <NativeSelect
                    className="w-full sm:w-56"
                    id="simulate-ai-mode-select"
                    onChange={(event) => {
                      setSimulationMode(event.target.value as ParseChatSimulationMode)
                      setParseErrorInfo(null)
                    }}
                    value={simulationMode}
                  >
                    <NativeSelectOption value="normal">Simulasi Normal (Dummy)</NativeSelectOption>
                    <NativeSelectOption value="service_unavailable">
                      Simulasi AI Mati (503)
                    </NativeSelectOption>
                    <NativeSelectOption value="quota_exceeded">
                      Simulasi Kuota Habis (429)
                    </NativeSelectOption>
                    <NativeSelectOption value="rate_limited">
                      Simulasi Rate Limit (429)
                    </NativeSelectOption>
                  </NativeSelect>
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
                        setSourceChannelHint(preset.sourceChannel)
                        setParseErrorInfo(null)
                        setClarificationWarnings([])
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
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="raw-chat-textarea">Teks chat pesanan</Label>
                  <span
                    className={cn(
                      'text-xs tabular-nums',
                      isChatTooLong ? 'font-semibold text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {trimmedChatLength.toLocaleString('id-ID')} /{' '}
                    {PARSE_CHAT_RAW_CHAT_MAX.toLocaleString('id-ID')} karakter
                  </span>
                </div>
                <Textarea
                  aria-invalid={Boolean(parseErrorInfo?.inlineOnly) || isChatTooLong}
                  className="min-h-44 bg-background leading-relaxed"
                  id="raw-chat-textarea"
                  onChange={(event) => {
                    setRawChat(event.target.value)
                    if (parseErrorInfo) setParseErrorInfo(null)
                    if (clarificationWarnings.length > 0) setClarificationWarnings([])
                  }}
                  placeholder="Contoh: Pesan prasmanan 50 porsi hari Sabtu 12 Des jam 12 siang, nasi putih, soto ayam, di Jl. Melati No. 12..."
                  value={rawChat}
                />
                {parseErrorInfo?.inlineOnly ? (
                  <p className="text-xs font-medium text-destructive">{parseErrorInfo.message}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Teks chat hanya dipakai untuk pembacaan sementara dan tidak disimpan ke database.
                </p>
              </div>

              {clarificationWarnings.length > 0 ? (
                <Alert className="border-warning/40 bg-warning-muted text-foreground">
                  <AlertTriangle aria-hidden="true" className="size-4 text-warning" />
                  <AlertTitle>Chat perlu dilengkapi sebelum dibuat draf</AlertTitle>
                  <AlertDescription className="space-y-3 text-pretty">
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                      {clarificationWarnings.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <Button
                      onClick={() => handleOpenManualForm('Chat belum cukup lengkap')}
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

              {parseErrorInfo && !parseErrorInfo.inlineOnly ? (
                <Alert
                  className={cn(
                    parseErrorInfo.kind === 'rate_limited' &&
                      'border-warning/40 bg-warning-muted text-foreground',
                  )}
                  variant={parseErrorInfo.kind === 'rate_limited' ? 'default' : 'destructive'}
                >
                  <AlertTriangle
                    aria-hidden="true"
                    className={cn(
                      'size-4',
                      parseErrorInfo.kind === 'rate_limited' && 'text-warning',
                    )}
                  />
                  <AlertTitle>{parseErrorInfo.title}</AlertTitle>
                  <AlertDescription className="space-y-3 text-pretty">
                    <p>{parseErrorInfo.message}</p>
                    <div className="flex flex-wrap gap-2">
                      {parseErrorInfo.showManualFallback ? (
                        <Button
                          onClick={() => handleOpenManualForm(parseErrorInfo.title)}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          <FileEdit aria-hidden="true" />
                          <span>Isi Formulir Secara Manual</span>
                        </Button>
                      ) : null}
                      {parseErrorInfo.showRetry ? (
                        <Button
                          disabled={isParsing}
                          onClick={() => void handleParseChat()}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <RefreshCw aria-hidden="true" />
                          <span>Coba Lagi</span>
                        </Button>
                      ) : null}
                    </div>
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                <Button
                  className="h-11 flex-1"
                  disabled={isParsing || isChatTooLong}
                  onClick={() => void handleParseChat()}
                  size="lg"
                  type="button"
                >
                  {isParsing ? <Spinner /> : <Sparkles aria-hidden="true" />}
                  <span>{isParsing ? 'Membaca isi chat...' : 'Baca Chat dengan AI (Dummy)'}</span>
                </Button>
                <Button
                  className="h-11 sm:w-auto"
                  disabled={isParsing}
                  onClick={() => handleOpenManualForm()}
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
        <form className="space-y-5" noValidate onSubmit={(event) => void handleSaveDraft(event)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              disabled={isSaving}
              onClick={() => setStep('paste')}
              size="sm"
              type="button"
              variant="ghost"
            >
              <ArrowLeft aria-hidden="true" />
              <span>Kembali tempel chat</span>
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {uncertainKeys.size > 0 ? (
                <Badge
                  className="border-warning/50 bg-warning-muted text-warning"
                  variant="outline"
                >
                  {uncertainKeys.size} kolom perlu diperiksa
                </Badge>
              ) : null}
              <Badge variant="secondary">
                {entrySource === 'ai' ? 'Hasil Simulasi AI (Bisa Diedit)' : 'Mode Isi Manual'}
              </Badge>
              <Badge
                className="gap-1 border-success/40 bg-success-muted text-success"
                variant="outline"
              >
                <Database aria-hidden="true" className="size-3" />
                <span>Simpan: API Asli</span>
              </Badge>
            </div>
          </div>

          {entrySource === 'manual' && manualFallbackReason ? (
            <Alert className="border-primary/25 bg-primary/5 text-foreground">
              <Info aria-hidden="true" className="size-4 text-primary" />
              <AlertTitle>Mengisi Formulir Manual ({manualFallbackReason})</AlertTitle>
              <AlertDescription className="text-pretty text-xs text-foreground/80">
                Pengisian manual tetap tersambung ke penyimpanan database asli melalui POST
                /api/v1/orders.
              </AlertDescription>
            </Alert>
          ) : null}

          {entrySource === 'manual' && rawChat.trim().length > 0 ? (
            <Card className="py-0">
              <CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
                <div className="min-w-0 space-y-0.5">
                  <CardTitle className="text-sm font-semibold">
                    Referensi Teks Chat (Sementara)
                  </CardTitle>
                  <CardDescription className="text-pretty text-xs">
                    Hanya tampil di layar untuk membantu pengisian manual dan tidak disimpan ke
                    database.
                  </CardDescription>
                </div>
                <Button
                  onClick={() => setShowChatReference((prev) => !prev)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {showChatReference ? (
                    <ChevronUp aria-hidden="true" />
                  ) : (
                    <ChevronDown aria-hidden="true" />
                  )}
                  <span>{showChatReference ? 'Sembunyikan' : 'Tampilkan'}</span>
                </Button>
              </CardHeader>
              {showChatReference ? (
                <CardContent className="p-4">
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 font-sans text-xs leading-relaxed">
                    {rawChat}
                  </pre>
                </CardContent>
              ) : null}
            </Card>
          ) : null}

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

          {saveError ? (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" className="size-4" />
              <AlertTitle>Gagal menyimpan pesanan ke server</AlertTitle>
              <AlertDescription className="text-pretty text-xs">{saveError}</AlertDescription>
            </Alert>
          ) : null}

          {hasValidationError ? (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" className="size-4" />
              <AlertTitle>Ada kolom wajib yang belum lengkap atau tidak valid</AlertTitle>
              <AlertDescription className="text-pretty text-xs">
                {validationErrors.services_root ??
                  'Periksa kolom yang ditandai merah di bawah ini sebelum menyimpan pesanan.'}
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
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="draft-event-label">Label acara (tanpa nama pribadi)</Label>
                    {uncertainKeys.has('event_label') ? <UncertainFieldTag /> : null}
                  </div>
                  <Input
                    aria-invalid={Boolean(validationErrors.event_label)}
                    className={cn(
                      'h-11 bg-background',
                      uncertainKeys.has('event_label') && 'border-warning ring-1 ring-warning/40',
                    )}
                    id="draft-event-label"
                    maxLength={MAX_EVENT_LABEL_LENGTH}
                    onChange={(event) => {
                      clearUncertain('event_label')
                      setDraft((prev) => ({ ...prev, event_label: event.target.value }))
                    }}
                    placeholder="Contoh: Pelatihan Guru / Arisan"
                    value={draft.event_label}
                  />
                  {validationErrors.event_label ? (
                    <p className="text-xs text-destructive">{validationErrors.event_label}</p>
                  ) : null}
                </div>

                <div className="grid gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="draft-total-amount">Total nominal (Rp)</Label>
                      {uncertainKeys.has('total_amount') ? <UncertainFieldTag /> : null}
                    </div>
                    {draft.total_amount.trim() === '' && computedTotalFromServices !== null ? (
                      <Button
                        className="h-6 px-2 text-xs"
                        onClick={() => {
                          clearUncertain('total_amount')
                          setDraft((prev) => ({
                            ...prev,
                            total_amount: String(computedTotalFromServices),
                          }))
                        }}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Calculator aria-hidden="true" className="size-3" />
                        <span>Hitung dari subtotal</span>
                      </Button>
                    ) : null}
                  </div>
                  <Input
                    aria-invalid={Boolean(validationErrors.total_amount)}
                    className={cn(
                      'h-11 bg-background tabular-nums',
                      uncertainKeys.has('total_amount') && 'border-warning ring-1 ring-warning/40',
                    )}
                    id="draft-total-amount"
                    inputMode="numeric"
                    min={0}
                    onChange={(event) => {
                      clearUncertain('total_amount')
                      setDraft((prev) => ({ ...prev, total_amount: event.target.value }))
                    }}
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
                  {showTotalDifferenceHint ? (
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-warning" />
                      <span>
                        Total nominal berbeda dari jumlah subtotal jadwal (
                        {formatRupiah(serviceAmountSum)}) — tetap dapat disimpan jika harga
                        khusus/diskon.
                      </span>
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label>Kanal asal pesanan</Label>
                  {uncertainKeys.has('source_channel') ? <UncertainFieldTag /> : null}
                </div>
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
                      onClick={() => {
                        clearUncertain('source_channel')
                        setDraft((prev) => ({
                          ...prev,
                          source_channel: prev.source_channel === option.value ? '' : option.value,
                        }))
                      }}
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="draft-delivery-address">
                    Alamat / lokasi pengiriman <span className="text-destructive">*</span>
                  </Label>
                  {uncertainKeys.has('delivery_address') ? <UncertainFieldTag /> : null}
                </div>
                <Textarea
                  aria-invalid={Boolean(validationErrors.delivery_address)}
                  className={cn(
                    'min-h-20 bg-background',
                    uncertainKeys.has('delivery_address') &&
                      !validationErrors.delivery_address &&
                      'border-warning ring-1 ring-warning/40',
                  )}
                  id="draft-delivery-address"
                  maxLength={MAX_DELIVERY_ADDRESS_LENGTH}
                  onChange={(event) => {
                    const value = event.target.value
                    clearUncertain('delivery_address')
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
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="draft-order-notes">Catatan pesanan (opsional)</Label>
                  {uncertainKeys.has('notes') ? <UncertainFieldTag /> : null}
                </div>
                <Input
                  aria-invalid={Boolean(validationErrors.notes)}
                  className={cn(
                    'h-11 bg-background',
                    uncertainKeys.has('notes') && 'border-warning ring-1 ring-warning/40',
                  )}
                  id="draft-order-notes"
                  maxLength={MAX_NOTES_LENGTH}
                  onChange={(event) => {
                    clearUncertain('notes')
                    setDraft((prev) => ({ ...prev, notes: event.target.value }))
                  }}
                  placeholder="Catatan umum pesanan"
                  value={draft.notes}
                />
                {validationErrors.notes ? (
                  <p className="text-xs text-destructive">{validationErrors.notes}</p>
                ) : null}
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
              const dateUncertain = uncertainKeys.has(`service:${service.localId}:service_date`)
              const periodUncertain = uncertainKeys.has(`service:${service.localId}:meal_period`)
              const timeUncertain = uncertainKeys.has(`service:${service.localId}:ready_time`)
              const portionUncertain = uncertainKeys.has(`service:${service.localId}:portion_count`)
              const styleUncertain = uncertainKeys.has(`service:${service.localId}:serving_style`)
              const pkgUncertain = uncertainKeys.has(`service:${service.localId}:package_name`)
              const unitPriceUncertain = uncertainKeys.has(`service:${service.localId}:unit_price`)
              const amountUncertain = uncertainKeys.has(`service:${service.localId}:service_amount`)
              const notesUncertain = uncertainKeys.has(`service:${service.localId}:notes`)
              const autoSubtotal = computeServiceSubtotal(service.portion_count, service.unit_price)

              return (
                <Card
                  className={cn(
                    'py-0',
                    service.meal_period
                      ? getMealPeriodAccentClass(service.meal_period)
                      : 'border-l-4 border-l-warning',
                  )}
                  key={service.localId}
                >
                  <CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                        Jadwal #{sIndex + 1}
                      </span>
                      {service.meal_period ? (
                        <MealPeriodBadge period={service.meal_period} />
                      ) : (
                        <Badge
                          className="border-warning/50 bg-warning-muted text-warning"
                          variant="outline"
                        >
                          Jadwal belum dipilih
                        </Badge>
                      )}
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
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`service-date-${service.localId}`}>
                            Tanggal layanan <span className="text-destructive">*</span>
                          </Label>
                          {dateUncertain ? <UncertainFieldTag /> : null}
                        </div>
                        <Input
                          aria-invalid={Boolean(sErr?.service_date)}
                          className={cn(
                            'h-11 bg-background tabular-nums',
                            dateUncertain &&
                              !sErr?.service_date &&
                              'border-warning ring-1 ring-warning/40',
                          )}
                          id={`service-date-${service.localId}`}
                          onChange={(event) => {
                            const value = event.target.value
                            clearUncertain(`service:${service.localId}:service_date`)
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
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`ready-time-${service.localId}`}>
                            Jam siap (opsional)
                          </Label>
                          {timeUncertain ? <UncertainFieldTag /> : null}
                        </div>
                        <Input
                          aria-invalid={Boolean(sErr?.ready_time)}
                          className={cn(
                            'h-11 bg-background tabular-nums',
                            timeUncertain &&
                              !sErr?.ready_time &&
                              'border-warning ring-1 ring-warning/40',
                          )}
                          id={`ready-time-${service.localId}`}
                          onChange={(event) => {
                            const value = event.target.value
                            clearUncertain(`service:${service.localId}:ready_time`)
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
                      <div className="flex items-center justify-between gap-2">
                        <Label>
                          Jadwal makan <span className="text-destructive">*</span>
                        </Label>
                        {periodUncertain ? <UncertainFieldTag /> : null}
                      </div>
                      <div
                        className={cn(
                          'grid grid-cols-3 gap-2 rounded-xl',
                          (periodUncertain || Boolean(sErr?.meal_period)) && 'ring-2 ring-offset-2',
                          sErr?.meal_period
                            ? 'ring-destructive/60'
                            : periodUncertain
                              ? 'ring-warning/60'
                              : '',
                        )}
                      >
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
                            onClick={() => {
                              clearUncertain(`service:${service.localId}:meal_period`)
                              setDraft((prev) => ({
                                ...prev,
                                services: prev.services.map((item) =>
                                  item.localId === service.localId
                                    ? { ...item, meal_period: period as MealPeriod }
                                    : item,
                                ),
                              }))
                            }}
                            type="button"
                          >
                            {period}
                          </button>
                        ))}
                      </div>
                      {sErr?.meal_period ? (
                        <p className="text-xs text-destructive">{sErr.meal_period}</p>
                      ) : null}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="grid gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`portion-${service.localId}`}>
                            Jumlah porsi <span className="text-destructive">*</span>
                          </Label>
                          {portionUncertain ? <UncertainFieldTag /> : null}
                        </div>
                        <Input
                          aria-invalid={Boolean(sErr?.portion_count)}
                          className={cn(
                            'h-11 bg-background tabular-nums',
                            portionUncertain &&
                              !sErr?.portion_count &&
                              'border-warning ring-1 ring-warning/40',
                          )}
                          id={`portion-${service.localId}`}
                          inputMode="numeric"
                          max={INT_MAX}
                          min={1}
                          onChange={(event) => {
                            const value = event.target.value
                            clearUncertain(`service:${service.localId}:portion_count`)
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
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`style-${service.localId}`}>Jenis penyajian</Label>
                          {styleUncertain ? <UncertainFieldTag /> : null}
                        </div>
                        <NativeSelect
                          className={cn(
                            'w-full',
                            styleUncertain && 'border-warning ring-1 ring-warning/40',
                          )}
                          id={`style-${service.localId}`}
                          onChange={(event) => {
                            const value = event.target.value as ServingStyle | ''
                            clearUncertain(`service:${service.localId}:serving_style`)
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
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`pkg-${service.localId}`}>Paket (opsional)</Label>
                          {pkgUncertain ? <UncertainFieldTag /> : null}
                        </div>
                        <Input
                          aria-invalid={Boolean(sErr?.package_name)}
                          className={cn(
                            'h-11 bg-background',
                            pkgUncertain &&
                              !sErr?.package_name &&
                              'border-warning ring-1 ring-warning/40',
                          )}
                          id={`pkg-${service.localId}`}
                          maxLength={MAX_PACKAGE_NAME_LENGTH}
                          onChange={(event) => {
                            const value = event.target.value
                            clearUncertain(`service:${service.localId}:package_name`)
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
                        {sErr?.package_name ? (
                          <p className="text-xs text-destructive">{sErr.package_name}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`unit-price-${service.localId}`}>
                            Harga / porsi (Rp, opsional)
                          </Label>
                          {unitPriceUncertain ? <UncertainFieldTag /> : null}
                        </div>
                        <Input
                          aria-invalid={Boolean(sErr?.unit_price)}
                          className={cn(
                            'h-11 bg-background tabular-nums',
                            unitPriceUncertain &&
                              !sErr?.unit_price &&
                              'border-warning ring-1 ring-warning/40',
                          )}
                          id={`unit-price-${service.localId}`}
                          inputMode="numeric"
                          min={0}
                          onChange={(event) => {
                            const value = event.target.value
                            clearUncertain(`service:${service.localId}:unit_price`)
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, unit_price: value }
                                  : item,
                              ),
                            }))
                          }}
                          placeholder="Contoh: 30000"
                          type="number"
                          value={service.unit_price}
                        />
                        {service.unit_price && !sErr?.unit_price ? (
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatRupiah(service.unit_price)} / porsi
                          </p>
                        ) : null}
                        {sErr?.unit_price ? (
                          <p className="text-xs text-destructive">{sErr.unit_price}</p>
                        ) : null}
                      </div>

                      <div className="grid gap-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Label htmlFor={`service-amount-${service.localId}`}>
                              Subtotal jadwal (Rp, opsional)
                            </Label>
                            {amountUncertain ? <UncertainFieldTag /> : null}
                          </div>
                          {service.service_amount.trim() === '' && autoSubtotal !== null ? (
                            <Button
                              className="h-6 px-2 text-xs"
                              onClick={() => {
                                clearUncertain(`service:${service.localId}:service_amount`)
                                setDraft((prev) => ({
                                  ...prev,
                                  services: prev.services.map((item) =>
                                    item.localId === service.localId
                                      ? { ...item, service_amount: String(autoSubtotal) }
                                      : item,
                                  ),
                                }))
                              }}
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              <Calculator aria-hidden="true" className="size-3" />
                              <span>Hitung otomatis</span>
                            </Button>
                          ) : null}
                        </div>
                        <Input
                          aria-invalid={Boolean(sErr?.service_amount)}
                          className={cn(
                            'h-11 bg-background tabular-nums',
                            amountUncertain &&
                              !sErr?.service_amount &&
                              'border-warning ring-1 ring-warning/40',
                          )}
                          id={`service-amount-${service.localId}`}
                          inputMode="numeric"
                          min={0}
                          onChange={(event) => {
                            const value = event.target.value
                            clearUncertain(`service:${service.localId}:service_amount`)
                            setDraft((prev) => ({
                              ...prev,
                              services: prev.services.map((item) =>
                                item.localId === service.localId
                                  ? { ...item, service_amount: value }
                                  : item,
                              ),
                            }))
                          }}
                          placeholder="Contoh: 1200000"
                          type="number"
                          value={service.service_amount}
                        />
                        {service.service_amount && !sErr?.service_amount ? (
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatRupiah(service.service_amount)}
                          </p>
                        ) : null}
                        {sErr?.service_amount ? (
                          <p className="text-xs text-destructive">{sErr.service_amount}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor={`service-notes-${service.localId}`}>
                          Catatan jadwal (opsional)
                        </Label>
                        {notesUncertain ? <UncertainFieldTag /> : null}
                      </div>
                      <Input
                        aria-invalid={Boolean(sErr?.notes)}
                        className={cn(
                          'h-11 bg-background',
                          notesUncertain && !sErr?.notes && 'border-warning ring-1 ring-warning/40',
                        )}
                        id={`service-notes-${service.localId}`}
                        maxLength={MAX_NOTES_LENGTH}
                        onChange={(event) => {
                          const value = event.target.value
                          clearUncertain(`service:${service.localId}:notes`)
                          setDraft((prev) => ({
                            ...prev,
                            services: prev.services.map((item) =>
                              item.localId === service.localId ? { ...item, notes: value } : item,
                            ),
                          }))
                        }}
                        placeholder="Catatan khusus untuk jadwal ini (mis. tanpa sambal)"
                        value={service.notes}
                      />
                      {sErr?.notes ? (
                        <p className="text-xs text-destructive">{sErr.notes}</p>
                      ) : null}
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
                          const itemNameUncertain = uncertainKeys.has(
                            `menu:${menuItem.localId}:item_name`,
                          )
                          const qtyUncertain = uncertainKeys.has(
                            `menu:${menuItem.localId}:quantity`,
                          )
                          const unitUncertain = uncertainKeys.has(
                            `menu:${menuItem.localId}:quantity_unit`,
                          )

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
                                  className={cn(
                                    'h-10 flex-1 bg-background',
                                    itemNameUncertain &&
                                      !menuError &&
                                      'border-warning ring-1 ring-warning/40',
                                  )}
                                  maxLength={MAX_ITEM_NAME_LENGTH}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    clearUncertain(`menu:${menuItem.localId}:item_name`)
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
                                  className={cn(
                                    'h-9 bg-background text-sm tabular-nums',
                                    qtyUncertain && 'border-warning ring-1 ring-warning/40',
                                  )}
                                  max={MAX_MENU_QUANTITY}
                                  min={0.01}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    clearUncertain(`menu:${menuItem.localId}:quantity`)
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
                                  className={cn(
                                    'h-9 bg-background text-sm',
                                    unitUncertain && 'border-warning ring-1 ring-warning/40',
                                  )}
                                  maxLength={MAX_QUANTITY_UNIT_LENGTH}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    clearUncertain(`menu:${menuItem.localId}:quantity_unit`)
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
              disabled={isSaving}
              onClick={() => setStep('paste')}
              size="lg"
              type="button"
              variant="outline"
            >
              Kembali
            </Button>
            <Button className="h-11" disabled={isSaving} size="lg" type="submit">
              {isSaving ? <Spinner /> : null}
              <span>{isSaving ? 'Menyimpan pesanan...' : 'Simpan Pesanan'}</span>
            </Button>
          </div>
        </form>
      ) : null}

      {step === 'saved' && savedOrder ? (
        <Card className="py-0">
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-muted text-success">
                <CheckCircle2 aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">Pesanan Berhasil Disimpan</h2>
                  <Badge variant="outline">Order #{savedOrder.id}</Badge>
                </div>
                <p className="text-pretty text-sm text-muted-foreground">
                  Pesanan dan {savedOrder.services.length} jadwal makan telah tersimpan ke database.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border bg-muted/35 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold">
                      {savedOrder.event_label || 'Pesanan Catering'}
                    </p>
                    <SourceChannelBadge channel={savedOrder.source_channel} />
                  </div>
                  <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                    <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{savedOrder.delivery_address}</span>
                  </p>
                </div>
                <p className="text-base font-semibold text-primary tabular-nums">
                  {formatRupiah(savedOrder.total_amount)}
                </p>
              </div>

              <div className="space-y-2 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">Jadwal Tersimpan:</p>
                <div className="grid gap-2">
                  {sortServicesChronologically(savedOrder.services).map((service) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs"
                      key={service.id}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium tabular-nums">
                          {formatDateShortId(service.service_date)}
                        </span>
                        <MealPeriodBadge period={service.meal_period} />
                        {service.ready_time ? (
                          <span className="text-muted-foreground tabular-nums">
                            {service.ready_time} WIB
                          </span>
                        ) : null}
                      </div>
                      <span className="text-muted-foreground tabular-nums">
                        {service.portion_count.toLocaleString('id-ID')} porsi ·{' '}
                        {service.menu_items.length} menu
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                className="h-11 flex-1"
                nativeButton={false}
                render={<Link to={`/orders/${savedOrder.id}/services`} />}
                size="lg"
              >
                Lihat Detail & Jadwal Pesanan
              </Button>
              <Button
                className="h-11 flex-1"
                nativeButton={false}
                render={<Link to="/orders" />}
                size="lg"
                variant="outline"
              >
                Lihat Daftar Pesanan
              </Button>
              <Button
                className="h-11 sm:w-auto"
                onClick={resetAll}
                size="lg"
                type="button"
                variant="ghost"
              >
                Catat Pesanan Lain
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </section>
  )
}
