
const assert = require('node:assert/strict');
const { Model } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing RELATIONS API...\n');

  // HAS MANY
  const users = await Model('users', db_report)
    .where('id', 9001)
    .with('posts', {
      type: 'hasMany',
      relationName: 'posts',
      localKey: 'id',
      foreignKey: 'user_id',
      select: ['id', 'user_id', 'title']
    })
    .get();

  assert.equal(users.length, 1);
  assert.ok(Array.isArray(users[0].posts));
  assert.equal(users[0].posts.length, 2);
  console.log('✓ HAS MANY');

  // HAS ONE
  const usersWithProfile = await Model('users', db_report)
    .where('id', 9001)
    .with('profile', {
      type: 'hasOne',
      relationName: 'profiles',
      localKey: 'id',
      foreignKey: 'user_id',
      select: ['id', 'user_id', 'bio']
    })
    .get();

  assert.ok(usersWithProfile[0].profile);
  assert.equal(usersWithProfile[0].profile.bio, 'Bio Relation Test');
  console.log('✓ HAS ONE');

  // BELONGS TO
  const posts = await Model('posts', db_report)
    .where('user_id', 9001)
    .with('user', {
      type: 'belongsTo',
      relationName: 'users',
      foreignKey: 'user_id',
      ownerKey: 'id',
      select: ['id', 'name']
    })
    .get();

  assert.ok(posts.length > 0);
  assert.equal(posts[0].user.name, 'Test Relation User');
  console.log('✓ BELONGS TO');

  console.log('\nAll RELATIONS tests passed!');


  // HAS MANY RAW dengan parameter binding
  const rawUsers = await Model('users', db_report)
        .where('id', 9001)
        .with('filtered_posts', {
        type: 'hasManyRaw',
        localKey: 'id',
        foreignKey: 'user_id',
        sql: `
            SELECT id, user_id, title
            FROM posts
            WHERE title LIKE ?
        `,
        params: ['Post Relation %']
        })
        .get();

    assert.equal(rawUsers.length, 1);
    assert.ok(Array.isArray(rawUsers[0].filtered_posts));
    assert.equal(rawUsers[0].filtered_posts.length, 2);
    console.log('✓ HAS MANY RAW binding');

    // HAS MANY RAW tanpa hasil
    const emptyRaw = await Model('users', db_report)
        .where('id', 9001)
        .with('filtered_posts', {
        type: 'hasManyRaw',
        localKey: 'id',
        foreignKey: 'user_id',
        sql: `
            SELECT id, user_id, title
            FROM posts
            WHERE title LIKE ?
        `,
        params: ['Tidak Ada Post %']
        })
        .get();

    assert.deepEqual(emptyRaw[0].filtered_posts, []);
    console.log('✓ HAS MANY RAW empty result');

    // User tanpa relasi
    const userWithoutPosts = await Model('users', db_report)
        .where('id', -999999999)
        .with('filtered_posts', {
        type: 'hasManyRaw',
        localKey: 'id',
        foreignKey: 'user_id',
        sql: 'SELECT id, user_id, title FROM posts'
        })
        .get();

    assert.deepEqual(userWithoutPosts, []);
    console.log('✓ HAS MANY RAW empty parent');


  // GET gagal: builder dan konfigurasi relasi tidak di-reset
  const failedBuilder = Model('users', db_report)
    .where('kolom_tidak_ada', 1)
    .with('posts', {
      type: 'hasMany',
      relationName: 'posts',
      localKey: 'id',
      foreignKey: 'user_id'
    });

  await assert.rejects(() => failedBuilder.get());

  assert.ok(failedBuilder._withs.length > 0);
  assert.ok(failedBuilder._wheres.includes('kolom_tidak_ada'));
  assert.deepEqual(failedBuilder._values, [1]);

  console.log('✓ GET failure preserves builder and relations');


}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
