import { readFile } from "node:fs/promises";
import path from "node:path";

export type Query = <T>(sql: string, params?: unknown[]) => Promise<T[]>;

export interface Db {
  query: Query;
  /** Verilen işi tek bir transaction içinde çalıştırır; hata olursa geri alır. */
  transaction<T>(work: (query: Query) => Promise<T>): Promise<T>;
  /** Birden çok komut içeren SQL dosyalarını çalıştırır. */
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

/** Gömülü PostgreSQL. Klasör verilmezse yalnızca bellekte çalışır (testler). */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const client = await PGlite.create(dataDir);
  return {
    query: async <T>(sql: string, params?: unknown[]) =>
      (await client.query<T>(sql, params)).rows,
    transaction: (work) =>
      client.transaction((tx) =>
        work(async <T>(sql: string, params?: unknown[]) => (await tx.query<T>(sql, params)).rows),
      ),
    exec: async (sql) => {
      await client.exec(sql);
    },
    close: () => client.close(),
  };
}

/** Gerçek PostgreSQL sunucusu (canlıda Neon). */
export async function createPgDb(connectionString: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString, max: 5 });
  return {
    query: async <T>(sql: string, params?: unknown[]) =>
      (await pool.query(sql, params)).rows as T[],
    transaction: async (work) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await work(
          async <T>(sql: string, params?: unknown[]) =>
            (await client.query(sql, params)).rows as T[],
        );
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    exec: async (sql) => {
      await pool.query(sql);
    },
    close: () => pool.end(),
  };
}

export async function installSchema(db: Db) {
  await db.exec(await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
}
