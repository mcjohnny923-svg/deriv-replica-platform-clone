import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

// Changing an existing phone number needs a 6-digit code sent to the
// registered email. Codes last 10 minutes, work once, allow 5 wrong tries,
// and can be re-sent at most once a minute. Only a hash is stored.

const MAX_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 60;

function rowsOf(result: unknown): any[] {
  const r = result as { rows?: any[] };
  return Array.isArray(r?.rows) ? r.rows : (result as any[]);
}

function hashCode(userId: number, newPhone: string, code: string): string {
  return crypto.createHash("sha256").update(`${userId}:${newPhone}:${code}`).digest("hex");
}

let tablesReady: Promise<void> | null = null;

function ensureTables(): Promise<void> {
  if (!tablesReady) {
    tablesReady = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS phone_change_codes (
          user_id integer PRIMARY KEY,
          new_phone text NOT NULL,
          code_hash text NOT NULL,
          expires_at timestamp NOT NULL,
          attempts integer NOT NULL DEFAULT 0,
          last_sent_at timestamp NOT NULL DEFAULT now()
        )
      `);
    })().catch((err) => {
      tablesReady = null;
      throw err;
    });
  }
  return tablesReady;
}

export async function createPhoneChangeCode(
  userId: number,
  newPhone: string,
): Promise<{ ok: true; code: string } | { ok: false; waitSeconds: number }> {
  await ensureTables();
  const recent = rowsOf(
    await db.execute(sql`
      SELECT ${COOLDOWN_SECONDS} - EXTRACT(EPOCH FROM (now() - last_sent_at)) AS wait
      FROM phone_change_codes
      WHERE user_id = ${userId} AND last_sent_at > now() - interval '60 seconds'
    `),
  );
  if (recent.length > 0) {
    return { ok: false, waitSeconds: Math.max(1, Math.ceil(Number(recent[0].wait))) };
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  await db.execute(sql`
    INSERT INTO phone_change_codes (user_id, new_phone, code_hash, expires_at, attempts, last_sent_at)
    VALUES (${userId}, ${newPhone}, ${hashCode(userId, newPhone, code)}, now() + interval '10 minutes', 0, now())
    ON CONFLICT (user_id) DO UPDATE
      SET new_phone = EXCLUDED.new_phone,
          code_hash = EXCLUDED.code_hash,
          expires_at = EXCLUDED.expires_at,
          attempts = 0,
          last_sent_at = now()
  `);
  return { ok: true, code };
}

async function verifyCode(userId: number, newPhone: string, code: string): Promise<boolean> {
  await ensureTables();
  // Count the try first, in the same step that fetches the hash, so many
  // requests at once still share the same 5 tries.
  const rows = rowsOf(
    await db.execute(sql`
      UPDATE phone_change_codes
      SET attempts = attempts + 1
      WHERE user_id = ${userId}
        AND new_phone = ${newPhone}
        AND expires_at > now()
        AND attempts < ${MAX_ATTEMPTS}
      RETURNING code_hash
    `),
  );
  if (rows.length === 0) return false;
  const expected = Buffer.from(String(rows[0].code_hash), "hex");
  const given = Buffer.from(hashCode(userId, newPhone, code), "hex");
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  // Single use: only one request can delete the row.
  const deleted = rowsOf(
    await db.execute(sql`DELETE FROM phone_change_codes WHERE user_id = ${userId} RETURNING user_id`),
  );
  return deleted.length > 0;
}

export type PhoneCheck = { ok: true } | { ok: false; status: number; error: string };

// First-time setup (no number yet) and re-saving the same number need no code.
export async function checkPhoneChange(
  userId: number,
  newPhone: string,
  code: unknown,
): Promise<PhoneCheck> {
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
  if (!user) return { ok: false, status: 404, error: "User not found" };
  if (!user.phoneNumber || user.phoneNumber === newPhone) return { ok: true };
  const given = typeof code === "string" ? code.trim() : "";
  if (!/^\d{6}$/.test(given)) {
    return {
      ok: false,
      status: 403,
      error: "Enter the 6-digit code we emailed you to change your phone number",
    };
  }
  if (!(await verifyCode(userId, newPhone, given))) {
    return { ok: false, status: 400, error: "Invalid or expired code" };
  }
  return { ok: true };
}
