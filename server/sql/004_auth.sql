-- 004: tables for logins (Better Auth).
-- Generated with: npx auth@latest generate --config auth.js --adapter kysely --dialect postgresql
-- then laid out for reading, plus a CHECK on role. Same tables and columns as generated.
-- Better Auth names its columns in camelCase with quotes ("userId"); our own tables stay snake_case.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/004_auth.sql

BEGIN;

-- one row per person with an account
CREATE TABLE "user" (
  "id"            text PRIMARY KEY,
  "name"          text NOT NULL,
  "email"         text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL,
  "image"         text,
  "createdAt"     timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- our extra field: the form can only send student or owner; admin is set by hand
  "role"          text DEFAULT 'student' CHECK ("role" IN ('student', 'owner', 'admin'))
);

-- one row per signed-in browser; the login cookie holds the token
CREATE TABLE "session" (
  "id"        text PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  "token"     text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId"    text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
);

-- how a user signs in; for email and password, "password" holds the hash, never the password
CREATE TABLE "account" (
  "id"                    text PRIMARY KEY,
  "accountId"             text NOT NULL,
  "providerId"            text NOT NULL,
  "userId"                text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "accessToken"           text,
  "refreshToken"          text,
  "idToken"               text,
  "accessTokenExpiresAt"  timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope"                 text,
  "password"              text,
  "createdAt"             timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"             timestamptz NOT NULL
);

-- short-lived codes, e.g. for email checks and password resets later
CREATE TABLE "verification" (
  "id"         text PRIMARY KEY,
  "identifier" text NOT NULL,
  "value"      text NOT NULL,
  "expiresAt"  timestamptz NOT NULL,
  "createdAt"  timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "session_userId_idx"          ON "session" ("userId");
CREATE INDEX "account_userId_idx"          ON "account" ("userId");
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");

COMMIT;
