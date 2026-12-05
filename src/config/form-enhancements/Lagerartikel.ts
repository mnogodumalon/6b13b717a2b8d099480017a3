// Auto-generated. Per-entity form-enhancements config for "Lagerartikel".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [{"row": ["bezeichnung", "artikelnummer"], "cols": "2fr 1fr"}, {"row": ["kategorie", "einheit"], "cols": "1fr 1fr"}, {"row": ["bestand", "mindestbestand"], "cols": "1fr 1fr"}, "lagerort", "beschreibung"],
  defaults: {
    'einheit': { kind: 'lookup', key: 'stueck', label: 'Stück' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
