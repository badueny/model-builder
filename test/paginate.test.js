const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing Pagination...\n');

  // BASIC PAGINATION
  const result = await Model('users', db_report)
    .paginate(1, 10);

  assert.ok(Array.isArray(result.data));
  assert.equal(typeof result.total, 'number');
  assert.equal(result.page, 1);
  assert.equal(result.perPage, 10);

  console.log('✓ Basic pagination');

  // GROUP BY
  const grouped = await Model('posts', db_report)
    .select(['user_id', 'COUNT(*) AS total_posts'])
    .groupBy('user_id')
    .paginate(1, 10);

  assert.ok(Array.isArray(grouped.data));
  assert.equal(typeof grouped.total, 'number');

  console.log('✓ Group pagination');

  // INVALID PAGE
  await assert.rejects(
    () => Model('users', db_report).paginate(0, 10),
    TypeError
  );

  await assert.rejects(
    () => Model('users', db_report).paginate(1, 0),
    TypeError
  );

  console.log('✓ Pagination validation');

  console.log('\nAll pagination tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });