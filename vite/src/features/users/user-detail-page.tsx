import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deactivateUser, getUser, type UserRecord } from '@/api/users'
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
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/api-error'

export function UserDetailPage() {
  const { userId = '' } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState<UserRecord | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [isDeactivateDialogOpen, setIsDeactivateDialogOpen] = useState(false)
  const [error, setError] = useState('')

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

  async function handleDeactivate() {
    if (!user) return
    setIsDeactivating(true)
    setError('')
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
    <section className="mx-auto max-w-3xl space-y-6">
      <Button nativeButton={false} render={<Link to="/users" />} size="sm" variant="ghost">
        ← Kembali ke pengguna
      </Button>
      <div>
        <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground">DETAIL AKUN</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Pengguna</h1>
      </div>
      {isLoading ? (
        <div aria-label="Memuat detail pengguna" className="space-y-3" role="status">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : null}
      {error && !isDeactivateDialogOpen ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {user ? (
        <Card className="py-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b py-5">
            <div className="space-y-1">
              <CardTitle>{user.full_name}</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </div>
            <Badge
              className={user.is_active ? 'bg-success-muted text-success' : ''}
              variant={user.is_active ? 'secondary' : 'outline'}
            >
              {user.is_active ? 'Aktif' : 'Nonaktif'}
            </Badge>
          </CardHeader>
          <CardContent className="py-5">
            <dl className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">User ID</dt>
                <dd className="mt-1 break-all text-sm font-medium">{user.id}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Dibuat pada</dt>
                <dd className="mt-1 text-sm font-medium">
                  {new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
                    new Date(user.created_at),
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Terakhir diperbarui</dt>
                <dd className="mt-1 text-sm font-medium">
                  {new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
                    new Date(user.updated_at),
                  )}
                </dd>
              </div>
            </dl>
          </CardContent>
          {user.is_active ? (
            <CardFooter className="justify-end border-t py-5">
              <AlertDialog
                onOpenChange={(open) => setIsDeactivateDialogOpen(open)}
                open={isDeactivateDialogOpen}
              >
                <AlertDialogTrigger
                  render={
                    <Button disabled={isDeactivating} variant="destructive">
                      Nonaktifkan akun
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Nonaktifkan akun?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Akun {user.full_name} akan dinonaktifkan. Tindakan ini akan mengubah status
                      akun pengguna.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {error ? (
                    <Alert variant="destructive">
                      <AlertDescription>{error}</AlertDescription>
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
            </CardFooter>
          ) : null}
        </Card>
      ) : null}
    </section>
  )
}
