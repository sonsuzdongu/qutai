// An iOS store package leaves out the development client's URL scheme (BUILD-24): plugins/withStoreUrlSchemes.js.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const plugin = require(path.join(root, 'plugins/withStoreUrlSchemes.js'));

const infoPlist = () => ({
  CFBundleURLTypes: [
    { CFBundleURLSchemes: ['qutai', 'com.sonsuzdongu.qutai'] },
    { CFBundleURLSchemes: ['exp+qutai'] },
    { CFBundleURLSchemes: ['com.googleusercontent.apps.example'] },
  ],
});

test('the development client scheme goes, every other scheme stays in its place', () => {
  assert.deepEqual(plugin.withoutDevClientSchemes(infoPlist()).CFBundleURLTypes, [
    { CFBundleURLSchemes: ['qutai', 'com.sonsuzdongu.qutai'] },
    { CFBundleURLSchemes: ['com.googleusercontent.apps.example'] },
  ]);
});

test('a development client scheme listed beside others is removed alone', () => {
  const mixed = { CFBundleURLTypes: [{ CFBundleURLSchemes: ['qutai', 'exp+qutai'] }] };
  assert.deepEqual(plugin.withoutDevClientSchemes(mixed).CFBundleURLTypes, [{ CFBundleURLSchemes: ['qutai'] }]);
});

test('an Info.plist without URL types is left as it is', () => {
  assert.deepEqual(plugin.withoutDevClientSchemes({}), {});
});

test('without QUTAI_STORE_PACKAGE=1 the plugin changes nothing', () => {
  const before = process.env.QUTAI_STORE_PACKAGE;
  delete process.env.QUTAI_STORE_PACKAGE;
  try {
    const config = { name: 'Qutai', slug: 'qutai' };
    assert.equal(plugin(config), config);
  } finally {
    if (before !== undefined) process.env.QUTAI_STORE_PACKAGE = before;
  }
});
