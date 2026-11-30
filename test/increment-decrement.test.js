
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing INCREMENT / DECREMENT API...\n');

  const testId = 9971;

  await db_report.query(
    'DELETE FROM test_counters WHERE id = ?',
    [testId]
  );

  await db_report.query(
    'INSERT INTO test_counters (id, counter) VALUES (?, ?)',
    [testId, 20]
  );

  // INCREMENT
  const incremented = await Model('test_counters', db_report)
    .where('id', testId)
    .increment('counter', 5);

  assert.equal(incremented, 1);

  let [rows] = await db_report.query(
    'SELECT counter FROM test_counters WHERE id = ?',
    [testId]
  );

  assert.equal(rows[0].counter, 25);
  console.log('✓ INCREMENT');

  // DECREMENT
  const decremented = await Model('test_counters', db_report)
    .where('id', testId)
    .decrement('counter', 3);

  assert.equal(decremented, 1);

  [rows] = await db_report.query(
    'SELECT counter FROM test_counters WHERE id = ?',
    [testId]
  );

  assert.equal(rows[0].counter, 22);
  console.log('✓ DECREMENT');

  // Default amount = 1
  await Model('test_counters', db_report)
    .where('id', testId)
    .increment('counter');

  [rows] = await db_report.query(
    'SELECT counter FROM test_counters WHERE id = ?',
    [testId]
  );

  assert.equal(rows[0].counter, 23);
  console.log('✓ INCREMENT default amount');

  // Harus menggunakan WHERE
  await assert.rejects(
    () => Model('test_counters', db_report).increment('counter', 1),
    /membutuhkan where/
  );

  await assert.rejects(
    () => Model('test_counters', db_report).decrement('counter', 1),
    /membutuhkan where/
  );

  console.log('✓ WHERE validation');

  // Amount harus angka valid
  await assert.rejects(
    () => Model('test_counters', db_report)
      .where('id', testId)
      .increment('counter', 'abc'),
    /Amount harus berupa angka valid/
  );

  console.log('✓ Amount validation');

  console.log('\nAll INCREMENT / DECREMENT tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.query(
      'DELETE FROM test_counters WHERE id = ?',
      [9971]
    );
    await db_report.end();
  });

