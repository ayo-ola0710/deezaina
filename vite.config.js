import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from "@tailwindcss/vite"
import { processContactSubmission } from './api/_lark.js'
import {
  processCreateCheckout,
  processVerifyPayment,
  processTsaraWebhook,
} from './api/_tsara.js'
import geoHandler from './api/geo.js'

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

/** Local dev middleware so `/api/*` routes work under `vite dev` as well as Vercel. */
function localContactApiPlugin() {
  return {
    name: 'local-contact-api',
    configureServer(server) {
      server.middlewares.use('/api/geo', (req, res) => {
        const wrappedRes = {
          setHeader: (k, v) => res.setHeader(k, v),
          status: (code) => {
            res.statusCode = code;
            return wrappedRes;
          },
          json: (body) => sendJson(res, res.statusCode || 200, body),
        };
        geoHandler(req, wrappedRes);
      });

      server.middlewares.use('/api/contact', async (req, res) => {
        if (req.method !== 'POST') {
          return sendJson(res, 405, { error: 'Method not allowed' });
        }
        const rawBody = await readRawBody(req);
        const env = loadEnv(server.config.mode, process.cwd(), '');
        const result = await processContactSubmission(rawBody || '{}', env);
        return sendJson(res, result.status, result.body);
      });

      server.middlewares.use('/api/payments/create', async (req, res) => {
        if (req.method !== 'POST') {
          return sendJson(res, 405, { error: 'Method not allowed' });
        }
        const rawBody = await readRawBody(req);
        const env = loadEnv(server.config.mode, process.cwd(), '');
        const host = req.headers.host || 'localhost:5173';
        const result = await processCreateCheckout(
          rawBody || '{}',
          env,
          `http://${host}`
        );
        return sendJson(res, result.status, result.body);
      });

      server.middlewares.use('/api/payments/verify', async (req, res) => {
        if (req.method !== 'GET') {
          return sendJson(res, 405, { error: 'Method not allowed' });
        }
        const url = new URL(req.url || '/', 'http://localhost');
        const env = loadEnv(server.config.mode, process.cwd(), '');
        const result = await processVerifyPayment(
          url.searchParams.get('ref') || '',
          env
        );
        return sendJson(res, result.status, result.body);
      });

      server.middlewares.use('/api/webhooks/tsara', async (req, res) => {
        if (req.method !== 'POST') {
          return sendJson(res, 405, { error: 'Method not allowed' });
        }
        const rawBody = await readRawBody(req);
        const env = loadEnv(server.config.mode, process.cwd(), '');
        const result = await processTsaraWebhook(
          rawBody,
          req.headers['x-tsara-signature'],
          env
        );
        return sendJson(res, result.status, result.body);
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), localContactApiPlugin()],
})
