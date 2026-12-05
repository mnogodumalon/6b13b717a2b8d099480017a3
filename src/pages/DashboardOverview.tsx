import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import { IconAlertTriangle, IconPackage, IconPlus, IconQrcode, IconArrowsExchange, IconTool } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { Lagerartikel } from '@/types/app';
import { formatDate } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';
import { EntnahmeErfassenQr } from '@/components/widgets/JoinQr';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { mitarbeiter, lagerartikel, entnahmen } = data;
  const clock = useClock();

  // Bestand auffüllen belongs to its flow — the action opens it with the record picked.
  const refill = (r: Lagerartikel) => flowActionFor('lagerartikel', 'bestand', r.record_id);

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'lagerartikel') return undefined;
      const r = top.record as Lagerartikel;
      const low = (r.fields.bestand ?? 0) < (r.fields.mindestbestand ?? 0);
      const go = low ? refill(r) : null;
      return go ? { label: tx('Bestand auffüllen'), onClick: go } : undefined;
    },
  });
  const enrichedEntnahmen = crud.enriched.entnahmen;

  const todayKey = format(clock, 'yyyy-MM-dd');
  const weekKey = format(subDays(clock, 6), 'yyyy-MM-dd');

  const lowStock = useMemo(
    () => lagerartikel
      .filter(a => a.fields.mindestbestand != null && (a.fields.bestand ?? 0) < a.fields.mindestbestand)
      .sort((a, b) => (a.fields.bestand ?? 0) - (a.fields.mindestbestand ?? 0) - ((b.fields.bestand ?? 0) - (b.fields.mindestbestand ?? 0))),
    [lagerartikel],
  );
  const empty = useMemo(() => lowStock.filter(a => (a.fields.bestand ?? 0) <= 0), [lowStock]);

  const recent = useMemo(
    () => [...enrichedEntnahmen].sort((a, b) =>
      (b.fields.zeitpunkt ?? b.createdat).localeCompare(a.fields.zeitpunkt ?? a.createdat)),
    [enrichedEntnahmen],
  );
  const dayOf = (e: { fields: { zeitpunkt?: string }; createdat: string }) => (e.fields.zeitpunkt ?? e.createdat).slice(0, 10);
  const today = recent.filter(e => dayOf(e) === todayKey);
  const week = recent.filter(e => dayOf(e) >= weekKey);

  const aktiv = mitarbeiter.filter(m => m.fields.aktiv !== false);

  const chartRows = useMemo<ChartRow<Lagerartikel>[]>(
    () => lagerartikel.map(a => ({ id: `lagerartikel:${a.record_id}`, data: a })),
    [lagerartikel],
  );

  const unit = (a: Lagerartikel) => a.fields.einheit?.label ?? '';
  const artName = (a: Lagerartikel) => a.fields.bezeichnung ?? a.fields.artikelnummer ?? '—';

  // Context line — names things in every branch
  let context: string;
  if (empty.length > 0) {
    context = tx`${namen(empty.map(artName), 3)} ist leer — jetzt auffüllen.`;
  } else if (lowStock.length > 0) {
    context = tx`${namen(lowStock.map(artName), 3)} liegt unter dem Mindestbestand.`;
  } else if (recent.length > 0) {
    const last = recent[0];
    context = tx`Alle Bestände im grünen Bereich — zuletzt hat ${last.mitarbeiterName} ${last.artikelName} entnommen.`;
  } else {
    context = tx`Noch keine Entnahmen — der QR-Code im Lager startet die erste.`;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight truncate">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="#/intents/bestand-auffuellen"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            <IconPackage size={16} className="shrink-0" />
            {tx('Bestand auffüllen')}
          </a>
          {crud.lagerartikel.canWrite && (
            <Button onClick={() => crud.lagerartikel.openCreate({})}>
              <IconPlus size={16} className="shrink-0" />
              {tx('Neuer Artikel')}
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="split"
        hero={empty.length > 0 && (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={{
              label: tx('Bestand auffüllen'),
              onClick: () => {
                const go = refill(empty[0]);
                if (go) go(); else crud.lagerartikel.openEdit(empty[0]);
              },
            }}
          >
            <b>{namen(empty.map(artName), 3)}</b> {tx('ist ausverkauft — Entnahmen sind nicht mehr möglich.')}
          </HeroBanner>
        )}
        kpis={(
          <StatStrip>
            <StatStripItem
              title={tx('Entnahmen heute')}
              value={today.length}
              icon={<IconArrowsExchange size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={tx('Entnahmen (7 Tage)')}
              value={week.length}
              icon={<IconTool size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={tx('Aktive Mitarbeiter')}
              value={`${aktiv.length} / ${mitarbeiter.length}`}
            />
          </StatStrip>
        )}
        primary={(
          <ChartWidget<Lagerartikel>
            title={tx('Bestand je Kategorie')}
            rows={chartRows}
            dimension={{ kind: 'category', accessor: r => r.data.fields.kategorie, label: tx('Kategorie') }}
            measure={{ aggregate: 'sum', label: tx('Bestand'), value: r => r.data.fields.bestand ?? null, format: 'number' }}
            interaction={{
              mode: 'drill',
              onSegmentClick: seg => {
                const first = lagerartikel.find(a => `lagerartikel:${a.record_id}` === seg.rowIds[0]);
                if (first) crud.lagerartikel.openDetail(first);
              },
            }}
          />
        )}
        aside={(
          <>
            <WorkList
              title={tx('Unter Mindestbestand')}
              icon={<IconAlertTriangle size={16} />}
              items={lowStock.map(a => {
                const go = refill(a);
                return {
                  id: a.record_id,
                  title: artName(a),
                  secondLine: (
                    <>
                      <span className="font-medium text-amber-600">
                        {a.fields.bestand ?? 0} {unit(a)}
                      </span>
                      <span className="text-muted-foreground"> {tx('von mind.')} {a.fields.mindestbestand} · {a.fields.lagerort ?? '—'}</span>
                    </>
                  ),
                  action: go ? { label: tx('Auffüllen'), onClick: go } : undefined,
                };
              })}
              onItemClick={id => {
                const r = lagerartikel.find(x => x.record_id === id);
                if (r) crud.lagerartikel.openDetail(r);
              }}
              empty={{ text: tx('Alle Artikel liegen über dem Mindestbestand.') }}
            />
            <WorkList
              title={tx('Letzte Entnahmen')}
              icon={<IconArrowsExchange size={16} />}
              items={recent.map(e => ({
                id: e.record_id,
                title: e.artikelName || '—',
                secondLine: (
                  <>
                    <span className="font-medium text-foreground">{e.fields.menge ?? 0}×</span>
                    <span className="text-muted-foreground"> {e.mitarbeiterName || '—'} · {formatDate(e.fields.zeitpunkt ?? e.createdat)}</span>
                  </>
                ),
              }))}
              onItemClick={id => {
                const r = entnahmen.find(x => x.record_id === id);
                if (r) crud.entnahmen.openDetail(r);
              }}
              empty={{ text: tx('Noch keine Entnahmen — scanne den QR-Code im Lager.') }}
            />
            <div className="overflow-hidden rounded-[27px] bg-card p-5 shadow-lg">
              <div className="mb-3 flex items-center gap-2">
                <IconQrcode size={16} className="shrink-0 text-muted-foreground" />
                <h3 className="truncate text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {tx('QR-Code für die Entnahme')}
                </h3>
              </div>
              <p className="mb-3 text-sm text-muted-foreground">
                {tx('Ausdrucken und im Lager aufhängen — scannen, Menge eingeben, speichern.')}
              </p>
              <EntnahmeErfassenQr size={200} />
            </div>
          </>
        )}
      />
      {crud.surfaces}
    </div>
  );
}
