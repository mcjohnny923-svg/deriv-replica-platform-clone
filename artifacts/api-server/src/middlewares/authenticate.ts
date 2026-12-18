import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { verifyToken } from "../lib/auth";
import { findUserIdByTradingToken, TRADING_TOKEN_PREFIX } from "../lib/trading-tokens";

export interface AuthedRequest extends Request {
  userId?: number;
  viaTradingToken?: boolean;
}

// The ONLY requests a trading token may make. Anything not listed here is
// refused, including every withdrawal, deposit and settings route, and any
// route added in the future.
const TOKEN_ALLOWED: Array<{ method: string; suffix: string }> = [
  { method: "GET", suffix: "/auth/accounts" },
  { method: "POST", suffix: "/trades/buy" },
  { method: "GET", suffix: "/trades/open" },
  { method: "GET", suffix: "/trades/history" },
];

function tokenMayCall(req: Request): boolean {
  const path = req.originalUrl.split("?")[0].replace(/\/+$/, "");
  return TOKEN_ALLOWED.some((r) => r.method === req.method && path.endsWith(r.suffix));
}

export async function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }
  const token = header.slice("Bearer ".length);
  try {
    let userId: number | null;
    if (token.startsWith(TRADING_TOKEN_PREFIX)) {
      if (!tokenMayCall(req)) {
        return res.status(403).json({ error: "A trading token cannot be used for this action." });
      }
      userId = await findUserIdByTradingToken(token);
      if (userId === null) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }
      req.viaTradingToken = true;
    } else {
      userId = verifyToken(token).userId;
    }

    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    if (user.isSuspended) {
      return res.status(403).json({ error: "This account has been suspended. Contact support." });
    }
    req.userId = userId;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}
