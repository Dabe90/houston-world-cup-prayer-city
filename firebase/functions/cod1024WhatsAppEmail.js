'use strict';

const SITE = 'https://prayercityhtx.com';
const CONTACT = 'ddbs.htx@gmail.com';

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function portalUrlForRole(role) {
  if (role === 'coordinator' || role === 'admin') {
    return `${SITE}/cod1024/coordinator`;
  }
  return `${SITE}/cod1024/student`;
}

function buildCod1024WhatsAppEmail(profile) {
  const first = String(profile.first || '').trim() || 'friend';
  const role = String(profile.role || 'student').trim();
  const portal = portalUrlForRole(role);
  const roleLabel = role === 'coordinator' || role === 'admin' ? 'coordinator portal' : 'student portal';

  const subject = 'Join the COD1024 WhatsApp group from your dashboard';

  const plainBody = [
    `Dear ${first},`,
    '',
    'Our official Class of David 1024 WhatsApp group is ready.',
    '',
    'Sign in to your portal and use the Join COD1024 on WhatsApp button on your dashboard to open the invite link.',
    '',
    `Open your ${roleLabel}: ${portal}`,
    '',
    'If you are not signed in yet, start here: https://prayercityhtx.com/cod1024/students',
    '',
    `Questions? Write to ${CONTACT}.`,
    '',
    'Dear Daughter Bible Study Group',
  ].join('\n');

  const htmlBody = `<!DOCTYPE html><html><body style="margin:0;background:#f6f3fb;font-family:Arial,Helvetica,sans-serif;color:#1d1733;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3fb;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
<tr><td style="background:#120e24;padding:28px 28px 22px;text-align:center;">
<img src="${SITE}/images/dear-daughter-logo-light.png" width="96" alt="Dear Daughter Bible Study" style="display:block;margin:0 auto 14px;" />
<div style="color:#e0b85c;font-size:13px;font-weight:bold;letter-spacing:1px;">CLASS OF DAVID 1024</div>
<div style="color:#ffffff;font-family:Georgia,serif;font-size:22px;line-height:1.35;margin-top:8px;">Join our WhatsApp community</div>
</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6;">
<p style="margin:0 0 14px;">Dear ${escapeHtml(first)},</p>
<p style="margin:0 0 18px;">Our official <strong>COD1024 WhatsApp</strong> group is live. Please sign in to your dashboard and tap <strong>Join COD1024 on WhatsApp</strong> to open the invite link and join the group.</p>
<p style="margin:0 0 8px;font-weight:bold;">Why the dashboard?</p>
<p style="margin:0 0 22px;color:#5b5470;">The join link is in your ${escapeHtml(roleLabel)} so only students and coordinators in Class of David 1024 can access it.</p>
<p style="margin:0 0 24px;text-align:center;"><a href="${portal}" style="display:inline-block;background:#25d366;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:999px;">Open my dashboard</a></p>
<p style="margin:0 0 18px;font-size:14px;color:#5b5470;">Sign in: <a href="${SITE}/cod1024/students" style="color:#3b2a6e;">prayercityhtx.com/cod1024/students</a></p>
<p style="margin:0;color:#5b5470;font-size:13px;">Questions? Write to <a href="mailto:${CONTACT}" style="color:#3b2a6e;">${CONTACT}</a>.</p>
</td></tr>
<tr><td style="padding:16px 28px;background:#faf8fd;color:#8a83a0;font-size:12px;text-align:center;">Dear Daughter Bible Study Group</td></tr>
</table></td></tr></table></body></html>`;

  return { subject, plainBody, htmlBody };
}

module.exports = { buildCod1024WhatsAppEmail, portalUrlForRole };