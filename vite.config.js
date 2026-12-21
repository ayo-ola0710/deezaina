import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from "@tailwindcss/vite"
import { processContactSubmission } from './api/_lark.js'
import geoHandler from './api/geo.js'

/** Local dev middleware so POST /api/contact and GET /api/geo work under `vite dev` as well as Vercel. */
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
          json: (body) => {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
          },
        };
        geoHandler(req, wrappedRes);
      });

      server.middlewares.use('/api/contact', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let rawBody = '';
        req.on('data', (chunk) => {
          rawBody += chunk;
        });
        req.on('end', async () => {
          const env = loadEnv(server.config.mode, process.cwd(), '');
          const result = await processContactSubmission(rawBody || '{}', env);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result.body));
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), localContactApiPlugin()],
})
