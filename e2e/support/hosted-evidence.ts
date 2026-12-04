import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from '@playwright/test';

export function readHostedEvidence<Observation>(drill: string): Observation {
  const path = resolve(__dirname, '../.tmp/hosted', `${drill}.json`);
  let json: string;
  try {
    json = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      test.skip(true, `Requires an approved hosted drill and sanitized observations: .tmp/hosted/${drill}.json`);
    }
    throw error;
  }
  return JSON.parse(json) as Observation;
}
