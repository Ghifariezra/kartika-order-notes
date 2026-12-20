import { BarChart3, CalendarClock, MessageSquareText } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BrandMark } from '@/components/common/brand-mark'
import { PasswordInput } from '@/components/common/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDelayedFlag } from '@/lib/use-delayed-flag'
import { useAuthStore } from './auth.store'

const HIGHLIGHTS = [
  {
    icon: MessageSquareText,
    title: 'Tempel chat langsung jadi catatan',
    description: 'Salin chat WhatsApp atau TikTok lalu koreksi sebelum disimpan.',
  },
  {
    icon: CalendarClock,
    title: 'Jadwal Pagi, Siang & Malam terpisah jelas',
    description: 'Susunan kronologis per tanggal agar menu dapur tidak tertukar.',
  },
  {
    icon: BarChart3,
    title: 'Rekap bulanan otomatis',
    description: 'Pantau jumlah pesanan, total porsi, dan nominal setiap bulan.',
  },
]

function AuthFrame({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,0.95fr)]">
      <section className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex xl:p-14">
        <div className="flex items-center gap-3">
          <BrandMark className="size-11 rounded-xl" variant="light" />
          <div>
            <p className="text-sm font-semibold">Masakan Kartika</p>
            <p className="text-xs opacity-75">Kartika Order Notes</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase opacity-80">Catatan Pesanan Terpusat</p>
            <h1 className="text-balance text-4xl font-semibold leading-tight">
              Semua pesanan catering tersimpan rapi dalam satu tempat.
            </h1>
            <p className="text-pretty text-sm leading-6 opacity-85">
              Menggantikan catatan chat yang tercecer dan buku tulis dapur agar jadwal makan, jumlah
              porsi, serta rekap bulanan mudah dicek kapan saja.
            </p>
          </div>

          <ul className="space-y-4 border-t border-primary-foreground/20 pt-6">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon
              return (
                <li className="flex items-start gap-3" key={item.title}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-foreground/12">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-pretty text-xs leading-5 opacity-80">{item.description}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <p className="text-xs opacity-70">Asah 2026 · Tim Polaris (A26-CS163)</p>
      </section>

      <section className="flex justify-center px-4 py-8 sm:items-center sm:px-6 lg:px-10">
        <div className="w-full max-w-md space-y-6">
          <div className="-mx-4 -mt-8 bg-primary px-5 pt-8 pb-10 text-primary-foreground sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-6 lg:hidden">
            <div className="flex items-center gap-3">
              <BrandMark className="size-12 rounded-2xl shadow-sm" variant="light" />
              <div>
                <p className="text-lg leading-tight font-bold">Masakan Kartika</p>
                <p className="text-sm opacity-85">Catatan Pesanan Catering</p>
              </div>
            </div>
            <p className="mt-4 text-pretty text-sm leading-relaxed opacity-90">
              Catat pesanan dari chat, atur jadwal Pagi · Siang · Malam, dan lihat rekap bulanan
              dalam satu tempat.
            </p>
          </div>

          <div className="-mt-4 space-y-1.5 sm:mt-0 lg:mt-0">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>
            <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
            <p className="text-pretty text-sm leading-6 text-muted-foreground sm:text-base">
              {description}
            </p>
          </div>

          {children}
        </div>
      </section>
    </main>
  )
}

export function SignInPage() {
  const signIn = useAuthStore((state) => state.signIn)
  const sessionNotice = useAuthStore((state) =>
    state.errorSource === 'expired' ? state.error : null,
  )
  const clearAuthError = useAuthStore((state) => state.clearError)
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const showSlowServerNotice = useDelayedFlag(isSubmitting)
  const from = (location.state as { from?: string } | null)?.from ?? '/orders'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    clearAuthError()
    setIsSubmitting(true)
    try {
      await signIn({ email: email.trim(), password })
      navigate(from.startsWith('/') ? from : '/orders', { replace: true })
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Gagal masuk.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const displayError = error || sessionNotice

  return (
    <AuthFrame
      description="Masuk dengan email dan kata sandi akun Anda."
      eyebrow="Selamat Datang Kembali"
      title="Masuk ke aplikasi"
    >
      <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold" htmlFor="sign-in-email">
              Email
            </Label>
            <Input
              autoComplete="email"
              className="h-12 bg-background text-base"
              id="sign-in-email"
              onChange={(event) => {
                setEmail(event.target.value)
                if (error) setError('')
              }}
              placeholder="nama@contoh.com"
              required
              type="email"
              value={email}
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold" htmlFor="sign-in-password">
              Kata sandi
            </Label>
            <PasswordInput
              autoComplete="current-password"
              className="h-12 bg-background text-base"
              id="sign-in-password"
              onChange={(event) => {
                setPassword(event.target.value)
                if (error) setError('')
              }}
              placeholder="Minimal 12 karakter"
              required
              value={password}
            />
          </div>
          {displayError ? (
            <Alert variant="destructive">
              <AlertDescription className="text-pretty">{displayError}</AlertDescription>
            </Alert>
          ) : null}
          <Button
            className="mt-1 h-12 w-full text-base"
            disabled={isSubmitting}
            size="lg"
            type="submit"
          >
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </Button>
          {isSubmitting && showSlowServerNotice ? (
            <p
              aria-live="polite"
              className="text-center text-xs text-muted-foreground"
              role="status"
            >
              Server sedang menyala, mohon tunggu...
            </p>
          ) : null}
        </form>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Belum memiliki akun?{' '}
        <Link
          className="font-semibold text-primary underline-offset-4 hover:underline"
          to="/auth/sign-up"
        >
          Daftar sekarang
        </Link>
      </p>
    </AuthFrame>
  )
}

export function SignUpPage() {
  const signUp = useAuthStore((state) => state.signUp)
  const clearAuthError = useAuthStore((state) => state.clearError)
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const showSlowServerNotice = useDelayedFlag(isSubmitting)

  useEffect(() => {
    clearAuthError()
  }, [clearAuthError])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (password.length < 12) {
      setError('Kata sandi minimal 12 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.')
      return
    }
    setIsSubmitting(true)
    try {
      await signUp({ full_name: fullName.trim(), email: email.trim(), password })
      navigate('/orders', { replace: true })
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Gagal membuat akun.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthFrame
      description="Buat akun untuk mulai mencatat pesanan, memeriksa jadwal dapur, dan melihat rekap bulanan."
      eyebrow="Akun Baru"
      title="Buat akun baru"
    >
      <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold" htmlFor="sign-up-name">
              Nama lengkap
            </Label>
            <Input
              autoComplete="name"
              className="h-12 bg-background text-base"
              id="sign-up-name"
              maxLength={120}
              onChange={(event) => {
                setFullName(event.target.value)
                if (error) setError('')
              }}
              placeholder="Contoh: Gerry Oktavia"
              required
              value={fullName}
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold" htmlFor="sign-up-email">
              Email
            </Label>
            <Input
              autoComplete="email"
              className="h-12 bg-background text-base"
              id="sign-up-email"
              name="email"
              onChange={(event) => {
                setEmail(event.target.value)
                if (error) setError('')
              }}
              placeholder="nama@contoh.com"
              required
              type="email"
              value={email}
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold" htmlFor="sign-up-password">
              Kata sandi
            </Label>
            <PasswordInput
              autoComplete="new-password"
              className="h-12 bg-background text-base"
              id="sign-up-password"
              maxLength={128}
              minLength={12}
              name="new-password"
              onChange={(event) => {
                setPassword(event.target.value)
                if (error) setError('')
              }}
              placeholder="Minimal 12 karakter"
              required
              value={password}
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold" htmlFor="sign-up-confirm-password">
              Konfirmasi kata sandi
            </Label>
            <PasswordInput
              autoComplete="new-password"
              className="h-12 bg-background text-base"
              id="sign-up-confirm-password"
              maxLength={128}
              minLength={12}
              name="confirm-password"
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                if (error) setError('')
              }}
              placeholder="Ulangi kata sandi"
              required
              value={confirmPassword}
            />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription className="text-pretty">{error}</AlertDescription>
            </Alert>
          ) : null}
          <Button
            className="mt-1 h-12 w-full text-base"
            disabled={isSubmitting}
            size="lg"
            type="submit"
          >
            {isSubmitting ? 'Membuat akun...' : 'Daftar'}
          </Button>
          {isSubmitting && showSlowServerNotice ? (
            <p
              aria-live="polite"
              className="text-center text-xs text-muted-foreground"
              role="status"
            >
              Server sedang menyala, mohon tunggu...
            </p>
          ) : null}
        </form>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Sudah memiliki akun?{' '}
        <Link
          className="font-semibold text-primary underline-offset-4 hover:underline"
          to="/auth/sign-in"
        >
          Masuk
        </Link>
      </p>
    </AuthFrame>
  )
}
