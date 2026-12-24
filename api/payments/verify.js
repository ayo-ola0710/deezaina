import process from 'node:process';
import { processVerifyPayment } from '../_tsara.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ref = req.query?.ref;
  const result = await processVerifyPayment(
    Array.isArray(ref) ? ref[0] : ref,
    process.env
  );
  return res.status(result.status).json(result.body);
}
