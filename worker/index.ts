import { BadInput } from './checks.ts';
import { refused, type Env } from './limits.ts';
import { MAX_AUDIO, routes } from './routes.ts';
import { SarvamError } from './sarvam.ts';

const say = (error: string, status: number) => Response.json({ error }, { status });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url), route = Object.hasOwn(routes, url.pathname) ? routes[url.pathname] : null;
    if (!route) return say('Not found.', 404);
    if (req.method !== 'POST') return say('Use POST.', 405);
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== url.host) return say('Open Nilai to use this.', 403);
    if (Number(req.headers.get('content-length') ?? Infinity) > MAX_AUDIO + 20_000) return say('That is too large to send.', 413);
    const wait = await refused(env, req.headers.get('cf-connecting-ip') ?? 'local', url.pathname);
    if (wait) return say(wait, 429);
    try {
      const out = await route(req, env.SARVAM_API_KEY);
      return out instanceof Response ? out : Response.json(out);
    } catch (e) {
      if (e instanceof BadInput) return say(e.message, 400);
      if (e instanceof SarvamError && (e.status === 402 || e.status === 403)) return say('The voice service is not available right now.', 503);
      if (e instanceof SarvamError && e.status === 429) return say('Many people are using Nilai right now. Try again in a minute.', 503);
      console.error('failed', url.pathname, e instanceof Error ? e.name : 'unknown');
      return say('The System did not answer. Try again.', 502);
    }
  }
};
