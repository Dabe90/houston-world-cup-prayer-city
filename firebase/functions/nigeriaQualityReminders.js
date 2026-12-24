'use strict';

/**
 * Quality & Product tracker reminders (/ng-quality).
 *
 * Runs once each morning (Africa/Lagos). Sends at most one email per person per day,
 * and only when something needs them:
 *  - Global Quality Manager: checkpoints due within 2 days, steps that went overdue yesterday,
 *    tracker actions due in 2 days or overdue since yesterday.
 *  - Global Product Manager: flyer approvals due in 7 or 2 days, flyer approvals that went
 *    overdue yesterday, items waiting 2 days for review.
 * Every Monday each role gets a weekly summary of everything still open instead.
 *
 * Settings: `settings/nigeria_meeting_reminders` — `enabled: false` or
 * `qualityRemindersEnabled: false` turns this off. Per person: `actionReminderOptOut: true`.
 */

const { sendMailViaAppsScript } = require('./lib/mailTransport');
const { isEmailBlocked } = require('./emailBlocklist');
const {
  loadUndeliverableEmailSet,
  markEmailUndeliverable,
  isPermanentDeliveryError,
} = require('./emailUndeliverable');
const { normalizeEmail } = require('./lib/adminAuth');
const SEED_PROGRAMS = require('./data/ngQualityPrograms.json');

const TZ = 'Africa/Lagos';
const DEFAULT_SITE = 'https://prayercityhtx.com';
const QUALITY_UNIT = 'global-quality-manager';
const PRODUCT_UNIT = 'quality-product-manager';

/** Keep in step with STEPS in js/ng-quality.js. */
const STEPS = [
  { key: 'flyer', label: 'Flyer approval', offset: -60, from: 'start', auto: true },
  { key: 'kickoff', label: 'Kick-off', offset: -30, from: 'start', pass: ['Done'] },
  { key: 'walkthrough', label: 'Walkthrough', offset: -14, from: 'start', pass: ['Ready', 'Ready with actions'] },
  { key: 'actions', label: 'Close actions', offset: -7, from: 'start', auto: true },
  { key: 'final', label: 'Final check', offset: -2, from: 'start', pass: ['Passed'] },
  { key: 'review', label: 'Review', offset: 7, from: 'end', pass: ['Done'] },
];

// ---------- dates ----------
function ymdInLagos(d) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function dayNum(ymd) {
  const p = String(ymd || '').split('-').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]) / 864e5;
}
function addDays(ymd, n) {
  return new Date((dayNum(ymd) + n) * 864e5).toISOString().slice(0, 10);
}
function weekdayInLagos(d) {
  return new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(d);
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmt(ymd) {
  const p = String(ymd || '').split('-');
  return p.length === 3 ? +p[2] + ' ' + MON[+p[1] - 1] : '';
}
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---------- tracker state (mirrors the page) ----------
function buildPrograms(programDocs) {
  const map = new Map();
  SEED_PROGRAMS.forEach((s) => map.set(s.id, Object.assign({}, s)));
  programDocs.forEach((d) => {
    if (d.removed) { map.delete(d.id); return; }
    map.set(d.id, Object.assign({}, map.get(d.id) || {}, d));
  });
  return [...map.values()].filter((p) => p.title && p.start);
}

function stepDue(p, step) {
  return addDays(step.from === 'end' ? p.end || p.start : p.start, step.offset);
}

function stepDone(p, step, ctx) {
  if (step.key === 'flyer') {
    return ctx.reviews.some((r) => r.programId === p.id && r.item === 'Flyer' && /^Approved/.test(r.result || ''));
  }
  if (step.key === 'actions') {
    if (!stepDone(p, STEPS[2], ctx)) return false;
    return !ctx.actions.some((a) => a.programId === p.id && a.status !== 'Done');
  }
  const s = p[step.key] || {};
  return !!(s.status && step.pass.indexOf(s.status) >= 0);
}

function nextStep(p, ctx) {
  for (const step of STEPS) {
    if (!stepDone(p, step, ctx)) return { step, due: stepDue(p, step) };
  }
  return null;
}

/**
 * Work out what each role should hear about today.
 * @returns {{ quality: {urgent: object[], weekly: object[]}, product: {urgent: object[], weekly: object[]} }}
 */
function buildDigest(ctx, today) {
  const t = dayNum(today);
  const quality = { urgent: [], weekly: [] };
  const product = { urgent: [], weekly: [] };

  ctx.programs.forEach((p) => {
    const n = nextStep(p, ctx);
    if (!n) return;
    const d = dayNum(n.due) - t; // days until due; negative = late
    const item = {
      kind: 'step', program: p.title, programStart: p.start, step: n.step.label, due: n.due, days: d,
    };
    const isFlyer = n.step.key === 'flyer';
    // Daily: due today, in 1–2 days, or went late yesterday.
    const qUrgent = !isFlyer && (d === 0 || d === 1 || d === 2 || d === -1);
    const pUrgent = isFlyer && (d === 7 || d === 2 || d === 0 || d === -1);
    if (qUrgent) quality.urgent.push(item);
    if (pUrgent) product.urgent.push(item);
    // Weekly: everything late, plus everything due in the next 7 days.
    if (d <= 7) {
      quality.weekly.push(item);
      if (isFlyer) product.weekly.push(item);
    }
  });

  ctx.actions.forEach((a) => {
    if (a.status === 'Done' || !a.due) return;
    const d = dayNum(a.due) - t;
    const item = { kind: 'action', program: a.programTitle || '', text: a.text || '', owner: a.owner || '', due: a.due, days: d, status: a.status };
    if (d === 2 || d === -1) quality.urgent.push(item);
    if (d <= 7) quality.weekly.push(item);
  });

  ctx.reviews.forEach((r) => {
    if (r.result !== 'Waiting' || !r.received) return;
    const waited = t - dayNum(r.received);
    const item = { kind: 'review', program: r.programTitle || '', item: r.item || '', received: r.received, waited };
    if (waited === 2) product.urgent.push(item);
    if (waited >= 2) product.weekly.push(item);
  });

  const byDue = (a, b) => (a.days == null ? 99 : a.days) - (b.days == null ? 99 : b.days) || String(a.program).localeCompare(String(b.program));
  [quality.urgent, quality.weekly, product.urgent, product.weekly].forEach((l) => l.sort(byDue));
  return { quality, product };
}

// ---------- email ----------
function whenText(item) {
  if (item.kind === 'review') return 'waiting ' + item.waited + ' days';
  const d = item.days;
  if (d < 0) return Math.abs(d) + (Math.abs(d) === 1 ? ' day late' : ' days late');
  if (d === 0) return 'due today';
  if (d === 1) return 'due tomorrow';
  return 'due ' + fmt(item.due) + ' (in ' + d + ' days)';
}
function lineText(item, role) {
  if (item.kind === 'action') return 'Action: ' + item.text + ' (' + item.program + (item.owner ? ', ' + item.owner : '') + ')';
  if (item.kind === 'review') return item.item + ' for ' + item.program + ' is waiting for your review';
  const who = role === 'quality' && item.step === 'Flyer approval' ? ' (waiting on the Product Manager)' : '';
  return item.step + ' for ' + item.program + ' (' + fmt(item.programStart) + ')' + who;
}

function buildMail({ name, role, items, weekly, trackerUrl }) {
  const roleName = role === 'quality' ? 'Global Quality Manager' : 'Global Product Manager';
  const late = items.filter((i) => i.days != null && i.days < 0).length;
  const subject = weekly
    ? 'DDBS Nigeria — your week in the Quality & Product tracker'
    : late
      ? 'DDBS Nigeria — ' + items.length + (items.length === 1 ? ' item needs' : ' items need') + ' you (' + late + ' late)'
      : 'DDBS Nigeria — ' + items.length + (items.length === 1 ? ' item is' : ' items are') + ' due soon';
  const intro = weekly
    ? 'Here is everything open for you this week as ' + roleName + '.'
    : 'These need you as ' + roleName + ':';

  const plain = [
    'Hi ' + name + ',', '', intro, '',
    ...items.map((i) => '- ' + lineText(i, role) + ' — ' + whenText(i)),
    '', 'Open the tracker: ' + trackerUrl, '',
    'Dear Daughter Bible Study Group Nigeria',
    'Word, Revelation, Testimonies',
  ].join('\n');

  const rows = items.map((i) => {
    const late = i.days != null && i.days < 0;
    return '<tr><td style="padding:10px 12px;border-top:1px solid #e6d8c4">' + escapeHtml(lineText(i, role)) + '</td>' +
      '<td style="padding:10px 12px;border-top:1px solid #e6d8c4;white-space:nowrap;font-weight:700;color:' + (late ? '#a8321f' : '#3a2419') + '">' +
      escapeHtml(whenText(i)) + '</td></tr>';
  }).join('');

  const html =
    '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#2b1b12;max-width:560px;line-height:1.5">' +
    '<div style="background:#3a2419;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:700">Quality &amp; Product tracker</div>' +
    '<div style="background:#fffcf7;border:1px solid #e6d8c4;border-top:0;border-radius:0 0 12px 12px;padding:18px 20px">' +
    '<p style="margin:0 0 6px">Hi ' + escapeHtml(name) + ',</p>' +
    '<p style="margin:0 0 14px">' + escapeHtml(intro) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:14px;background:#fff;border:1px solid #e6d8c4;border-radius:10px">' + rows + '</table>' +
    '<p style="margin:18px 0 6px"><a href="' + escapeHtml(trackerUrl) + '" style="display:inline-block;background:#3a2419;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px">Open the tracker</a></p>' +
    '<p style="font-size:12px;color:#76604f;margin:16px 0 0">Dear Daughter Bible Study Group Nigeria · Word, Revelation, Testimonies</p>' +
    '</div></div>';

  return { subject, plainBody: plain, htmlBody: html };
}

// ---------- people ----------
function hasUnit(d, unitId) {
  if (!d) return false;
  if (d.unitId === unitId) return true;
  if (Array.isArray(d.unitIds) && d.unitIds.indexOf(unitId) >= 0) return true;
  return Array.isArray(d.units) && d.units.some((u) => u && u.unitId === unitId);
}

async function loadRoleHolders(db, unitId) {
  // unitIds is written with every profile save; unitId covers older single-unit profiles.
  const [a, b] = await Promise.all([
    db.collection('nigeria_volunteers').where('unitIds', 'array-contains', unitId).get(),
    db.collection('nigeria_volunteers').where('unitId', '==', unitId).get(),
  ]);
  const seen = new Map();
  [a, b].forEach((snap) => snap.forEach((doc) => {
    const d = doc.data() || {};
    if (!hasUnit(d, unitId) || d.actionReminderOptOut === true) return;
    const email = normalizeEmail(d.email);
    if (!email || !email.includes('@')) return;
    seen.set(doc.id, { uid: doc.id, email, name: String(d.name || '').trim() || email.split('@')[0] });
  }));
  return [...seen.values()];
}

async function loadCollection(db, name) {
  const snap = await db.collection(name).get();
  return snap.docs.map((d) => Object.assign({ id: d.id }, d.data() || {}));
}

/**
 * @param {object} admin firebase-admin
 * @param {{scriptUrl: string, secret: string}} mail
 * @param {{force?: boolean, dryRun?: boolean, now?: Date, siteBase?: string}} opts
 */
async function runNigeriaQualityRemindersJob(admin, mail, opts = {}) {
  const db = admin.firestore();
  const settingsSnap = await db.doc('settings/nigeria_meeting_reminders').get();
  const settings = settingsSnap.exists ? settingsSnap.data() || {} : {};
  if (opts.force !== true && (settings.enabled === false || settings.qualityRemindersEnabled === false)) {
    return { skipped: true, reason: 'disabled' };
  }

  const now = opts.now || new Date();
  const today = ymdInLagos(now);
  const weekly = weekdayInLagos(now) === 'Mon';
  const siteBase = String(opts.siteBase || settings.siteBase || DEFAULT_SITE).replace(/\/$/, '');
  const trackerUrl = siteBase + '/ng-quality';

  const [programDocs, reviews, actions, qualityPeople, productPeople] = await Promise.all([
    loadCollection(db, 'ng_qp_programs'),
    loadCollection(db, 'ng_qp_reviews'),
    loadCollection(db, 'ng_qp_actions'),
    loadRoleHolders(db, QUALITY_UNIT),
    loadRoleHolders(db, PRODUCT_UNIT),
  ]);
  const ctx = { programs: buildPrograms(programDocs), reviews, actions };
  const digest = buildDigest(ctx, today);
  const undeliverable = await loadUndeliverableEmailSet(admin);

  const stats = { today, weekly, sent: 0, skipped: 0, errors: 0, planned: [] };
  const jobs = [
    ...qualityPeople.map((p) => ({ person: p, role: 'quality', items: weekly ? digest.quality.weekly : digest.quality.urgent })),
    ...productPeople.map((p) => ({ person: p, role: 'product', items: weekly ? digest.product.weekly : digest.product.urgent })),
  ];

  for (const job of jobs) {
    const { person, role, items } = job;
    if (!items.length) { stats.skipped += 1; continue; }
    if (isEmailBlocked(person.email) || undeliverable.has(person.email)) { stats.skipped += 1; continue; }
    const sentRef = db.collection('ng_qp_reminder_sent').doc(person.uid + '__' + role + '__' + today);
    const existing = await sentRef.get();
    if (existing.exists && opts.force !== true) { stats.skipped += 1; continue; }

    const built = buildMail({ name: person.name, role, items, weekly, trackerUrl });
    stats.planned.push({ to: person.email, role, subject: built.subject, count: items.length });
    if (opts.dryRun) continue;

    const result = await sendMailViaAppsScript({
      scriptUrl: mail.scriptUrl, secret: mail.secret, email: person.email,
      subject: built.subject, plainBody: built.plainBody, htmlBody: built.htmlBody,
    });
    if (!result.ok) {
      stats.errors += 1;
      if (result.permanent || isPermanentDeliveryError(result.error)) {
        await markEmailUndeliverable(admin, person.email, result.error || 'quality_reminder_failed');
      }
      continue;
    }
    await sentRef.set({
      uid: person.uid, email: person.email, role, date: today, weekly, count: items.length,
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    stats.sent += 1;
  }
  return stats;
}

module.exports = { runNigeriaQualityRemindersJob, buildDigest, buildMail, buildPrograms };
