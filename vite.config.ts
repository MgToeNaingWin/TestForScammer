import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleTtsRequest } from './server/tts.ts';
import type { TtsEnv } from './server/tts.ts';

interface DevRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  setEncoding(encoding: string): void;
  on(event: 'data', listener: (chunk: string) => void): void;
  on(event: 'end', listener: () => void): void;
  on(event: 'error', listener: (err: unknown) => void): void;
  socket?: { remoteAddress?: string };
}

interface DevResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: Uint8Array): void;
}

const MAX_DEV_BODY_CHARS = 64 * 1024;

function devTtsPlugin(env: TtsEnv): Plugin {
  return {
    name: 'scamshield-local-tts-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/tts', (rawReq, rawRes) => {
        const req = rawReq as unknown as DevRequest;
        const res = rawRes as unknown as DevResponse;
        let body = '';
        let tooLarge = false;

        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
          if (tooLarge) return;
          if (body.length + chunk.length > MAX_DEV_BODY_CHARS) {
            tooLarge = true;
            return;
          }
          body += chunk;
        });
        req.on('error', () => {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(new TextEncoder().encode(JSON.stringify({ error: 'invalid_request', message: 'Could not read request.' })));
        });
        req.on('end', () => {
          void (async () => {
            if (tooLarge) {
              res.statusCode = 413;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              res.end(new TextEncoder().encode(JSON.stringify({ error: 'payload_too_large', message: 'Request body is too large.' })));
              return;
            }
            const headers = new Headers();
            for (const [name, value] of Object.entries(req.headers ?? {})) {
              if (value === undefined) continue;
              if (Array.isArray(value)) {
                for (const item of value) headers.append(name, item);
              } else {
                headers.set(name, value);
              }
            }
            if (!headers.has('x-forwarded-for') && req.socket?.remoteAddress) {
              headers.set('x-forwarded-for', req.socket.remoteAddress);
            }
            const method = req.method ?? 'GET';
            const request = new Request(`http://localhost${req.url ?? '/api/tts'}`, {
              method,
              headers,
              body: method === 'POST' ? body : undefined,
            });
            const response = await handleTtsRequest(request, env);
            res.statusCode = response.status;
            response.headers.forEach((value, name) => res.setHeader(name, value));
            res.end(new Uint8Array(await response.arrayBuffer()));
          })().catch(() => {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(new TextEncoder().encode(JSON.stringify({ error: 'server_error', message: 'Voice service failed.' })));
          });
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(),
      tailwindcss(),
      devTtsPlugin({
        GEMINI_API_KEY: env.GEMINI_API_KEY,
      }),
    ],
  };
});
