
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing Query Helpers & SQL Validation...\n');

  // =========================================
  // 1. EXISTS TRUE
  // =========================================
  const exists = await Model('users', db_report)
    .where('id', 900001)
    .exists();

  assert.equal(exists, true);
  console.log('✓ Exists true');

  // =========================================
  // 2. EXISTS FALSE
  // =========================================
  const notExists = await Model('users', db_report)
    .where('id', -999999)
    .exists();

  assert.equal(notExists, false);
  console.log('✓ Exists false');

  // =========================================
  // 3. PLUCK
  // =========================================
  const query = Model('users', db_report)
    .where('id', 900001);

  const names = await query.pluck('name');

  assert.ok(names.includes('REPORT'));
  console.log('✓ Pluck');

  // =========================================
    // 4. BUILDER ISOLATION
    // =========================================
    assert.equal(query._values.length, 0);
    assert.equal(query._wheres, '');

    console.log('✓ Builder reset after Pluck');

  console.log('✓ Builder isolation');

  // =========================================
  // 5. IDENTIFIER VALIDATION
  // =========================================
  assert.throws(() => {
    Model('users', db_report).where('id; DROP TABLE users', 1);
  });

  assert.throws(() => {
    Model('users', db_report).where('*.users', 1);
  });

  assert.throws(() => {
    Model('users', db_report).where('users.*.id', 1);
  });

  console.log('✓ Identifier validation');

  // =========================================
  // 6. TABLE REFERENCE VALIDATION
  // =========================================
  assert.throws(() => {
    Model('users; DROP TABLE users', db_report)
      ._buildSQL();
  });

  assert.throws(() => {
    Model('users WHERE 1=1', db_report)
      ._buildSQL();
  });

  console.log('✓ Table reference validation');

  // =========================================
  // 7. JOIN CONDITION VALIDATION
  // =========================================
  assert.throws(() => {
    Model('users', db_report)
      .join('profiles', 'users.id = 1');
  });

  assert.throws(() => {
    Model('users', db_report)
      .join('profiles', 'users.id = profiles.user_id; DROP TABLE users');
  });

  console.log('✓ JOIN condition validation');

  // =========================================
  // 8. WHERE OPERATOR VALIDATION
  // =========================================
  assert.throws(() => {
    Model('users', db_report)
      .whereOp('id', 'UNION', 1);
  });

  assert.throws(() => {
    Model('users', db_report)
      .whereOp('id', '; DROP TABLE users', 1);
  });

  console.log('✓ WHERE operator validation');

  // =========================================
  // 9. HAVING VALIDATION
  // =========================================
  assert.throws(() => {
    Model('users', db_report)
      .having('COUNT(*) > 10', 10);
  });

  assert.throws(() => {
    Model('users', db_report)
      .having(null, 10);
  });

  assert.throws(() => {
    Model('users', db_report)
      .having('COUNT(*) UNION SELECT *', 10);
  });

  console.log('✓ HAVING validation');

  // =========================================
  // 10. AGGREGATE QUERY
  // =========================================
  const total = await Model('users', db_report)
    .where('id', 900001)
    .count('id');

  assert.equal(Number(total), 1);
  console.log('✓ Aggregate count');

  // =========================================
  // 11. AGGREGATE VALIDATION
  // =========================================
  await assert.rejects(async () => {
    await Model('users', db_report)
      .sum('invalid column');
  });

  console.log('✓ Aggregate identifier validation');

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
