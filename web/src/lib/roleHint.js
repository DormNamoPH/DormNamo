// The role a sign-in started from: a landowner button sets "owner", so the welcome step
// starts on "List my place". sessionStorage: this tab only, gone when it closes, never sent
// anywhere. Removed once the welcome step is done.
export const ROLE_HINT_KEY = "dn2:role-hint";

export function readRoleHint() {
  try {
    return sessionStorage.getItem(ROLE_HINT_KEY) === "owner" ? "owner" : "student";
  } catch {
    return "student";
  }
}

export function clearRoleHint() {
  try {
    sessionStorage.removeItem(ROLE_HINT_KEY);
  } catch {
    // storage blocked: nothing was kept
  }
}
