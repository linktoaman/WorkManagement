import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function readFoundationSeed(fac: 'FAC-001' | 'FAC-002') {
  const seed = JSON.parse(readFileSync(resolve(__dirname, '../fixtures/feat-000-foundation.seed.json'), 'utf8'));
  const records = seed.scenarios[fac];

  function pick(group: 'browsers' | 'healthResponses' | 'databaseMarkers' | 'operationalOutcomes', id: string) {
    if (!records[group].includes(id) || !Object.hasOwn(seed[group], id)) {
      throw new Error(`Seed record ${group}/${id} is not assigned to ${fac}`);
    }
    return seed[group][id];
  }

  return { ...records, pick, synthetic: seed.synthetic };
}
