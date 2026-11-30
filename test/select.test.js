
const assert = require('node:assert/strict');
const { Model } = require('../index');

function run() {
  console.log('Testing SELECT API...\n');

  // String
  assert.match(
    Model('users').select('id, name')._buildSQL(),
    /SELECT id, name FROM/
  );
  console.log('✓ SELECT string');

  // Array
  assert.match(
    Model('users').select(['id', 'name'])._buildSQL(),
    /SELECT `id`, `name` FROM/
  );
  console.log('✓ SELECT array');

  // Qualified identifier
  assert.match(
    Model('users').select(['users.id'])._buildSQL(),
    /SELECT `users`\.`id` FROM/
  );
  console.log('✓ SELECT qualified identifier');

  // Raw expression
  assert.match(
    Model('users').select(['DATE(created_at)'])._buildSQL(),
    /SELECT DATE\(created_at\) FROM/
  );
  console.log('✓ SELECT raw expression compatibility');

  // Aggregate
  assert.match(
    Model('users').select(['COUNT(*) AS total'])._buildSQL(),
    /SELECT COUNT\(\*\) AS `total` FROM/
  );
  console.log('✓ SELECT aggregate');

  // Object alias
  assert.match(
    Model('users').select({ name: 'user_name' })._buildSQL(),
    /SELECT `name` AS `user_name` FROM/
  );
  console.log('✓ SELECT object alias');

  // Invalid alias
  assert.throws(() => {
    Model('users').select({ name: 'name; DROP TABLE users' });
  });
  console.log('✓ SELECT invalid alias rejected');

  // selectRaw
  assert.match(
    Model('users').selectRaw('NOW() AS current_time')._buildSQL(),
    /SELECT NOW\(\) AS current_time FROM/
  );
  console.log('✓ SELECT raw API');

  // Invalid raw
  assert.throws(() => {
    Model('users').selectRaw('');
  });
  console.log('✓ SELECT raw validation');

  console.log('\nAll SELECT tests passed!');
}

try {
  run();
} catch (err) {
  console.error('\nTEST FAILED:', err);
  process.exitCode = 1;
}
