import process from 'node:process';
import { processCreateCheckout } from '../_tsara.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = host ? `${proto}://${host}` : undefined;

  const result = await processCreateCheckout(req.body, process.env, origin);
  return res.status(result.status).json(result.body);
}
