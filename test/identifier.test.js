const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing SQL Identifier...\n');

  // Normal identifier
  assert.equal(
    Model('users', db_report).select(['name'])._select,
    '`name`'
  );

  console.log('✓ Simple identifier');

  // Qualified identifier
 assert.equal(
    Model('users', db_report).select(['users.name'])._select,
    '`users`.`name`'
  );

  console.log('✓ Qualified identifier');

  // Wildcard
  assert.equal(
    Model('users', db_report).select('*')._select,
    '*'
  );

  console.log('✓ Wildcard');

  // Alias
  assert.equal(
    Model('users', db_report)
      .select({ name: 'user_name' })._select,
    '`name` AS `user_name`'
  );

  console.log('✓ Column alias');

  // SQL expression - V1 compatibility
  assert.equal(
    Model('users', db_report)
      .select('COUNT(*) AS total')._select,
    'COUNT(*) AS total'
  );

  console.log('✓ SQL expression compatibility');

  // Invalid identifier
  // String tetap kompatibel dengan V1
  assert.equal(
    Model('users', db_report)
      .select('name; DROP TABLE users')._select,
    'name; DROP TABLE users'
  );

  // Array/object harus memvalidasi identifier
  assert.throws(() =>
    Model('users', db_report).select(['name; DROP TABLE users'])
  );

  assert.throws(() =>
    Model('users', db_report).select({
      name: 'name; DROP TABLE users'
    })
  );

  console.log('✓ Invalid identifier rejected');

  console.log('\nAll identifier tests passed!');

  assert.ok(
    Model('users')._buildSQL().includes('FROM `users`')
    );

    assert.ok(
    Model('database.users')._buildSQL().includes('FROM `database`.`users`')
    );

    assert.throws(() =>
    Model('users; DROP TABLE users')._buildSQL()
    );

    console.log('✓ Table identifier validation');

    // JOIN
    const joined = Model('users')
    .join('profiles AS p', 'users.id = p.user_id');

    assert.ok(joined._buildSQL().includes(
    'INNER JOIN `profiles` AS `p` ON `users`.`id` = `p`.`user_id`'
    ));

    assert.throws(() =>
    Model('users').join(
        'profiles',
        'users.id = 1 OR 1=1'
    )
    );

    console.log('✓ JOIN identifier validation');

    // WHERE
    const whereQuery = Model('users')
    .where('name', 'Awenk')
    .whereOp('age', '>=', 18);

    assert.equal(
    whereQuery._wheres,
    'WHERE `name` = ? AND `age` >= ?'
    );

    assert.deepEqual(whereQuery._values, ['Awenk', 18]);

    console.log('✓ WHERE validation');

    // WHERE IN
    const inQuery = Model('users')
    .whereIn('id', [1, 2, 3]);

    assert.equal(
    inQuery._wheres,
    'WHERE `id` IN (?, ?, ?)'
    );

    assert.deepEqual(inQuery._values, [1, 2, 3]);

    console.log('✓ WHERE IN validation');

    // WHERE NULL
    const nullQuery = Model('users')
    .whereNull('deleted_at')
    .whereNotNull('email');

    assert.equal(
    nullQuery._wheres,
    'WHERE `deleted_at` IS NULL AND `email` IS NOT NULL'
    );

    console.log('✓ WHERE NULL validation');

    // WHERE LIKE ANY
    const likeQuery = Model('users')
    .whereLikeAny(['name', 'email'], 'awenk');

    assert.equal(
    likeQuery._values.length,
    2
    );

    console.log('✓ WHERE LIKE ANY validation');

    // INVALID COLUMN
    assert.throws(() =>
    Model('users').where('name OR 1=1', 'test')
    );

    // INVALID OPERATOR
    assert.throws(() =>
    Model('users').whereOp('age', '= 1 OR 1=1', 18)
    );

    console.log('✓ Invalid WHERE rejected');

    // GROUP BY
    const groupQuery = Model('users')
    .groupBy(['department', 'status']);

    assert.equal(
    groupQuery._groupBy,
    ' GROUP BY `department`, `status`'
    );

    console.log('✓ GROUP BY validation');

    // HAVING
    const havingQuery = Model('posts')
    .having('COUNT(*) > ?', 5);

    assert.equal(
    havingQuery._having,
    ' HAVING COUNT(*) > ?'
    );

    assert.deepEqual(havingQuery._values, [5]);

    console.log('✓ HAVING validation');

    // ORDER BY
    const orderQuery = Model('users')
    .orderBy('name', 'DESC');

    assert.equal(
    orderQuery._orderBy,
    ' ORDER BY `name` DESC'
    );

    console.log('✓ ORDER BY validation');

    // ORDER BY MULTI
    const multiOrder = Model('users')
    .orderByMulti(['asc', 'desc'], ['name', 'email']);

    assert.equal(
    multiOrder._orderBy,
    ' ORDER BY `name` ASC, `email` DESC'
    );

    console.log('✓ ORDER BY MULTI validation');

    // INVALID INPUT
    assert.throws(() =>
    Model('users').groupBy('name; DROP TABLE users')
    );

    assert.throws(() =>
    Model('users').orderBy('name', 'DESC; DROP TABLE users')
    );

    assert.throws(() =>
    Model('users').having('COUNT(*) > 1 OR 1=1', 5)
    );

    console.log('✓ Invalid GROUP/HAVING/ORDER rejected');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });