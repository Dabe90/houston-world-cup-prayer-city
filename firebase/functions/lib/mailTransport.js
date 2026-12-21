'use strict';

const { normalizeEmail } = require('./adminAuth');

/**
 * Send mail through the existing Apps Script webhook (daily_volunteer_digest handler).
 * Optional PDF: pass attachPdfFromHtml + pdfHtml (+ pdfFilename) for Apps Script to attach.
 * @param {{
 *   scriptUrl: string,
 *   secret: string,
 *   email: string,
 *   subject: string,
 *   plainBody: string,
 *   htmlBody?: string,
 *   attachPdfFromHtml?: boolean,
 *   pdfHtml?: string,
 *   pdfBase64?: string,
 *   pdfFilename?: string,
 * }} opts
 */
async function sendMailViaAppsScript(opts) {
  const email = normalizeEmail(opts.email);
  const subject = String(opts.subject || '').trim();
  const plainBody = String(opts.plainBody || '').trim();
  const scriptUrl = String(opts.scriptUrl || '').trim();
  const secret = String(opts.secret || '').trim();

  if (!email || !email.includes('@')) {
    return { ok: false, error: 'invalid_email', permanent: true };
  }
  if (!subject || !plainBody) {
    return { ok: false, error: 'missing_subject_or_body' };
  }
  if (!scriptUrl || !secret) {
    return { ok: false, error: 'mail_not_configured' };
  }

  const payload = {
    type: 'daily_volunteer_digest',
    secret,
    email,
    subject,
    plainBody,
    htmlBody: opts.htmlBody || '',
  };

  const urls = [scriptUrl];
  const fallbackUrl =
    'https://script.google.com/macros/s/AKfycbxLKK13aME7cHBdNfzW4KV1IPt_qhJ1D3bWW6F72aUMgWEKCW3JtJ8yDshSekWltuU_qg/exec';
  if (fallbackUrl && fallbackUrl !== scriptUrl) urls.push(fallbackUrl);

  let lastError = 'mail_failed';
  let lastStatus = 0;
  for (const url of urls) {
    const posted = await postDigest_(url, payload);
    if (posted.ok) return { ok: true };
    lastError = posted.error;
    lastStatus = posted.status;
    if (posted.permanent) {
      return { ok: false, error: lastError, permanent: true, status: lastStatus };
    }
  }

  return { ok: false, error: lastError, permanent: false, status: lastStatus };
}

async function postDigest_(scriptUrl, payload) {
  const res = await fetch(scriptUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  });

  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch (_) {
    /* non-json */
  }

  if (!res.ok || !parsed?.ok) {
    return {
      ok: false,
      error: (parsed && (parsed.error || parsed.message)) || text.slice(0, 400) || 'mail_failed',
      permanent: parsed?.permanent === true,
      status: res.status,
    };
  }

  return { ok: true };
}

module.exports = { sendMailViaAppsScript };
