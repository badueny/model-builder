
const assert = require('assert');
const { db_main } = require('./config');
const Model = require('../src/Model');

const auditTable = 'test_audit_custom';

async function setup() {
  await db_main.query('DROP TABLE IF EXISTS test_users');

  await db_main.query(`
    CREATE TABLE test_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100),
      email VARCHAR(150),
      active TINYINT DEFAULT 1
    )
  `);

  await db_main.query(`DROP TABLE IF EXISTS \`${auditTable}\``);
}

async function cleanup() {
  await db_main.query('DROP TABLE IF EXISTS test_users');
  await db_main.query(`DROP TABLE IF EXISTS \`${auditTable}\``);
}

async function getLogs() {
  const [rows] = await db_main.query(
    `SELECT * FROM \`${auditTable}\` ORDER BY id`
  );
  return rows;
}

async function run() {
  console.log('Testing Audit Logging...');

  await setup();

  try {
    const meta = { userId: '123' };

    const builder = Model('users').enableAudit('audit_logs', meta);

    meta.userId = '999';

    assert.equal(builder._auditMeta.userId, '123');
    console.log('Meta Audit Log');

    // 1. Custom audit table + auto create
    await Model('test_users', db_main)
      .enableAudit(auditTable, { userId: 'tester-001' })
      .insert({ name: 'Awenk', email: 'awenk@test.local' });

    let logs = await getLogs();

    assert.strictEqual(logs.length, 1);
    assert.strictEqual(logs[0].action, 'insert');
    assert.strictEqual(logs[0].user_id, 'tester-001');

    console.log('✓ Custom audit table + auto create');

    // 2. Bulk insert
    await Model('test_users', db_main)
      .enableAudit(auditTable)
      .insertMany([
        { name: 'User 2', email: 'user2@test.local' },
        { name: 'User 3', email: 'user3@test.local' }
      ]);

    logs = await getLogs();
    assert.strictEqual(logs.length, 2);
    assert.strictEqual(logs[1].action, 'insertMany');

    console.log('✓ InsertMany audit');

    // 3. InsertUpdate
    await Model('test_users', db_main)
      .enableAudit(auditTable)
      .insertUpdate({
        name: 'Awenk',
        email: 'awenk-new@test.local'
      });

    logs = await getLogs();
    assert.strictEqual(logs.length, 3);
    assert.strictEqual(logs[2].action, 'insertUpdate');

    console.log('✓ InsertUpdate audit');

    // 4. UpsertMany
    await Model('test_users', db_main)
      .enableAudit(auditTable)
      .upsertMany([
        { name: 'User 2', email: 'user2-new@test.local' },
        { name: 'User 4', email: 'user4@test.local' }
      ]);

    logs = await getLogs();
    assert.strictEqual(logs.length, 4);
    assert.strictEqual(logs[3].action, 'upsertMany');

    console.log('✓ UpsertMany audit');

    // 5. Update multiple records
    await Model('test_users', db_main)
      .enableAudit(auditTable)
      .where('active', 1)
      .update({ active: 0 });

    logs = await getLogs();
    
    
    const updateLog = logs[4];
   const before = typeof updateLog.before_data === 'string'
    ? JSON.parse(updateLog.before_data)
    : updateLog.before_data;

    const after = typeof updateLog.after_data === 'string'
    ? JSON.parse(updateLog.after_data)
    : updateLog.after_data;

    assert.strictEqual(updateLog.action, 'update');
    assert.ok(Array.isArray(before));
    assert.ok(Array.isArray(after));
    assert.ok(before.length >= 1);
    assert.ok(after.every(row => row.active === 0));

    console.log('✓ Update multiple records audit');

    // 6. Delete multiple records
    await Model('test_users', db_main)
      .enableAudit(auditTable)
      .where('active', 0)
      .delete();

    logs = await getLogs();

    console.table(logs.map(log => ({
        id: log.id,
        action: log.action,
        table_name: log.table_name
        })));

    const deleteLog = logs[5];
    const deleted = typeof deleteLog.before_data === 'string'
    ? JSON.parse(deleteLog.before_data)
    : deleteLog.before_data;

    assert.strictEqual(deleteLog.action, 'delete');
    assert.ok(Array.isArray(deleted));
    assert.ok(deleted.length >= 1);
    assert.strictEqual(deleteLog.after_data, null);

    console.log('✓ Delete multiple records audit');

    console.log('\nAll audit tests passed!');

    // 7. Audit rollback transaction
    const beforeCount = (await getLogs()).length;

    try {
    await require('../src/withTransaction')(
        async (conn) => {
        await Model('test_users', conn)
            .enableAudit(auditTable, { userId: 'tester-rollback' })
            .insert({
            name: 'Rollback User',
            email: 'rollback@test.local'
            });

        throw new Error('Force rollback');
        },
        db_main
    );
    } catch (err) {
    assert.strictEqual(err.message, 'Force rollback');
    }

    const [rollbackUser] = await db_main.query(
    'SELECT * FROM test_users WHERE email = ?',
    ['rollback@test.local']
    );

    const afterCount = (await getLogs()).length;

    assert.strictEqual(rollbackUser.length, 0);
    assert.strictEqual(afterCount, beforeCount);

    console.log('✓ Audit and data rollback together');
    

  } finally {
    await cleanup();
    await db_main.end();
  }
}

run().catch(err => {
  console.error('TEST FAILED:', err);
  process.exitCode = 1;
});
