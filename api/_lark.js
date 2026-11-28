/**
 * Shared Lark Base submission helper used by both Vercel (`api/contact.ts`)
 * and Vite local dev middleware (`vite.config.js`).
 */
export async function processContactSubmission(rawPayload, env) {
  let body = rawPayload;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return { status: 400, body: { error: 'Invalid JSON payload.' } };
    }
  }

  const {
    name,
    email,
    company,
    services,
    service,
    timeline,
    budget,
    currency,
    story,
    message,
  } = body || {};

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';
  const briefText =
    typeof story === 'string'
      ? story.trim()
      : typeof message === 'string'
        ? message.trim()
        : '';

  const servicesNeeded = Array.isArray(services)
    ? services.map((s) => String(s).trim()).filter(Boolean)
    : typeof service === 'string' && service.trim()
      ? [service.trim()]
      : [];

  if (!trimmedName || !trimmedEmail) {
    return {
      status: 400,
      body: { error: 'Name and email address are required.' },
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return {
      status: 400,
      body: { error: 'Please provide a valid email address.' },
    };
  }

  if (servicesNeeded.length === 0 && !briefText) {
    return {
      status: 400,
      body: {
        error: 'Please select at least one service or share a project brief.',
      },
    };
  }

  const appId = env?.LARK_APP_ID?.trim();
  const appSecret = env?.LARK_APP_SECRET?.trim();
  const wikiToken = env?.LARK_WIKI_TOKEN?.trim();
  const tableId = env?.LARK_TABLE_ID?.trim();

  if (!appId || !appSecret || !wikiToken || !tableId) {
    console.error('Missing Lark environment variables.');
    return {
      status: 500,
      body: { error: 'Contact integration is not configured.' },
    };
  }

  try {
    // 1. Get tenant_access_token
    const tokenRes = await fetch(
      'https://open.larksuite.com/open-apis/auth/v3/tenant_access_token/internal',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
      }
    );
    const tokenData = await tokenRes.json();
    const tenantAccessToken = tokenData?.tenant_access_token;
    if (!tenantAccessToken) {
      throw new Error(
        `Failed to obtain Lark token: ${tokenData?.msg || 'Unknown error'}`
      );
    }

    // 2. Resolve the real Base app_token from Wiki node_token
    const wikiRes = await fetch(
      `https://open.larksuite.com/open-apis/wiki/v2/spaces/get_node?token=${encodeURIComponent(wikiToken)}`,
      { headers: { Authorization: `Bearer ${tenantAccessToken}` } }
    );
    const wikiData = await wikiRes.json();
    const appToken = wikiData?.data?.node?.obj_token;
    if (!appToken) {
      throw new Error(
        `Could not resolve Base token from Wiki: ${wikiData?.msg || 'Unknown error'}`
      );
    }

    // 3. Map payload to exact Lark Base column headers and field types
    const fields = {
      'Client Name': trimmedName,
      'Email Address': trimmedEmail,
      'Company / Brand': typeof company === 'string' ? company.trim() : '',
      'Project Brief / Story': briefText,
      'Lead Status': 'New Inquiry',
      'Submission Date': Date.now(),
    };

    if (servicesNeeded.length > 0) {
      fields['Services Needed'] = servicesNeeded;
    }
    if (typeof timeline === 'string' && timeline.trim()) {
      fields['Kickoff Timeline'] = timeline.trim();
    }
    if (typeof budget === 'string' && budget.trim()) {
      fields['Budget Range'] = budget.trim();
    }
    if (typeof currency === 'string' && currency.trim()) {
      fields['Currency'] = currency.trim().toUpperCase();
    }

    // 4. Insert the lead into Lark Base table
    const recordRes = await fetch(
      `https://open.larksuite.com/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tenantAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields }),
      }
    );

    const recordData = await recordRes.json();
    if (recordData.code !== 0) {
      throw new Error(
        `Lark Base insert failed (${recordData.code}): ${recordData.msg}`
      );
    }

    return { status: 200, body: { success: true } };
  } catch (error) {
    console.error('Contact API error:', error);
    return { status: 500, body: { error: 'Failed to submit inquiry.' } };
  }
}
