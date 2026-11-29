import { env } from "node:process";
import { attachDatabasePool } from "@neon/functions";
import { Pool } from "pg";
import { createApi } from "./app.js";
import { createNeonAuthVerifier } from "./auth.js";
import { resolveMemberships, resolveTenantMembership } from "./database.js";

const databaseUrl = env.COLORIST_API_DATABASE_URL;
const jwksUrl = env.NEON_AUTH_JWKS_URL;
const authBaseUrl = env.NEON_AUTH_BASE_URL;

if (!databaseUrl || !jwksUrl || !authBaseUrl) {
  throw new Error("Colorist API configuration is incomplete");
}

// Neon Managed Better Auth uses the origin of NEON_AUTH_BASE_URL as the JWT issuer.
const issuer = new URL(authBaseUrl).origin;

const pool = new Pool({
  connectionString: databaseUrl,
  max: 5,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000
});

attachDatabasePool(pool);

const allowedOrigins = (env.COLORIST_ALLOWED_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

const app = createApi({
  verifyAccessToken: createNeonAuthVerifier(jwksUrl, issuer),
  resolveMemberships: (subject) => resolveMemberships(pool, subject),
  resolveTenantMembership: (subject, tenantId) =>
    resolveTenantMembership(pool, subject, tenantId),
  checkDatabase: async () => {
    await pool.query("SELECT 1");
  },
  allowedOrigins
});

export default app;
