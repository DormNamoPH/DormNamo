import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { db } from "./db.js";

const SIGN_UP_ROLES = ["student", "owner"]; // admin is never chosen in a form

// Logins. Better Auth hashes passwords, stores users and sessions in our PostgreSQL,
// and sets a login cookie. Its routes live under /api/auth/* (mounted in index.js).
export const auth = betterAuth({
  database: db,
  baseURL: process.env.BETTER_AUTH_URL, // where the server runs, e.g. http://localhost:8787
  secret: process.env.BETTER_AUTH_SECRET, // signs the login cookie; lives in .env only
  basePath: "/api/auth",
  // pages allowed to call the login routes: Vite in development, Hono itself in production
  trustedOrigins: ["http://localhost:5173", "http://localhost:8787"],

  // No passwords: sign-up and sign-in with email are off, so a made-up address cannot make an account.
  emailAndPassword: {
    enabled: false,
  },

  // "Continue with Google", the only way in. Keys come from Google Cloud (see .env). Only on when
  // both are set, so a copy of the project without them still starts (with nobody able to sign in).
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            prompt: "select_account", // a shared laptop must not sign in as the last person
          },
        }
      : {},

  account: {
    // Better Auth keeps Google's sign-in keys; we never use them, but at least they are not plain text.
    // An old password account joins Google only once its email is marked verified (Better Auth's
    // default): otherwise whoever typed that email first could share the account.
    encryptOAuthTokens: true,
  },

  user: {
    additionalFields: {
      // chosen at sign-up; only these two values are accepted. Admins are set by hand in the database.
      role: { type: ["student", "owner"], required: false, defaultValue: "student", input: true },
    },
  },

  // The type list above is not enforced on sign-up (tested: "admin" got through), so the
  // server checks the role itself before any user is saved or changed.
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // A new account starts as a student; the welcome step (account.js) sets the real role
          // once. Google's photo is kept in `image` so that step can offer it.
          const role = user.role ?? "student";
          // Any Google account, Gmail or not, as long as Google has checked its owner controls the
          // email. A Google account can be made with any address, so this flag is what proves it.
          if (!user.emailVerified) {
            throw new APIError("FORBIDDEN", { message: "Verify your email with Google first.", code: "EMAIL_NOT_VERIFIED" });
          }
          if (!SIGN_UP_ROLES.includes(role)) {
            throw new APIError("BAD_REQUEST", { message: "Role must be student or owner.", code: "BAD_ROLE" });
          }
          return { data: { ...user, role } };
        },
      },
      update: {
        before: async (data) => {
          // people may edit their name, not their role; role changes happen by hand in the database
          if ("role" in data) {
            throw new APIError("BAD_REQUEST", { message: "Role cannot be changed." });
          }
          return { data };
        },
      },
    },
    // Signing in makes a session. A suspended account gets none, and is told why: the reason is
    // written by the admin for this person to read (see 013_suspensions.sql).
    session: {
      create: {
        before: async (session) => {
          const { rows } = await db.query('select suspended_reason from "user" where id = $1 and suspended_at is not null', [
            session.userId,
          ]);
          if (rows.length) {
            // the code lets a Google sign-in, which ends on a redirect, say why it failed
            throw new APIError("FORBIDDEN", {
              message: `This account is suspended: ${rows[0].suspended_reason}`,
              code: "ACCOUNT_SUSPENDED",
            });
          }
          return { data: session };
        },
      },
    },
  },
});
