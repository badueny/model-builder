const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing Query Helpers...\n');

  // EXISTS TRUE
  const exists = await Model('users', db_report)
    .where('id', 900001)
    .exists();

  assert.equal(exists, true);
  console.log('✓ Exists true');

  // EXISTS FALSE
  const notExists = await Model('users', db_report)
    .where('id', -999999)
    .exists();

  assert.equal(notExists, false);
  console.log('✓ Exists false');

  // PLUCK
  const query = Model('users', db_report)
    .where('id', 900001);

  const names = await query.pluck('name');

  assert.ok(names.includes('REPORT'));
  console.log('✓ Pluck');

  // BUILDER TIDAK BERUBAH
  assert.equal(query._values.length, 1);
  assert.notEqual(query._wheres, '');

  console.log('✓ Builder isolation');

  console.log('\nAll helper tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });