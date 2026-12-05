/**
 * Bestand auffüllen — 4-Schritt-Wizard.
 * Steps: 1) Artikel wählen → 2) Neuen Bestand eintragen → 3) Mindestbestand & Lagerort anpassen → 4) Prüfen & speichern.
 * Reads: lagerartikel. Writes: lagerartikel (update: bestand, mindestbestand, lagerort).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IconAlertTriangle, IconPackage } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldLookup } from '@/lib/journey';
import { useBestandAuffuellenFlow } from '@/lib/journey/flows/BestandAuffuellen';
import { tx } from '@/i18n';

export default function BestandAuffuellenPage() {
  const [step, setStep] = useState(1);
  const flow = useBestandAuffuellenFlow({
    steps: { lagerartikel: 1, bestand: 2, mindestbestand: 3, lagerort: 3 },
    items: {
      lagerartikel: r => {
        const bestand = fieldNumber(r, 'bestand');
        const minimum = fieldNumber(r, 'mindestbestand');
        const einheit = fieldLookup(r, 'einheit')?.label ?? '';
        const unter = bestand != null && minimum != null && bestand < minimum;
        const nr = fieldText(r, 'artikelnummer');
        const ort = fieldText(r, 'lagerort');
        return {
          id: r.id,
          title: fieldText(r, 'bezeichnung'),
          subtitle: [nr, ort].filter(Boolean).join(' · ') || undefined,
          status: unter ? { key: 'offen', label: tx('Unter Mindestbestand') } : undefined,
          stats: [
            { label: tx('Bestand'), value: `${bestand ?? '—'} ${einheit}`.trim() },
            { label: tx('Mindestbestand'), value: minimum ?? '—' },
          ],
        };
      },
    },
  });

  const record = flow.targets?.lagerartikel?.record;
  const einheit = record ? fieldLookup(record, 'einheit')?.label ?? '' : '';
  const alt = record ? fieldNumber(record, 'bestand') : null;
  const minimum = record ? fieldNumber(record, 'mindestbestand') : null;
  const rawNeu = flow.forms.lagerartikel.get('bestand');
  const neu = rawNeu === '' || rawNeu == null ? null : Number(rawNeu);
  const rawMin = flow.forms.lagerartikel.get('mindestbestand');
  const neuMin = rawMin === '' || rawMin == null ? minimum : Number(rawMin);
  const unterMinimum = neu != null && !Number.isNaN(neu) && neuMin != null && !Number.isNaN(neuMin) && neu < neuMin;

  return (
    <IntentWizardShell
      title={tx('Bestand auffüllen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Trage den neuen Bestand eines Lagerartikels ein.'),
        needs: [tx('Artikel, der knapp ist oder neu geliefert wurde'), tx('Gezählter Bestand')],
      }}
    >
      <WizardStep label={tx('Artikel')} description={tx('Welchen Artikel willst du auffüllen? Artikel unter Mindestbestand sind markiert.')}>
        <EntitySelectStep
          {...flow.picks.lagerartikel.select}
          {...flow.pick('lagerartikel')}
          avatar="none"
          searchPlaceholder={tx('Bezeichnung oder Artikelnummer …')}
        />
      </WizardStep>

      <WizardStep label={tx('Bestand')} description={tx('Wie viel liegt jetzt im Lager?')} needs={['lagerartikel']}>
        <div className="space-y-4">
          {record && (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted p-3">
              <IconPackage size={20} className="shrink-0 text-muted-foreground" />
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium text-foreground">{fieldText(record, 'bezeichnung')}</p>
                <p className="text-muted-foreground">
                  {tx`Bisher: ${alt ?? '—'} ${einheit}`}
                  {minimum != null ? ` · ${tx`Mindestbestand: ${minimum}`}` : ''}
                </p>
              </div>
            </div>
          )}
          <Bound form={flow.forms.lagerartikel} name="bestand" hint={einheit ? tx`Neuer aktueller Bestand in ${einheit}` : undefined} />
          {unterMinimum && (
            <p className="flex items-center gap-2 text-xs text-destructive">
              <IconAlertTriangle size={14} className="shrink-0" />
              {tx`Der neue Bestand liegt weiterhin unter dem Mindestbestand (${neuMin}).`}
            </p>
          )}
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Mindestbestand & Lagerort')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Anpassen')} description={tx('Optional: Mindestbestand und Lagerort aktualisieren.')} needs={['lagerartikel']}>
        <div className="space-y-4">
          <Bound form={flow.forms.lagerartikel} name="mindestbestand" />
          <Bound form={flow.forms.lagerartikel} name="lagerort" />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => flow.validateStep(3)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Der Artikel wird mit dem neuen Bestand aktualisiert.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          title={tx('Bestand aktualisiert')}
          next={[{ label: tx('Zum Dashboard'), href: '#/' }]}
        />
      )}
    </IntentWizardShell>
  );
}
