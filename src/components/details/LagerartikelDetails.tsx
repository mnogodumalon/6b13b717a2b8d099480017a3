import type { Lagerartikel, Entnahmen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface LagerartikelDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Lagerartikel;
  /** 1:N „Entnahmen" (artikel): VOLLE Liste — der Block filtert auf diesen Record. */
  entnahmenList: Entnahmen[];
  /** Zeilen-Klick → overlay.push auf das Entnahmen-Detail (nie der Edit-Dialog). */
  onOpenEntnahmen: (record: Entnahmen) => void;
  /** Kontextuelles „+": öffnet den Entnahmen-Dialog mit diesem Record vorgesetzt. */
  onAddEntnahmen?: () => void;
}

export function LagerartikelDetails({
  record,
  entnahmenList,
  onOpenEntnahmen,
  onAddEntnahmen,
}: LagerartikelDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('lagerartikel', 'bezeichnung')} value={record.fields.bezeichnung} format="text" />
        <RecordField label={fieldLabel('lagerartikel', 'artikelnummer')} value={record.fields.artikelnummer} format="text" />
        <RecordField label={fieldLabel('lagerartikel', 'kategorie')} value={record.fields.kategorie} format="pill" />
        <RecordField label={fieldLabel('lagerartikel', 'beschreibung')} value={record.fields.beschreibung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('lagerartikel', 'lagerort')} value={record.fields.lagerort} format="text" />
        <RecordField label={fieldLabel('lagerartikel', 'bestand')} value={record.fields.bestand} format="text" />
        <RecordField label={fieldLabel('lagerartikel', 'mindestbestand')} value={record.fields.mindestbestand} format="text" />
        <RecordField label={fieldLabel('lagerartikel', 'einheit')} value={record.fields.einheit} format="pill" />
        <RecordField label={fieldLabel('lagerartikel', 'foto')} className="md:col-span-2">
          {record.fields.foto ? (
            <MediaThumbnail src={record.fields.foto as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
      </RecordSection>

      <SatelliteSection
        title={appLabel('entnahmen')}
        items={entnahmenList.filter(r => extractRecordId(r.fields.artikel) === record.record_id)}
        map={r => ({ name: displayNameOf('entnahmen', r.fields as Record<string, unknown>) || appLabel('entnahmen'), meta: displayPart(r.fields.zeitpunkt) })}
        onOpen={onOpenEntnahmen}
        onAdd={onAddEntnahmen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.LAGERARTIKEL} recordId={record.record_id} readOnly={!perms.canWrite('lagerartikel')} />
    </>
  );
}
