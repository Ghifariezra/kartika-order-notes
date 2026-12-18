import { describe, expect, it } from 'vitest'
import { ONBOARDING_STEPS, resolveTourElement } from '@/features/onboarding/onboarding-steps'

function makeTarget(scope: 'mobile' | 'desktop', visible: boolean) {
  const element = document.createElement('a')
  element.dataset.tour = 'nav-recap'
  element.dataset.tourScope = scope
  element.getClientRects = () =>
    (visible ? [{ width: 10, height: 10 }] : []) as unknown as DOMRectList
  return element
}

describe('onboarding steps', () => {
  it('has five steps with first centered', () => {
    expect(ONBOARDING_STEPS).toHaveLength(5)
    expect(ONBOARDING_STEPS[0].target).toBeNull()
    expect(ONBOARDING_STEPS.map((step) => step.target)).toEqual([
      null,
      'nav-create',
      'nav-orders',
      'nav-recap',
      'nav-guide',
    ])
  })

  it('resolveTourElement picks scope by viewport', () => {
    const root = document.createElement('div')
    const desktop = makeTarget('desktop', true)
    const mobile = makeTarget('mobile', true)
    root.append(desktop, mobile)
    expect(resolveTourElement('nav-recap', true, root)).toBe(mobile)
    expect(resolveTourElement('nav-recap', false, root)).toBe(desktop)
  })

  it('resolveTourElement returns undefined for hidden target', () => {
    const root = document.createElement('div')
    root.append(makeTarget('mobile', false))
    expect(resolveTourElement('nav-recap', true, root)).toBeUndefined()
    expect(resolveTourElement(null, true, root)).toBeUndefined()
  })
})
