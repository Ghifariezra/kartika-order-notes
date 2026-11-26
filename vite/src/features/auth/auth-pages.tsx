import { type FormEvent, type ReactNode, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from './auth.store'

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
    <main className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.85fr)]">
      <section className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex xl:p-16">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-primary-foreground text-lg font-bold text-primary">
            K
          </span>
          <span className="text-sm font-semibold">Kartika Order Notes</span>
        </div>
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-[0.2em] opacity-70">MASAKAN KARTIKA</p>
          <h1 className="mt-4 text-5xl font-semibold leading-tight tracking-tight">
            Kelola pesanan katering dengan lebih teratur.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 opacity-75">
            Akses jadwal layanan, daftar menu, dan data operasional dalam satu workspace.
          </p>
        </div>
        <p className="text-xs opacity-60">Kartika Order Notes</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <span className="grid size-11 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
              K
            </span>
            <p className="mt-3 text-sm font-semibold">Kartika Order Notes</p>
          </div>
          <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  )
}

export function SignInPage() {
  const signIn = useAuthStore((state) => state.signIn)
  const authError = useAuthStore((state) => state.error)
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const from = (location.state as { from?: string } | null)?.from ?? '/orders'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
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

  return (
    <AuthFrame
      description="Masuk menggunakan email dan kata sandi akun Kartika."
      eyebrow="SELAMAT DATANG KEMBALI"
      title="Masuk ke akun"
    >
      <Card className="py-0">
        <CardContent className="p-5 sm:p-6">
          <form className="grid gap-5" onSubmit={(event) => void handleSubmit(event)}>
            <div className="grid gap-2">
              <Label htmlFor="sign-in-email">Email</Label>
              <Input
                autoComplete="email"
                className="h-11 bg-background"
                id="sign-in-email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sign-in-password">Kata sandi</Label>
              <Input
                autoComplete="current-password"
                className="h-11 bg-background"
                id="sign-in-password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </div>
            {error || authError ? (
              <Alert variant="destructive">
                <AlertDescription>{error || authError}</AlertDescription>
              </Alert>
            ) : null}
            <Button className="h-11 w-full" disabled={isSubmitting} size="lg" type="submit">
              {isSubmitting ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>
        </CardContent>
      </Card>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Belum memiliki akun?{' '}
        <Link
          className="font-semibold text-foreground underline-offset-4 hover:underline"
          to="/auth/sign-up"
        >
          Daftar
        </Link>
      </p>
    </AuthFrame>
  )
}

export function SignUpPage() {
  const signUp = useAuthStore((state) => state.signUp)
  const authError = useAuthStore((state) => state.error)
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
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
      description="Buat akun untuk masuk ke workspace pencatatan pesanan. Kata sandi minimal 12 karakter."
      eyebrow="AKUN BARU"
      title="Buat akun"
    >
      <Card className="py-0">
        <CardContent className="p-5 sm:p-6">
          <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
            <div className="grid gap-2">
              <Label htmlFor="sign-up-name">Nama lengkap</Label>
              <Input
                autoComplete="name"
                className="h-11 bg-background"
                id="sign-up-name"
                maxLength={120}
                onChange={(event) => setFullName(event.target.value)}
                required
                value={fullName}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sign-up-email">Email</Label>
              <Input
                autoComplete="username"
                className="h-11 bg-background"
                id="sign-up-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sign-up-password">Kata sandi</Label>
              <Input
                autoComplete="new-password"
                className="h-11 bg-background"
                id="sign-up-password"
                maxLength={128}
                minLength={12}
                name="new-password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sign-up-confirm-password">Konfirmasi kata sandi</Label>
              <Input
                autoComplete="new-password"
                className="h-11 bg-background"
                id="sign-up-confirm-password"
                maxLength={128}
                minLength={12}
                name="confirm-password"
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                type="password"
                value={confirmPassword}
              />
            </div>
            {error || authError ? (
              <Alert variant="destructive">
                <AlertDescription>{error || authError}</AlertDescription>
              </Alert>
            ) : null}
            <Button className="mt-1 h-11 w-full" disabled={isSubmitting} size="lg" type="submit">
              {isSubmitting ? 'Membuat akun...' : 'Daftar'}
            </Button>
          </form>
        </CardContent>
      </Card>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Sudah memiliki akun?{' '}
        <Link
          className="font-semibold text-foreground underline-offset-4 hover:underline"
          to="/auth/sign-in"
        >
          Masuk
        </Link>
      </p>
    </AuthFrame>
  )
}
