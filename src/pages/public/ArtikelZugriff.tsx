import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PublicShell } from '@/components/PublicShell';
import {
  loadPublicPagesConfig,
  type PublicPagesConfig,
  type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import {
  fieldLookup,
  fieldNumber,
  fieldText,
  type JourneyRecord,
} from '@/lib/journey';
import { tx } from '@/i18n';

const SLUG = 'artikel-zugriff';

function formatNumber(n: number): string {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 }).format(n);
}

export default function ArtikelZugriff() {
  const [params] = useSearchParams();
  const artikelId = params.get('artikelId');

  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<JourneyRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadPublicPagesConfig(SLUG).then(c => {
      setCfg(c);
      setPage(c?.pages[SLUG] ?? null);
      setLoading(false);
    });
  }, []);

  const port = useMemo(() => (cfg && page ? createPublicPort(cfg, page) : null), [cfg, page]);

  useEffect(() => {
    if (!port || !artikelId) return;
    let alive = true;
    port
      .list('lagerartikel', { limit: 500 })
      .then(r => { if (alive) setRecords(r); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [port, artikelId]);

  if (loading || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }

  const notFound = (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <span className="text-4xl" aria-hidden>📦</span>
      <p className="text-lg font-semibold">{tx('Artikel nicht gefunden')}</p>
      <p className="text-sm text-muted-foreground">
        {tx('Dieser Link passt zu keinem Artikel. Bitte nutze den Link oder QR-Code, den du erhalten hast.')}
      </p>
    </div>
  );

  if (!artikelId) {
    return <PublicShell title={page.title}>{notFound}</PublicShell>;
  }

  if (failed) {
    return (
      <PublicShell title={page.title}>
        <p className="py-8 text-center text-sm text-muted-foreground">
          {tx('Der Artikel konnte gerade nicht geladen werden. Bitte versuche es später noch einmal.')}
        </p>
      </PublicShell>
    );
  }

  if (!records) {
    return <PublicShell loading />;
  }

  const rec = records.find(r => r.id === artikelId);
  if (!rec) {
    return <PublicShell title={page.title}>{notFound}</PublicShell>;
  }

  const foto = fieldText(rec, 'foto');
  const bestand = fieldNumber(rec, 'bestand');
  const mindest = fieldNumber(rec, 'mindestbestand');
  const einheit = fieldLookup(rec, 'einheit')?.label ?? '';
  const kategorie = fieldLookup(rec, 'kategorie')?.label ?? '';
  const nummer = fieldText(rec, 'artikelnummer');
  const beschreibung = fieldText(rec, 'beschreibung');
  const lagerort = fieldText(rec, 'lagerort');
  const low = bestand !== null && mindest !== null && bestand <= mindest;

  const rows: Array<{ key: string; label: string; value: string }> = [];
  if (kategorie) rows.push({ key: 'kategorie', label: tx('Kategorie'), value: kategorie });
  if (nummer) rows.push({ key: 'nummer', label: tx('Artikelnummer'), value: nummer });
  if (lagerort) rows.push({ key: 'lagerort', label: tx('Lagerort'), value: lagerort });
  if (mindest !== null) {
    rows.push({ key: 'mindest', label: tx('Mindestbestand'), value: `${formatNumber(mindest)} ${einheit}`.trim() });
  }

  return (
    <PublicShell title={fieldText(rec, 'bezeichnung')}>
      <div className="space-y-5">
        {foto && (
          <img
            src={foto}
            alt={fieldText(rec, 'bezeichnung')}
            className="w-full max-h-72 rounded-xl object-cover"
          />
        )}

        <div className="rounded-xl border bg-muted/40 p-4">
          <p className="text-sm text-muted-foreground">{tx('Aktueller Bestand')}</p>
          <p className="text-3xl font-bold">
            {bestand !== null ? `${formatNumber(bestand)} ${einheit}`.trim() : '—'}
          </p>
        </div>

        {low && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-destructive"
          >
            <span aria-hidden>⚠️</span>
            <p className="text-sm font-medium">
              {tx('Niedriger Bestand: Der Mindestbestand ist erreicht oder unterschritten.')}
            </p>
          </div>
        )}

        {rows.length > 0 && (
          <dl className="divide-y rounded-xl border">
            {rows.map(r => (
              <div key={r.key} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
                <dt className="text-sm text-muted-foreground">{r.label}</dt>
                <dd className="text-sm font-medium sm:text-right">{r.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {beschreibung && (
          <div>
            <h2 className="mb-1 text-sm text-muted-foreground">{tx('Beschreibung')}</h2>
            <p className="whitespace-pre-line text-sm">{beschreibung}</p>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
