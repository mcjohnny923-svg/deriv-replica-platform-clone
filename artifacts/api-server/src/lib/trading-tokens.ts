import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

// A trading token lets someone view an account and place trades on it, and
// nothing else. Only a hash of each token is stored, so nobody (including
// admin) can read a token again after it has been shown once.

export const TRADING_TOKEN_PREFIX = "nbt_";

type Actor = "owner" | "admin";

function rowsOf(result: unknown): any[] {
  const r = result as { rows?: any[] };
  return Array.isArray(r?.rows) ? r.rows : (result as any[]);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

let tablesReady: Promise<void> | null = null;

function ensureTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS trading_tokens (
          user_id integer PRIMARY KEY REFERENCES users(id),
          token_hash text NOT NULL UNIQUE,
          created_at timestamp NOT NULL DEFAULT now(),
          created_by text NOT NULL DEFAULT 'owner',
          last_used_at timestamp
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS trading_token_events (
          id serial PRIMARY KEY,
          user_id integer NOT NULL,
          action text NOT NULL,
          actor text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        )
      `);
    })().catch((err) => {
      tablesReady = null;
      throw err;
    });
  }
  return tablesReady;
}

async function logEvent(userId: number, action: string, actor: Actor) {
  await db.execute(
    sql`INSERT INTO trading_token_events (user_id, action, actor) VALUES (${userId}, ${action}, ${actor})`,
  );
}

// Creates a new token and turns off any older one. The token is returned
// once and never stored in readable form.
export async function createTradingToken(userId: number, actor: Actor): Promise<string> {
  await ensureTables();
  const token = TRADING_TOKEN_PREFIX + crypto.randomBytes(32).toString("hex");
  await db.execute(sql`
    INSERT INTO trading_tokens (user_id, token_hash, created_by)
    VALUES (${userId}, ${hashToken(token)}, ${actor})
    ON CONFLICT (user_id) DO UPDATE
      SET token_hash = EXCLUDED.token_hash,
          created_at = now(),
          created_by = EXCLUDED.created_by,
          last_used_at = NULL
  `);
  await logEvent(userId, "created", actor);
  return token;
}

export async function revokeTradingToken(userId: number, actor: Actor): Promise<boolean> {
  await ensureTables();
  const result = await db.execute(
    sql`DELETE FROM trading_tokens WHERE user_id = ${userId} RETURNING user_id`,
  );
  const existed = rowsOf(result).length > 0;
  if (existed) await logEvent(userId, "revoked", actor);
  return existed;
}

export async function getTradingTokenStatus(userId: number) {
  await ensureTables();
  const rows = rowsOf(
    await db.execute(
      sql`SELECT created_at, created_by, last_used_at FROM trading_tokens WHERE user_id = ${userId}`,
    ),
  );
  if (rows.length === 0) return { active: false as const };
  return {
    active: true as const,
    createdAt: rows[0].created_at,
    createdBy: rows[0].created_by,
    lastUsedAt: rows[0].last_used_at,
  };
}

export async function findUserIdByTradingToken(token: string): Promise<number | null> {
  await ensureTables();
  const rows = rowsOf(
    await db.execute(
      sql`SELECT user_id FROM trading_tokens WHERE token_hash = ${hashToken(token)}`,
    ),
  );
  if (rows.length === 0) return null;
  const userId = Number(rows[0].user_id);
  db.execute(sql`UPDATE trading_tokens SET last_used_at = now() WHERE user_id = ${userId}`).catch(
    () => {},
  );
  return userId;
}
