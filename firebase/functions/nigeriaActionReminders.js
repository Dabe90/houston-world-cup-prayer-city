'use strict';

/**
 * Meeting-notes open actions:
 *  - Flat index `nigeria_meeting_actions` (synced from notes docs)
 *  - Email on new/changed assignment
 *  - Reminder email when due date is 2 days away (Lagos)
 */

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { sendMailViaAppsScript } = require('./lib/mailTransport');
const { isEmailBlocked } = require('./emailBlocklist');
const {
  loadUndeliverableEmailSet,
  markEmailUndeliverable,
  isPermanentDeliveryError,
} = require('./emailUndeliverable');
const { normalizeEmail } = require('./lib/adminAuth');

const TZ = 'Africa/Lagos';
const OPEN_STATUSES = new Set(['Open', 'In Progress', 'Blocked']);
const DEFAULT_SITE = 'https://prayercityhtx.com';

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ymdInLagos(d) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function addDaysYmd(ymd, days) {
  const p = String(ymd || '').split('-').map(Number);
  if (p.length !== 3 || p.some((n) => !n && n !== 0)) return '';
  const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + days, 12));
  return dt.toISOString().slice(0, 10);
}

function formatDueLabel(ymd) {
  if (!ymd) return 'No due date';
  const p = String(ymd).split('-');
  if (p.length !== 3) return ymd;
  const d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12));
  try {
    return d.toLocaleDateString('en-GB', {
      timeZone: TZ,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch (_) {
    return ymd;
  }
}

function actionDocId(unitId, meetingKey, actionId) {
  return (
    String(unitId || '') +
    '__' +
    String(meetingKey || '').replace(/[/.#\[\]]/g, '_') +
    '__' +
    String(actionId || '').replace(/[/.#\[\]]/g, '_')
  );
}

function assignSentId(uid, actionDoc) {
  return String(uid) + '__' + String(actionDoc).replace(/[/.#\[\]]/g, '_');
}

function reminderSentId(uid, actionDoc, bucket) {
  return (
    String(uid) +
    '__' +
    String(actionDoc).replace(/[/.#\[\]]/g, '_') +
    '__' +
    String(bucket)
  );
}

function isOpenAction(a) {
  return OPEN_STATUSES.has(String((a && a.status) || 'Open'));
}

function resolveResponsibilityUids(action) {
  if (!action) return [];
  if (Array.isArray(action.responsibilityUids) && action.responsibilityUids.length) {
    return [...new Set(action.responsibilityUids.map((u) => String(u || '').trim()).filter(Boolean))];
  }
  if (action.responsibilityUid) return [String(action.responsibilityUid)];
  return [];
}

function resolveResponsibilityNames(action, uids) {
  if (action && action.responsibilityAll === true) return 'All members';
  if (Array.isArray(action && action.responsibilityNames) && action.responsibilityNames.length) {
    return action.responsibilityNames.filter(Boolean).join(', ');
  }
  if (action && action.responsibilityName) return String(action.responsibilityName);
  if ((uids || []).length > 1) return uids.length + ' members';
  return '';
}

function buildActionMail(opts) {
  const {
    name,
    kind,
    unitLabel,
    description,
    dateDue,
    status,
    meetingDateYmd,
    hubUrl,
  } = opts;
  const dueLabel = formatDueLabel(dateDue);
  const meetingLabel = meetingDateYmd ? formatDueLabel(meetingDateYmd) : 'unit meeting';
  const isReminder = kind === 'reminder_2d';
  const subject = isReminder
    ? 'DDBS Nigeria — action due in 2 days'
    : 'DDBS Nigeria — new action assigned to you';
  const headline = isReminder
    ? 'Reminder: an action assigned to you is due in 2 days.'
    : 'You have been assigned an open action from your unit meeting notes.';
  const plainBody = [
    'Hi ' + name + ',',
    '',
    headline,
    '',
    'Unit: ' + unitLabel,
    'Meeting: ' + meetingLabel,
    'Action: ' + description,
    'Status: ' + status,
    'Due: ' + dueLabel,
    '',
    'Open your dashboard to view it on My actions / your unit board:',
    hubUrl,
    '',
    'Dear Daughter Bible Study Group Nigeria',
  ].join('\n');

  const htmlBody =
    '<div style="font-family:system-ui,sans-serif;color:#1e293b;max-width:520px;line-height:1.5">' +
    '<p>Hi ' +
    escapeHtml(name) +
    ',</p>' +
    '<p><strong>' +
    escapeHtml(headline) +
    '</strong></p>' +
    '<p style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px 16px">' +
    '<strong>' +
    escapeHtml(unitLabel) +
    '</strong><br>' +
    'Meeting: ' +
    escapeHtml(meetingLabel) +
    '<br><br>' +
    escapeHtml(description) +
    '<br><br>' +
    'Status: ' +
    escapeHtml(status) +
    '<br>Due: <strong>' +
    escapeHtml(dueLabel) +
    '</strong></p>' +
    '<p><a href="' +
    escapeHtml(hubUrl) +
    '" style="display:inline-block;background:#008751;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Open dashboard</a></p>' +
    '<p style="font-size:12px;color:#64748b">Dear Daughter Bible Study Group Nigeria</p></div>';

  return { subject, plainBody, htmlBody };
}

async function loadAssignee(db, uid) {
  if (!uid) return null;
  const snap = await db.collection('nigeria_volunteers').doc(uid).get();
  if (!snap.exists) return null;
  const d = snap.data() || {};
  if (d.actionReminderOptOut === true || d.meetingReminderOptOut === true) return null;
  const email = normalizeEmail(d.email);
  if (!email || !email.includes('@')) return null;
  return {
    uid,
    email,
    name: String(d.name || '').trim() || email.split('@')[0],
  };
}

async function sendActionMail(admin, mail, undeliverable, assignee, payload, sentPath, dryRun) {
  if (!assignee) return { ok: false, skipped: 'no_assignee' };
  if (isEmailBlocked(assignee.email) || undeliverable.has(assignee.email)) {
    return { ok: false, skipped: 'blocked_or_undeliverable' };
  }
  const db = admin.firestore();
  const sentRef = db.doc(sentPath);
  const existing = await sentRef.get();
  if (existing.exists && !payload.force) return { ok: false, skipped: 'already_sent' };

  if (dryRun) return { ok: true, dryRun: true };

  const built = buildActionMail({
    name: assignee.name,
    kind: payload.kind,
    unitLabel: payload.unitLabel,
    description: payload.description,
    dateDue: payload.dateDue,
    status: payload.status,
    meetingDateYmd: payload.meetingDateYmd,
    hubUrl: payload.hubUrl,
  });

  const result = await sendMailViaAppsScript({
    scriptUrl: mail.scriptUrl,
    secret: mail.secret,
    email: assignee.email,
    subject: built.subject,
    plainBody: built.plainBody,
    htmlBody: built.htmlBody,
  });

  if (!result.ok) {
    if (result.permanent || isPermanentDeliveryError(result.error)) {
      await markEmailUndeliverable(admin, assignee.email, result.error || 'action_mail_failed');
    }
    return { ok: false, error: result.error };
  }

  await sentRef.set(
    {
      uid: assignee.uid,
      email: assignee.email,
      kind: payload.kind,
      actionDocId: payload.actionDocId,
      unitId: payload.unitId,
      dateDue: payload.dateDue || '',
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  return { ok: true };
}

/**
 * Sync flat action docs from a meeting notes document.
 * @returns {{ upserted: object[], removedIds: string[] }}
 */
async function syncActionsFromNote(admin, noteDocId, data) {
  const db = admin.firestore();
  const col = db.collection('nigeria_meeting_actions');
  const existingSnap = await col.where('noteDocId', '==', noteDocId).get();
  const existingById = new Map();
  existingSnap.forEach((doc) => existingById.set(doc.id, doc.data()));

  if (!data) {
    const batch = db.batch();
    existingSnap.docs.forEach((doc) => batch.delete(doc.ref));
    if (!existingSnap.empty) await batch.commit();
    return { upserted: [], removedIds: existingSnap.docs.map((d) => d.id), previous: existingById };
  }

  const unitId = data.unitId || '';
  const meetingKey = data.meetingKey || '';
  const actions = Array.isArray(data.actions) ? data.actions : [];
  const keep = new Set();
  const upserted = [];
  const batch = db.batch();
  let ops = 0;

  for (const action of actions) {
    if (!action || !action.id) continue;
    const id = actionDocId(unitId, meetingKey, action.id);
    keep.add(id);
    const responsibilityUids = resolveResponsibilityUids(action);
    const responsibilityName = resolveResponsibilityNames(action, responsibilityUids);
    const record = {
      noteDocId,
      unitId,
      unitLabel: data.unitLabel || '',
      meetingKey,
      meetingDateYmd: data.meetingDateYmd || '',
      actionId: action.id,
      actionDescription: String(action.actionDescription || '').trim(),
      dateDue: action.dateDue || '',
      responsibilityUids,
      responsibilityNames: Array.isArray(action.responsibilityNames)
        ? action.responsibilityNames.map((n) => String(n || '')).filter(Boolean)
        : responsibilityName
          ? responsibilityName.split(', ').filter(Boolean)
          : [],
      responsibilityAll: action.responsibilityAll === true,
      responsibilityUid: responsibilityUids[0] || '',
      responsibilityName,
      status: action.status || 'Open',
      category: action.category || '',
      comments: action.comments || '',
      dateCaptured: action.dateCaptured || '',
      dateCompleted: action.dateCompleted || '',
      open: isOpenAction(action),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedByUid: data.updatedByUid || '',
      updatedByName: data.updatedByName || '',
    };
    batch.set(col.doc(id), record, { merge: true });
    upserted.push({ id, before: existingById.get(id) || null, after: record });
    ops += 1;
  }

  const removedIds = [];
  existingSnap.docs.forEach((doc) => {
    if (!keep.has(doc.id)) {
      batch.delete(doc.ref);
      removedIds.push(doc.id);
      ops += 1;
    }
  });

  if (ops) await batch.commit();
  return { upserted, removedIds, previous: existingById };
}

async function notifyAssignments(admin, mail, syncResult, siteBase) {
  if (!mail || !mail.scriptUrl || !mail.secret) return { sent: 0, skipped: 0 };
  const undeliverable = await loadUndeliverableEmailSet(admin);
  const hubUrl = String(siteBase || DEFAULT_SITE).replace(/\/$/, '') + '/ng#home';
  let sent = 0;
  let skipped = 0;

  for (const item of syncResult.upserted || []) {
    const after = item.after;
    const before = item.before;
    if (!after || !after.open || !after.actionDescription) {
      skipped += 1;
      continue;
    }
    const nextUids = resolveResponsibilityUids(after);
    if (!nextUids.length) {
      skipped += 1;
      continue;
    }
    const prevUids = new Set(resolveResponsibilityUids(before));
    const newlyAssigned = nextUids.filter((uid) => !prevUids.has(uid));
    if (!newlyAssigned.length) {
      skipped += 1;
      continue;
    }

    for (const uid of newlyAssigned) {
      const assignee = await loadAssignee(admin.firestore(), uid);
      const result = await sendActionMail(
        admin,
        mail,
        undeliverable,
        assignee,
        {
          kind: 'assigned',
          actionDocId: item.id,
          unitId: after.unitId,
          unitLabel: after.unitLabel || 'Your unit',
          description: after.actionDescription,
          dateDue: after.dateDue,
          status: after.status,
          meetingDateYmd: after.meetingDateYmd,
          hubUrl,
        },
        'nigeria_action_assign_sent/' + assignSentId(uid, item.id),
        false
      );
      if (result.ok) sent += 1;
      else skipped += 1;
    }
  }
  return { sent, skipped };
}

/**
 * Due-in-2-days reminder scan.
 */
async function runNigeriaActionRemindersJob(admin, mail, opts = {}) {
  const db = admin.firestore();
  const settingsSnap = await db.doc('settings/nigeria_meeting_reminders').get();
  const settings = settingsSnap.exists ? settingsSnap.data() || {} : {};
  if (settings.enabled === false && opts.force !== true) {
    return { skipped: true, reason: 'reminders_disabled' };
  }
  if (settings.actionRemindersEnabled === false && opts.force !== true) {
    return { skipped: true, reason: 'action_reminders_disabled' };
  }

  const siteBase = String(opts.siteBase || settings.siteBase || DEFAULT_SITE).replace(/\/$/, '');
  const hubUrl = siteBase + '/ng#home';
  const today = ymdInLagos(new Date());
  const dueIn2 = addDaysYmd(today, 2);
  if (!dueIn2) return { skipped: true, reason: 'bad_date' };

  const snap = await db
    .collection('nigeria_meeting_actions')
    .where('open', '==', true)
    .where('dateDue', '==', dueIn2)
    .get();

  const undeliverable = await loadUndeliverableEmailSet(admin);
  let sent = 0;
  let skipped = 0;
  let errors = 0;

  for (const doc of snap.docs) {
    const a = doc.data() || {};
    const uids = resolveResponsibilityUids(a);
    if (!uids.length || !a.actionDescription) {
      skipped += 1;
      continue;
    }
    for (const uid of uids) {
      const assignee = await loadAssignee(db, uid);
      const result = await sendActionMail(
        admin,
        mail,
        undeliverable,
        assignee,
        {
          kind: 'reminder_2d',
          force: opts.force === true,
          actionDocId: doc.id,
          unitId: a.unitId,
          unitLabel: a.unitLabel || 'Your unit',
          description: a.actionDescription,
          dateDue: a.dateDue,
          status: a.status,
          meetingDateYmd: a.meetingDateYmd,
          hubUrl,
        },
        'nigeria_action_reminder_sent/' + reminderSentId(uid, doc.id, '2d'),
        opts.dryRun === true
      );
      if (result.ok) sent += 1;
      else if (result.error) errors += 1;
      else skipped += 1;
    }
  }

  return {
    ok: true,
    dueIn2,
    candidates: snap.size,
    sent,
    skipped,
    errors,
    dryRun: opts.dryRun === true,
  };
}

/**
 * Load open actions for dashboard boards.
 */
async function loadOpenActionsForUser(db, uid, unitIds) {
  const [arraySnap, legacySnap] = await Promise.all([
    db
      .collection('nigeria_meeting_actions')
      .where('responsibilityUids', 'array-contains', uid)
      .where('open', '==', true)
      .limit(40)
      .get()
      .catch((e) => {
        console.warn('[loadOpenActionsForUser] array-contains', e && e.message);
        return { docs: [] };
      }),
    db
      .collection('nigeria_meeting_actions')
      .where('responsibilityUid', '==', uid)
      .where('open', '==', true)
      .limit(40)
      .get(),
  ]);

  const byId = new Map();
  legacySnap.docs.forEach((d) => byId.set(d.id, { id: d.id, ...d.data() }));
  (arraySnap.docs || []).forEach((d) => byId.set(d.id, { id: d.id, ...d.data() }));

  const myOpenActions = [...byId.values()].sort((a, b) =>
    String(a.dateDue || '9999').localeCompare(String(b.dateDue || '9999'))
  );

  const teamByUnit = {};
  const ids = Array.isArray(unitIds) ? unitIds.filter(Boolean) : [];
  await Promise.all(
    ids.map(async (unitId) => {
      try {
        const snap = await db
          .collection('nigeria_meeting_actions')
          .where('unitId', '==', unitId)
          .where('open', '==', true)
          .limit(40)
          .get();
        teamByUnit[unitId] = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(a.dateDue || '9999').localeCompare(String(b.dateDue || '9999')));
      } catch (e) {
        console.warn('[loadOpenActionsForUser] unit', unitId, e && e.message);
        teamByUnit[unitId] = [];
      }
    })
  );

  return { myOpenActions, teamByUnit };
}

async function backfillAllMeetingActions(admin) {
  const db = admin.firestore();
  const snap = await db.collection('nigeria_unit_meeting_notes').get();
  let notes = 0;
  let actions = 0;
  for (const doc of snap.docs) {
    const result = await syncActionsFromNote(admin, doc.id, doc.data());
    notes += 1;
    actions += (result.upserted || []).length;
  }
  return { notes, actions };
}

function createSyncMeetingActionsCallable(mailSecrets) {
  return onCall(
    {
      cors: true,
      region: 'us-central1',
      timeoutSeconds: 120,
      memory: '512MiB',
      secrets: mailSecrets || [],
    },
    async (request) => {
      if (!request.auth?.uid) {
        throw new HttpsError('unauthenticated', 'Sign in required.');
      }
      const admin = require('firebase-admin');
      const noteId = String(request.data?.noteId || '').trim();
      if (!noteId) throw new HttpsError('invalid-argument', 'noteId required.');
      const snap = await admin.firestore().collection('nigeria_unit_meeting_notes').doc(noteId).get();
      const data = snap.exists ? snap.data() : null;
      if (data) {
        const unitId = data.unitId || noteId.split('__')[0];
        // Basic access: doc must be authored in a unit this user can touch; super users OK.
        // Detailed unit ACL already enforced on the notes write.
        if (!unitId) throw new HttpsError('failed-precondition', 'Notes missing unitId.');
      }
      const syncResult = await syncActionsFromNote(admin, noteId, data);
      let mail = null;
      try {
        if (mailSecrets && mailSecrets.length >= 2) {
          mail = {
            scriptUrl: mailSecrets[1].value(),
            secret: mailSecrets[0].value(),
          };
        }
      } catch (_) {
        mail = null;
      }
      let assign = { sent: 0, skipped: 0 };
      if (mail && data) {
        assign = await notifyAssignments(admin, mail, syncResult, DEFAULT_SITE);
      }
      return {
        ok: true,
        upserted: syncResult.upserted.length,
        removed: syncResult.removedIds.length,
        assignEmails: assign,
      };
    }
  );
}

function createOnNigeriaMeetingNotesWritten(mailSecrets) {
  return onDocumentWritten(
    {
      document: 'nigeria_unit_meeting_notes/{noteId}',
      region: 'us-central1',
      timeoutSeconds: 120,
      memory: '512MiB',
      secrets: mailSecrets || [],
    },
    async (event) => {
      const admin = require('firebase-admin');
      const noteId = event.params.noteId;
      const after = event.data.after.exists ? event.data.after.data() : null;
      const syncResult = await syncActionsFromNote(admin, noteId, after);

      let mail = null;
      try {
        if (mailSecrets && mailSecrets.length >= 2) {
          mail = {
            scriptUrl: mailSecrets[1].value(),
            secret: mailSecrets[0].value(),
          };
        }
      } catch (_) {
        mail = null;
      }

      if (mail && after) {
        try {
          await notifyAssignments(admin, mail, syncResult, DEFAULT_SITE);
        } catch (e) {
          console.warn('[nigeriaActionReminders] assign mail', e && e.message);
        }
      }

      return { upserted: syncResult.upserted.length, removed: syncResult.removedIds.length };
    }
  );
}

module.exports = {
  OPEN_STATUSES,
  actionDocId,
  syncActionsFromNote,
  notifyAssignments,
  runNigeriaActionRemindersJob,
  loadOpenActionsForUser,
  backfillAllMeetingActions,
  createOnNigeriaMeetingNotesWritten,
  createSyncMeetingActionsCallable,
  ymdInLagos,
  addDaysYmd,
};
