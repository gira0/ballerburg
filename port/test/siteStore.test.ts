// The relay's storage on the hosted site (site/store.js), on Node's SQLite in place of the Durable Object's.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

const { sqlStore } = await import(new URL('../../site/store.js', import.meta.url).href); // dist/test/ -> port/site/

test('records come back in order, per room, and old rooms are forgotten', () => {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec: (query: string, ...values: (string | number)[]) => {
      const rows = db.prepare(query).all(...values);
      return { toArray: () => rows };
    },
  };
  let time = 1000;
  const store = sqlStore(sql, 500, () => time);
  store.append('old', { k: 'lost', seat: 0 });
  store.write('a', [{ k: 'lost', seat: 1 }]);
  time = 1600;
  store.append('a', { k: 'lost', seat: 2 });
  store.write('b', [{ k: 'lost', seat: 3 }]);
  assert.deepEqual(store.load(), [[{ k: 'lost', seat: 1 }, { k: 'lost', seat: 2 }], [{ k: 'lost', seat: 3 }]]);
  store.write('a', [{ k: 'lost', seat: 4 }]);
  store.remove('b');
  assert.deepEqual(store.load(), [[{ k: 'lost', seat: 4 }]]);
});
