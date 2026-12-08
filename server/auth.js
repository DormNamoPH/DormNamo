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

  emailAndPassword: {
    enabled: true, // passwords must be 8 to 128 characters (Better Auth's default)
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
          const role = user.role ?? "student";
          if (!SIGN_UP_ROLES.includes(role)) {
            throw new APIError("BAD_REQUEST", { message: "Role must be student or owner." });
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
  },
});
