import { PageRegistry } from '@lib/PageRegistry';
import { DashboardPage, type SpecialityTile } from './DashboardPage';

PageRegistry.register('DashboardPage', { base: DashboardPage });

export { DashboardPage };
export type { SpecialityTile };
