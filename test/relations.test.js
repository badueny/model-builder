
const assert = require('node:assert/strict');
const { Model, withTransaction } = require('../index');
const { db_main, db_report } = require('./config');



async function seed(pool, name, bio) {
  await pool.query('DELETE FROM posts WHERE user_id = 900001');
  await pool.query('DELETE FROM profiles WHERE user_id = 900001');
  await pool.query('DELETE FROM users WHERE id = 900001');

  await pool.query(
    'INSERT INTO users (id, name) VALUES (?, ?)',
    [900001, name]
  );

  await pool.query(
    'INSERT INTO profiles (user_id, bio) VALUES (?, ?)',
    [900001, bio]
  );

  await pool.query(
    'INSERT INTO posts (user_id, title) VALUES (?, ?)',
    [900001, `${name} Post`]
  );
}

async function run() {
  console.log('Testing Relationship Connection...\n');

  await seed(db_main, 'MAIN', 'Main Bio');
  await seed(db_report, 'REPORT', 'Report Bio');

  // HAS ONE
  const hasOne = await Model('users', db_report)
    .where('id', 900001)
    .with('profile', {
      type: 'hasOne',
      relationName: 'profiles',
      foreignKey: 'user_id',
      localKey: 'id',
      select: ['id', 'user_id', 'bio']
    })
    .first();

  assert.equal(hasOne.profile.bio, 'Report Bio');
  console.log('✓ hasOne connection inheritance');

  // HAS MANY
  const hasMany = await Model('users', db_report)
    .where('id', 900001)
    .with('posts', {
      type: 'hasMany',
      relationName: 'posts',
      foreignKey: 'user_id',
      localKey: 'id',
      select: ['id', 'user_id', 'title']
    })
    .first();

  assert.equal(hasMany.posts.length, 1);
  assert.equal(hasMany.posts[0].title, 'REPORT Post');
  console.log('✓ hasMany connection inheritance');

  // BELONGS TO
  const belongsTo = await Model('posts', db_report)
    .where('user_id', 900001)
    .with('user', {
      type: 'belongsTo',
      relationName: 'users',
      foreignKey: 'user_id',
      ownerKey: 'id',
      select: ['id', 'name']
    })
    .first();

  assert.equal(belongsTo.user.name, 'REPORT');
  console.log('✓ belongsTo connection inheritance');

  // HAS MANY RAW
  const hasManyRaw = await Model('users', db_report)
    .where('id', 900001)
    .with('rawPosts', {
      type: 'hasManyRaw',
      sql: 'SELECT id, user_id, title FROM posts',
      foreignKey: 'user_id',
      localKey: 'id'
    })
    .first();

  assert.equal(hasManyRaw.rawPosts.length, 1);
  assert.equal(hasManyRaw.rawPosts[0].title, 'REPORT Post');
  console.log('✓ hasManyRaw connection inheritance');

  // RELATION INSIDE TRANSACTION
  await withTransaction(async (conn, TxModel) => {
    const result = await TxModel('users')
      .where('id', 900001)
      .with('profile', {
        type: 'hasOne',
        relationName: 'profiles',
        foreignKey: 'user_id',
        localKey: 'id',
        select: ['id', 'user_id', 'bio']
      })
      .first();

    assert.equal(result.profile.bio, 'Report Bio');
  }, db_report);

  console.log('✓ Relationship inside transaction');

  console.log('\nAll relationship tests passed!');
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
