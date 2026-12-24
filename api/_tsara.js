import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import {
  createPaymentRecord,
  findPaymentByReference,
  updatePaymentRecord,
} from './_lark.js';

const DEFAULT_TSARA_API_BASE = 'https://api.usetsara.com';

// Authoritative server-side pricing for the 75-Min Brand Clarity Session. 
// Prices are suppose to come from the server-side. 
const CLARITY_PRICES = {
  NGN: 75000,
  USD: 50,
};

function resolveSettlementCurrency(requestedCurrency) {
  const code =
    typeof requestedCurrency === 'string'
      ? requestedCurrency.trim().toUpperCase()
      : 'NGN';
  if (code === 'NGN') return 'NGN';
  return 'USD';
}

function getTsaraBase(env) {
  return (env?.TSARA_API_BASE || DEFAULT_TSARA_API_BASE).replace(/\/+$/, '');
}

/**
 * Create a Pending payment record in Lark Base and initialize a Tsara hosted checkout.
 */
export async function processCreateCheckout(rawPayload, env, origin) {
  let body = rawPayload;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return { status: 400, body: { error: 'Invalid JSON payload.' } };
    }
  }

  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const requestedCurrency =
    typeof body?.currency === 'string'
      ? body.currency.trim().toUpperCase()
      : 'NGN';

  if (!name || !email) {
    return {
      status: 400,
      body: { error: 'Full name and email address are required.' },
    };
  }

  // Regex for email validation
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      status: 400,
      body: { error: 'Please provide a valid email address.' },
    };
  }

  const publicKey = env?.TSARA_PUBLIC_KEY?.trim();
  if (!publicKey) {
    console.error('Missing TSARA_PUBLIC_KEY environment variable.');
    return {
      status: 500,
      body: { error: 'Payment gateway is not configured.' },
    };
  }

  const currency = resolveSettlementCurrency(requestedCurrency);
  const amount = CLARITY_PRICES[currency];
  const reference = `dz_clarity_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

  try {
    await createPaymentRecord(env, {
      reference,
      name,
      email,
      currency,
      amount,
    });

    const baseUrl = (origin || env?.SITE_URL || 'https://deezaina.vercel.app').replace(
      /\/+$/,
      ''
    );
    const successUrl = `${baseUrl}/book-a-call?status=success&ref=${encodeURIComponent(reference)}`;
    const cancelUrl = `${baseUrl}/book-a-call?status=cancelled&ref=${encodeURIComponent(reference)}`;

    const checkoutRes = await fetch(`${getTsaraBase(env)}/v1/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        public_key: publicKey,
        amount,
        currency,
        reference,
        customer: { name, email },
        metadata: {
          name,
          email,
          service: 'Brand Clarity Session',
          display_currency: requestedCurrency,
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
        redirect_url: successUrl,
      }),
    });

    const checkoutData = await checkoutRes.json();
    const checkoutUrl =
      checkoutData?.data?.checkout_url ||
      checkoutData?.data?.url ||
      checkoutData?.checkout_url ||
      checkoutData?.url;

    if (!checkoutRes.ok || !checkoutUrl) {
      console.error('Tsara checkout creation failed:', checkoutData);
      return {
        status: 502,
        body: {
          error:
            checkoutData?.message ||
            'Unable to initialize Tsara checkout. Please try again.',
        },
      };
    }

    return {
      status: 200,
      body: {
        checkoutUrl,
        reference,
        currency,
        amount,
      },
    };
  } catch (error) {
    console.error('Create checkout error:', error);
    return {
      status: 500,
      body: { error: 'Failed to initialize payment session.' },
    };
  }
}

/**
 * Verify a payment by reference: checks Lark Base first, then falls back
 * to Tsara's `/v1/transactions` API to resolve webhook/redirect races.
 */
export async function processVerifyPayment(reference, env) {
  const ref = typeof reference === 'string' ? reference.trim() : '';
  if (!ref) {
    return { status: 400, body: { error: 'Payment reference is required.' } };
  }

  const bookingUrl = env?.CLARITY_CALL_URL?.trim();
  if (!bookingUrl) {
    console.error('Missing CLARITY_CALL_URL environment variable.');
    return {
      status: 500,
      body: { error: 'Booking calendar is not configured.' },
    };
  }

  try {
    const record = await findPaymentByReference(env, ref);
    if (!record) {
      return {
        status: 404,
        body: { error: 'Payment reference not found.' },
      };
    }

    const fields = record.fields || {};
    const customer = {
      name: fields['Client Name'] || '',
      email: fields['Email Address'] || '',
    };

    if (fields['Payment Status'] === 'Paid') {
      if (!fields['Booking Redeemed']) {
        await updatePaymentRecord(env, record.record_id, {
          'Booking Redeemed': true,
        });
      }
      return {
        status: 200,
        body: {
          paid: true,
          status: 'Paid',
          reference: ref,
          bookingUrl,
          customer,
        },
      };
    }

    // Fallback reconciliation: query Tsara directly if webhook hasn't arrived yet
    const secretKey = env?.TSARA_SECRET_KEY?.trim();
    if (secretKey) {
      const txRes = await fetch(
        `${getTsaraBase(env)}/v1/transactions?reference=${encodeURIComponent(ref)}`,
        {
          headers: {
            Authorization: `Bearer ${secretKey}`,
            Accept: 'application/json',
          },
        }
      );

      if (txRes.ok) {
        const txJson = await txRes.json();
        const tx = Array.isArray(txJson?.data) ? txJson.data[0] : txJson?.data;
        const txStatus = String(tx?.status || '').toLowerCase();

        if (
          tx &&
          ['success', 'paid', 'completed'].includes(txStatus) &&
          Number(tx.amount ?? fields.Amount) >= Number(fields.Amount || 0)
        ) {
          await updatePaymentRecord(env, record.record_id, {
            'Payment Status': 'Paid',
            'Tsara Transaction ID': String(tx.trx_id || tx.id || ''),
            'Paid At': Date.now(),
            'Booking Redeemed': true,
          });

          return {
            status: 200,
            body: {
              paid: true,
              status: 'Paid',
              reference: ref,
              bookingUrl,
              customer,
            },
          };
        }

        if (tx && ['failed', 'cancelled', 'expired'].includes(txStatus)) {
          await updatePaymentRecord(env, record.record_id, {
            'Payment Status': 'Failed',
          });
          return {
            status: 200,
            body: { paid: false, status: 'Failed', reference: ref },
          };
        }
      }
    }

    return {
      status: 200,
      body: {
        paid: false,
        status: fields['Payment Status'] || 'Pending',
        reference: ref,
      },
    };
  } catch (error) {
    console.error('Verify payment error:', error);
    return {
      status: 500,
      body: { error: 'Failed to verify payment status.' },
    };
  }
}

/**
 * Verify Tsara's `X-Tsara-Signature` (HMAC-SHA512 of exact raw body) and
 * idempotently update the corresponding Lark Base record.
 */
export async function processTsaraWebhook(rawBody, signature, env) {
  const webhookSecret = env?.TSARA_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    console.error('Missing TSARA_WEBHOOK_SECRET environment variable.');
    return { status: 500, body: { error: 'Webhook secret not configured.' } };
  }

  if (typeof signature !== 'string' || !signature.trim()) {
    return { status: 400, body: { error: 'Missing X-Tsara-Signature header.' } };
  }

  const payloadStr =
    typeof rawBody === 'string'
      ? rawBody
      : Buffer.isBuffer(rawBody)
        ? rawBody.toString('utf8')
        : '';

  const expectedHex = crypto
    .createHmac('sha512', webhookSecret)
    .update(payloadStr)
    .digest('hex');

  const sigBuf = Buffer.from(signature.trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return { status: 400, body: { error: 'Invalid signature.' } };
  }

  let event;
  try {
    event = JSON.parse(payloadStr);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON payload.' } };
  }

  const eventType = String(event?.type || event?.event || '').toLowerCase();
  const data = event?.data || {};
  const reference = typeof data?.reference === 'string' ? data.reference.trim() : '';

  if (!reference) {
    return { status: 200, body: { received: true, ignored: 'No reference' } };
  }

  try {
    const record = await findPaymentByReference(env, reference);
    if (!record) {
      console.warn(`Tsara webhook received for unknown reference: ${reference}`);
      return { status: 200, body: { received: true } };
    }

    const currentStatus = record.fields?.['Payment Status'];

    if (eventType === 'payment.success') {
      if (currentStatus !== 'Paid') {
        await updatePaymentRecord(env, record.record_id, {
          'Payment Status': 'Paid',
          'Tsara Transaction ID': String(data.trx_id || data.id || ''),
          'Paid At': Date.now(),
        });
      }
    } else if (eventType === 'payment.failed' && currentStatus === 'Pending') {
      await updatePaymentRecord(env, record.record_id, {
        'Payment Status': 'Failed',
      });
    }

    return { status: 200, body: { received: true } };
  } catch (error) {
    console.error('Tsara webhook processing error:', error);
    return { status: 500, body: { error: 'Webhook processing failed.' } };
  }
}
