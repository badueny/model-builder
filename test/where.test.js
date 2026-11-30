
const assert = require('node:assert/strict');
const { Model } = require('../index');

function run() {
  console.log('Testing WHERE API...\n');

  // WHERE sederhana
  let q = Model('users').where('status', 1);
  assert.match(q._buildSQL(), /WHERE `status` = \?/);
  assert.deepEqual(q._values, [1]);
  console.log('✓ WHERE');

  // WHERE object
  q = Model('users').where({ status: 1, role: 'admin' });
  assert.match(q._buildSQL(), /AND `role` = \?/);
  assert.deepEqual(q._values, [1, 'admin']);
  console.log('✓ WHERE object');

  // Operator
  q = Model('users').whereWithOperator('age', '>=', 18);
  assert.match(q._buildSQL(), /`age` >= \?/);
  assert.deepEqual(q._values, [18]);
  console.log('✓ WHERE operator');

  // Alias whereOp dan whereNot
  q = Model('users').whereOp('age', '>', 17).whereNot('status', 0);
  assert.match(q._buildSQL(), /> \?.*AND `status` != \?/);
  assert.deepEqual(q._values, [17, 0]);
  console.log('✓ WHERE aliases');

  // IN dan NOT IN
  q = Model('users')
    .whereIn('id', [1, 2, 3])
    .whereNotIn('status', [0, 9]);

  assert.match(q._buildSQL(), /`id` IN \(\?, \?, \?\)/);
  assert.match(q._buildSQL(), /`status` NOT IN \(\?, \?\)/);
  assert.deepEqual(q._values, [1, 2, 3, 0, 9]);
  console.log('✓ WHERE IN / NOT IN');

  // OR
  q = Model('users')
    .where('status', 1)
    .orWhere('status', 2);

  assert.match(q._buildSQL(), /OR `status` = \?/);
  assert.deepEqual(q._values, [1, 2]);
  console.log('✓ OR WHERE');

  // OR dengan operator
  q = Model('users')
    .where('status', 1)
    .orWhereWithOperator('age', '>=', 18);

  assert.match(q._buildSQL(), /OR `age` >= \?/);
  assert.deepEqual(q._values, [1, 18]);
  console.log('✓ OR WHERE operator');

  // Multiple OR conditions
  q = Model('users').orWhereMultiOp([
    { column: 'status', value: 1 },
    { column: 'status', value: 2 }
  ]);

  assert.match(q._buildSQL(), /\(`status` = \? OR `status` = \?\)/);
  assert.deepEqual(q._values, [1, 2]);
  console.log('✓ OR WHERE multiple');

  // Multiple conditions termasuk NOT IN
  q = Model('users').whereMultiOp([
    { column: 'status', operator: '=', value: 1 },
    { column: 'id', operator: 'IN', value: [10, 20] },
    { column: 'role', operator: 'NOT IN', value: ['guest'] }
  ]);

  assert.match(q._buildSQL(), /`id` IN \(\?, \?\)/);
  assert.match(q._buildSQL(), /`role` NOT IN \(\?\)/);
  assert.deepEqual(q._values, [1, 10, 20, 'guest']);
  console.log('✓ WHERE multiple operators');

  // LIKE any
  q = Model('users').whereLikeAny(['name', 'email'], 'andi');
  assert.match(q._buildSQL(), /`name` LIKE \? OR `email` LIKE \?/);
  assert.deepEqual(q._values, ['%andi%', '%andi%']);
  console.log('✓ WHERE LIKE ANY');

  // NULL
  q = Model('users').whereNull('deleted_at');
  assert.match(q._buildSQL(), /WHERE `deleted_at` IS NULL/);
  assert.deepEqual(q._values, []);
  console.log('✓ WHERE NULL');

  // NOT NULL
  q = Model('users').whereNotNull('email');
  assert.match(q._buildSQL(), /WHERE `email` IS NOT NULL/);
  assert.deepEqual(q._values, []);
  console.log('✓ WHERE NOT NULL');

  // Raw dengan binding
  q = Model('users').whereRaw('YEAR(created_at) = ?', [2026]);
  assert.match(q._buildSQL(), /YEAR\(created_at\) = \?/);
  assert.deepEqual(q._values, [2026]);
  console.log('✓ WHERE RAW binding');

  // Invalid identifier
  assert.throws(() => Model('users').where('id; DROP TABLE users', 1));
  console.log('✓ Invalid identifier rejected');

  // Invalid operator
  assert.throws(() =>
    Model('users').whereWithOperator('age', 'LIKE; DROP TABLE users', 'x')
  );
  console.log('✓ Invalid operator rejected');

  console.log('\nAll WHERE tests passed!');
}

try {
  run();
} catch (err) {
  console.error('\nTEST FAILED:', err);
  process.exitCode = 1;
}
