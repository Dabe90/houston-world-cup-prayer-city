#!/usr/bin/env node
'use strict';

/**
 * Email COD1024 students and coordinators: open dashboard for WhatsApp join link.
 *
 * Usage (from firebase/functions):
 *   node scripts/sendCod1024WhatsAppNotice.js --preview ddbs.htx@gmail.com
 *   node scripts/sendCod1024WhatsAppNotice.js --dry-run
 *   node scripts/sendCod1024WhatsAppNotice.js --live
 *
 * Env: APPS_SCRIPT_SELF_SERVE_MAIL_URL, SELF_SERVE_MAIL_SECRET
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const { buildCod1024WhatsAppEmail } = require('../cod1024WhatsAppEmail');
const { sendMailViaAppsScript } = require('../lib/mailTransport');

const ROOT = path.join(__dirname, '..', '..', '..');
const LOG_FILE = path.join(ROOT, 'outreach', 'cod1024-whatsapp-notice-send-log.csv');
const serviceAccountPath = path.join(
  ROOT,
  'bible-study-dashboard-99f2d-firebase-adminsdk-fbsvc-acf38364bd.json'
);

const COD_ROLES = new Set(['student', 'coordinator', 'admin']);

function parseArgs(argv) {
  return {
    preview: argv.includes('--preview') ? String(argv[argv.indexOf('--preview') + 1] || '').trim() : '',
    dryRun: argv.includes('--dry-run'),
    live: argv.includes('--live'),
  };
}

function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}

function loadSent() {
  const set = new Set();
  if (!fs.existsSync(LOG_FILE)) {
    fs.writeFileSync(LOG_FILE, 'email,status,detail,at\n');
    return set;
  }
  fs.readFileSync(LOG_FILE, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .forEach((line) => {
      if (!line.trim()) return;
      const email = normalizeEmail(line.split(',')[0].replace(/^"|"$/g, ''));
      const status = String(line.split(',')[1] || '').trim();
      if (email && status === 'sent') set.add(email);
    });
  return set;
}

function appendLog(email, status, detail) {
  fs.appendFileSync(
    LOG_FILE,
    JSON.stringify(email) +
      ',' +
      status +
      ',' +
      JSON.stringify(String(detail || '')) +
      ',' +
      new Date().toISOString() +
      '\n'
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchRecipients(db) {
  const snap = await db.collection('cod_users').where('program', '==', 'cod1024').get();
  const byEmail = {};
  snap.forEach((doc) => {
    const d = doc.data() || {};
    const role = String(d.role || '').trim();
    if (!COD_ROLES.has(role)) return;
    const email = normalizeEmail(d.email);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return;
    if (/@example\.com$/i.test(email)) return;
    const prev = byEmail[email];
    if (!prev || (role === 'coordinator' && prev.role === 'student')) {
      byEmail[email] = {
        email,
        first: String(d.first || '').trim(),
        role,
      };
    }
  });
  return Object.keys(byEmail)
    .sort()
    .map((k) => byEmail[k]);
}

async function main() {
  const args = parseArgs(process.argv);
  const scriptUrl = process.env.APPS_SCRIPT_SELF_SERVE_MAIL_URL || '';
  const secret = process.env.SELF_SERVE_MAIL_SECRET || '';

  if (!args.dryRun) {
    if (!scriptUrl.trim() || !secret.trim()) {
      console.error('Set APPS_SCRIPT_SELF_SERVE_MAIL_URL and SELF_SERVE_MAIL_SECRET.');
      process.exit(1);
    }
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(require(serviceAccountPath)),
      projectId: 'bible-study-dashboard-99f2d',
    });
  }

  const db = admin.firestore();
  const list = await fetchRecipients(db);
  const sent = loadSent();
  console.log(JSON.stringify({ recipients: list.length, alreadySent: sent.size }));

  if (args.preview) {
    const previewEmail = normalizeEmail(args.preview);
    const row = list.find((r) => r.email === previewEmail) || {
      email: previewEmail,
      first: 'Friend',
      role: 'student',
    };
    const mail = buildCod1024WhatsAppEmail(row);
    const mailRes = await sendMailViaAppsScript({
      scriptUrl,
      secret,
      email: previewEmail,
      subject: mail.subject,
      plainBody: mail.plainBody,
      htmlBody: mail.htmlBody,
    });
    if (!mailRes.ok) {
      console.error('Preview failed:', mailRes.error);
      process.exit(2);
    }
    console.log('Preview sent to', previewEmail);
    return;
  }

  if (!args.dryRun && !args.live) {
    console.error('Use --preview EMAIL, --dry-run, or --live');
    process.exit(1);
  }

  let toSend = list.filter((r) => !sent.has(r.email));
  let ok = 0;
  let failed = 0;

  for (let i = 0; i < toSend.length; i++) {
    const row = toSend[i];
    const mail = buildCod1024WhatsAppEmail(row);
    if (args.dryRun) {
      console.log('DRY', row.email, row.role);
      ok++;
      continue;
    }
    const mailRes = await sendMailViaAppsScript({
      scriptUrl,
      secret,
      email: row.email,
      subject: mail.subject,
      plainBody: mail.plainBody,
      htmlBody: mail.htmlBody,
    });
    if (mailRes.ok) {
      ok++;
      appendLog(row.email, 'sent', 'ok');
    } else {
      failed++;
      appendLog(row.email, 'failed', mailRes.error || 'send_failed');
      console.log('FAIL', row.email, mailRes.error);
      if (mailRes.permanent) continue;
      if (/quota|limit|too many/i.test(String(mailRes.error))) break;
    }
    if ((ok + failed) % 10 === 0 || i === toSend.length - 1) {
      console.log('PROGRESS', { i: i + 1, of: toSend.length, ok, failed });
    }
    await sleep(300);
  }

  console.log('DONE', JSON.stringify({ ok, failed, attempted: toSend.length, dryRun: args.dryRun }));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});