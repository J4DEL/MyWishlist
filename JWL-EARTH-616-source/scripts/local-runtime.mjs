import { readFile, mkdir, rm, writeFile, stat } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

export async function localRuntime(directory, secrets) {
  await mkdir(directory, { recursive: true });
  const media = join(directory, 'media');
  await mkdir(media, { recursive: true });
  const db = new DatabaseSync(join(directory, 'wishlist.sqlite'));
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS local_migrations (file TEXT PRIMARY KEY)');
  const journal = JSON.parse(await readFile('drizzle/meta/_journal.json', 'utf8'));
  for (const migration of journal.entries) {
    if (db.prepare('SELECT 1 FROM local_migrations WHERE file=?').get(migration.tag)) continue;
    db.exec('BEGIN');
    try {
      db.exec(await readFile(`drizzle/${migration.tag}.sql`, 'utf8'));
      db.prepare('INSERT INTO local_migrations VALUES(?)').run(migration.tag);
      db.exec('COMMIT');
    } catch (failure) {
      db.exec('ROLLBACK');
      throw failure;
    }
  }
  function prepare(sql, values = []) {
    const statement = db.prepare(sql);
    return {
      bind: (...next) => prepare(sql, next),
      first: () => statement.get(...values) ?? null,
      all: () => ({ results: statement.all(...values) }),
      run: () => ({ meta: statement.run(...values) }),
    };
  }
  const extensions = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
  function filePath(key) {
    if (!/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/.test(key)) throw new Error('Invalid media key');
    return join(media, key);
  }
  function metadata(key) {
    return { httpMetadata: { contentType: extensions[key.split('.').at(-1)] } };
  }
  return {
    ...secrets,
    DB: {
      prepare,
      batch(statements) {
        db.exec('BEGIN');
        try {
          const result = statements.map((statement) => statement.all());
          db.exec('COMMIT');
          return result;
        } catch (failure) {
          db.exec('ROLLBACK');
          throw failure;
        }
      },
    },
    BUCKET: {
      async put(key, bytes) { await writeFile(filePath(key), bytes); },
      async delete(key) { await rm(filePath(key), { force: true }); },
      async head(key) {
        try { await stat(filePath(key)); return metadata(key); }
        catch (failure) { if (failure.code === 'ENOENT') return null; throw failure; }
      },
      async get(key) {
        try { return { ...metadata(key), body: await readFile(filePath(key)) }; }
        catch (failure) { if (failure.code === 'ENOENT') return null; throw failure; }
      },
    },
    close: () => db.close(),
  };
}
