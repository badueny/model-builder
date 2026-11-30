
const assert = require('node:assert/strict');
const { Model } = require('../index');

function run() {
  console.log('Testing GROUP / HAVING / ORDER API...\n');

  // GROUP BY satu kolom
  let q = Model('users').groupBy('status');
  assert.match(q._buildSQL(), /GROUP BY `status`/);
  console.log('✓ GROUP BY single');

  // GROUP BY beberapa kolom
  q = Model('users').groupBy(['status', 'role']);
  assert.match(q._buildSQL(), /GROUP BY `status`, `role`/);
  console.log('✓ GROUP BY multiple');

  // GROUP BY qualified identifier
  q = Model('users').groupBy(['users.status', 'users.role']);
  assert.match(q._buildSQL(), /`users`\.`status`, `users`\.`role`/);
  console.log('✓ GROUP BY qualified');

  // HAVING dengan binding
  q = Model('users')
    .groupBy('status')
    .having('COUNT(*) > ?', 5);

  assert.match(q._buildSQL(), /HAVING COUNT\(\*\) > \?/);
  assert.deepEqual(q._values, [5]);
  console.log('✓ HAVING binding');

  // ORDER BY ASC
  q = Model('users').orderBy('name', 'ASC');
  assert.match(q._buildSQL(), /ORDER BY `name` ASC/);
  console.log('✓ ORDER BY ASC');

  // ORDER BY DESC
  q = Model('users').orderBy('created_at', 'DESC');
  assert.match(q._buildSQL(), /ORDER BY `created_at` DESC/);
  console.log('✓ ORDER BY DESC');

  // ORDER BY qualified
  q = Model('users').orderBy('users.created_at', 'DESC');
  assert.match(q._buildSQL(), /`users`\.`created_at` DESC/);
  console.log('✓ ORDER BY qualified');

  // ORDER BY multiple manual
  q = Model('users').orderByMulti(
    ['ASC', 'DESC'],
    ['name', 'created_at']
  );

  assert.match(q._buildSQL(), /ORDER BY `name` ASC, `created_at` DESC/);
  console.log('✓ ORDER BY multiple manual');

  // ORDER BY DataTables
  q = Model('users').orderByMulti(
    [
      { column: 0, dir: 'asc' },
      { column: 1, dir: 'desc' }
    ],
    [
      { data: 'name' },
      { data: 'created_at' }
    ]
  );

  assert.match(q._buildSQL(), /ORDER BY `name` ASC, `created_at` DESC/);
  console.log('✓ ORDER BY DataTables');

  // Limit
  q = Model('users').limit(20);
  assert.match(q._buildSQL(), /LIMIT 20/);
  console.log('✓ LIMIT');

  // Raw methods — jika sudah ditambahkan
  if (typeof Model('users').groupByRaw === 'function') {
    q = Model('users').groupByRaw('YEAR(created_at)');
    assert.match(q._buildSQL(), /GROUP BY YEAR\(created_at\)/);
    console.log('✓ GROUP BY RAW');
  }

  if (typeof Model('users').havingRaw === 'function') {
    q = Model('users').havingRaw('SUM(amount) > ?', [100]);
    assert.match(q._buildSQL(), /HAVING SUM\(amount\) > \?/);
    assert.deepEqual(q._values, [100]);
    console.log('✓ HAVING RAW');
  }

  if (typeof Model('users').orderByRaw === 'function') {
    q = Model('users').orderByRaw('FIELD(status, 1, 2, 3)');
    assert.match(q._buildSQL(), /ORDER BY FIELD\(status, 1, 2, 3\)/);
    console.log('✓ ORDER BY RAW');
  }

  // Invalid identifier
  assert.throws(() => Model('users').groupBy('status; DROP TABLE users'));
  assert.throws(() => Model('users').orderBy('name; DROP TABLE users'));
  console.log('✓ Invalid identifiers rejected');

  // Invalid direction
  assert.throws(() => Model('users').orderBy('name', 'SIDEWAYS'));
  console.log('✓ Invalid ORDER direction rejected');

  console.log('\nAll GROUP / HAVING / ORDER tests passed!');
}

try {
  run();
} catch (err) {
  console.error('\nTEST FAILED:', err);
  process.exitCode = 1;
}
