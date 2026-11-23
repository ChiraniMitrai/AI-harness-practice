import { loadData } from '@lib/DataLoader';

/** Login feature data. */
export const loginData = loadData({
  /** Sign-in route (the app adds ?ReturnUrl=… itself when redirecting here). */
  path: '/Account/Login',

  /** Deliberately wrong password for negative sign-in tests (not a real credential). */
  invalidPassword: 'Wrong-Password-123!',
});
