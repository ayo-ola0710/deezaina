import type { VercelRequest, VercelResponse } from '@vercel/node';
import { processContactSubmission } from './_lark.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const result = await processContactSubmission(req.body, process.env);
  return res.status(result.status).json(result.body);
}
