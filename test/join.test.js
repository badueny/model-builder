
const assert = require('node:assert/strict');
const { Model } = require('../index');

function run() {
  console.log('Testing JOIN API...\n');

  // INNER JOIN standar
  assert.match(
    Model('users')
      .join('posts', 'users.id = posts.user_id')
      ._buildSQL(),
    /INNER JOIN `posts` ON `users`\.`id` = `posts`\.`user_id`/
  );
  console.log('✓ INNER JOIN');

  // LEFT JOIN standar
  assert.match(
    Model('users')
      .leftJoin('posts', 'users.id = posts.user_id')
      ._buildSQL(),
    /LEFT JOIN `posts` ON `users`\.`id` = `posts`\.`user_id`/
  );
  console.log('✓ LEFT JOIN');

  // Alias tabel
  assert.match(
    Model('users AS u')
      .join('posts AS p', 'u.id = p.user_id')
      ._buildSQL(),
    /INNER JOIN `posts` AS `p` ON `u`\.`id` = `p`\.`user_id`/
  );
  console.log('✓ JOIN table alias');

  // Database.table
  assert.match(
    Model('app.users')
      .join('app.posts', 'users.id = posts.user_id')
      ._buildSQL(),
    /INNER JOIN `app`\.`posts`/
  );
  console.log('✓ JOIN database.table');

  // Multi-condition AND / OR
  assert.match(
    Model('users')
      .join(
        'posts',
        'users.id = posts.user_id AND users.id > posts.id'
      )
      ._buildSQL(),
    /AND/
  );
  console.log('✓ JOIN multiple conditions');

  // Raw JOIN
  assert.match(
    Model('users')
      .joinRaw(
        'posts',
        'users.id = posts.user_id AND posts.deleted_at IS NULL'
      )
      ._buildSQL(),
    /posts\.deleted_at IS NULL/
  );
  console.log('✓ JOIN raw');

  // Raw LEFT JOIN
  assert.match(
    Model('users')
      .leftJoinRaw(
        'posts',
        'users.id = posts.user_id AND posts.status = 1'
      )
      ._buildSQL(),
    /LEFT JOIN.*posts\.status = 1/
  );
  console.log('✓ LEFT JOIN raw');

  // Invalid table
  assert.throws(() => {
    Model('users').join('posts; DROP TABLE users', 'users.id = posts.user_id');
  });
  console.log('✓ Invalid JOIN table rejected');

  // Invalid condition
  assert.throws(() => {
    Model('users').join('posts', '1=1; DROP TABLE users');
  });
  console.log('✓ Invalid JOIN condition rejected');

  // Empty raw condition
  assert.throws(() => {
    Model('users').joinRaw('posts', '');
  });
  console.log('✓ Empty JOIN raw rejected');

  console.log('\nAll JOIN tests passed!');
}

try {
  run();
} catch (err) {
  console.error('\nTEST FAILED:', err);
  process.exitCode = 1;
}
