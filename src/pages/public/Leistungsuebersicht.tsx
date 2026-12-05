import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicShell } from '@/components/PublicShell';
import { tx } from '@/i18n';
import {
  loadPublicPagesConfig, PageUnavailableError,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import { fieldLookup, fieldText, type JourneyRecord } from '@/lib/journey';

const SLUG = 'leistungen-uebersicht';
const PREVIEW_COUNT = 4;

const BERUFSGRUPPEN = ['elektriker', 'schlosser', 'mechatroniker'] as const;
const KATEGORIEN = ['werkzeug', 'ersatzteil', 'material'] as const;

function berufLabel(key: string): string {
  if (key === 'elektriker') return tx('Elektriker');
  if (key === 'schlosser') return tx('Schlosser');
  return tx('Mechatroniker');
}

function kategorieLabel(key: string): string {
  if (key === 'werkzeug') return tx('Werkzeug');
  if (key === 'ersatzteil') return tx('Ersatzteile');
  return tx('Material');
}

export default function Leistungsuebersicht() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [team, setTeam] = useState<JourneyRecord[]>([]);
  const [artikel, setArtikel] = useState<JourneyRecord[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [dataError, setDataError] = useState(false);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
        setLoading(false);
      })
      .catch(e => {
        if (e instanceof PageUnavailableError) setUnavailable(true);
        setLoading(false);
      });
  }, []);

  const port = useMemo(() => (cfg && page ? createPublicPort(cfg, page) : null), [cfg, page]);

  useEffect(() => {
    if (!port) return;
    let alive = true;
    Promise.all([port.list('mitarbeiter'), port.list('lagerartikel')])
      .then(([m, a]) => {
        if (!alive) return;
        setTeam(m);
        setArtikel(a);
        setDataLoaded(true);
      })
      .catch(() => {
        if (alive) setDataError(true);
      });
    return () => { alive = false; };
  }, [port]);

  const teamCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of team) {
      const k = fieldLookup(r, 'berufsgruppe')?.key;
      if (k) counts[k] = (counts[k] ?? 0) + 1;
    }
    return counts;
  }, [team]);

  const groups = useMemo(() => {
    const g: Record<string, JourneyRecord[]> = {};
    for (const r of artikel) {
      const k = fieldLookup(r, 'kategorie')?.key;
      if (k) (g[k] ??= []).push(r);
    }
    return g;
  }, [artikel]);

  if (loading || !cfg || !page || unavailable) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }

  return (
    <PublicShell title={page.title} fullBleed>
      <div className="bg-primary/5 border-b">
        <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            {tx('Liste auf, was du kannst!')}
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            {tx('Hier siehst du auf einen Blick, wer in unserem Team arbeitet und was wir im Lager für dich bereithalten.')}
          </p>
        </div>
      </div>

      {dataError && (
        <div className="max-w-5xl mx-auto px-4 pt-8">
          <p className="rounded-lg border p-4 text-sm">
            {tx('Die Daten konnten gerade nicht geladen werden. Bitte versuche es später noch einmal.')}
          </p>
        </div>
      )}

      <section className="max-w-5xl mx-auto px-4 py-10">
        <h2 className="text-2xl font-semibold mb-4">{tx('Unser Team')}</h2>
        {!dataLoaded && !dataError ? (
          <p className="text-muted-foreground">{tx('Lädt …')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {BERUFSGRUPPEN.map(k => {
              const n = teamCounts[k] ?? 0;
              return (
                <div key={k} className="rounded-2xl border bg-card p-5">
                  <div className="text-4xl font-bold">{n}</div>
                  <div className="mt-1 font-medium">{berufLabel(k)}</div>
                  {n === 0 && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {tx('Aktuell ist hier niemand eingetragen.')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="max-w-5xl mx-auto px-4 py-10">
        <h2 className="text-2xl font-semibold mb-4">{tx('Was wir im Lager führen')}</h2>
        {!dataLoaded && !dataError ? (
          <p className="text-muted-foreground">{tx('Lädt …')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {KATEGORIEN.map(k => {
              const items = groups[k] ?? [];
              const shown = items.slice(0, PREVIEW_COUNT);
              const rest = items.length - shown.length;
              return (
                <div key={k} className="rounded-2xl border bg-card p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-lg">{kategorieLabel(k)}</h3>
                    <span className="text-sm text-muted-foreground">
                      {tx`${items.length} Artikel`}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">
                      {tx('In dieser Kategorie liegt aktuell nichts im Lager.')}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {shown.map(r => {
                        const foto = fieldText(r, 'foto');
                        return (
                          <li key={r.id} className="flex items-center gap-3">
                            {foto && (
                              <img
                                src={foto}
                                alt=""
                                className="h-10 w-10 rounded-md object-cover shrink-0"
                              />
                            )}
                            <span>{fieldText(r, 'bezeichnung')}</span>
                          </li>
                        );
                      })}
                      {rest > 0 && (
                        <li className="text-sm text-muted-foreground">{tx`und ${rest} weitere`}</li>
                      )}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="max-w-5xl mx-auto px-4 py-10 pb-16">
        <h2 className="text-2xl font-semibold mb-4">{tx('Was du hier tun kannst')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            to="/public/artikel-zugriff"
            className="block min-h-11 rounded-2xl border bg-card p-5 hover:border-primary transition-colors"
          >
            <div className="font-semibold text-lg">{tx('Lagerartikel ansehen')}</div>
            <p className="mt-1 text-sm text-muted-foreground">
              {tx('Stöbere durch alle Artikel in unserem Lager.')}
            </p>
          </Link>
          <Link
            to="/public/entnahme-erfassen"
            className="block min-h-11 rounded-2xl border bg-card p-5 hover:border-primary transition-colors"
          >
            <div className="font-semibold text-lg">{tx('Entnahme erfassen')}</div>
            <p className="mt-1 text-sm text-muted-foreground">
              {tx('Trage ein, was du aus dem Lager genommen hast.')}
            </p>
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
