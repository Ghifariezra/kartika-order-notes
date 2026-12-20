import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/page-header'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  GuideCreate,
  GuideOrders,
  GuideOverview,
  GuidePrivacy,
  GuideRecap,
} from '@/features/guide/guide-content'
import { GUIDE_TABS, parseGuideTab } from '@/features/guide/guide-tabs'
import { RestartTourButton } from '@/features/onboarding/restart-tour-button'

export function GuidePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = parseGuideTab(searchParams.get('tab'))

  return (
    <section className="space-y-5">
      <PageHeader
        actions={<RestartTourButton className="hidden md:inline-flex" />}
        description="Cara memakai aplikasi, langkah demi langkah."
        eyebrow="Bantuan"
        title="Panduan Penggunaan"
      />

      <Tabs
        className="gap-4"
        onValueChange={(value) => setSearchParams({ tab: String(value) }, { replace: true })}
        value={tab}
      >
        <div className="-mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          <TabsList className="h-auto! w-max gap-1 p-1 md:w-auto">
            {GUIDE_TABS.map((item) => (
              <TabsTrigger className="h-10 px-3.5 text-sm" key={item.value} value={item.value}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="ringkasan">
          <GuideOverview restartAction={<RestartTourButton className="w-full sm:w-auto" />} />
        </TabsContent>
        <TabsContent value="catat">
          <GuideCreate />
        </TabsContent>
        <TabsContent value="pesanan">
          <GuideOrders />
        </TabsContent>
        <TabsContent value="rekap">
          <GuideRecap />
        </TabsContent>
        <TabsContent value="privasi">
          <GuidePrivacy />
        </TabsContent>
      </Tabs>
    </section>
  )
}
