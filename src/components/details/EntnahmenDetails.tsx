import type { Entnahmen, Lagerartikel, Mitarbeiter } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface EntnahmenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Entnahmen;
  /** N:1-Ziel „Lagerartikel": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  lagerartikelList: Lagerartikel[];
  /** Klick auf die Lagerartikel-Relation → overlay.push auf dessen Detail. */
  onOpenLagerartikel?: (record: Lagerartikel) => void;
  /** N:1-Ziel „Mitarbeiter": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  mitarbeiterList: Mitarbeiter[];
  /** Klick auf die Mitarbeiter-Relation → overlay.push auf dessen Detail. */
  onOpenMitarbeiter?: (record: Mitarbeiter) => void;
}

export function EntnahmenDetails({
  record,
  lagerartikelList,
  onOpenLagerartikel,
  mitarbeiterList,
  onOpenMitarbeiter,
}: EntnahmenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const artikelTarget = lagerartikelList.find(r => r.record_id === extractRecordId(record.fields.artikel));
  const mitarbeiterTarget = mitarbeiterList.find(r => r.record_id === extractRecordId(record.fields.mitarbeiter));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('entnahmen', 'menge')} value={record.fields.menge} format="text" />
        <RecordField label={fieldLabel('entnahmen', 'zeitpunkt')} value={record.fields.zeitpunkt} format="datetime" />
        <RecordField label={fieldLabel('entnahmen', 'bemerkung')} value={record.fields.bemerkung} format="longtext" className="md:col-span-2" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('entnahmen', 'artikel')}
          name={artikelTarget ? (displayNameOf('lagerartikel', artikelTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[artikelTarget?.fields.artikelnummer, artikelTarget?.fields.lagerort].filter(Boolean).join(' · ') || undefined}
          onClick={artikelTarget && onOpenLagerartikel ? () => onOpenLagerartikel!(artikelTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('entnahmen', 'mitarbeiter')}
          name={mitarbeiterTarget ? (displayNameOf('mitarbeiter', mitarbeiterTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[mitarbeiterTarget?.fields.email, mitarbeiterTarget?.fields.telefon].filter(Boolean).join(' · ') || undefined}
          onClick={mitarbeiterTarget && onOpenMitarbeiter ? () => onOpenMitarbeiter!(mitarbeiterTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.ENTNAHMEN} recordId={record.record_id} readOnly={!perms.canWrite('entnahmen')} />
    </>
  );
}
