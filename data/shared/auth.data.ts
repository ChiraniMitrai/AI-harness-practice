import { harness } from '@config/harness';
import { currentInstance, envPrefix, getInstance, type Instance } from '@config/instances';

/** Value of a required env var; the error names the variable, never a value (I6). */
export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Env var ${name} is not set in .env`);
  return value;
}

export interface Credentials {
  email: string;
  password: string;
}

/** Credentials for a role on an instance, resolved from the env var names in qa-harness.config.json (I6). */
export function resolveCredentials(role: string, instance: Instance = currentInstance): Credentials {
  const roleCfg = harness.roles.find((r) => r.name === role);
  if (!roleCfg) throw new Error(`Unknown role "${role}" (qa-harness.config.json roles[])`);
  if (!getInstance(instance).roles.includes(role)) {
    throw new Error(`Role "${role}" has no account on instance "${instance}"`);
  }
  const prefix = envPrefix(instance);
  return {
    email: getRequiredEnv(roleCfg.emailEnv.replace('<INSTANCE>', prefix)),
    password: getRequiredEnv(roleCfg.passwordEnv.replace('<INSTANCE>', prefix)),
  };
}
