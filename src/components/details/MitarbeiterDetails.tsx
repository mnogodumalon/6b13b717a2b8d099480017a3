import type { Mitarbeiter, Entnahmen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface MitarbeiterDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Mitarbeiter;
  /** 1:N „Entnahmen" (mitarbeiter): VOLLE Liste — der Block filtert auf diesen Record. */
  entnahmenList: Entnahmen[];
  /** Zeilen-Klick → overlay.push auf das Entnahmen-Detail (nie der Edit-Dialog). */
  onOpenEntnahmen: (record: Entnahmen) => void;
  /** Kontextuelles „+": öffnet den Entnahmen-Dialog mit diesem Record vorgesetzt. */
  onAddEntnahmen?: () => void;
}

export function MitarbeiterDetails({
  record,
  entnahmenList,
  onOpenEntnahmen,
  onAddEntnahmen,
}: MitarbeiterDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('mitarbeiter', 'vorname')} value={record.fields.vorname} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'nachname')} value={record.fields.nachname} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'berufsgruppe')} value={record.fields.berufsgruppe} format="pill" />
        <RecordField label={fieldLabel('mitarbeiter', 'email')} value={record.fields.email} format="email" />
        <RecordField label={fieldLabel('mitarbeiter', 'telefon')} value={record.fields.telefon} format="text" />
        <RecordField label={fieldLabel('mitarbeiter', 'aktiv')} value={record.fields.aktiv} format="bool" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('entnahmen')}
        items={entnahmenList.filter(r => extractRecordId(r.fields.mitarbeiter) === record.record_id)}
        map={r => ({ name: displayNameOf('entnahmen', r.fields as Record<string, unknown>) || appLabel('entnahmen'), meta: displayPart(r.fields.zeitpunkt) })}
        onOpen={onOpenEntnahmen}
        onAdd={onAddEntnahmen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.MITARBEITER} recordId={record.record_id} readOnly={!perms.canWrite('mitarbeiter')} />
    </>
  );
}
