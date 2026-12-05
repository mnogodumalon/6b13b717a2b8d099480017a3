// Generated from the plan — the page „entnahme-erfassen“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { useEntnahmeErfassenPage } from '@/lib/journey/pages/EntnahmeErfassen';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function EntnahmeErfassen() {
  return <DesignedPage slug="entnahme-erfassen" blocks={PAGE_BLOCKS['entnahme-erfassen']} page={useEntnahmeErfassenPage()} draw={DRAW} />;
}
