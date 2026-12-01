// The server backup's choices travel in backups (BACK-24), and the password that opened a restored backup from the
// account's own copies is kept when none is (BACK-25): src/backup/server/logic.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBackup, PAYLOAD_VERSION, serializeBackup, type BackupPayload } from '../../src/backup/payload.ts';
import {
  DEFAULT_PREFS,
  keepRestorePassword,
  MIN_BACKUP_PASSWORD,
  prefsAfterRestore,
  type ServerBackupPrefs,
} from '../../src/backup/server/logic.ts';

const base = { app: 'qutai', payloadVersion: PAYLOAD_VERSION, createdAt: 1, appVersion: '0.1.48', schemaVersion: 1 } as const;
const roundTrip = (rest: object) => parseBackup(serializeBackup({ ...base, ...rest } as BackupPayload));
const daily: ServerBackupPrefs = { ...DEFAULT_PREFS, auto: true, network: 'any', chats: true };

test('the choices are read back from a backup, cleaned; a backup made before them has none', () => {
  assert.deepEqual(roundTrip({ serverBackup: daily }).serverBackup, daily);
  assert.deepEqual(roundTrip({ serverBackup: { auto: true, network: 'satellite', tabs: 'yes' } }).serverBackup, {
    ...DEFAULT_PREFS,
    auto: true,
  });
  assert.equal(roundTrip({}).serverBackup, undefined);
  assert.equal(roundTrip({ serverBackup: 'on' }).serverBackup, undefined);
});

test('replace takes the backup\'s choices; merge only while this phone has chosen nothing', () => {
  assert.deepEqual(prefsAfterRestore(DEFAULT_PREFS, daily, 'merge'), daily);
  assert.deepEqual(prefsAfterRestore(DEFAULT_PREFS, daily, 'replace'), daily);
  const chosenHere: ServerBackupPrefs = { ...DEFAULT_PREFS, tabs: false };
  assert.deepEqual(prefsAfterRestore(chosenHere, daily, 'merge'), chosenHere);
  assert.deepEqual(prefsAfterRestore(chosenHere, daily, 'replace'), daily);
  assert.deepEqual(prefsAfterRestore(chosenHere, undefined, 'replace'), chosenHere);
});

test('the opening password is kept only for the account\'s own server backup, when none is kept, and long enough', () => {
  const good = 'x'.repeat(MIN_BACKUP_PASSWORD);
  const base = { fromServer: true, signedIn: true, alreadyKept: false, password: good };
  assert.equal(keepRestorePassword(base), true);
  assert.equal(keepRestorePassword({ ...base, fromServer: false }), false, 'a file may be someone else\'s');
  assert.equal(keepRestorePassword({ ...base, signedIn: false }), false);
  assert.equal(keepRestorePassword({ ...base, alreadyKept: true }), false, 'a kept password is never replaced');
  assert.equal(keepRestorePassword({ ...base, password: 'x'.repeat(MIN_BACKUP_PASSWORD - 1) }), false);
  assert.equal(keepRestorePassword({ ...base, password: null }), false);
});
