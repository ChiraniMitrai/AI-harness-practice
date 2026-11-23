import { getInstance, type Instance } from './instances';

/** Base URL of an instance, or undefined when its env var is not set (Playwright config load must not fail). */
export function baseUrlFor(instance: Instance): string | undefined {
  const value = process.env[getInstance(instance).baseUrlEnv];
  return value ? value.trim() : undefined;
}

/** Base URL of an instance; throws naming the missing env var (never its value). */
export function requireBaseUrl(instance: Instance): string {
  const url = baseUrlFor(instance);
  if (!url) {
    throw new Error(`Env var ${getInstance(instance).baseUrlEnv} (base URL of "${instance}") is not set in .env`);
  }
  return url;
}
