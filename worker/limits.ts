/** Spending limits. This is the only file that uses Cloudflare's database and rate limiters. */
interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
export interface Env {
  SARVAM_API_KEY: string;
  DAILY_CAP: number;
  PERSON_CAP: number;
  CHAT_CAP: number;
  PHOTO_CAP: number;
  LIMITER: Limiter;
  CHAT_LIMITER: Limiter;
  DB: { prepare(sql: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } };
}

/** One statement, so two requests at the same moment cannot both take the last place. */
const underCap = (env: Env, key: string, cap: number) => env.DB.prepare(
  'INSERT INTO usage (day, calls) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET calls = calls + 1 WHERE calls < ?2 RETURNING calls'
).bind(key, cap).first<{ calls: number }>();

/** Counts one person's day without keeping their address: the key is a hash that changes daily and cannot be turned back. */
async function personKey(env: Env, day: string, ip: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}|${ip}|${env.SARVAM_API_KEY}`));
  return [...new Uint8Array(hash)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Returns why this request must wait, or null. The person is counted first, so one person cannot use up everyone's day. */
export async function refused(env: Env, ip: string, path: string): Promise<string | null> {
  const isChat = path === '/api/chat';
  if (!(await env.LIMITER.limit({ key: ip })).success || (isChat && !(await env.CHAT_LIMITER.limit({ key: ip })).success)) return 'Too fast. Wait a minute, then try again.';
  const day = new Date().toISOString().slice(0, 10), person = await personKey(env, day, ip);
  if (isChat && !(await underCap(env, `${day}:chat:${person}`, env.CHAT_CAP))) return "That's all the chat for today. Your quests still work, and chat opens again tomorrow.";
  if (path === '/api/read' && !(await underCap(env, `${day}:photo:${person}`, env.PHOTO_CAP))) return "That's all the photos for today. You can still paste notes.";
  if (!(await underCap(env, `${day}:all:${person}`, env.PERSON_CAP))) return "You've reached today's limit. It opens again tomorrow.";
  const all = await underCap(env, day, env.DAILY_CAP);
  if (!all) return "Nilai has reached today's limit. It opens again tomorrow.";
  if (all.calls === 1) await env.DB.prepare('DELETE FROM usage WHERE day < ?1').bind(day).first(); // yesterday's counts are not needed
  return null;
}
