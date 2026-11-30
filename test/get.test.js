
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing GET API...\n');

  // GET menghasilkan array
  const rows = await Model('users', db_report)
    .select('1 AS marker')
    .limit(1)
    .get();

  assert.ok(Array.isArray(rows));
  console.log('✓ GET returns array');

  // Hasil SELECT sesuai
  if (rows.length) {
    assert.equal(rows[0].marker, 1);
  }
  console.log('✓ GET result data');

  // Builder reset setelah query berhasil
  const builder = Model('users', db_report)
    .where('id', 1)
    .limit(5);

  await builder.get();

  assert.equal(builder._wheres, '');
  assert.deepEqual(builder._values, []);
  assert.equal(builder._limit, '');
  assert.equal(builder._select, '*');
  console.log('✓ Builder reset after GET');

  // Builder bisa digunakan kembali
  const secondResult = await builder
    .select('1 AS marker')
    .limit(1)
    .get();

  assert.ok(Array.isArray(secondResult));
  console.log('✓ Builder reusable after GET');

  console.log('\nAll GET tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
