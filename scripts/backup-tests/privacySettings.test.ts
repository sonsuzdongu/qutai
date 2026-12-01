// "Tell sites not to sell or share my data" (DATA-36) and the sites where JavaScript is off (WPERM-22) travel in
// backups; a backup made before them leaves this phone as it is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SETTINGS, type Settings } from '../../src/storage/settings.ts';
import { parseBackup, serializeBackup, PAYLOAD_VERSION, type BackupPayload } from '../../src/backup/payload.ts';
import { backupSettings, mergeSettings } from '../../src/backup/backup.ts';

const base = { app: 'qutai', payloadVersion: PAYLOAD_VERSION, createdAt: 1, appVersion: '0.1.40', schemaVersion: 1 };
const roundTrip = (rest: object) => parseBackup(serializeBackup({ ...base, ...rest } as BackupPayload));

test('the privacy signal is on by default (owner, 1 Dec 2026) and a backup with it off turns it off', () => {
  assert.equal(DEFAULT_SETTINGS.globalPrivacyControl, true);
  const off: Settings = { ...DEFAULT_SETTINGS, globalPrivacyControl: false };
  const backup = roundTrip({ settings: backupSettings(off) });
  assert.equal(mergeSettings(DEFAULT_SETTINGS, backup, 'replace', false).globalPrivacyControl, false);
  assert.equal(mergeSettings(DEFAULT_SETTINGS, backup, 'merge', false).globalPrivacyControl, false);
});

test('a backup made before the signal existed leaves this phone’s choice', () => {
  const old = { ...backupSettings(DEFAULT_SETTINGS) } as Record<string, unknown>;
  delete old.globalPrivacyControl;
  for (const choice of [true, false]) {
    const phone: Settings = { ...DEFAULT_SETTINGS, globalPrivacyControl: choice };
    assert.equal(mergeSettings(phone, roundTrip({ settings: old }), 'replace', false).globalPrivacyControl, choice);
  }
});

test('JavaScript-off sites round trip, checked like any host from a file', () => {
  const sites = { permissions: [], location: [], javaScriptOff: ['news.example', 'NEWS.example', 'not a host', 7, 'shop.example'] };
  const read = roundTrip({ sites }).sites;
  assert.deepEqual([...(read?.javaScriptOff ?? [])].sort(), ['news.example', 'shop.example']);
  // None: the field is left out, as in a backup made before it existed.
  assert.equal(roundTrip({ sites: { permissions: [], location: [] } }).sites?.javaScriptOff, undefined);
});

test('a Mac keeps its own place for the address bar: a phone backup does not move it (UI-96)', () => {
  // A backup from a phone with the bar at the bottom, made before the Mac's own setting existed.
  const old = { ...backupSettings({ ...DEFAULT_SETTINGS, addressBarPosition: 'bottom' }) } as Record<string, unknown>;
  delete old.addressBarPositionMac;
  const mac: Settings = { ...DEFAULT_SETTINGS, addressBarPositionMac: 'top' };
  for (const mode of ['replace', 'merge'] as const) {
    const restored = mergeSettings(mac, roundTrip({ settings: old }), mode, false);
    assert.equal(restored.addressBarPositionMac, 'top', mode);
  }
  assert.equal(mergeSettings(mac, roundTrip({ settings: old }), 'replace', false).addressBarPosition, 'bottom');
  // Both places travel in a new backup, each to its own setting.
  const both: Settings = { ...DEFAULT_SETTINGS, addressBarPosition: 'bottom', addressBarPositionMac: 'top' };
  const restored = mergeSettings(DEFAULT_SETTINGS, roundTrip({ settings: backupSettings(both) }), 'replace', false);
  assert.equal(restored.addressBarPosition, 'bottom');
  assert.equal(restored.addressBarPositionMac, 'top');
  assert.equal(DEFAULT_SETTINGS.addressBarPositionMac, 'top');
});
