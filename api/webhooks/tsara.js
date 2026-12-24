import { Buffer } from 'node:buffer';
import process from 'node:process';
import { processTsaraWebhook } from '../_tsara.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawBody =
    typeof req.body === 'string'
      ? req.body
      : Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : await readRawBody(req);

  const signature = req.headers['x-tsara-signature'];
  const result = await processTsaraWebhook(
    rawBody,
    Array.isArray(signature) ? signature[0] : signature,
    process.env
  );
  return res.status(result.status).json(result.body);
}
