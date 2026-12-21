import process from 'node:process';
import { processContactSubmission } from './_lark.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const result = await processContactSubmission(req.body, process.env);
  return res.status(result.status).json(result.body);
}
