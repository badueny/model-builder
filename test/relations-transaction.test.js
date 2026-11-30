
const assert = require('node:assert/strict');
const { withTransaction } = require('../index');
const { db_report } = require('./config');

async function run() {
  console.log('Testing RELATIONS TRANSACTION...\n');

  let rollbackConfirmed = false;

  try {
    await withTransaction(async (conn, Model) => {
      // Insert user sementara
      const [userResult] = await conn.query(
        'INSERT INTO users (name) VALUES (?)',
        ['Transaction Relation Test']
      );

      const userId = userResult.insertId;

      // Insert post dalam transaksi yang sama
      await conn.query(
        'INSERT INTO posts (user_id, title) VALUES (?, ?)',
        [userId, 'Transaction Post']
      );

      // Baca user beserta relasinya sebelum commit
      const users = await Model('users')
        .where('id', userId)
        .with('posts', {
          type: 'hasMany',
          relationName: 'posts',
          localKey: 'id',
          foreignKey: 'user_id',
          select: ['id', 'user_id', 'title']
        })
        .get();

      assert.equal(users.length, 1);
      assert.equal(users[0].posts.length, 1);
      assert.equal(users[0].posts[0].title, 'Transaction Post');

      console.log('✓ Relation reads uncommitted transaction data');

      // Sengaja rollback
      throw new Error('TEST_RELATION_ROLLBACK');
    }, db_report);
  } catch (err) {
    assert.equal(err.message, 'TEST_RELATION_ROLLBACK');
    rollbackConfirmed = true;
  }

  assert.equal(rollbackConfirmed, true);

  console.log('✓ Transaction rollback executed');

  // Pastikan user dan post tidak tersimpan
  const [rows] = await db_report.query(
    'SELECT id FROM users WHERE name = ?',
    ['Transaction Relation Test']
  );

  assert.equal(rows.length, 0);

  console.log('✓ Relation transaction data rolled back');
  console.log('\nAll RELATIONS TRANSACTION tests passed!');
}

run()
  .catch(err => {
    console.error('\nTEST FAILED:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_report.end();
  });
