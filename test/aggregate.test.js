
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing AGGREGATE API...\n');

  // COUNT
  const total = await Model('users', db_report).count();
  assert.ok(Number.isInteger(total));
  assert.ok(total >= 1);
  console.log('✓ COUNT all');

  const countFiltered = await Model('users', db_report)
    .where('id', 9001)
    .count();

  assert.equal(countFiltered, 1);
  console.log('✓ COUNT with WHERE');

  // SUM
  const sum = await Model('users', db_report).sum('id');
  assert.ok(Number(sum) > 0);
  console.log('✓ SUM');

  // AVG
  const average = await Model('users', db_report).avg('id');
  assert.ok(Number(average) > 0);
  console.log('✓ AVG');

  // MIN
  const minimum = await Model('users', db_report).min('id');
  assert.ok(Number(minimum) > 0);
  console.log('✓ MIN');

  // MAX
  const maximum = await Model('users', db_report).max('id');
  assert.ok(Number(maximum) >= Number(minimum));
  console.log('✓ MAX');

  // Builder reset setelah aggregate berhasil
  const builder = Model('users', db_report).where('id', 9001);

  await builder.count();

  const rows = await builder.get();
  assert.ok(Array.isArray(rows));
  assert.ok(rows.length > 1);
  console.log('✓ Builder reset after aggregate');

  // Validasi kolom
  await assert.rejects(
    () => Model('users', db_report).sum('id; DROP TABLE users'),
    /Invalid SQL identifier/
    );

  console.log('✓ Aggregate column validation');

  console.log('\nAll AGGREGATE tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
