
const assert = require('assert');
const Model = require('../src/Model');
const { db_main } = require('./config');

const usersTable = 'mb_compat_users';
const ordersTable = 'mb_compat_orders';

async function setup() {
  await db_main.query(`DROP TABLE IF EXISTS ${ordersTable}`);
  await db_main.query(`DROP TABLE IF EXISTS ${usersTable}`);

  await db_main.query(`
    CREATE TABLE ${usersTable} (
      id INT PRIMARY KEY,
      name VARCHAR(100),
      status VARCHAR(20)
    )
  `);

  await db_main.query(`
    CREATE TABLE ${ordersTable} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT
    )
  `);

  await db_main.query(`
    INSERT INTO ${usersTable} VALUES
      (1, 'Andi', 'active'),
      (2, 'Budi', 'inactive')
  `);

  await db_main.query(`
    INSERT INTO ${ordersTable} (user_id) VALUES
      (1), (1), (2)
  `);
}

async function cleanup() {
  await db_main.query(`DROP TABLE IF EXISTS ${ordersTable}`);
  await db_main.query(`DROP TABLE IF EXISTS ${usersTable}`);
}

async function test(name, callback) {
  try {
    await callback();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error(err);
    throw err;
  }
}

async function run() {
  await setup();

  try {
    // 1. Select biasa dengan alias
    await test('V1 select object alias', async () => {
      const rows = await Model(`${usersTable} u`, db_main)
        .select({
          'u.id': 'user_id',
          'u.name': 'user_name'
        })
        .where('u.id', 1)
        .get();

      assert.strictEqual(rows[0].user_name, 'Andi');
    });

    // 2. Select subquery dengan parameter binding
    await test('V1 select subquery + prependParam', async () => {
      const rows = await Model(`${usersTable} u`, db_main)
        .select({
          'u.name': 'name',
          '(SELECT COUNT(*) FROM mb_compat_orders o WHERE o.user_id = ?)': 'total'
        })
        .where('u.id', 1)
        .prependParam(1)
        .get();

      assert.strictEqual(rows[0].name, 'Andi');
      assert.strictEqual(Number(rows[0].total), 2);
    });

    // 3. Raw SQL statis tanpa parameter
    await test('V1 whereRaw static SQL', async () => {
      const rows = await Model(usersTable, db_main)
        .whereRaw("status = 'active'")
        .get();

      assert.strictEqual(rows.length, 1);
    });

    // 4. Raw SQL dengan parameter binding
    await test('V1 whereRaw with binding', async () => {
      const rows = await Model(usersTable, db_main)
        .whereRaw('id = ?', [1])
        .get();

      assert.strictEqual(rows.length, 1);
      assert.strictEqual(rows[0].name, 'Andi');
    });

    // 5. Kombinasi where biasa dan whereRaw
    await test('V1 where + whereRaw combination', async () => {
      const rows = await Model(usersTable, db_main)
        .where('status', 'active')
        .whereRaw('id > ?', [0])
        .get();

      assert.strictEqual(rows.length, 1);
    });

    // 6. Beberapa parameter dalam raw SQL
    await test('V1 whereRaw multiple bindings', async () => {
      const rows = await Model(usersTable, db_main)
        .whereRaw('id BETWEEN ? AND ?', [1, 2])
        .get();

      assert.strictEqual(rows.length, 2);
    });

    // 7. Raw SQL statis dengan fungsi database
    await test('V1 whereRaw database function', async () => {
      const rows = await Model(usersTable, db_main)
        .whereRaw('LENGTH(name) > 3')
        .get();

      assert.strictEqual(rows.length, 2);
    });

    // 8. Builder tetap dapat digunakan kembali
    await test('V1 builder reuse after get', async () => {
      const builder = Model(usersTable, db_main);

      const first = await builder
        .where('id', 1)
        .get();

      const second = await builder
        .where('id', 2)
        .get();

      assert.strictEqual(first[0].name, 'Andi');
      assert.strictEqual(second[0].name, 'Budi');
    });

  } finally {
    await cleanup();
  }
}

run()
  .then(() => {
    console.log('\nCompatibility tests passed.');
  })
  .catch(err => {
    console.error('\nCompatibility tests failed.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await db_main.end();
  });
