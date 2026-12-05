/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'mitarbeiter'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.mitarbeiter.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.mitarbeiter.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.mitarbeiter.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.mitarbeiter              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   mitarbeiter: vorname, nachname, berufsgruppe, email, telefon, aktiv  ·  ← entnahmen (list + contextual +)
 *   lagerartikel: bezeichnung, artikelnummer, kategorie, beschreibung, lagerort, bestand, mindestbestand, einheit, …  ·  ← entnahmen (list + contextual +)
 *   entnahmen: artikel, mitarbeiter, menge, zeitpunkt, bemerkung  ·  → lagerartikel · → mitarbeiter
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Mitarbeiter, Lagerartikel, Entnahmen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichEntnahmen } from '@/lib/enrich';
import type { EnrichedEntnahmen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { MitarbeiterDialog, type MitarbeiterDialogDefaults } from '@/components/dialogs/MitarbeiterDialog';
import { MitarbeiterDetails } from '@/components/details/MitarbeiterDetails';
import { LagerartikelDialog, type LagerartikelDialogDefaults } from '@/components/dialogs/LagerartikelDialog';
import { LagerartikelDetails } from '@/components/details/LagerartikelDetails';
import { EntnahmenDialog, type EntnahmenDialogDefaults } from '@/components/dialogs/EntnahmenDialog';
import { EntnahmenDetails } from '@/components/details/EntnahmenDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'mitarbeiter'; record: Mitarbeiter }
  | { type: 'lagerartikel'; record: Lagerartikel }
  | { type: 'entnahmen'; record: EnrichedEntnahmen };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  mitarbeiter: EntityCrudApi<Mitarbeiter, MitarbeiterDialogDefaults>;
  lagerartikel: EntityCrudApi<Lagerartikel, LagerartikelDialogDefaults>;
  entnahmen: EntityCrudApi<Entnahmen, EntnahmenDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { mitarbeiter: Mitarbeiter[]; lagerartikel: Lagerartikel[]; entnahmen: EnrichedEntnahmen[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [mitarbeiterDialog, setMitarbeiterDialog] = useState<{ defaults?: MitarbeiterDialogDefaults; editing?: Mitarbeiter } | null>(null);
  const [lagerartikelDialog, setLagerartikelDialog] = useState<{ defaults?: LagerartikelDialogDefaults; editing?: Lagerartikel } | null>(null);
  const [entnahmenDialog, setEntnahmenDialog] = useState<{ defaults?: EntnahmenDialogDefaults; editing?: Entnahmen } | null>(null);
  const enrichedEntnahmen = useMemo(() => enrichEntnahmen(data.entnahmen, { lagerartikelMap: data.lagerartikelMap, mitarbeiterMap: data.mitarbeiterMap }), [data.entnahmen, data.lagerartikelMap, data.mitarbeiterMap]);

  function detailMitarbeiter(record: Mitarbeiter, push = false) {
    const item: OverlayItem = { type: 'mitarbeiter', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitMitarbeiter(fields: Mitarbeiter['fields']) {
    const editing = mitarbeiterDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setMitarbeiter(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateMitarbeiterEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('mitarbeiter')} — ${t('crud_updated')}`, async () => {
        data.setMitarbeiter(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateMitarbeiterEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('mitarbeiter', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createMitarbeiterEntry(fields);
      undoToast(`${appLabel('mitarbeiter')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('mitarbeiter', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailLagerartikel(record: Lagerartikel, push = false) {
    const item: OverlayItem = { type: 'lagerartikel', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitLagerartikel(fields: Lagerartikel['fields']) {
    const editing = lagerartikelDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setLagerartikel(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateLagerartikelEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('lagerartikel')} — ${t('crud_updated')}`, async () => {
        data.setLagerartikel(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateLagerartikelEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('lagerartikel', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createLagerartikelEntry(fields);
      undoToast(`${appLabel('lagerartikel')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('lagerartikel', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailEntnahmen(record: Entnahmen, push = false) {
    const rec = enrichedEntnahmen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'entnahmen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitEntnahmen(fields: Entnahmen['fields']) {
    const editing = entnahmenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setEntnahmen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateEntnahmenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('entnahmen')} — ${t('crud_updated')}`, async () => {
        data.setEntnahmen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateEntnahmenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('entnahmen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createEntnahmenEntry(fields);
      undoToast(`${appLabel('entnahmen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('entnahmen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <MitarbeiterDialog
        open={mitarbeiterDialog !== null}
        onClose={() => setMitarbeiterDialog(null)}
        onSubmit={submitMitarbeiter}
        defaultValues={mitarbeiterDialog?.defaults}
        recordId={mitarbeiterDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Mitarbeiter']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Mitarbeiter']}
      />
      <LagerartikelDialog
        open={lagerartikelDialog !== null}
        onClose={() => setLagerartikelDialog(null)}
        onSubmit={submitLagerartikel}
        defaultValues={lagerartikelDialog?.defaults}
        recordId={lagerartikelDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Lagerartikel']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Lagerartikel']}
      />
      <EntnahmenDialog
        open={entnahmenDialog !== null}
        onClose={() => setEntnahmenDialog(null)}
        onSubmit={submitEntnahmen}
        defaultValues={entnahmenDialog?.defaults}
        recordId={entnahmenDialog?.editing?.record_id}
        lagerartikelList={data.lagerartikel}
        mitarbeiterList={data.mitarbeiter}
        enablePhotoScan={AI_PHOTO_SCAN['Entnahmen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Entnahmen']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'mitarbeiter') {
            return (
              <>
                <RecordHeader title={displayNameOf('mitarbeiter', top.record.fields as Record<string, unknown>) || appLabel('mitarbeiter')} subtitle={undefined} />
                <MitarbeiterDetails
                  record={top.record}
                  entnahmenList={data.entnahmen}
                  onOpenEntnahmen={(r) => detailEntnahmen(r, true)}
                  onAddEntnahmen={perms.canWrite('entnahmen') ? () => setEntnahmenDialog({ defaults: { mitarbeiter: createRecordUrl(APP_IDS.MITARBEITER, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'lagerartikel') {
            return (
              <>
                <RecordHeader title={displayNameOf('lagerartikel', top.record.fields as Record<string, unknown>) || appLabel('lagerartikel')} subtitle={undefined} />
                <LagerartikelDetails
                  record={top.record}
                  entnahmenList={data.entnahmen}
                  onOpenEntnahmen={(r) => detailEntnahmen(r, true)}
                  onAddEntnahmen={perms.canWrite('entnahmen') ? () => setEntnahmenDialog({ defaults: { artikel: createRecordUrl(APP_IDS.LAGERARTIKEL, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'entnahmen') {
            return (
              <>
                <RecordHeader title={displayNameOf('entnahmen', top.record.fields as Record<string, unknown>) || appLabel('entnahmen')} subtitle={top.record.fields.zeitpunkt ? formatDate(top.record.fields.zeitpunkt) : undefined} />
                <EntnahmenDetails
                  record={top.record}
                  lagerartikelList={data.lagerartikel}
                  onOpenLagerartikel={(r) => detailLagerartikel(r, true)}
                  mitarbeiterList={data.mitarbeiter}
                  onOpenMitarbeiter={(r) => detailMitarbeiter(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'mitarbeiter') return perms.canWrite('mitarbeiter');
          if (top.type === 'lagerartikel') return perms.canWrite('lagerartikel');
          if (top.type === 'entnahmen') return perms.canWrite('entnahmen');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'mitarbeiter') setMitarbeiterDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'lagerartikel') setLagerartikelDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'entnahmen') setEntnahmenDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    mitarbeiter: {
      openCreate: (defaults?: MitarbeiterDialogDefaults) => (perms.canWrite('mitarbeiter') ? setMitarbeiterDialog({ defaults }) : refuse()),
      openEdit: (record: Mitarbeiter) => (perms.canWrite('mitarbeiter') ? setMitarbeiterDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Mitarbeiter) => detailMitarbeiter(record, false),
      canWrite: perms.canWrite('mitarbeiter'),
    },
    lagerartikel: {
      openCreate: (defaults?: LagerartikelDialogDefaults) => (perms.canWrite('lagerartikel') ? setLagerartikelDialog({ defaults }) : refuse()),
      openEdit: (record: Lagerartikel) => (perms.canWrite('lagerartikel') ? setLagerartikelDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Lagerartikel) => detailLagerartikel(record, false),
      canWrite: perms.canWrite('lagerartikel'),
    },
    entnahmen: {
      openCreate: (defaults?: EntnahmenDialogDefaults) => (perms.canWrite('entnahmen') ? setEntnahmenDialog({ defaults }) : refuse()),
      openEdit: (record: Entnahmen) => (perms.canWrite('entnahmen') ? setEntnahmenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Entnahmen) => detailEntnahmen(record, false),
      canWrite: perms.canWrite('entnahmen'),
    },
    enriched: { mitarbeiter: data.mitarbeiter, lagerartikel: data.lagerartikel, entnahmen: enrichedEntnahmen },
  };
}
