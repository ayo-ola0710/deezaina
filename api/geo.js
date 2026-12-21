const EUROZONE_COUNTRIES = new Set([
  'AD', 'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR',
  'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'ME', 'MT', 'NL',
  'PT', 'SI', 'SK', 'SM', 'VA', 'XK',
]);

export function countryToCurrency(countryCode) {
  const code = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  if (!code) return null;
  if (code === 'NG') return 'NGN';
  if (code === 'GB' || code === 'UK') return 'GBP';
  if (EUROZONE_COUNTRIES.has(code)) return 'EUR';
  return 'USD';
}

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Never cache across users at the CDN edge
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');

  const rawCountry =
    req.headers['x-vercel-ip-country'] ||
    req.headers['cf-ipcountry'] ||
    '';

  const country = Array.isArray(rawCountry)
    ? rawCountry[0]?.trim().toUpperCase()
    : String(rawCountry).trim().toUpperCase();

  const currency = countryToCurrency(country);

  return res.status(200).json({
    country: country || null,
    currency: currency || null,
    source: country ? 'edge-header' : 'none',
  });
}
