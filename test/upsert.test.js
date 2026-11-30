const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing Insert Update...\n');

  await db_report.query(`
    CREATE TABLE IF NOT EXISTS test_upsert (
      id INT PRIMARY KEY,
      name VARCHAR(100),
      bio VARCHAR(255)
    )
  `);

  await db_report.query('DELETE FROM test_upsert WHERE id = 900001');

  const first = await Model('test_upsert', db_report)
    .insertUpdate({
      id: 900001,
      name: 'Awenk',
      bio: 'Bio Awal'
    }, ['id']);

  assert.equal(first.affectedRows, 1);

  console.log('✓ Initial insert');

  const second = await Model('test_upsert', db_report)
    .insertUpdate({
      id: 900001,
      name: 'Awenk Updated',
      bio: 'Bio Baru'
    }, ['id']);

  assert.equal(second.affectedRows, 2);

  const [rows] = await db_report.query(
    'SELECT * FROM test_upsert WHERE id = ?',
    [900001]
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Awenk Updated');
  assert.equal(rows[0].bio, 'Bio Baru');

  console.log('✓ Duplicate key update');
  console.log('✓ No duplicate records');

  console.log('\nAll upsert tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });