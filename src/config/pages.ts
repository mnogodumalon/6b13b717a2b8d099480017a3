/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "entnahme-erfassen": {
    "slug": "entnahme-erfassen",
    "shape": "entry",
    "frame": {
      "link": null
    },
    "sources": [
      {
        "role": "subject",
        "entity": "lagerartikel",
        "parentRef": null,
        "mode": "all",
        "conditions": [],
        "maxRecords": null,
        "title": "bezeichnung",
        "body": [
          "artikelnummer",
          "kategorie",
          "bestand",
          "einheit",
          "lagerort"
        ],
        "scopedByDoor": false
      },
      {
        "role": "entries",
        "entity": "entnahmen",
        "columns": [
          "menge",
          "zeitpunkt",
          "bemerkung"
        ],
        "by": "shown",
        "ref": "artikel"
      }
    ],
    "creates": [
      {
        "role": "main",
        "entity": "entnahmen",
        "fields": [
          {
            "key": "mitarbeiter",
            "required": true,
            "pick": {
              "entity": "mitarbeiter",
              "title": "nachname"
            }
          },
          {
            "key": "menge",
            "required": true
          },
          {
            "key": "bemerkung",
            "required": false
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": null,
        "shownRef": "artikel"
      }
    ],
    "selections": [
      {
        "kind": "one",
        "field": "artikel",
        "source": "lagerartikel"
      }
    ],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {
      "mitarbeiter": [
        "nachname"
      ],
      "lagerartikel": [
        "bestand"
      ],
      "entnahmen": [
        "artikel"
      ]
    },
    "choices": [
      {
        "id": "c-entnahme-bestand",
        "on": {
          "part": "main",
          "field": "artikel"
        },
        "source": {
          "kind": "shown"
        },
        "taken": null,
        "max": {
          "each": null,
          "stock": {
            "field": "bestand",
            "mode": "stock",
            "quantity": "menge",
            "waitlist": null
          },
          "perSend": null
        }
      }
    ]
  }
};
