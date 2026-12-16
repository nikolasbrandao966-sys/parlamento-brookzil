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

const SCHEMA = `CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
