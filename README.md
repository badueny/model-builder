# Model Builder v2.0.0

Lightweight MySQL/MariaDB Query Builder for Node.js.

Model Builder adalah library query builder berbasis Node.js yang menggunakan `mysql2/promise`. Library ini menyediakan API chainable untuk membangun query SQL, mengelola relasi antartabel, transaksi database, pagination, bulk operations, aggregate, dan audit logging.

Dikembangkan oleh **BitDev.ID**.

## Fitur

- Chainable query builder.
- SELECT dengan identifier, alias, dan raw expression.
- INNER JOIN dan LEFT JOIN.
- WHERE, OR WHERE, IN, NOT IN, LIKE, NULL, dan raw conditions.
- GROUP BY, HAVING, ORDER BY, dan LIMIT.
- Relasi `hasMany`, `hasManyRaw`, `belongsTo`, dan `hasOne`.
- Getter: `get()`, `first()`, `exists()`, dan `pluck()`.
- Pagination termasuk relasi.
- Aggregate: `count()`, `sum()`, `avg()`, `min()`, dan `max()`.
- Insert, bulk insert, upsert, update, dan delete.
- Increment dan decrement.
- Transaction callback dengan commit dan rollback otomatis.
- Audit logging dengan dukungan transaksi.
- Clone query builder.
- Validasi identifier SQL.
- Parameter binding.
- Debug SQL.

---

## 1. Instalasi

### Instalasi dari GitHub

Instal versi stabil terbaru dari branch default:

```bash
npm install github:badueny/model-builder
```

Instal versi tertentu:

```bash
npm install github:badueny/model-builder#v2.0.0
```

Instal versi pengembangan:

```bash
npm install github:badueny/model-builder#feature/v2.1.0
```

Instalasi menggunakan GitHub memerlukan Git tersedia pada environment.

### Dependency

Model Builder menggunakan:

```bash
npm install mysql2
```

**Rekomendasi:** Untuk aplikasi produksi, gunakan Git tag versi tertentu agar perubahan pada branch utama tidak otomatis mengubah dependency aplikasi.

---

## 2. Konfigurasi Database

Model Builder menggunakan `mysql2/promise`.

Contoh konfigurasi `config/db.js`:

```js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'database_name',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;
```

Sesuaikan fungsi `getDefaultDb()` pada:

- `src/Model.js`
- `src/withTransaction.js`

dengan lokasi konfigurasi database aplikasi.

---

## 3. Import

```js
const {
  Model,
  withTransaction
} = require('model-builder');
```

Public exports:

- `Model(table, conn = null)`
- `withTransaction(callback, pool = null)`

`Model()` digunakan untuk membuat query builder.

`withTransaction()` digunakan untuk menjalankan beberapa operasi dalam satu transaksi database.

---

## 4. SELECT

### SELECT dasar

```js
const users = await Model('users')
  .select(['id', 'name', 'email'])
  .get();
```

### SELECT dengan alias

```js
const users = await Model('users')
  .select({
    id: 'user_id',
    name: 'user_name'
  })
  .get();
```

### SELECT string

SELECT string tetap didukung untuk kompatibilitas API v1.

```js
const users = await Model('users')
  .select('id, name, email')
  .get();
```

String tersebut diperlakukan sebagai ekspresi SQL. Gunakan hanya SQL yang dikendalikan developer.

### SELECT raw

```js
const users = await Model('users')
  .selectRaw('NOW() AS current_time')
  .get();
```

### SELECT expression

Array SELECT mendukung ekspresi yang dikenali builder, termasuk fungsi agregat dan `DATE()`.

```js
const reports = await Model('orders')
  .select([
    'DATE(created_at)',
    'COUNT(*) AS total'
  ])
  .get();
```

Untuk ekspresi SQL lainnya gunakan `selectRaw()`.

---

## 5. WHERE

### WHERE dasar

```js
const users = await Model('users')
  .where('status', 'active')
  .where('verified', 1)
  .get();
```

### WHERE object

```js
const users = await Model('users')
  .where({
    status: 'active',
    verified: 1
  })
  .get();
```

### WHERE dengan operator

```js
const users = await Model('users')
  .whereOp('age', '>=', 18)
  .whereOp('status', '!=', 'blocked')
  .get();
```

`whereWithOperator()` juga tersedia untuk penggunaan operator pembanding.

### OR WHERE

```js
const users = await Model('users')
  .where('status', 'active')
  .orWhere('status', 'pending')
  .get();
```

### WHERE IN

```js
const users = await Model('users')
  .whereIn('id', [1, 2, 3])
  .get();
```

### WHERE NOT IN

```js
const users = await Model('users')
  .whereNotIn('role', ['guest'])
  .get();
```

### WHERE LIKE ANY

Pencarian beberapa kolom sekaligus.

```js
const users = await Model('users')
  .whereLikeAny(
    ['name', 'email'],
    'budi'
  )
  .get();
```

### WHERE NULL

```js
const users = await Model('users')
  .whereNull('deleted_at')
  .get();
```

### WHERE NOT NULL

```js
const users = await Model('users')
  .whereNotNull('email')
  .get();
```

### WHERE RAW

Gunakan parameter binding untuk nilai dinamis.

```js
const queues = await Model('queues')
  .whereRaw(
    'TIMESTAMPDIFF(MINUTE, waktu_proses, NOW()) > ?',
    [15]
  )
  .get();
```

---

## 6. JOIN

### INNER JOIN

```js
const users = await Model('users')
  .join(
    'roles',
    'users.role_id = roles.id'
  )
  .select([
    'users.id',
    'users.name',
    'roles.name'
  ])
  .get();
```

### LEFT JOIN

```js
const users = await Model('users')
  .leftJoin(
    'profiles',
    'users.id = profiles.user_id'
  )
  .get();
```

### JOIN RAW

Untuk kondisi JOIN yang lebih kompleks:

```js
const users = await Model('users')
  .joinRaw(
    'roles',
    'users.role_id = roles.id AND roles.active = 1'
  )
  .get();
```

Tersedia juga:

```js
leftJoinRaw(table, on)
```

Raw condition harus berasal dari SQL yang dikendalikan developer.

---

## 7. GROUP BY, HAVING, ORDER BY

### GROUP BY dan HAVING

```js
const reports = await Model('orders')
  .select([
    'customer_id',
    'COUNT(*) AS total'
  ])
  .groupBy('customer_id')
  .having('COUNT(*) > ?', 5)
  .orderBy('total', 'DESC')
  .get();
```

### Raw variants

```js
const reports = await Model('orders')
  .selectRaw(
    'DATE(created_at) AS tanggal, COUNT(*) AS total'
  )
  .groupByRaw('DATE(created_at)')
  .havingRaw('COUNT(*) > ?', [5])
  .orderByRaw('tanggal DESC')
  .get();
```

### Multiple ORDER BY

Manual mode:

```js
const users = await Model('users')
  .orderByMulti(
    ['DESC', 'ASC'],
    ['created_at', 'name']
  )
  .get();
```

DataTables mode:

```js
const users = await Model('users')
  .orderByMulti(
    [
      { column: 0, dir: 'asc' },
      { column: 1, dir: 'desc' }
    ],
    [
      { data: 'name' },
      { data: 'created_at' }
    ]
  )
  .get();
```

Pastikan kolom sorting berasal dari whitelist aplikasi.

### LIMIT

```js
const users = await Model('users')
  .orderBy('id', 'DESC')
  .limit(10)
  .get();
```

---

## 8. Getter

### get()

Mengambil seluruh baris.

```js
const users = await Model('users').get();
```

### first()

Mengambil satu baris pertama atau `null`.

```js
const user = await Model('users')
  .where('id', 1)
  .first();
```

### exists()

Memeriksa keberadaan data dan mengembalikan boolean.

```js
const exists = await Model('users')
  .where('email', 'budi@example.com')
  .exists();
```

### pluck()

Mengambil nilai dari satu kolom.

```js
const emails = await Model('users')
  .pluck('email');
```

---

## 9. Relations

Relasi dikonfigurasi menggunakan:

```js
with(relationName, options)
```

### hasMany

Contoh satu user memiliki banyak post.

```js
const users = await Model('users')
  .with('posts', {
    type: 'hasMany',
    relationName: 'posts',
    localKey: 'id',
    foreignKey: 'user_id',
    select: [
      'id',
      'user_id',
      'title'
    ]
  })
  .get();
```

Hasil relasi dimasukkan sebagai array pada properti `posts`.

### belongsTo

Contoh setiap post memiliki satu user.

```js
const posts = await Model('posts')
  .with('author', {
    type: 'belongsTo',
    relationName: 'users',
    foreignKey: 'user_id',
    ownerKey: 'id',
    select: ['id', 'name']
  })
  .get();
```

Hasil relasi dimasukkan sebagai objek `author`, atau `null`.

### hasOne

Contoh user memiliki satu profile.

```js
const users = await Model('users')
  .with('profile', {
    type: 'hasOne',
    relationName: 'user_profiles',
    localKey: 'id',
    foreignKey: 'user_id',
    select: [
      'id',
      'user_id',
      'alamat',
      'telp'
    ]
  })
  .get();
```

### Alias kolom relasi

```js
const users = await Model('users')
  .with('profile', {
    type: 'hasOne',
    relationName: 'user_profiles',
    localKey: 'id',
    foreignKey: 'user_id',
    select: [
      'id',
      'user_id',
      'alamat'
    ],
    alias: {
      alamat: 'address'
    }
  })
  .get();
```

### hasManyRaw

Untuk relasi menggunakan query SQL manual.

```js
const users = await Model('users')
  .with('active_posts', {
    type: 'hasManyRaw',
    relationName: 'posts',
    localKey: 'id',
    foreignKey: 'user_id',
    sql: `
      SELECT *
      FROM posts
      WHERE status = ?
    `,
    params: ['active']
  })
  .get();
```

Query relasi menggunakan parameter `params` untuk binding dan dikaitkan dengan foreign key.

**Keamanan:** SQL pada `hasManyRaw` harus ditulis oleh developer. Jangan memasukkan input pengguna secara langsung ke dalam SQL.

### Relations dengan pagination

```js
const result = await Model('users')
  .with('posts', {
    type: 'hasMany',
    relationName: 'posts',
    localKey: 'id',
    foreignKey: 'user_id',
    select: ['id', 'user_id', 'title']
  })
  .paginate(1, 10);
```

Data relasi dimuat pada baris data pagination.

---

## 10. Pagination

```js
const result = await Model('users')
  .where('status', 'active')
  .orderBy('created_at', 'DESC')
  .paginate(1, 10);
```

Struktur hasil:

```js
{
  data: [],
  total: 100,
  page: 1,
  perPage: 10,
  lastPage: 10
}
```

Parameter:

- `page`: nomor halaman, default `1`.
- `perPage`: jumlah data per halaman, default `10`.

Pagination juga mendukung relasi melalui `with()`.

---

## 11. Aggregate

### COUNT

```js
const total = await Model('users')
  .where('status', 'active')
  .count();
```

### SUM

```js
const totalIncome = await Model('orders')
  .sum('amount');
```

### AVG

```js
const average = await Model('products')
  .avg('price');
```

### MIN dan MAX

```js
const minimum = await Model('products')
  .min('price');

const maximum = await Model('products')
  .max('price');
```

Method aggregate yang tersedia:

- `count()`
- `sum(column)`
- `avg(column)`
- `min(column)`
- `max(column)`

---

## 12. Insert dan Write Operations

### insert()

```js
const insertId = await Model('users')
  .insert({
    name: 'Budi',
    email: 'budi@example.com'
  });
```

Mengembalikan `insertId`.

### insertMany()

```js
const affectedRows = await Model('users')
  .insertMany([
    {
      name: 'Budi',
      email: 'budi@example.com'
    },
    {
      name: 'Ani',
      email: 'ani@example.com'
    }
  ]);
```

Mengembalikan `affectedRows`.

### insertUpdate()

INSERT atau UPDATE jika terjadi duplicate key.

```js
const result = await Model('users')
  .insertUpdate(
    {
      email: 'budi@example.com',
      name: 'Budi Update'
    },
    ['email']
  );
```

Parameter kedua `conflictCols` menentukan kolom yang tidak dimasukkan ke bagian UPDATE.

### upsertMany()

```js
const affectedRows = await Model('users')
  .upsertMany(
    [
      { id: 1, name: 'Budi' },
      { id: 2, name: 'Ani' }
    ],
    ['name']
  );
```

Parameter kedua adalah `updateCols`.

Jika tidak ditentukan, implementasi menggunakan semua kolom selain kolom pertama.

### update()

UPDATE wajib menggunakan WHERE.

```js
const affectedRows = await Model('users')
  .where('id', 1)
  .update({
    name: 'Budi Updated'
  });
```

### delete()

DELETE wajib menggunakan WHERE.

```js
const affectedRows = await Model('users')
  .where('id', 1)
  .delete();
```

### increment()

```js
await Model('products')
  .where('id', 1)
  .increment('stock', 10);
```

### decrement()

```js
await Model('products')
  .where('id', 1)
  .decrement('stock', 2);
```

Jumlah default increment dan decrement adalah `1`.

Keduanya wajib menggunakan WHERE.

---

## 13. Transaction

Gunakan `withTransaction()` untuk menjalankan beberapa operasi dalam satu transaksi database.

```js
await withTransaction(async (conn, Model) => {

  await Model('users').insert({
    name: 'Budi',
    email: 'budi@example.com'
  });

  await Model('accounts')
    .where('user_id', 1)
    .increment('balance', 100000);

});
```

Jika seluruh callback berhasil, transaksi akan di-commit.

Jika terjadi error, transaksi akan di-rollback.

Callback menerima:

- `conn`: koneksi transaksi.
- `Model`: factory Model yang otomatis menggunakan koneksi transaksi tersebut.

### Menggunakan pool sendiri

```js
await withTransaction(
  async (conn, Model) => {

    await Model('users').insert({
      name: 'Ani'
    });

  },
  pool
);
```

Jika parameter `pool` tidak diberikan, Model Builder menggunakan konfigurasi database default.

### Relasi dalam transaksi

Query relasi menggunakan koneksi transaksi yang sama sehingga dapat membaca data yang belum di-commit.

```js
await withTransaction(async (conn, Model) => {

  const users = await Model('users')
    .with('posts', {
      type: 'hasMany',
      relationName: 'posts',
      localKey: 'id',
      foreignKey: 'user_id'
    })
    .get();

});
```

---

## 14. Audit Logging

Audit logging digunakan untuk mencatat aktivitas perubahan data.

```js
await Model('users')
  .enableAudit('audit_logs', {
    userId: 'UUID-USER'
  })
  .where('id', 1)
  .update({
    name: 'Budi Updated'
  });
```

Audit tersedia pada operasi:

- `insert`
- `insertMany`
- `insertUpdate`
- `upsertMany`
- `update`
- `delete`
- `increment`
- `decrement`

Data audit mencakup:

- `table_name`
- `action`
- `record_id`
- `before_data`
- `after_data`
- `user_id`
- `created_at`

### Struktur tabel audit

Jika tabel audit belum tersedia, Model Builder dapat membuatnya otomatis saat operasi audit dilakukan di luar transaksi.

Struktur tabel yang dibuat:

```sql
CREATE TABLE audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  table_name VARCHAR(255),
  action VARCHAR(250),
  record_id VARCHAR(36),
  before_data JSON,
  after_data JSON,
  user_id CHAR(36),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Persistensi konfigurasi audit

Konfigurasi audit tetap melekat pada builder setelah reset query.

Untuk mengganti konfigurasi audit, panggil kembali `enableAudit()` dengan tabel dan metadata yang baru.

### Audit dalam transaksi

Tabel audit harus tersedia sebelum transaksi dimulai.

Jangan mengandalkan pembuatan tabel audit otomatis di dalam transaksi karena operasi DDL MySQL dapat menyebabkan implicit commit.

Contoh:

```js
await withTransaction(async (conn, Model) => {

  await Model('users')
    .enableAudit('audit_logs', {
      userId: 'UUID-USER'
    })
    .where('id', 1)
    .update({
      name: 'Budi Updated'
    });

});
```

Jika audit gagal dalam transaksi, error diteruskan sehingga transaksi dapat di-rollback.

### Penanganan kegagalan audit

**Dalam transaksi:**

- Kegagalan audit diteruskan sebagai error.
- Transaksi dapat di-rollback.
- Perubahan data dan audit dibatalkan bersama.

**Di luar transaksi:**

Operasi utama mungkin sudah berhasil sebelum pencatatan audit gagal.

Error akan memiliki properti:

```js
{
  code: 'AUDIT_LOG_FAILED_AFTER_COMMIT',
  operationCommitted: true
}
```

Karena itu, jangan menganggap operasi utama gagal hanya berdasarkan error audit tersebut.

---

## 15. Dynamic Conditions

Gunakan `modify()` untuk membangun kondisi secara dinamis.

```js
const users = await Model('users')
  .where('status', 'active')
  .modify(query => {

    if (keyword) {
      query.whereLikeAny(
        ['name', 'email'],
        keyword
      );
    }

    if (role) {
      query.where('role', role);
    }

  })
  .get();
```

---

## 16. Parameter SQL

Gunakan parameter binding untuk nilai dinamis.

```js
const users = await Model('users')
  .whereRaw('age >= ?', [18])
  .get();
```

Untuk raw SELECT, JOIN, GROUP BY, HAVING, dan ORDER BY, pastikan ekspresi SQL ditulis oleh developer dan tidak berasal langsung dari input pengguna.

Identifier seperti nama tabel dan kolom divalidasi oleh builder pada method yang menggunakan identifier escaping.

### prependParam()

Digunakan untuk menambahkan parameter ke awal array binding.

Berguna ketika query SELECT memiliki subquery dengan placeholder sebelum parameter WHERE.

```js
const users = await Model('users')
  .select({
    name: 'name',
    '(SELECT COUNT(*) FROM posts WHERE posts.user_id = users.id AND posts.status = ?)': 'total_posts'
  })
  .where('status', 'active')
  .prependParam('published')
  .get();
```

Bisa juga mengirim beberapa parameter:

```js
query.prependParam([
  'value_1',
  'value_2'
]);
```

Urutan parameter harus mengikuti urutan placeholder SQL.

---

## 17. Clone dan Debug

### clone()

Menduplikasi state query builder tanpa mengubah builder asal.

```js
const query = Model('users')
  .where('status', 'active');

const total = await query.clone().count();

const users = await query.get();
```

Clone mempertahankan konfigurasi query, koneksi, audit, dan konteks transaksi.

Array parameter relasi juga disalin agar perubahan pada clone tidak mengubah builder asal.

### debug()

Menampilkan SQL dan parameter ke console.

```js
Model('users')
  .where('status', 'active')
  .debug();
```

---

## 18. Builder Lifecycle

Model Builder v2.0.0 menerapkan lifecycle reset setelah operasi berhasil.

### Reset otomatis

State query dibersihkan setelah operasi berikut berhasil:

- `get()`
- `first()`
- `exists()`
- `pluck()`
- `paginate()`
- Operasi write yang berhasil.

### Jika query gagal

Jika query atau proses pemuatan relasi gagal, state builder dipertahankan agar dapat diperiksa atau digunakan kembali.

### Konfigurasi yang dipertahankan

Reset hanya membersihkan state query.

Konfigurasi berikut tetap melekat:

- Koneksi database.
- Konteks transaksi.
- Konfigurasi audit.

### Contoh

```js
const query = Model('users')
  .where('status', 'active');

const users = await query.get();

// State query sudah di-reset.

const activeUsers = await query
  .where('status', 'active')
  .get();
```

Jika query awal perlu dipertahankan untuk operasi berikutnya, gunakan `clone()`.

---

## 19. Keamanan

Beberapa prinsip penggunaan:

1. Gunakan parameter binding (`?`) untuk nilai dinamis.
2. Jangan meneruskan input pengguna secara langsung ke method raw.
3. Batasi kolom sorting DataTables menggunakan whitelist.
4. `select(string)` tetap mempertahankan perilaku SQL expression mentah dari v1. Gunakan hanya untuk SQL yang dikendalikan developer.
5. `selectRaw()`, `joinRaw()`, `leftJoinRaw()`, `whereRaw()`, `groupByRaw()`, `havingRaw()`, dan `orderByRaw()` merupakan API raw. Validasi input sebelum menggunakannya.
6. Jangan menggunakan `update()` atau `delete()` tanpa kondisi WHERE.
7. Gunakan koneksi transaksi yang disediakan callback `withTransaction()` untuk seluruh operasi dalam transaksi.

---

## 20. API Reference

### Query Builder

| Method | Keterangan |
|---|---|
| `select(columns)` | Memilih kolom |
| `selectRaw(sql)` | SELECT raw |
| `join(table, on)` | INNER JOIN |
| `leftJoin(table, on)` | LEFT JOIN |
| `joinRaw(table, on)` | INNER JOIN raw condition |
| `leftJoinRaw(table, on)` | LEFT JOIN raw condition |
| `where(column, value)` | WHERE |
| `whereOp(column, operator, value)` | WHERE dengan operator |
| `whereWithOperator(column, operator, value)` | WHERE dengan operator |
| `orWhere(column, value)` | OR WHERE |
| `orWhereOp(column, operator, value)` | OR WHERE dengan operator |
| `whereIn(column, values)` | WHERE IN |
| `whereNotIn(column, values)` | WHERE NOT IN |
| `whereLikeAny(columns, search)` | LIKE beberapa kolom |
| `whereNull(column)` | IS NULL |
| `whereNotNull(column)` | IS NOT NULL |
| `whereRaw(sql, values)` | WHERE raw |
| `groupBy(columns)` | GROUP BY |
| `groupByRaw(expression)` | GROUP BY raw |
| `having(condition, value)` | HAVING |
| `havingRaw(expression, values)` | HAVING raw |
| `orderBy(column, direction)` | ORDER BY |
| `orderByMulti(orders, columns)` | Multiple ORDER BY |
| `orderByRaw(expression)` | ORDER BY raw |
| `limit(n)` | LIMIT |
| `with(name, options)` | Relasi |
| `modify(callback)` | Kondisi dinamis |
| `prependParam(value)` | Menambah parameter di awal |

### Getter dan Aggregate

| Method | Keterangan |
|---|---|
| `get()` | Mengambil semua data |
| `first()` | Mengambil satu data |
| `exists()` | Memeriksa keberadaan data |
| `pluck(column)` | Mengambil satu kolom |
| `paginate(page, perPage)` | Pagination |
| `count(column)` | COUNT |
| `sum(column)` | SUM |
| `avg(column)` | AVG |
| `min(column)` | MIN |
| `max(column)` | MAX |

### Write Operations

| Method | Keterangan |
|---|---|
| `insert(data)` | INSERT |
| `insertMany(rows)` | Bulk INSERT |
| `insertUpdate(data, conflictCols)` | INSERT / UPDATE |
| `upsertMany(rows, updateCols)` | Bulk UPSERT |
| `update(data)` | UPDATE |
| `delete()` | DELETE |
| `increment(column, amount)` | Increment |
| `decrement(column, amount)` | Decrement |

### Lifecycle dan Audit

| Method | Keterangan |
|---|---|
| `enableAudit(table, meta)` | Mengaktifkan audit |
| `clone()` | Duplikasi builder |
| `debug()` | Debug SQL |
| `_reset()` | Reset state internal builder |

### Transaction

| Function | Keterangan |
|---|---|
| `withTransaction(callback, pool)` | Menjalankan transaksi |

---

## 21. Versioning dan Release

Model Builder menggunakan Semantic Versioning:

`MAJOR.MINOR.PATCH`

Contoh:

- `v2.0.0`: major release.
- `v2.0.1`: patch atau perbaikan bug tanpa perubahan API yang tidak kompatibel.
- `v2.1.0`: penambahan fitur yang tetap kompatibel.
- `v3.0.0`: perubahan besar yang tidak kompatibel.

Setiap versi stabil sebaiknya diterbitkan menggunakan Git tag dan GitHub Release.

### Contoh instalasi versi tertentu

```bash
npm install github:badueny/model-builder#v2.0.0
```

### Rekomendasi

Untuk aplikasi produksi, gunakan versi yang sudah diuji dan dipatok dengan Git tag.

Jangan menggunakan branch pengembangan untuk dependency aplikasi produksi.

---

## License

MIT License — Bebas digunakan dan dimodifikasi sesuai ketentuan lisensi.

---

**Model Builder v2.0.0**

Developed by [BitDev.ID](https://bitdev.id)

Repository: [github.com/badueny/model-builder](https://github.com/badueny/model-builder)