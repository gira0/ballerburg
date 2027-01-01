// The relay's running matches in the Durable Object's SQLite (RoomStore of server/room.ts), so that they survive a
// deployment or an eviction. One row per record and no index besides the row id: the free plan limits rows written.
// A match writes a turn about twice a second, so the age of its newest row says when somebody was last in it.

/** `sql` is `ctx.storage.sql`. Rooms whose newest row is older than `keepMs` are forgotten. */
export function sqlStore(sql, keepMs, now = Date.now, warn = console.warn) {
  sql.exec('CREATE TABLE IF NOT EXISTS records (seq INTEGER PRIMARY KEY, room TEXT NOT NULL, at INTEGER NOT NULL, record TEXT NOT NULL)');
  /** A failed write must not end the matches that are running. */
  const attempt = (what) => {
    try {
      what();
    } catch (error) {
      warn(`match not stored: ${error.message}`);
    }
  };
  const append = (room, record) => sql.exec('INSERT INTO records (room, at, record) VALUES (?, ?, ?)', room, now(), JSON.stringify(record));
  const remove = (room) => sql.exec('DELETE FROM records WHERE room = ?', room);
  return {
    write: (room, records) => attempt(() => {
      remove(room);
      for (const record of records) append(room, record);
    }),
    append: (room, record) => attempt(() => void append(room, record)),
    remove: (room) => attempt(() => void remove(room)),
    load: () => {
      sql.exec('DELETE FROM records WHERE room IN (SELECT room FROM records GROUP BY room HAVING max(at) < ?)', now() - keepMs);
      const rooms = new Map();
      for (const { room, record } of sql.exec('SELECT room, record FROM records ORDER BY seq').toArray()) {
        if (!rooms.has(room)) rooms.set(room, []);
        rooms.get(room).push(JSON.parse(record));
      }
      return [...rooms.values()];
    },
  };
}
