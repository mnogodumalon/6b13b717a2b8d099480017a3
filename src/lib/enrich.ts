import type { EnrichedEntnahmen } from '@/types/enriched';
import type { Entnahmen, Lagerartikel, Mitarbeiter } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface EntnahmenMaps {
  lagerartikelMap: Map<string, Lagerartikel>;
  mitarbeiterMap: Map<string, Mitarbeiter>;
}

export function enrichEntnahmen(
  entnahmen: Entnahmen[],
  maps: EntnahmenMaps
): EnrichedEntnahmen[] {
  return entnahmen.map(r => ({
    ...r,
    artikelName: resolveDisplay(r.fields.artikel, maps.lagerartikelMap, 'bezeichnung'),
    mitarbeiterName: resolveDisplay(r.fields.mitarbeiter, maps.mitarbeiterMap, 'vorname', 'nachname'),
  }));
}
