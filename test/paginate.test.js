
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing PAGINATE API...\n');

  // Pagination halaman pertama
  const result = await Model('users', db_report)
    .paginate(1, 2);

  assert.ok(Array.isArray(result.data));
  assert.equal(result.page, 1);
  assert.equal(result.perPage, 2);
  assert.ok(Number.isInteger(result.total));
  assert.ok(Number.isInteger(result.lastPage));
  console.log('✓ Pagination first page');

  // Batas jumlah data per halaman
  assert.ok(result.data.length <= 2);
  console.log('✓ Pagination perPage limit');

  // Halaman berikutnya
  const page2 = await Model('users', db_report)
    .paginate(2, 2);

  assert.equal(page2.page, 2);
  assert.equal(page2.perPage, 2);
  console.log('✓ Pagination next page');

  // Kondisi WHERE
  /*const filtered = await Model('users', db_report)
    .where('id', 9001)
    .paginate(1, 10);

  assert.equal(filtered.total, 1);
  console.log('✓ Pagination with WHERE');*/
  const builder = Model('users', db_report)
    .where('id', 9001);

    const filtered = await builder.paginate(1, 10);

    assert.equal(filtered.total, 1);
    assert.equal(builder._wheres, '');
    assert.deepEqual(builder._values, []);
    assert.equal(builder._limit, '');

    console.log('✓ Pagination reset builder');

    const failedBuilder = Model('users', db_report)
        .where('id', 9001);

        await assert.rejects(
        () => failedBuilder.paginate(0, 10),
        TypeError
        );

        assert.match(failedBuilder._wheres, /`id` = \?/);
        assert.deepEqual(failedBuilder._values, [9001]);

        console.log('✓ Pagination failure preserves builder');

  // Validasi page
  await assert.rejects(
    () => Model('users', db_report).paginate(0, 10),
    TypeError
  );

  // Validasi perPage
  await assert.rejects(
    () => Model('users', db_report).paginate(1, 0),
    TypeError
  );

  console.log('✓ Pagination validation');

  console.log('\nAll PAGINATE tests passed!');

  const resultRel = await Model('users', db_report)
    .with('posts', {
        type: 'hasMany',
        relationName: 'posts',
        localKey: 'id',
        foreignKey: 'user_id'
    })
    .paginate(1, 10);

    assert.ok(Array.isArray(resultRel.data));

    for (const user of resultRel.data) {
    assert.ok(Array.isArray(user.posts));
    }
    console.log('✓ Pagination with hasMany relation');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
