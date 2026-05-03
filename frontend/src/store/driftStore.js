import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useDriftStore = create(
  persist(
    (set) => ({
      drift: null,          // last drift percentage (0-100)
      hardCount: 0,
      softCount: 0,
      rulesPassed: 0,
      totalRules: 0,
      lastScanned: null,    // ISO timestamp
      setDriftResult: (result) =>
        set({
          drift: result.drift,
          hardCount: result.hardCount,
          softCount: result.softCount,
          rulesPassed: result.rulesPassed,
          totalRules: result.totalRules,
          lastScanned: new Date().toISOString(),
        }),
      clearDrift: () =>
        set({ drift: null, hardCount: 0, softCount: 0, rulesPassed: 0, totalRules: 0, lastScanned: null }),
    }),
    { name: 'architect-drift' }
  )
);
