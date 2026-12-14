export async function register() {
  // Production maintenance runs through the authenticated Cron route and
  // request-triggered notification paths. Do not start an in-process timer:
  // Vercel functions are ephemeral and repeated timers create duplicate DB work.
}
