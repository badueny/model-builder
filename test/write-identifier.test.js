const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing Write Identifier...\n');

  // INSERT
  const insert = Model('users', db_report);

  await assert.rejects(
    () => insert.insert({
        'name; DROP TABLE users': 'Awenk'
    }),
    /Invalid SQL identifier/
    );

  console.log('✓ Insert identifier validation');

  // UPDATE
  await assert.rejects(
    () => Model('users', db_report)
        .where('id', 900001)
        .update({
        'name = 1 OR 1=1': 'test'
        }),
    /Invalid SQL identifier/
    );

  console.log('✓ Update identifier validation');

  // UPSERT
  await assert.rejects(
    () => Model('users', db_report)
        .insertUpdate({
        'name; DROP TABLE users': 'test'
        }),
    /Invalid SQL identifier/
    );

  console.log('✓ Upsert identifier validation');

  // DELETE
  const deleteQuery = Model('users', db_report)
    .where('id', 900001);

  assert.ok(deleteQuery._wheres.includes('`id`'));

  console.log('✓ Delete where validation');

  console.log('\nAll write identifier tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });