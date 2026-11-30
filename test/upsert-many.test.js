
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing UPSERT MANY API...\n');

  const ids = [9931, 9932];

  await db_report.query(
    'DELETE FROM users WHERE id IN (?, ?)',
    ids
  );

  // UPSERT data baru
  const initialData = [
    { id: ids[0], name: 'Upsert A' },
    { id: ids[1], name: 'Upsert B' }
  ];

  const inserted = await Model('users', db_report)
    .upsertMany(initialData);

  assert.ok(inserted > 0);
  console.log('✓ UPSERT MANY insert');

  // Verifikasi insert
  let [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id IN (?, ?) ORDER BY id',
    ids
  );

  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map(row => row.name),
    ['Upsert A', 'Upsert B']
  );
  console.log('✓ UPSERT MANY insert verification');

  // Duplicate: update kolom name
  const updated = await Model('users', db_report)
    .upsertMany([
      { id: ids[0], name: 'Upsert A Updated' },
      { id: ids[1], name: 'Upsert B Updated' }
    ], ['name']);

  assert.ok(updated > 0);
  console.log('✓ UPSERT MANY duplicate update');

  [rows] = await db_report.query(
    'SELECT id, name FROM users WHERE id IN (?, ?) ORDER BY id',
    ids
  );

  assert.deepEqual(
    rows.map(row => row.name),
    ['Upsert A Updated', 'Upsert B Updated']
  );
  console.log('✓ UPSERT MANY update verification');

  // updateCols hanya berisi id: data tidak berubah
  await Model('users', db_report).upsertMany([
    { id: ids[0], name: 'Should Not Change' }
  ], ['id']);

  [rows] = await db_report.query(
    'SELECT name FROM users WHERE id = ?',
    [ids[0]]
  );

  assert.equal(rows[0].name, 'Upsert A Updated');
  console.log('✓ UPSERT MANY selected update columns');

  // Array kosong
  const emptyResult = await Model('users', db_report).upsertMany([]);
  assert.equal(emptyResult, 0);
  console.log('✓ UPSERT MANY empty array');

  // Input bukan array
  const invalidResult = await Model('users', db_report)
    .upsertMany({ id: 1 });

  assert.equal(invalidResult, 0);
  console.log('✓ UPSERT MANY invalid input');

  // Struktur kolom tidak konsisten
  await assert.rejects(
    () => Model('users', db_report).upsertMany([
      { id: 9941, name: 'Test A' },
      { id: 9942, title: 'Test B' }
    ]),
    /Struktur kolom setiap row harus sama/
  );
  console.log('✓ UPSERT MANY inconsistent columns');

  // updateCols tidak tersedia dalam data
  await assert.rejects(
    () => Model('users', db_report).upsertMany([
      { id: 9941, name: 'Test' }
    ], ['unknown']),
    /updateCols berisi kolom yang tidak tersedia/
  );
  console.log('✓ UPSERT MANY invalid updateCols');

  console.log('\nAll UPSERT MANY tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
