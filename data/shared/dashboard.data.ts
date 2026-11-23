import { loadData } from '@lib/DataLoader';

/** Dashboard feature data. */
export const dashboardData = loadData({
  /** Scheduler Dashboard route (the signed-in Scheduler home redirects here). */
  path: '/Scheduler/Healthboards',
});
