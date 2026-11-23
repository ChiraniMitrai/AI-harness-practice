import { PageRegistry } from '@lib/PageRegistry';
import { LoginPage } from './LoginPage';

PageRegistry.register('LoginPage', { base: LoginPage });

export { LoginPage };
