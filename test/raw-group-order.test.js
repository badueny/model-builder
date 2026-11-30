
const assert = require('node:assert/strict');
const { Model } = require('../index');

function run() {
  console.log('Testing RAW GROUP / HAVING / ORDER...\n');

  // GROUP BY RAW
  let q = Model('users').groupByRaw('YEAR(created_at)');
  assert.match(q._buildSQL(), /GROUP BY YEAR\(created_at\)/);
  console.log('✓ GROUP BY RAW');

  // HAVING RAW dengan binding
  q = Model('orders').havingRaw('SUM(amount) > ?', [100]);
  assert.match(q._buildSQL(), /HAVING SUM\(amount\) > \?/);
  assert.deepEqual(q._values, [100]);
  console.log('✓ HAVING RAW binding');

  // HAVING RAW beberapa binding
  q = Model('orders').havingRaw(
    'SUM(amount) BETWEEN ? AND ?',
    [100, 500]
  );
  assert.deepEqual(q._values, [100, 500]);
  console.log('✓ HAVING RAW multiple binding');

  // ORDER BY RAW
  q = Model('users').orderByRaw('FIELD(status, 1, 2, 3)');
  assert.match(q._buildSQL(), /ORDER BY FIELD\(status, 1, 2, 3\)/);
  console.log('✓ ORDER BY RAW');

  // Validasi input kosong
  assert.throws(() => Model('users').groupByRaw(''));
  assert.throws(() => Model('users').havingRaw(''));
  assert.throws(() => Model('users').orderByRaw(''));
  console.log('✓ Empty RAW expressions rejected');

  // Validasi values
  assert.throws(() => Model('users').havingRaw('SUM(amount) > ?', 100));
  assert.throws(() => Model('users').having('COUNT(*) > ?', undefined));
  console.log('✓ HAVING binding validation');

  console.log('\nAll RAW GROUP / HAVING / ORDER tests passed!');
}

try {
  run();
} catch (err) {
  console.error('\nTEST FAILED:', err);
  process.exitCode = 1;
}
