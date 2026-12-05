/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <EntnahmeErfassenQr size="34vh" />   → #/public/entnahme-erfassen (one link for everybody)
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „entnahme-erfassen“ — one link for everybody — Mitarbeiter scannen im Lager den QR-Code, wählen den Artikel und ihren Namen, geben die Menge ein und speichern. Der Zeitpunkt wird vom System gesetzt, der Best */
export function EntnahmeErfassenQr(qr: QrProps) {
  return <PublicPageQr entity="" recordId={null} page="entnahme-erfassen" {...qr} />;
}
export function useEntnahmeErfassenLink() {
  return usePublicPageLink('', null, 'entnahme-erfassen');
}
