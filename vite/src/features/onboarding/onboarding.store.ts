import { create } from 'zustand'

interface OnboardingState {
  startRequestId: number
  requestStart: () => void
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  startRequestId: 0,
  requestStart: () => set((state) => ({ startRequestId: state.startRequestId + 1 })),
}))
