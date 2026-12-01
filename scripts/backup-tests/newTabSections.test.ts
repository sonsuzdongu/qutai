// The new tab page's open or closed sections travel in backups (DATA-41): read back from a backup, and what a restore
// leaves on this phone in each mode.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBackup, PAYLOAD_VERSION, serializeBackup, type BackupPayload } from '../../src/backup/payload.ts';
import { newTabSectionsAfter } from '../../src/storage/newTabSections.ts';

const base = { app: 'qutai', payloadVersion: PAYLOAD_VERSION, createdAt: 1, appVersion: '0.1.48', schemaVersion: 1 } as const;
const roundTrip = (rest: object) => parseBackup(serializeBackup({ ...base, ...rest } as BackupPayload));

test('the sections are read back from a backup; anything else there is dropped', () => {
  assert.deepEqual(roundTrip({ newTab: { recentOpen: false, bookmarksOpen: true } }).newTab, { recentOpen: false, bookmarksOpen: true });
  assert.deepEqual(roundTrip({ newTab: { recentOpen: 'no', bookmarksOpen: false, other: 1 } }).newTab, { bookmarksOpen: false });
  assert.equal(roundTrip({ newTab: { recentOpen: 'no' } }).newTab, undefined);
  assert.equal(roundTrip({}).newTab, undefined, 'a backup made before them has none');
});

test('replace takes the backup\'s; merge only where this phone still has them open (the default)', () => {
  const backup = { recentOpen: false, bookmarksOpen: false };
  assert.deepEqual(newTabSectionsAfter({ recentOpen: true }, backup, 'replace'), backup);
  assert.deepEqual(newTabSectionsAfter({}, backup, 'merge'), backup);
  assert.deepEqual(newTabSectionsAfter({ recentOpen: true }, { recentOpen: false }, 'merge'), { recentOpen: false });
  // Closed here by the user: a merge leaves it closed.
  assert.deepEqual(newTabSectionsAfter({ recentOpen: false }, { recentOpen: true }, 'merge'), { recentOpen: false });
  assert.deepEqual(newTabSectionsAfter({ recentOpen: false }, { recentOpen: true }, 'replace'), { recentOpen: true });
  // No such part in the backup: nothing changes.
  assert.deepEqual(newTabSectionsAfter({ bookmarksOpen: false }, undefined, 'replace'), { bookmarksOpen: false });
});
