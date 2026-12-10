import { ArrowLeft, CheckCircle2, Pencil, UserX } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  deactivateUser,
  getUser,
  type UpdateUserInput,
  type UserRecord,
  updateUser,
} from '@/api/users'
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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { getApiErrorMessage } from '@/lib/api-error'
import { formatDateLongId } from '@/lib/formatters'

export function UserDetailPage() {
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState<UserRecord | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [isDeactivateDialogOpen, setIsDeactivateDialogOpen] = useState(false)
  const [error, setError] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')

  const [editSheetOpen, setEditSheetOpen] = useState(false)
  const [editFullName, setEditFullName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [editIsActive, setEditIsActive] = useState(true)
  const [editError, setEditError] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError('')
    void getUser(userId)
      .then((data) => {
        if (active) setUser(data)
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  function openEditSheet() {
    if (!user) return
    setEditFullName(user.full_name)
    setEditEmail(user.email)
    setEditPassword('')
    setEditIsActive(user.is_active)
    setEditError('')
    setEditSheetOpen(true)
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setEditError('')

    const trimmedName = editFullName.trim()
    const normalizedEmail = editEmail.trim().toLowerCase()

    if (!trimmedName) {
      setEditError('Nama lengkap tidak boleh kosong.')
      return
    }
    if (!normalizedEmail) {
      setEditError('Email tidak boleh kosong.')
      return
    }
    if (editPassword.length > 0 && (editPassword.length < 12 || editPassword.length > 128)) {
      setEditError('Kata sandi baru harus antara 12 sampai 128 karakter.')
      return
    }

    const payload: UpdateUserInput = {}
    if (trimmedName !== user.full_name) payload.full_name = trimmedName
    if (normalizedEmail !== user.email) payload.email = normalizedEmail
    if (editPassword.length > 0) payload.password = editPassword
    if (editIsActive !== user.is_active) payload.is_active = editIsActive

    if (Object.keys(payload).length === 0) {
      setEditError('Belum ada perubahan yang disimpan.')
      return
    }

    setIsUpdating(true)
    try {
      const updated = await updateUser(user.id, payload)
      setUser(updated)
      setEditSheetOpen(false)
      setFeedbackMessage('Data pengguna berhasil diperbarui.')
    } catch (updateError) {
      setEditError(getApiErrorMessage(updateError))
    } finally {
      setIsUpdating(false)
    }
  }

  async function handleDeactivate() {
    if (!user) return
    setIsDeactivating(true)
    setError('')
    setFeedbackMessage('')
    try {
      await deactivateUser(user.id)
      setIsDeactivateDialogOpen(false)
      navigate('/users', { replace: true })
    } catch (actionError) {
      setError(getApiErrorMessage(actionError))
    } finally {
      setIsDeactivating(false)
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <div>
        <Button nativeButton={false} render={<Link to="/users" />} size="sm" variant="ghost">
          <ArrowLeft aria-hidden="true" />
          <span>Kembali ke pengguna</span>
        </Button>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase text-primary">Detail Akun</p>
        <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Profil Pengguna</h1>
      </div>

      {feedbackMessage ? (
        <Alert className="border-success/35 bg-success-muted text-foreground">
          <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
          <AlertDescription className="text-pretty">{feedbackMessage}</AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div aria-label="Memuat detail pengguna" className="space-y-3" role="status">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
        </div>
      ) : null}

      {error && !isDeactivateDialogOpen ? (
        <Alert variant="destructive">
          <AlertDescription className="text-pretty">{error}</AlertDescription>
        </Alert>
      ) : null}

      {user ? (
        <Card className="py-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b py-5">
            <div className="min-w-0 space-y-1">
              <CardTitle className="truncate text-lg">{user.full_name}</CardTitle>
              <CardDescription className="truncate">{user.email}</CardDescription>
            </div>
            <Badge
              className={user.is_active ? 'bg-success-muted text-success' : ''}
              variant={user.is_active ? 'secondary' : 'outline'}
            >
              {user.is_active ? 'Aktif' : 'Nonaktif'}
            </Badge>
          </CardHeader>

          <CardContent className="py-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">User ID</dt>
                <dd className="mt-1 break-all text-sm font-medium tabular-nums">{user.id}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Dibuat pada</dt>
                <dd className="mt-1 text-sm font-medium tabular-nums">
                  {formatDateLongId(user.created_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Terakhir diperbarui</dt>
                <dd className="mt-1 text-sm font-medium tabular-nums">
                  {formatDateLongId(user.updated_at)}
                </dd>
              </div>
            </dl>
          </CardContent>

          <CardFooter className="flex flex-col gap-2 border-t py-4 sm:flex-row sm:justify-end">
            <Button
              className="h-10 w-full sm:w-auto"
              onClick={openEditSheet}
              type="button"
              variant="outline"
            >
              <Pencil aria-hidden="true" />
              <span>Edit pengguna</span>
            </Button>

            {user.is_active ? (
              <AlertDialog
                onOpenChange={(open) => setIsDeactivateDialogOpen(open)}
                open={isDeactivateDialogOpen}
              >
                <AlertDialogTrigger
                  render={
                    <Button
                      className="h-10 w-full sm:w-auto"
                      disabled={isDeactivating}
                      variant="destructive"
                    >
                      <UserX aria-hidden="true" />
                      <span>Nonaktifkan akun</span>
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Nonaktifkan akun?</AlertDialogTitle>
                    <AlertDialogDescription className="text-pretty">
                      Akun {user.full_name} akan dinonaktifkan dan sesi loginnya akan dicabut.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {error ? (
                    <Alert variant="destructive">
                      <AlertDescription className="text-pretty">{error}</AlertDescription>
                    </Alert>
                  ) : null}
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeactivating}>Batal</AlertDialogCancel>
                    <AlertDialogAction
                      disabled={isDeactivating}
                      onClick={() => void handleDeactivate()}
                      variant="destructive"
                    >
                      {isDeactivating ? 'Menonaktifkan...' : 'Ya, nonaktifkan'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </CardFooter>
        </Card>
      ) : null}

      <Sheet onOpenChange={setEditSheetOpen} open={editSheetOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md" side="right">
          <SheetHeader className="border-b pb-4">
            <SheetTitle>Edit Pengguna</SheetTitle>
            <SheetDescription className="text-pretty">
              Perbarui nama, email, status aktif, atau kata sandi baru (opsional).
            </SheetDescription>
          </SheetHeader>

          <form className="space-y-4 p-6" onSubmit={(event) => void handleUpdate(event)}>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-user-name">Nama lengkap</Label>
              <Input
                className="h-11 bg-background"
                id="edit-user-name"
                maxLength={120}
                onChange={(event) => setEditFullName(event.target.value)}
                required
                value={editFullName}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-user-email">Email</Label>
              <Input
                autoComplete="email"
                className="h-11 bg-background"
                id="edit-user-email"
                maxLength={254}
                onChange={(event) => setEditEmail(event.target.value)}
                required
                type="email"
                value={editEmail}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-user-password">Kata sandi baru (opsional)</Label>
              <Input
                autoComplete="new-password"
                className="h-11 bg-background"
                id="edit-user-password"
                maxLength={128}
                onChange={(event) => setEditPassword(event.target.value)}
                placeholder="Kosongkan jika tidak diubah"
                type="password"
                value={editPassword}
              />
              <p className="text-xs text-muted-foreground">
                Jika diisi, minimal 12 dan maksimal 128 karakter.
              </p>
            </div>

            <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl border bg-muted/35 px-3.5 py-2">
              <Label className="cursor-pointer text-sm font-medium" htmlFor="edit-user-active">
                Status akun aktif
              </Label>
              <Switch
                checked={editIsActive}
                id="edit-user-active"
                onCheckedChange={(checked) => setEditIsActive(checked)}
              />
            </div>

            {editError ? (
              <Alert variant="destructive">
                <AlertDescription className="text-pretty">{editError}</AlertDescription>
              </Alert>
            ) : null}

            <SheetFooter className="flex-col-reverse gap-2 border-t px-0 pt-4 sm:flex-row">
              <Button
                className="h-11"
                disabled={isUpdating}
                onClick={() => setEditSheetOpen(false)}
                type="button"
                variant="outline"
              >
                Batal
              </Button>
              <Button className="h-11" disabled={isUpdating} type="submit">
                {isUpdating ? 'Menyimpan...' : 'Simpan perubahan'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </section>
  )
}
