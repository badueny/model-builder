function getDefaultDb() {
  return require('../../../../config/db'); //← Sesuaikan dengan lokasi konfig awal db
} 

function groupBy(rows, key) {
  const grouped = new Map();

  for (const row of rows) {
    const value = row[key];

    if (!grouped.has(value)) {
      grouped.set(value, []);
    }

    grouped.get(value).push(row);
  }

  return grouped;
}

function escapeIdentifier(identifier) {
  if (typeof identifier !== 'string' || !identifier.trim()) {
    throw new TypeError('SQL identifier harus berupa string');
  }

  const parts = identifier.trim().split('.');

  return parts.map((part, index) => {
    // Wildcard hanya boleh di posisi terakhir
    if (part === '*') {
      if (index !== parts.length - 1) {
        throw new Error(`Invalid SQL identifier: ${identifier}`);
      }

      return '*';
    }

    if (!/^[a-zA-Z_][a-zA-Z0-9_$]*$/.test(part)) {
      throw new Error(`Invalid SQL identifier: ${identifier}`);
    }

    return `\`${part}\``;
  }).join('.');
}

function escapeTableReference(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError('Nama tabel tidak valid');
  }

  const match = value.trim().match(
    /^([a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_$]*))?$/i
  );

  if (!match) {
    throw new Error(`Invalid table reference: ${value}`);
  }

  const table = escapeIdentifier(match[1]);

  return match[2]
    ? `${table} AS ${escapeIdentifier(match[2])}`
    : table;
}

function escapeJoinCondition(condition) {
  if (typeof condition !== 'string' || !condition.trim()) {
    throw new TypeError('JOIN condition tidak valid');
  }

  const parts = condition.trim().split(/\s+(AND|OR)\s+/i);

  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return part.toUpperCase();
    }

    const match = part.trim().match(
      /^([a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)*)\s*(=|<>|!=|<=|>=|<|>)\s*([a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)*)$/
    );

    if (!match) {
      throw new Error(`Invalid JOIN condition: ${part}`);
    }

    return `${escapeIdentifier(match[1])} ${match[2]} ${escapeIdentifier(match[3])}`;
  }).join(' ');
}

function normalizeWhereOperator(operator) {
  if (typeof operator !== 'string') {
    throw new TypeError('Operator SQL harus berupa string');
  }

  const op = operator.trim().toUpperCase();

  const allowed = [
    '=', '!=', '<>', '>', '>=', '<', '<=',
    'LIKE', 'NOT LIKE'
  ];

  if (!allowed.includes(op)) {
    throw new Error(`Invalid WHERE operator: ${operator}`);
  }

  return op;
}

function escapeHavingExpression(expression) {
  if (typeof expression !== 'string' || !expression.trim()) {
    throw new TypeError('HAVING expression harus berupa string');
  }

  const match = expression.trim().match(
    /^((?:(?:COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(?:\*|[a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)*)\s*\))|(?:[a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)*))\s*(=|!=|<>|>=|<=|>|<|LIKE|NOT LIKE)\s*\?$/i
  );

  if (!match) {
    throw new Error(`Invalid HAVING condition: ${expression}`);
  }

  let column = match[1].trim();
  const operator = normalizeWhereOperator(match[2]);

  const aggregate = column.match(
    /^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(\*|[a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)*)\s*\)$/i
  );

  if (aggregate) {
    const arg = aggregate[2] === '*'
      ? '*'
      : escapeIdentifier(aggregate[2]);

    column = `${aggregate[1].toUpperCase()}(${arg})`;
  } else {
    column = escapeIdentifier(column);
  }

  return `${column} ${operator} ?`;
}

function aggregateQuery(builder, fn, column = '*', alias = 'total') {
  const allowedFunctions = [
    'COUNT', 'SUM', 'AVG', 'MIN', 'MAX'
  ];

  fn = String(fn).toUpperCase();

  if (!allowedFunctions.includes(fn)) {
    throw new Error(`Invalid aggregate function: ${fn}`);
  }

  const safeColumn = column === '*'
    ? '*'
    : escapeIdentifier(column);

  if (
    typeof alias !== 'string' ||
    !/^[a-zA-Z_][a-zA-Z0-9_$]*$/.test(alias)
  ) {
    throw new Error(`Invalid aggregate alias: ${alias}`);
  }

  const query = builder.clone();

  query._select = `${fn}(${safeColumn}) AS ${escapeIdentifier(alias)}`;

  const runner = query.conn || getDefaultDb();

  return runner.query(query._buildSQL(), query._values)
    .then(([rows]) => {
      builder._reset();
      return rows[0]?.[alias] ?? 0;
    });
}

class Model {
  constructor(table, conn = null) {
    this.table = table;
    this.conn = conn; // ← koneksi manual (transaksi), jika ada
    this._select = '*';
    this._joins = '';
    this._wheres = '';
    this._groupBy = '';
    this._having = '';
    this._orderBy = '';
    this._limit = '';
    this._auditTable = null;
    this._auditMeta = {};
    this._values = [];
    this._withs = []; //Relasi
  }

  /*───────BASIC SELECT──────*/
  //update select;
  select(columns = '*') {
    if (typeof columns === 'string') {
      // Kompatibilitas v1: string langsung dianggap SQL expression
      this._select = columns;

   } else if (Array.isArray(columns)) {
      this._select = columns
        .map(col => {
          if (typeof col !== 'string' || !col.trim()) {
            throw new TypeError('SELECT column harus berupa string');
          }

          return this._wrapIfNeeded(col);
        })
        .join(', ');

    } else if (typeof columns === 'object' && columns !== null) {
      this._select = Object.entries(columns)
        .map(([col, alias]) => {
          if (
            typeof alias !== 'string' ||
            !/^[a-zA-Z_][a-zA-Z0-9_$]*$/.test(alias)
          ) {
            throw new Error(`Invalid SELECT alias: ${alias}`);
          }

          const expression = col.trim();

          const isRawSubquery =
            expression.startsWith('(') &&
            expression.endsWith(')');

          const safeExpression = isRawSubquery
            ? expression
            : this._wrapIfNeeded(expression);

          return `${safeExpression} AS ${escapeIdentifier(alias)}`;
        })
        .join(', ');

    } else {
      this._select = '*';
    }

    return this;
  }
  /*───────── SELECT RAW ─────────*/

  /*Model('users')
    .selectRaw('NOW() AS current_time')
    .get();*/

  selectRaw(sql) {
    if (typeof sql !== 'string' || !sql.trim()) {
      throw new TypeError('SELECT raw harus berupa string');
    }

    this._select = sql.trim();

    return this;
  }

  _wrapIfNeeded(col) {
    if (typeof col !== 'string' || !col.trim()) {
      throw new TypeError('Nama kolom harus berupa string');
    }

    const value = col.trim();

    // Identifier biasa
    if (
      value === '*' ||
      /^[a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*|\.\*)*$/.test(value)
    ) {
      return escapeIdentifier(value);
    }

    // Fungsi agregat yang didukung
    const aggregate = value.match(
      /^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(\*|[a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)?)\s*\)(?:\s+AS\s+([a-zA-Z_][a-zA-Z0-9_$]*))?$/i
    );

    if (aggregate) {
      const fn = aggregate[1].toUpperCase();

      const column = aggregate[2] === '*'
        ? '*'
        : escapeIdentifier(aggregate[2]);

      const alias = aggregate[3]
        ? ` AS ${escapeIdentifier(aggregate[3])}`
        : '';

      return `${fn}(${column})${alias}`;
    }

    // Fungsi DATE untuk kompatibilitas v1
    const dateFunction = value.match(
      /^DATE\s*\(\s*([a-zA-Z_][a-zA-Z0-9_$]*(?:\.[a-zA-Z_][a-zA-Z0-9_$]*)?)\s*\)$/i
    );

    if (dateFunction) {
      escapeIdentifier(dateFunction[1]); // Validasi identifier
      return value;
    }

    throw new Error(`Invalid SELECT expression: ${value}`);
  }

  /*───────── JOIN ─────────*/
  join(table, on) {
    this._joins += ` INNER JOIN ${escapeTableReference(table)} ON ${escapeJoinCondition(on)}`;
    return this;
  }

  leftJoin(table, on) {
    this._joins += ` LEFT JOIN ${escapeTableReference(table)} ON ${escapeJoinCondition(on)}`;
    return this;
  }


  joinRaw(table, on) {
    if (typeof on !== 'string' || !on.trim()) {
      throw new TypeError('JOIN raw condition harus berupa string');
    }

    this._joins += ` INNER JOIN ${escapeTableReference(table)} ON ${on.trim()}`;
    return this;
  }

  leftJoinRaw(table, on) {
    if (typeof on !== 'string' || !on.trim()) {
      throw new TypeError('LEFT JOIN raw condition harus berupa string');
    }

    this._joins += ` LEFT JOIN ${escapeTableReference(table)} ON ${on.trim()}`;
    return this;
  }


  /*───────── WHERE ─────────*/

  where(column, value) {
    if (typeof column === 'object' && column !== null && !Array.isArray(column)) {
      for (const [key, val] of Object.entries(column)) {
        this.where(key, val);
      }
      return this;
    }

    const col = escapeIdentifier(column);

    this._wheres += this._wheres
      ? ` AND ${col} = ?`
      : `WHERE ${col} = ?`;

    this._values.push(value);
    return this;
  }

  whereWithOperator(column, operator, value) {
    if (arguments.length === 2) {
      value = operator;
      operator = '=';
    }

    const col = escapeIdentifier(column);
    const op = normalizeWhereOperator(operator);

    this._wheres += this._wheres
      ? ` AND ${col} ${op} ?`
      : `WHERE ${col} ${op} ?`;

    this._values.push(value);
    return this;
  }

  whereOp(column, operator, value) {
    return this.whereWithOperator(column, operator, value);
  }

  whereNot(column, value) {
    return this.whereOp(column, '!=', value);
  }

  whereMultiOp(conditions = []) {
    for (const cond of conditions) {
      const { column, operator = '=', value } = cond;
      const col = escapeIdentifier(column);
      const op = String(operator).trim().toUpperCase();

      if (op === 'IN' || op === 'NOT IN') {
        if (!Array.isArray(value)) {
          throw new TypeError(`${op} membutuhkan array`);
        }

        if (!value.length) continue;

        const placeholders = value.map(() => '?').join(', ');

        this._wheres += this._wheres
          ? ` AND ${col} ${op} (${placeholders})`
          : `WHERE ${col} ${op} (${placeholders})`;

        this._values.push(...value);
        continue;
      }

      const validOp = normalizeWhereOperator(op);

      this._wheres += this._wheres
        ? ` AND ${col} ${validOp} ?`
        : `WHERE ${col} ${validOp} ?`;

      this._values.push(value);
    }

    return this;
  }

  orWhere(column, value) {
    const col = escapeIdentifier(column);

    this._wheres += this._wheres
      ? ` OR ${col} = ?`
      : `WHERE ${col} = ?`;

    this._values.push(value);
    return this;
  }

  orWhereWithOperator(column, operator, value) {
    if (arguments.length === 2) {
      value = operator;
      operator = '=';
    }

    const col = escapeIdentifier(column);
    const op = normalizeWhereOperator(operator);

    this._wheres += this._wheres
      ? ` OR ${col} ${op} ?`
      : `WHERE ${col} ${op} ?`;

    this._values.push(value);
    return this;
  }

  orWhereOp(column, operator, value) {
    return this.orWhereWithOperator(column, operator, value);
  }

  orWhereMultiOp(conditions = []) {
    if (!conditions.length) return this;

    const parts = [];

    for (const { column, operator = '=', value } of conditions) {
      const col = escapeIdentifier(column);
      const op = normalizeWhereOperator(operator);

      parts.push(`${col} ${op} ?`);
      this._values.push(value);
    }

    const clause = parts.join(' OR ');

    this._wheres += this._wheres
      ? ` AND (${clause})`
      : `WHERE (${clause})`;

    return this;
  }

  whereIn(column, values = []) {
    if (!Array.isArray(values) || values.length === 0) return this;

    const col = escapeIdentifier(column);
    const placeholders = values.map(() => '?').join(', ');

    this._wheres += this._wheres
      ? ` AND ${col} IN (${placeholders})`
      : `WHERE ${col} IN (${placeholders})`;

    this._values.push(...values);
    return this;
  }

  whereNotIn(column, values = []) {
    if (!Array.isArray(values) || values.length === 0) return this;

    const col = escapeIdentifier(column);
    const placeholders = values.map(() => '?').join(', ');

    this._wheres += this._wheres
      ? ` AND ${col} NOT IN (${placeholders})`
      : `WHERE ${col} NOT IN (${placeholders})`;

    this._values.push(...values);
    return this;
  }

  whereLikeAny(columns, search) {
    if (!Array.isArray(columns) || !search) return this;

    const likeClauses = columns.map(
      col => `${escapeIdentifier(col)} LIKE ?`
    );

    const likeValues = columns.map(() => `%${search}%`);

    this._wheres += this._wheres
      ? ` AND (${likeClauses.join(' OR ')})`
      : `WHERE (${likeClauses.join(' OR ')})`;

    this._values.push(...likeValues);
    return this;
  }

  whereNull(column) {
    const col = escapeIdentifier(column);

    this._wheres += this._wheres
      ? ` AND ${col} IS NULL`
      : `WHERE ${col} IS NULL`;

    return this;
  }

  whereNotNull(column) {
    const col = escapeIdentifier(column);

    this._wheres += this._wheres
      ? ` AND ${col} IS NOT NULL`
      : `WHERE ${col} IS NOT NULL`;

    return this;
  }

  /*───────────────────────────
  │ DYNAMIC CONDITIONS
  ───────────────────────────*/
  modify(cb) {
    cb(this);
    return this;
  }

  /* ───────── WHERE RAW ───────── */
  whereRaw(sqlFragment, vals = []) {
    // contoh: whereRaw('TIMESTAMPDIFF(MINUTE, waktu_proses, NOW()) > ?', [15])
    if (this._wheres) {
      this._wheres += ` AND (${sqlFragment})`;
    } else {
      this._wheres = `WHERE (${sqlFragment})`;
    }
    if (Array.isArray(vals)) {
      this._values.push(...vals);
    } else {
      this._values.push(vals);
    }
    return this;
  }

  /*───────────────────────────
  │ GROUP / HAVING / ORDER / LIMIT
  ───────────────────────────*/
  groupBy(cols) {
    if (!Array.isArray(cols)) cols = [cols];

    if (!cols.length) return this;

    const safeCols = cols.map(col => escapeIdentifier(col));

    this._groupBy = ` GROUP BY ${safeCols.join(', ')}`;

    return this;
  }

  
  having(cond, val) {
    if (val === undefined) {
      throw new TypeError('HAVING membutuhkan nilai parameter');
    }

    this._having = ` HAVING ${escapeHavingExpression(cond)}`;
    this._values.push(val);
    return this;
  }


  orderBy(col, dir = 'ASC') {
    const safeCol = escapeIdentifier(col);
    const direction = String(dir).toUpperCase();

    if (!['ASC', 'DESC'].includes(direction)) {
      throw new Error(`Invalid ORDER direction: ${dir}`);
    }

    this._orderBy = ` ORDER BY ${safeCol} ${direction}`;

    return this;
  }

  orderByMulti(orderArray = [], columnsArray = []) {
    const orders = [];

    const addOrder = (column, direction) => {
      if (!column || typeof column !== 'string') return;

      const safeCol = escapeIdentifier(column);
      const dir = String(direction || 'ASC').toUpperCase();

      if (!['ASC', 'DESC'].includes(dir)) {
        throw new Error(`Invalid ORDER direction: ${direction}`);
      }

      orders.push(`${safeCol} ${dir}`);
    };

    // DataTables mode
    if (Array.isArray(orderArray) && orderArray[0]?.column !== undefined) {
      for (const ord of orderArray) {
        const colIndex = Number(ord.column);
        const colName = columnsArray?.[colIndex]?.data;

        if (colName && typeof colName === 'string') {
          addOrder(colName, ord.dir);
        }
      }
    }

    // Manual mode
    else if (Array.isArray(orderArray) && Array.isArray(columnsArray)) {
      for (let i = 0; i < columnsArray.length; i++) {
        addOrder(columnsArray[i], orderArray[i]);
      }
    }

    if (orders.length) {
      this._orderBy = ` ORDER BY ${orders.join(', ')}`;
    }

    return this;
  }

  limit(n) {
    const value = Number(n);

    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError('Limit harus berupa integer minimal 0');
    }

    this._limit = ` LIMIT ${value}`;
    return this;
  }


  groupByRaw(expression) {
    if (typeof expression !== 'string' || !expression.trim()) {
      throw new TypeError('GROUP BY raw harus berupa string');
    }

    this._groupBy = ` GROUP BY ${expression.trim()}`;
    return this;
  }

  havingRaw(expression, values = []) {
    if (typeof expression !== 'string' || !expression.trim()) {
      throw new TypeError('HAVING raw harus berupa string');
    }

    if (!Array.isArray(values)) {
      throw new TypeError('HAVING raw values harus berupa array');
    }

    this._having = ` HAVING ${expression.trim()}`;
    this._values.push(...values);
    return this;
  }

  orderByRaw(expression) {
    if (typeof expression !== 'string' || !expression.trim()) {
      throw new TypeError('ORDER BY raw harus berupa string');
    }

    this._orderBy = ` ORDER BY ${expression.trim()}`;
    return this;
  }


  /*──────────── preped Param ──────────
  │ prependParam(value) – menambahkan nilai ke awal array _values
  |
  │ Catatan: ini berguna untuk mengatur urutan parameter query SQL didalam select 
  │ Contoh:
  │   const model = Model('table a');
  │   model.select({'a.name':'name',['(SELECT COUNT(*) FROM tableb WHERE extra_coloumn = ?']: 'total'}).where('id', 1).prependParam('extra_value').get();
  │   // SQL: SELECT a.name AS name, (SELECT COUNT(*) FROM tableb WHERE extra_coloumn = ?) AS total FROM table a WHERE id = ?
  │   // _values: ['extra_value'], 1]  
  │   // Ini akan memastikan 'extra_value' ada di awal _values
  | GUNAKAN prependParam(['extra_value_1','extra_value_2']); //jika query select lebih dari satu
  ───────────────────────────*/
  prependParam(value) {
    if (Array.isArray(value)) {
    this._values = [...value, ...this._values];
    } else {
      this._values.unshift(value);
    }
    return this;
  }

  /*───────────────────────────
  │ CLONE  
  │  – duplikasi state builder (berguna untuk count(), exists(), dsb.)
  ───────────────────────────*/
  clone() {
    const dup = new Model(this.table, this.conn);

    dup._select = Array.isArray(this._select)
      ? [...this._select]
      : this._select;

    dup._joins = Array.isArray(this._joins)
      ? [...this._joins]
      : this._joins;

    dup._wheres = Array.isArray(this._wheres)
      ? [...this._wheres]
      : this._wheres;

    dup._groupBy = Array.isArray(this._groupBy)
      ? [...this._groupBy]
      : this._groupBy;

    dup._having = Array.isArray(this._having)
      ? [...this._having]
      : this._having;

    dup._orderBy = Array.isArray(this._orderBy)
      ? [...this._orderBy]
      : this._orderBy;

    dup._limit = this._limit;
    dup._values = [...this._values];

    dup._withs = this._withs.map(rel => ({
      ...rel,

      ...(Array.isArray(rel.select) && {
        select: [...rel.select]
      }),

      ...(Array.isArray(rel.params) && {
        params: [...rel.params]
      }),

      ...(rel.alias && {
        alias: { ...rel.alias }
      })
    }));

    // Konfigurasi audit
    dup._auditTable = this._auditTable;
    dup._auditMeta = { ...this._auditMeta };

    // Konteks transaksi
    dup._inTransaction = this._inTransaction;

    return dup;
  }

  /*───────────────────────────
  │ BUILD & DEBUG
  ───────────────────────────*/
  _buildSQL() {
    return `SELECT ${this._select} FROM ${escapeTableReference(this.table)}${this._joins}${this._wheres ? ' ' + this._wheres : ''}${this._groupBy}${this._having}${this._orderBy}${this._limit}`;
  } 

  debug() { console.log(this._buildSQL()); console.log(this._values); return this; }

  /*───────────────────────────
  │ Fungsi Relasi hasMany, hasManyRaw, belongsTo, hasOne
  ───────────────────────────*/
  with(relationName, options = {}) {
    this._withs = this._withs || [];
    this._withs.push({ name: relationName, ...options });
    return this;
  }
  
  /*───────────────────────────
  │ GETTERS
  ───────────────────────────*/
  async _loadRelations(rows, relations = []) {
    if (!relations.length || !rows.length) return rows;

    // Pindahkan ke sini seluruh blok pemrosesan relasi
    // dari get(), mulai dari:
    // // --- Handle relasi hasMany
    //
    // sampai:
    // // --- Handle relasi hasOne
     // --- Handle relasi hasMany : inject array---
    if (relations.length && rows.length) {
      for (const rel of relations) {
        if (rel.type === 'hasMany') {
          const localValues = [...new Set(rows.map(r => r[rel.localKey]))];
          if (localValues.length === 0) continue;
  
          // Build query child
          let childQuery = new Model(
              rel.relationName,
              this.conn
            ).whereIn(rel.foreignKey, localValues);
          if (rel.select) childQuery = childQuery.select(rel.select);
          const children = await childQuery.get();

          if (rel.alias) {
            for (const child of children) {
              for (const [oldKey, newKey] of Object.entries(rel.alias)) {
                if (child.hasOwnProperty(oldKey)) {
                  child[newKey] = child[oldKey];
                  delete child[oldKey];
                }
              }
            }
          }
  
          // Kelompokkan children berdasarkan foreign key
          const groupedChildren = groupBy(children, rel.foreignKey);

          // Inject hasil relasi ke tiap row
          for (const row of rows) {
            row[rel.name] = groupedChildren.get(row[rel.localKey]) || [];
          }
        }
      }
    }

    // ---- Handle Relasi Belongsto : inject 1 objek ---
    for (const rel of relations) {
      if (rel.type === 'belongsTo') {
        const foreignValues = [...new Set(rows.map(r => r[rel.foreignKey]))];
        if (foreignValues.length === 0) continue;
    
        // Ambil data parent
        let parentQuery = new Model(rel.relationName, this.conn).whereIn(rel.ownerKey, foreignValues);
        if (rel.select) parentQuery = parentQuery.select(rel.select);
        const parents = await parentQuery.get();

        if (rel.alias) {
          for (const child of parents) {
            for (const [oldKey, newKey] of Object.entries(rel.alias)) {
              if (child.hasOwnProperty(oldKey)) {
                child[newKey] = child[oldKey];
                delete child[oldKey];
              }
            }
          }
        }
    
        // Inject hasil parent ke tiap baris
        const parentMap = new Map(
          parents.map(parent => [parent[rel.ownerKey], parent])
        );

        for (const row of rows) {
          row[rel.name] = parentMap.get(row[rel.foreignKey]) || null;
        }
      }
    }

    // --- Handle relasi hasManyRaw : inject array hasil dari subquery manual ---
    for (const rel of relations) {
      if (rel.type === 'hasManyRaw') {
        const localValues = [...new Set(rows.map(row => row[rel.localKey]))];
        if (localValues.length === 0) continue;    
       
        const inClause = localValues.map(() => '?').join(',');

        const query = `
          SELECT * FROM (${rel.sql}) AS sub
          WHERE ${escapeIdentifier(rel.foreignKey)} IN (${inClause})
        `;

        const params = [
          ...(rel.params || []),
          ...localValues
        ];

        const [children] = await (this.conn || getDefaultDb()).query(
          query,
          params
        );

        // Inject relasi ke masing-masing row
        const groupedChildren = groupBy(children, rel.foreignKey);
        for (const row of rows) {
          row[rel.name] = groupedChildren.get(row[rel.localKey]) || [];
        }
      }
    }

    // --- Handle relasi hasOne : inject 1 objek anak ---
    for (const rel of relations) {
      if (rel.type === 'hasOne') {
        const localValues = [...new Set(rows.map(row => row[rel.localKey]))];
        if (localValues.length === 0) continue;
    
        let childQuery = new Model(rel.relationName, this.conn).whereIn(rel.foreignKey, localValues);
        if (rel.select) childQuery = childQuery.select(rel.select);
        const children = await childQuery.get();

        if (rel.alias) {
          for (const child of children) {
            for (const [oldKey, newKey] of Object.entries(rel.alias)) {
              if (child.hasOwnProperty(oldKey)) {
                child[newKey] = child[oldKey];
                delete child[oldKey];
              }
            }
          }
        }
    
        const childMap = new Map(
          children.map(child => [child[rel.foreignKey], child])
        );

        for (const row of rows) {
          row[rel.name] = childMap.get(row[rel.localKey]) || null;
        }
      }
    }

    return rows;
  }

  async get() {
    const relations = [...this._withs];

    const [rows] = await (this.conn || getDefaultDb()).query(
      this._buildSQL(),
      this._values
    );

    await this._loadRelations(rows, relations);

    this._reset();

    return rows;
  }
  
  async first() {
    const query = this.clone();
    query.limit(1);

    const r = await query.get();

    this._reset();

    return Array.isArray(r) && r.length ? r[0] : null;
  }

 
  /*───────────────────────────
  │ EXISTS – boolean cepat 🔹 NEW
  ───────────────────────────*/
  async exists() {
    const query = this.clone();

    query._select = '1';
    query.limit(1);

    const runner = query.conn || getDefaultDb();

    const [rows] = await runner.query(
      query._buildSQL(),
      query._values
    );

    const result = rows.length > 0;

    this._reset();

    return result;
  }

  /*───────────────────────────
    │ PLUCK – ambil satu kolom semua baris
    ───────────────────────────*/
  async pluck(column) {
    const query = this.clone().select(column);
    const rows = await query.get();

    const result = rows.map(row => row[column]);

    this._reset();

    return result;
  }

  /*───────────────────────────
  │ PAGINATE 
  ───────────────────────────*/
  async paginate(page = 1, perPage = 10) {
    page = Number(page);
    perPage = Number(perPage);

    if (!Number.isInteger(page) || page < 1) {
      throw new TypeError('Page harus berupa integer minimal 1');
    }

    if (!Number.isInteger(perPage) || perPage < 1) {
      throw new TypeError('PerPage harus berupa integer minimal 1');
    }

    const offset = (page - 1) * perPage;

    const baseSql = `
      FROM ${escapeTableReference(this.table)}
      ${this._joins}
      ${this._wheres}
    `;

    const sql = `
      SELECT ${this._select}
      ${baseSql}
      ${this._groupBy}
      ${this._having}
      ${this._orderBy}
      LIMIT ? OFFSET ?
    `;

    const values = [...this._values, perPage, offset];
    const runner = this.conn || getDefaultDb();

    const [data] = await runner.query(sql, values);

    const countSql = this._groupBy
      ? `
        SELECT COUNT(*) AS total
        FROM (
          SELECT 1
          ${baseSql}
          ${this._groupBy}
          ${this._having}
        ) AS _cnt
      `
      : `
        SELECT COUNT(*) AS total
        ${baseSql}
        ${this._having}
      `;

    const [countResult] = await runner.query(
      countSql,
      this._values
    );

    const total = Number(countResult[0]?.total || 0);
    const lastPage = Math.ceil(total / perPage);

    await this._loadRelations(data, [...this._withs]);

    this._reset();

    return {
      data,
      total,
      page,
      perPage,
      lastPage
    };
  }

  /*───────────────────────────
  │ COUNT / SUM / AVG  / MIN / MAX
  ───────────────────────────*/

  async count(column = '*') {
    return aggregateQuery(this, 'COUNT', column, 'total');
  }

  async sum(column) {
    return aggregateQuery(this, 'SUM', column, 'total');
  }

  async avg(column) {
    return aggregateQuery(this, 'AVG', column, 'average');
  }

  async min(column) {
    return aggregateQuery(this, 'MIN', column, 'minimum');
  }

  async max(column) {
    return aggregateQuery(this, 'MAX', column, 'maximum');
  }

  /*─────── TRANSACTIONS ──────────
  │ INSERT / BULK INSERT / UPSERT  / UPDATE / DELETE
  ───────────────────────────*/

    /* ---------- INSERT ---------- */
  async insert(data = {}) {
    const cols = Object.keys(data);

    if (!cols.length) {
      throw new Error('insert() membutuhkan data');
    }

    const safeCols = cols.map(escapeIdentifier);
    const vals = Object.values(data);
    const ph = cols.map(() => '?').join(', ');

    const sql = `
      INSERT INTO ${escapeTableReference(this.table)}
      (${safeCols.join(', ')})
      VALUES (${ph})
    `;

    const runner = this.conn || getDefaultDb();
    const [res] = await runner.query(sql, vals);

    await this._logAudit('insert', {
      record_id: res.insertId,
      after: data
    });

    this._reset();

    return res.insertId;
  }

  /* ---------- BULK INSERT ---------- */
  async insertMany(rows = []) {
    if (!Array.isArray(rows) || rows.length === 0) return 0;

    const cols = Object.keys(rows[0]);

    if (!cols.length) {
      throw new Error('insertMany membutuhkan kolom');
    }

    for (const row of rows) {
      if (
        Object.keys(row).length !== cols.length ||
        cols.some(col => !Object.hasOwn(row, col))
      ) {
        throw new Error('Struktur kolom setiap row harus sama');
      }
    }

    const safeCols = cols.map(escapeIdentifier);
    const phRow = `(${cols.map(() => '?').join(', ')})`;
    const phAll = rows.map(() => phRow).join(', ');
    const vals = rows.flatMap(row => cols.map(col => row[col]));

    const sql = `
      INSERT INTO ${escapeTableReference(this.table)}
      (${safeCols.join(', ')})
      VALUES ${phAll}
    `;

    const runner = this.conn || getDefaultDb();
    const [res] = await runner.query(sql, vals);

    await this._logAudit('insertMany', {
      after: rows
    });

    this._reset();

    return res.affectedRows;
  }

  /* ---------- INSERT or UPDATE (UPSERT) ---------- */
  async insertUpdate(data = {}, conflictCols = []) {
    const cols = Object.keys(data);

    if (!cols.length) {
      throw new Error('insertUpdate membutuhkan data');
    }

    const safeCols = cols.map(escapeIdentifier);

    const updateCols = cols.filter(
      col => !conflictCols.includes(col)
    );

    const updates = updateCols.map(col => {
      const safeCol = escapeIdentifier(col);
      return `${safeCol} = VALUES(${safeCol})`;
    });

    // Jika semua kolom masuk conflictCols,
    // gunakan no-op update agar tetap valid sebagai UPSERT.
    if (!updates.length) {
      const safeCol = safeCols[0];
      updates.push(`${safeCol} = ${safeCol}`);
    }

    const ph = cols.map(() => '?').join(', ');

    const sql = `
      INSERT INTO ${escapeTableReference(this.table)}
      (${safeCols.join(', ')})
      VALUES (${ph})
      ON DUPLICATE KEY UPDATE ${updates.join(', ')}
    `;

    const runner = this.conn || getDefaultDb();
    const [result] = await runner.query(sql, Object.values(data));

    await this._logAudit('insertUpdate', {
      record_id: result.insertId || null,
      after: data
    });

    this._reset();

    return result;
  }

  /* ---------- BULK UPSERT ---------- */   
  async upsertMany(rows = [], updateCols = []) {
    if (!Array.isArray(rows) || rows.length === 0) return 0;

    const cols = Object.keys(rows[0]);

    if (!cols.length) {
      throw new Error('upsertMany membutuhkan kolom');
    }

    for (const row of rows) {
      if (
        Object.keys(row).length !== cols.length ||
        cols.some(col => !Object.hasOwn(row, col))
      ) {
        throw new Error('Struktur kolom setiap row harus sama');
      }
    }

    if (!updateCols.length) {
      updateCols = cols.slice(1);
    }

    const invalidCols = updateCols.filter(
      col => !cols.includes(col)
    );

    if (invalidCols.length) {
      throw new Error('updateCols berisi kolom yang tidak tersedia');
    }

    const safeCols = cols.map(escapeIdentifier);

    const updates = updateCols.map(col => {
      const safeCol = escapeIdentifier(col);
      return `${safeCol} = VALUES(${safeCol})`;
    });

    if (!updates.length) {
      const safeCol = safeCols[0];
      updates.push(`${safeCol} = ${safeCol}`);
    }

    const phRow = `(${cols.map(() => '?').join(', ')})`;
    const phAll = rows.map(() => phRow).join(', ');
    const vals = rows.flatMap(row => cols.map(col => row[col]));

    const sql = `
      INSERT INTO ${escapeTableReference(this.table)}
      (${safeCols.join(', ')})
      VALUES ${phAll}
      ON DUPLICATE KEY UPDATE ${updates.join(', ')}
    `;

    const runner = this.conn || getDefaultDb();
    const [res] = await runner.query(sql, vals);

    await this._logAudit('upsertMany', {
      after: rows
    });

    this._reset();

    return res.affectedRows;
  }


  /* ---------- UPDATE ---------- */
  async update(data = {}) {
    if (!this._wheres) {
      throw new Error('update() membutuhkan where()!');
    }

    const cols = Object.keys(data);

    if (!cols.length) {
      throw new Error('update() membutuhkan data');
    }

    const safeCols = cols.map(escapeIdentifier);

    const before = await this.clone().get();

    const setClause = safeCols
      .map(col => `${col} = ?`)
      .join(', ');

    const sql = `
      UPDATE ${escapeTableReference(this.table)}
      SET ${setClause}
      ${this._wheres}
    `;

    const vals = [...Object.values(data), ...this._values];

    const runner = this.conn || getDefaultDb();
    const [res] = await runner.query(sql, vals);

    const after = before.map(row => ({
      ...row,
      ...data
    }));

    await this._logAudit('update', {
      record_id: before.length === 1
        ? before[0].id || null
        : null,
      before,
      after
    });

    this._reset();

    return res.affectedRows;
  }

  /* ---------- DELETE ---------- */
  async delete() {
    if (!this._wheres) {
      throw new Error('delete() membutuhkan where()!');
    }

    const before = await this.clone().get();

    const sql = `
      DELETE FROM ${escapeTableReference(this.table)}
      ${this._wheres}
    `;

    const runner = this.conn || getDefaultDb();
    const [res] = await runner.query(sql, this._values);

    await this._logAudit('delete', {
      record_id: before.length === 1
        ? before[0].id || null
        : null,
      before
    });

    this._reset();

    return res.affectedRows;
  }

  /* ---------- INCREMENT / DECREMENT ---------- */            // 🔹 NEW
  
  /* ---------- INCREMENT / DECREMENT ---------- */
  async increment(column, amount = 1) {
    if (!this._wheres) {
      throw new Error('increment() membutuhkan where()!');
    }

    if (!Number.isFinite(Number(amount))) {
      throw new TypeError('Amount harus berupa angka valid');
    }

    const numericAmount = Number(amount);
    const safeColumn = escapeIdentifier(column);

    // Ambil data sebelum perubahan untuk audit
    const before = await this.clone().get();

    const sql = `
      UPDATE ${escapeTableReference(this.table)}
      SET ${safeColumn} = ${safeColumn} + ?
      ${this._wheres}
    `;

    const vals = [numericAmount, ...this._values];
    const runner = this.conn || getDefaultDb();

    const [res] = await runner.query(sql, vals);

    // Bentuk data setelah perubahan
    const after = before.map(row => ({
      ...row,
      [column]: Number(row[column]) + numericAmount
    }));

    // Catat audit
    await this._logAudit(
      numericAmount < 0 ? 'decrement' : 'increment',
      {
        record_id: before.length === 1
          ? before[0].id || null
          : null,
        before,
        after
      }
    );

    this._reset();
    return res.affectedRows;
  }

  async decrement(column, amount = 1) {
    return this.increment(column, -Number(amount));
  }


  /*───────────────────────────
  │ AUDIT LOGGING – untuk mencatat perubahan data 🔹 NEW
  ───────────────────────────*/
  /*(table, meta = {}) {
    this._auditTable = table;
    this._auditMeta = meta;
    return this;
  }*/
  enableAudit(table, meta = {}) {
    this._auditTable = table;
    this._auditMeta = { ...meta };
    return this;
  }

  async _logAudit(
      action,
      { record_id = null, before = null, after = null } = {}
    ) {
      if (!this._auditTable) return;

      const data = {
        table_name: this.table,
        action,
        record_id,
        before_data: before ? JSON.stringify(before) : null,
        after_data: after ? JSON.stringify(after) : null,
        user_id: this._auditMeta?.userId || null,
        created_at: new Date()
      };

      const cols = Object.keys(data);
      const safeTable = escapeTableReference(this._auditTable);
      const safeCols = cols.map(escapeIdentifier);
      const placeholders = cols.map(() => '?').join(', ');

      const sql = `
        INSERT INTO ${safeTable}
        (${safeCols.join(', ')})
        VALUES (${placeholders})
      `;

      const runner = this.conn || getDefaultDb();

      try {
        try {
          await runner.query(sql, Object.values(data));
        } catch (err) {
          const missingTable =
            err.code === 'ER_NO_SUCH_TABLE' ||
            err.errno === 1146;

          if (!missingTable) throw err;

          // Jangan menjalankan DDL di dalam transaksi.
          if (this._inTransaction) {
            throw new Error(
              `Tabel audit ${this._auditTable} harus tersedia sebelum transaksi`
            );
          }

          await runner.query(`
            CREATE TABLE IF NOT EXISTS ${safeTable} (
              id INT AUTO_INCREMENT PRIMARY KEY,
              table_name VARCHAR(255),
              action VARCHAR(250),
              record_id VARCHAR(36),
              before_data JSON,
              after_data JSON,
              user_id CHAR(36),
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
          `);

          await runner.query(sql, Object.values(data));
        }
      } catch (err) {
        // Dalam transaksi, biarkan error memicu rollback.
        if (this._inTransaction) throw err;

        // Operasi utama sudah berhasil, tetapi audit gagal.
        const originalCode = err.code;

        err.originalCode = originalCode;
        err.code = 'AUDIT_LOG_FAILED_AFTER_COMMIT';
        err.operationCommitted = true;
        err.auditAction = action;

        throw err;
      }
    }


  
  /*──────── RESET ─────────*/  
  _reset() {
    this._select = '*';
    this._joins = '';
    this._wheres = '';
    this._groupBy = '';
    this._having = '';
    this._orderBy = '';
    this._limit = '';
    this._values = [];
    this._withs = [];
  }
}


module.exports = (table, conn = null) => new Model(table, conn);

