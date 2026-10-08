import { defineConfig } from "drizzle-kit";

// Migrations run as the schema owner; the API connects as the least-privilege app role.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_OWNER_URL! },
  strict: true,
});
