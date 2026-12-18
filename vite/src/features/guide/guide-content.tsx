import {
  ArrowRight,
  BarChart3,
  ClipboardList,
  FileDown,
  Lightbulb,
  type LucideIcon,
  MessageSquarePlus,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function GuideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-xs sm:p-6">
      <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
      {children}
    </section>
  )
}

function StepList({ steps }: { steps: ReactNode[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: daftar langkah statis
        <li className="flex gap-3" key={index}>
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary tabular-nums">
            {index + 1}
          </span>
          <span className="pt-0.5 text-pretty text-sm leading-relaxed sm:text-base">{step}</span>
        </li>
      ))}
    </ol>
  )
}

function Callout({
  tone = 'tip',
  title,
  children,
}: {
  tone?: 'tip' | 'warning' | 'privacy'
  title: string
  children: ReactNode
}) {
  const config: Record<string, { icon: LucideIcon; className: string }> = {
    tip: { icon: Lightbulb, className: 'border-meal-siang/25 bg-meal-siang-muted text-foreground' },
    warning: {
      icon: TriangleAlert,
      className: 'border-warning/30 bg-warning-muted text-foreground',
    },
    privacy: {
      icon: ShieldCheck,
      className: 'border-success/25 bg-success-muted text-foreground',
    },
  }
  const { icon: Icon, className } = config[tone]
  return (
    <div className={cn('flex gap-3 rounded-xl border p-3 sm:p-4', className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="space-y-1 text-sm leading-relaxed">
        <p className="font-semibold">{title}</p>
        <div className="text-pretty">{children}</div>
      </div>
    </div>
  )
}

function PageLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'h-11 w-full justify-between px-4 text-sm sm:w-auto sm:justify-center sm:gap-2',
      )}
      to={to}
    >
      {label}
      <ArrowRight aria-hidden="true" />
    </Link>
  )
}

const FLOW: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: MessageSquarePlus,
    title: 'Catat Chat',
    text: 'Tempel chat pesanan dari WhatsApp/TikTok, lalu AI membacanya.',
  },
  {
    icon: ShieldCheck,
    title: 'Periksa & Simpan',
    text: 'Cek kolom yang ditandai, perbaiki bila perlu, lalu simpan.',
  },
  {
    icon: ClipboardList,
    title: 'Daftar Pesanan',
    text: 'Semua pesanan urut tanggal dan Pagi → Siang → Malam.',
  },
  {
    icon: BarChart3,
    title: 'Rekap Bulanan',
    text: 'Lihat total pesanan, porsi, nominal, dan unduh laporan.',
  },
]

export function GuideOverview({ restartAction }: { restartAction?: ReactNode }) {
  return (
    <div className="space-y-4">
      <GuideSection title="Alur Utama">
        <p className="text-pretty text-sm text-muted-foreground sm:text-base">
          Aplikasi ini menggantikan buku catatan dapur. Pesanan dari chat dicatat rapi, jadwal Pagi,
          Siang, dan Malam tidak tertukar, dan rekap bulanan dihitung otomatis.
        </p>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((item, index) => {
            const Icon = item.icon
            return (
              <li className="flex gap-3 rounded-xl bg-muted/60 p-3 sm:flex-col" key={item.title}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="space-y-0.5">
                  <span className="block text-sm font-semibold">
                    {index + 1}. {item.title}
                  </span>
                  <span className="block text-pretty text-sm text-muted-foreground">
                    {item.text}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      </GuideSection>

      <GuideSection title="Menu di Aplikasi">
        <ul className="space-y-2 text-sm leading-relaxed sm:text-base">
          <li>
            <strong>Pesanan</strong> — daftar semua pesanan & jadwal dapur.
          </li>
          <li>
            <strong>Catat</strong> — mencatat pesanan baru dari chat atau isi manual.
          </li>
          <li>
            <strong>Rekap</strong> — ringkasan per bulan dan unduh laporan.
          </li>
          <li>
            <strong>Panduan</strong> — halaman ini. Tombol <strong>?</strong> di tiap halaman
            membuka bagian panduan yang sesuai.
          </li>
        </ul>
      </GuideSection>

      <GuideSection title="Tutorial Singkat">
        <p className="text-pretty text-sm text-muted-foreground sm:text-base">
          Ingin melihat lagi pengenalan menu langkah demi langkah? Putar ulang tutorialnya kapan
          saja.
        </p>
        {restartAction}
      </GuideSection>
    </div>
  )
}

export function GuideCreate() {
  return (
    <div className="space-y-4">
      <GuideSection title="Catat Pesanan dari Chat">
        <StepList
          steps={[
            <>
              Buka menu <strong>Catat</strong>.
            </>,
            <>Salin teks chat pesanan pelanggan, lalu tempel ke kotak chat.</>,
            <>
              Pilih asal pesanan (<strong>WhatsApp</strong>, <strong>TikTok</strong>,{' '}
              <strong>Langsung</strong>, atau <strong>Lainnya</strong>) bila perlu.
            </>,
            <>
              Tekan <strong>Baca Chat dengan AI</strong> dan tunggu beberapa detik.
            </>,
            <>
              Periksa formulir. Kolom bertanda <strong>Perlu dicek</strong> wajib dipastikan:
              alamat, tanggal, jadwal makan, dan jumlah porsi.
            </>,
            <>
              Tekan <strong>Simpan Pesanan</strong>. Pesanan langsung masuk ke Daftar Pesanan dan
              Rekap.
            </>,
          ]}
        />
        <Callout title="AI tidak mengarang data">
          Jika chat belum menyebut alamat atau jamnya meragukan (mis. &quot;jam 3 sore&quot;), kolom
          dibiarkan kosong atau ditandai agar Anda yang memutuskan.
        </Callout>
      </GuideSection>

      <GuideSection title="Jika AI Gagal: Isi Manual">
        <StepList
          steps={[
            <>
              Saat muncul pesan <strong>Layanan AI sedang tidak tersedia</strong> atau{' '}
              <strong>kuota habis</strong>, tekan <strong>Isi Formulir Secara Manual</strong>.
            </>,
            <>Teks chat tetap tampil di atas formulir sebagai contekan.</>,
            <>
              Lengkapi kolom, lalu tekan <strong>Simpan Pesanan</strong>. Data tetap tersimpan
              dengan aman.
            </>,
          ]}
        />
        <Callout title="Tanpa chat juga bisa">
          Tombol <strong>Isi Manual</strong> bisa dipakai langsung untuk pesanan yang datang lewat
          telepon atau tatap muka.
        </Callout>
      </GuideSection>

      <PageLink label="Buka Catat Chat" to="/orders/new" />
    </div>
  )
}

export function GuideOrders() {
  return (
    <div className="space-y-4">
      <GuideSection title="Melihat Daftar Pesanan">
        <StepList
          steps={[
            <>
              Tab <strong>Jadwal Dapur</strong> menampilkan setiap jadwal urut tanggal terdekat dan
              Pagi → Siang → Malam.
            </>,
            <>
              Tab <strong>Per Pesanan</strong> menampilkan ringkasan per transaksi.
            </>,
            <>
              Ketik nama acara, menu (mis. <em>Rendang</em>), atau alamat di kotak cari, lalu tekan{' '}
              <strong>Cari</strong>. Gunakan <strong>Filter</strong> untuk kanal atau rentang
              tanggal.
            </>,
          ]}
        />
      </GuideSection>

      <GuideSection title="Kelola Jadwal & Pesanan">
        <StepList
          steps={[
            <>
              Tekan <strong>Kelola jadwal</strong> pada kartu pesanan untuk membuka detailnya.
            </>,
            <>Tambah, ubah, atau hapus jadwal makan (tanggal, Pagi/Siang/Malam, porsi, menu).</>,
            <>
              Gunakan <strong>Edit pesanan</strong> untuk mengubah alamat, kanal, atau total, dan{' '}
              <strong>Hapus pesanan</strong> bila pesanan batal.
            </>,
          ]}
        />
        <Callout title="Hapus pesanan tidak bisa dibatalkan" tone="warning">
          Menghapus pesanan ikut menghapus semua jadwal dan menunya. Pastikan pesanan memang batal.
        </Callout>
      </GuideSection>

      <PageLink label="Buka Daftar Pesanan" to="/orders" />
    </div>
  )
}

export function GuideRecap() {
  return (
    <div className="space-y-4">
      <GuideSection title="Membaca Rekap Bulanan">
        <StepList
          steps={[
            <>Pilih bulan dengan tombol panah atau chip bulan yang memiliki pesanan.</>,
            <>
              Lihat <strong>Jumlah Pesanan</strong>, <strong>Total Porsi</strong>, dan{' '}
              <strong>Total Nominal</strong> bulan itu.
            </>,
            <>
              Grafik menunjukkan porsi per jadwal makan, lengkap dengan ringkasan jenis penyajian
              dan kanal pesanan.
            </>,
          ]}
        />
        <Callout title="Cara menghitung bulan">
          Pesanan dihitung pada bulan tanggal jadwal makan <strong>paling awal</strong>. Bulan tanpa
          pesanan tetap tampil bernilai 0.
        </Callout>
      </GuideSection>

      <GuideSection title="Unduh Laporan">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <FileDown aria-hidden="true" className="size-4" />
          PDF disarankan untuk dibagikan atau dicetak
        </div>
        <StepList
          steps={[
            <>
              Di halaman Rekap, tekan <strong>Lihat &amp; Unduh PDF</strong> untuk membuka pratinjau
              laporan.
            </>,
            <>
              Tekan <strong>Unduh / Cetak PDF</strong>, lalu pilih{' '}
              <strong>Simpan sebagai PDF</strong> pada tujuan printer.
            </>,
            <>
              Pilih <strong>CSV</strong> atau <strong>Excel (.xlsx)</strong> bila ingin mengolah
              data di spreadsheet.
            </>,
          ]}
        />
        <Callout title="Excel atau Google Sheets?">
          Untuk Microsoft Excel pilih <strong>Excel (.xlsx)</strong> agar kolom langsung rapi. File{' '}
          <strong>CSV</strong> paling cocok dibuka di Google Sheets.
        </Callout>
        <Callout title="Tips di HP">
          Di Android pilih printer <strong>Simpan sebagai PDF</strong>. Di iPhone, tekan ikon
          bagikan pada pratinjau cetak lalu simpan ke File.
        </Callout>
      </GuideSection>

      <PageLink label="Buka Rekap Bulanan" to="/recap" />
    </div>
  )
}

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Apakah teks chat pelanggan disimpan?',
    a: 'Tidak. Teks chat hanya dipakai sementara saat dibaca. Yang disimpan hanya data pesanan.',
  },
  {
    q: 'Berapa lama saya tetap masuk?',
    a: 'Sesi login berlaku 7 hari selama Anda tidak menekan tombol Keluar.',
  },
  {
    q: 'Kenapa aplikasi lambat saat pertama dibuka?',
    a: 'Server gratis perlu "bangun" sekitar 1 menit setelah lama tidak dipakai. Setelah itu kembali cepat.',
  },
  {
    q: 'Saya lupa kata sandi, bagaimana?',
    a: 'Hubungi tim pengembang untuk dibantu mengatur ulang akun.',
  },
]

export function GuidePrivacy() {
  return (
    <div className="space-y-4">
      <GuideSection title="Privasi Data">
        <Callout title="Chat asli tidak disimpan" tone="privacy">
          Sebelum dikirim ke AI, sistem berusaha menyamarkan nomor HP dan nama kontak secara
          otomatis. Penyamaran ini berbasis pola, jadi tidak menjamin semua variasi tertangkap.
        </Callout>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed sm:text-base">
          <li>Hapus nomor HP atau nama lengkap pelanggan dari chat sebelum ditempel bila bisa.</li>
          <li>Jangan menulis data pribadi di Label acara atau catatan jika tidak perlu.</li>
          <li>Tekan Keluar bila memakai HP atau laptop bersama.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Pertanyaan yang Sering Muncul">
        <dl className="divide-y">
          {FAQ.map((item) => (
            <div className="space-y-1 py-3 first:pt-0 last:pb-0" key={item.q}>
              <dt className="text-sm font-semibold sm:text-base">{item.q}</dt>
              <dd className="text-pretty text-sm text-muted-foreground sm:text-base">{item.a}</dd>
            </div>
          ))}
        </dl>
      </GuideSection>
    </div>
  )
}
