import { loadData } from '@lib/DataLoader';

/** App-wide routes used by seeds and more than one feature. */
export const appData = loadData({
  /** Landing route after sign-in. */
  homePath: '/',
});
