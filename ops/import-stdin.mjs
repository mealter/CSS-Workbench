// Runs migration/import.mjs logic with the snapshot read from stdin, so the
// decrypted snapshot never touches disk. Prints only counts/checksums.
import pg from 'pg';
import {importSnapshot} from '../migration/import.mjs';
import {connectionOptions} from '../server/postgres.mjs';

const mode = process.argv[2];
if (!['verify', 'activate'].includes(mode)) { console.error('Use verify or activate'); process.exit(2); }
let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const snapshot = JSON.parse(raw.replace(/^﻿/, ''));
raw = '';
let c;
try {
  c = new pg.Client(connectionOptions(process.env.WORKBENCH_MIGRATION_URL));
  await c.connect();
  const report = await importSnapshot(c, snapshot, {
    marker: process.env.WORKBENCH_TARGET_MARKER,
    source: process.env.WORKBENCH_SOURCE_ID,
    verifyOnly: true,
    activate: mode === 'activate',
  });
  const {rows: [inst]} = await c.query('SELECT ready FROM workbench.installation WHERE singleton');
  const tables = Object.fromEntries(Object.entries(report.tables).map(([k, v]) => [k, {
    src: v.sourceCount, dst: v.destinationCount, checksumMatch: v.sourceChecksum === v.destinationChecksum,
  }]));
  console.log(JSON.stringify({mode, ok: true, ready: inst.ready, tables}, null, 2));
} catch (e) {
  const safe = /^(Destination |Missing or mismatched |Snapshot not installed|Another migration)/.test(e.message);
  console.error(safe ? e.message : 'Import stopped (' + (e.code || e.name) + ')');
  process.exitCode = 1;
} finally { await c?.end(); }
