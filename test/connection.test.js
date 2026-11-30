
const assert = require('node:assert/strict');

const { withTransaction } = require('../index');
const { db_main, db_report } = require('./config');

async function run() {
  console.log('Testing Connection Architecture...\n');

  // TEST 1: Default connection
  await withTransaction(async (conn, Model) => {
    await Model('users').insert({
        name: 'Test Default'
    });
    }, db_main);

  console.log('✓ Default connection');

  // TEST 2: Alternative connection
  await withTransaction(async (conn, Model) => {
    await Model('users').insert({
      name: 'Test Report'
    });
  }, db_report);

  console.log('✓ Alternative connection');

  // TEST 3: Rollback
  try {
    await withTransaction(async (conn, Model) => {
      await Model('users').insert({
        name: 'Test Rollback'
      });

      throw new Error('TEST_ROLLBACK');
    }, db_report);
  } catch (err) {
    assert.equal(err.message, 'TEST_ROLLBACK');
  }

  const [rows] = await db_report.query(
    "SELECT * FROM users WHERE name = ?",
    ['Test Rollback']
  );

  assert.equal(rows.length, 0);

  console.log('✓ Transaction rollback');

  // TEST 4: Invalid callback
  await assert.rejects(
    () => withTransaction(null),
    TypeError
  );

  console.log('✓ Invalid callback validation');

  console.log('\nAll tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_main.end();
    await db_report.end();
  });
