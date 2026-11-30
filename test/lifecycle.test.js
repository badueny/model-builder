const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing Builder Lifecycle...\n');

  // CLONE
  const original = Model('users', db_report)
    .select(['id', 'name'])
    .where('id', 900001)
    .with('profile', {
      type: 'hasOne',
      relationName: 'profiles',
      foreignKey: 'user_id',
      localKey: 'id'
    });

  const cloned = original.clone();

  assert.notEqual(original._withs, cloned._withs);
  assert.notEqual(original._values, cloned._values);
  assert.deepEqual(cloned._withs, original._withs);

  cloned.where('name', 'REPORT');

  assert.equal(original._values.length, 1);
  assert.equal(cloned._values.length, 2);

  console.log('✓ Clone isolation');

  // FIRST DOES NOT MUTATE ORIGINAL
  const query = Model('users', db_report)
    .where('id', 900001);

  await query.first();

  assert.equal(query._limit, '');
    assert.equal(query._values.length, 0);

  console.log('✓ First does not mutate builder');

  // RESET
  const resetQuery = Model('users', db_report)
    .where('id', 900001)
    .with('profile', {
      type: 'hasOne',
      relationName: 'profiles',
      foreignKey: 'user_id',
      localKey: 'id'
    });

  resetQuery._reset();

  assert.equal(resetQuery._withs.length, 0);
  assert.equal(resetQuery._values.length, 0);
  assert.equal(resetQuery._wheres, '');

  console.log('✓ Reset builder');

  console.log('\nAll lifecycle tests passed!');

  // QUERY ERROR SHOULD PRESERVE BUILDER
    const failedQuery = Model('table_yang_tidak_ada', db_report)
    .where('id', 900001);

    await assert.rejects(
    () => failedQuery.get()
    );

    assert.equal(failedQuery._values.length, 1);
    assert.notEqual(failedQuery._wheres, '');

    console.log('✓ Failed query preserves builder');

    
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });