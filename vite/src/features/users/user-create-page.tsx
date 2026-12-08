import { ArrowLeft } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createUser } from '@/api/users'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getApiErrorMessage } from '@/lib/api-error'

export function UserCreatePage() {
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const user = await createUser({ full_name: fullName.trim(), email: email.trim(), password })
      navigate(`/users/${encodeURIComponent(user.id)}`, { replace: true })
    } catch (submitError) {
      setError(getApiErrorMessage(submitError))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-xl space-y-5">
      <div>
        <Button nativeButton={false} render={<Link to="/users" />} size="sm" variant="ghost">
          <ArrowLeft aria-hidden="true" />
          <span>Kembali ke pengguna</span>
        </Button>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase text-primary">Manajemen Akun</p>
        <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Tambah pengguna</h1>
        <p className="text-pretty text-sm text-muted-foreground">
          Buat akun baru untuk mengakses workspace pencatatan pesanan.
        </p>
      </div>

      <Card className="py-0">
        <CardContent className="p-5 sm:p-6">
          <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
            <div className="grid gap-1.5">
              <Label htmlFor="user-name">Nama lengkap</Label>
              <Input
                className="h-11 bg-background"
                id="user-name"
                maxLength={120}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Nama lengkap"
                required
                value={fullName}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="user-email">Email</Label>
              <Input
                autoComplete="email"
                className="h-11 bg-background"
                id="user-email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@contoh.com"
                required
                type="email"
                value={email}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="user-password">Kata sandi awal</Label>
              <Input
                autoComplete="new-password"
                className="h-11 bg-background"
                id="user-password"
                maxLength={128}
                minLength={12}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Minimal 12 karakter"
                required
                type="password"
                value={password}
              />
              <p className="text-xs text-muted-foreground">Minimal 12 karakter.</p>
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertDescription className="text-pretty">{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                className="h-11"
                nativeButton={false}
                render={<Link to="/users" />}
                variant="outline"
              >
                Batal
              </Button>
              <Button className="h-11" disabled={isSubmitting} type="submit">
                {isSubmitting ? 'Menyimpan...' : 'Simpan pengguna'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  )
}
