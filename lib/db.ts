import { mkdirSync } from "node:fs";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { createClient, type Client, type Transaction } from "@libsql/client";
import { DatabaseSync } from "node:sqlite";
import { seedDatabase } from "./seed";

export type DbValue = string | number | bigint | null | Uint8Array;

export type DbRunResult = {
  changes: number;
  lastInsertRowid: number;
};

export type DbApi = {
  all<T>(sql: string, ...params: DbValue[]): Promise<T[]>;
  get<T>(sql: string, ...params: DbValue[]): Promise<T | undefined>;
  run(sql: string, ...params: DbValue[]): Promise<DbRunResult>;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'DEPUTADO_FEDERAL', 'SENADOR', 'DEPUTADO_ESTADUAL')),
  party_id INTEGER REFERENCES parties(id) ON DELETE SET NULL,
  requested_party_id INTEGER REFERENCES parties(id) ON DELETE SET NULL,
  state TEXT,
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'ATIVO', 'REJEITADO')),
  created_at TEXT NOT NULL,
  approved_at TEXT,
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS parties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  sigla TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  number INTEGER NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#1f6b4a',
  ideology TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  leader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  vice_leader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS membership_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  party_id INTEGER NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'APROVADA', 'REJEITADA')),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('PL', 'PLP', 'PEC', 'EMENDA', 'REQ')),
  number INTEGER NOT NULL,
  year INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  text TEXT NOT NULL,
  justification TEXT NOT NULL DEFAULT '',
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin_house TEXT NOT NULL CHECK (origin_house IN ('CAMARA', 'SENADO', 'ASSEMBLEIA')),
  current_house TEXT NOT NULL CHECK (current_house IN ('CAMARA', 'SENADO', 'ASSEMBLEIA')),
  status TEXT NOT NULL DEFAULT 'RASCUNHO'
    CHECK (status IN ('RASCUNHO', 'PROTOCOLADO', 'EM_PAUTA', 'EM_VOTACAO', 'APROVADO', 'REJEITADO', 'PROMULGADA')),
  pauta_at TEXT,
  pauta_order INTEGER,
  voting_opened_at TEXT,
  voting_closed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (type, number, year)
);

CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proposal_id INTEGER NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  house TEXT NOT NULL CHECK (house IN ('CAMARA', 'SENADO', 'ASSEMBLEIA')),
  choice TEXT NOT NULL CHECK (choice IN ('SIM', 'NAO', 'ABSTENCAO')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (proposal_id, user_id)
);

CREATE TABLE IF NOT EXISTS elections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  house TEXT NOT NULL CHECK (house IN ('CAMARA', 'SENADO', 'ASSEMBLEIA')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA', 'ENCERRADA')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  closes_at TEXT,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS candidacies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position TEXT NOT NULL CHECK (position IN ('PRESIDENTE', 'VICE_PRESIDENTE', 'PRIMEIRO_SECRETARIO', 'SEGUNDO_SECRETARIO')),
  slogan TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (election_id, user_id)
);

CREATE TABLE IF NOT EXISTS election_votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  position TEXT NOT NULL CHECK (position IN ('PRESIDENTE', 'VICE_PRESIDENTE', 'PRIMEIRO_SECRETARIO', 'SEGUNDO_SECRETARIO')),
  voter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  candidacy_id INTEGER NOT NULL REFERENCES candidacies(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (election_id, position, voter_id)
);

CREATE TABLE IF NOT EXISTS mesa_membros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  house TEXT NOT NULL CHECK (house IN ('CAMARA', 'SENADO', 'ASSEMBLEIA')),
  position TEXT NOT NULL CHECK (position IN ('PRESIDENTE', 'VICE_PRESIDENTE', 'PRIMEIRO_SECRETARIO', 'SEGUNDO_SECRETARIO')),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  election_id INTEGER REFERENCES elections(id) ON DELETE SET NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mesa_active_position ON mesa_membros (house, position) WHERE active = 1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_membership_pending_user ON membership_requests (user_id) WHERE status = 'PENDENTE';
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users (role, status);
CREATE INDEX IF NOT EXISTS idx_users_party ON users (party_id);
CREATE INDEX IF NOT EXISTS idx_proposals_house_status ON proposals (current_house, status);
CREATE INDEX IF NOT EXISTS idx_proposals_author ON proposals (author_id);
CREATE INDEX IF NOT EXISTS idx_votes_proposal_house ON votes (proposal_id, house);
CREATE INDEX IF NOT EXISTS idx_elections_house_status ON elections (house, status);
CREATE INDEX IF NOT EXISTS idx_candidacies_election ON candidacies (election_id);
CREATE INDEX IF NOT EXISTS idx_election_votes_election ON election_votes (election_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
`;

const tursoUrl = process.env.TURSO_DATABASE_URL;
const tursoToken = process.env.TURSO_AUTH_TOKEN;
const useTurso = Boolean(tursoUrl);

let client: Client | null = null;
let localDb: DatabaseSync | null = null;

const txStorage = new AsyncLocalStorage<Transaction>();

function getTursoClient(): Client {
  if (!client) {
    client = createClient({ url: tursoUrl!, authToken: tursoToken });
  }
  return client;
}

function openLocalDatabase(): DatabaseSync {
  const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "parlamento.db");
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  return db;
}

let initPromise: Promise<void> | null = null;
let initializing = false;

async function ensurePhotoColumnLocal(db: DatabaseSync): Promise<void> {
  const userColumns = db.prepare("PRAGMA table_info(users)").all() as unknown as Array<{ name: string }>;
  if (!userColumns.some((column) => column.name === "photo_url")) {
    db.exec("ALTER TABLE users ADD COLUMN photo_url TEXT");
  }
}

async function ensurePhotoColumnTurso(c: Client): Promise<void> {
  const result = await c.execute("PRAGMA table_info(users)");
  const columns = result.rows as unknown as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "photo_url")) {
    await c.execute("ALTER TABLE users ADD COLUMN photo_url TEXT");
  }
}

async function init(): Promise<void> {
  initializing = true;
  try {
  if (useTurso) {
    const c = getTursoClient();
    await c.executeMultiple(SCHEMA);
    await ensurePhotoColumnTurso(c);
  } else {
    if (!localDb) localDb = openLocalDatabase();
    localDb.exec(SCHEMA);
    await ensurePhotoColumnLocal(localDb);
  }
  // seed
  const seeded = await get<{ value: string }>("SELECT value FROM meta WHERE key = 'seeded'");
  if (!seeded) {
    await transaction(async () => {
      await seedDatabase(dbApi);
    });
  }
  } finally {
    initializing = false;
  }
}

function ensureInit(): Promise<void> {
  if (initializing) return Promise.resolve();
  if (!initPromise) initPromise = init();
  return initPromise;
}

function normalizeParams(params: DbValue[]): unknown[] {
  return params.map((p) => (p instanceof Uint8Array ? p : p));
}

export async function all<T>(sql: string, ...params: DbValue[]): Promise<T[]> {
  await ensureInit();
  if (useTurso) {
    const tx = txStorage.getStore();
    const exec = tx || getTursoClient();
    const result = await exec.execute({ sql, args: normalizeParams(params) as any });
    return result.rows as unknown as T[];
  }
  const db = localDb!;
  const rows = db.prepare(sql).all(...params) as unknown as T[];
  return rows;
}

export async function get<T>(sql: string, ...params: DbValue[]): Promise<T | undefined> {
  await ensureInit();
  if (useTurso) {
    const tx = txStorage.getStore();
    const exec = tx || getTursoClient();
    const result = await exec.execute({ sql, args: normalizeParams(params) as any });
    return result.rows[0] as unknown as T | undefined;
  }
  const db = localDb!;
  return db.prepare(sql).get(...params) as unknown as T | undefined;
}

export async function run(sql: string, ...params: DbValue[]): Promise<DbRunResult> {
  await ensureInit();
  if (useTurso) {
    const tx = txStorage.getStore();
    const exec = tx || getTursoClient();
    const result = await exec.execute({ sql, args: normalizeParams(params) as any });
    return {
      changes: Number(result.rowsAffected ?? 0),
      lastInsertRowid: Number(result.lastInsertRowid ?? 0),
    };
  }
  const db = localDb!;
  const result = db.prepare(sql).run(...params);
  return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
}

export async function transaction<T>(fn: () => T | Promise<T>): Promise<T> {
  await ensureInit();
  if (useTurso) {
    const c = getTursoClient();
    const tx = await c.transaction("write");
    return txStorage.run(tx, async () => {
      try {
        const result = await fn();
        await tx.commit();
        return result;
      } catch (error) {
        try {
          await tx.rollback();
        } catch {
          // ignore
        }
        throw error;
      }
    });
  }
  const db = localDb!;
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = await fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore
    }
    throw error;
  }
}

export const dbApi: DbApi = { all, get, run };

const globalForBootstrap = globalThis as unknown as { __parlamentoBootstrapped?: boolean };

async function bootstrap(): Promise<void> {
  if (globalForBootstrap.__parlamentoBootstrapped) return;
  await ensureInit();
  globalForBootstrap.__parlamentoBootstrapped = true;
}

bootstrap().catch((err) => {
  console.error("bootstrap failed", err);
});
