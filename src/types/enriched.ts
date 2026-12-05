import type { Entnahmen } from './app';

export type EnrichedEntnahmen = Entnahmen & {
  artikelName: string;
  mitarbeiterName: string;
};
