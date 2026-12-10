// When Google sign-in fails, Better Auth sends the browser back to "/?error=<code>". This reads
// that once, when the page first loads, and cleans the address bar so a reload does not show it
// again. Only the code is used: the URL also carries a description, but anyone can put any text
// in a link, so showing it would let a stranger write messages in our sign-in dialog.

const MESSAGES = {
  EMAIL_NOT_VERIFIED: "Google has not verified this account's email yet. Verify it with Google, or pick another account.",
  account_not_linked: "This email belongs to an older DormNamo account that is not moved to Google yet. Ask us to move it.",
  ACCOUNT_SUSPENDED: "This account is suspended for breaking DormNamo's rules.",
  access_denied: "Google sign-in was cancelled.",
};
const FALLBACK = "Google sign-in did not work. Try again.";

function read() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("error");
  if (!code) return null;
  window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  return MESSAGES[code] ?? FALLBACK;
}

// The message to show in the sign-in dialog, or null. Module level, so it runs exactly once.
export const AUTH_RETURN_ERROR = read();
