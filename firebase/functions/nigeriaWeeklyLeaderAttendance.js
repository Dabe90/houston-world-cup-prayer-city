'use strict';

/**
 * Weekly attendance PDF email to each Nigeria unit leader (their team only).
 * Highlights misses and members advised to drop (withdrawal / final warning).
 *
 * Enable: Firestore settings/nigeria_meeting_reminders → { leaderAttendanceDigestEnabled: true }
 * Schedule: Monday 09:00 Africa/Lagos (previous Mon–Sun week).
 */

const { sendMailViaAppsScript } = require('./lib/mailTransport');
const { buildTextPdfBase64 } = require('./lib/textPdf');
const { isEmailBlocked } = require('./emailBlocklist');
const {
  loadUndeliverableEmailSet,
  markEmailUndeliverable,
  isPermanentDeliveryError,
} = require('./emailUndeliverable');
const { normalizeEmail } = require('./lib/adminAuth');
const {
  computeUnitRoster,
  loadUnitLeaders,
  NIGERIA_UNITS,
} = require('./nigeriaVolunteer');

const TZ = 'Africa/Lagos';
/** Receives every team's weekly PDF, not only their own unit. */
const ALL_TEAMS_ATTENDANCE_EMAIL = 'oluwadasolamiegbewunmi@gmail.com';
/** Combined all-teams summary (Dasolami + Abe). */
const ALL_TEAMS_SUMMARY_RECIPIENTS = [
  { email: 'oluwadasolamiegbewunmi@gmail.com', name: 'Dasolami' },
  { email: 'abuxberkeley@gmail.com', name: 'Abe' },
];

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

function lagosWeekday(d) {
  const w = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(d);
  return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[w];
}

/** Previous calendar week Mon–Sun in Lagos, as YYYY-MM-DD bounds. */
function previousWeekBounds(now = new Date()) {
  const todayYmd = ymdInLagos(now);
  const dow = lagosWeekday(now); // 0=Sun … 1=Mon
  // Days since Monday (Mon=0 … Sun=6)
  const daysSinceMonday = dow === 0 ? 6 : dow - 1;
  const thisMonday = new Date(now.getTime() - daysSinceMonday * 86400000);
  const prevMonday = new Date(thisMonday.getTime() - 7 * 86400000);
  const prevSunday = new Date(prevMonday.getTime() + 6 * 86400000);
  return {
    weekStartYmd: ymdInLagos(prevMonday),
    weekEndYmd: ymdInLagos(prevSunday),
    weekKey: ymdInLagos(prevMonday),
    todayYmd,
  };
}

function tierLabel(tier) {
  if (tier === 'withdrawal') return 'Advised to drop';
  if (tier === 'final') return 'Final warning';
  if (tier === 'warning') return 'Attendance warning';
  return 'OK';
}

function tierColor(tier) {
  if (tier === 'withdrawal') return '#991b1b';
  if (tier === 'final') return '#c2410c';
  if (tier === 'warning') return '#a16207';
  return '#166534';
}

function buildUnitWeekReport(unit, rosterResult, weekStartYmd, weekEndYmd) {
  const meetings = (rosterResult.recentMeetings || []).filter(
    (m) => m.dateYmd >= weekStartYmd && m.dateYmd <= weekEndYmd
  );
  const roster = (rosterResult.roster || []).filter((m) => m.role !== 'pending');

  const missedNames = new Set();
  const advisedDrop = roster.filter((m) => m.tier === 'withdrawal' || m.tier === 'final');

  for (const mtg of meetings) {
    (mtg.absent || []).forEach((a) => missedNames.add(a.name));
  }

  return { unit, meetings, roster, missedNames: [...missedNames], advisedDrop };
}

function buildPdfHtml(report, weekStartYmd, weekEndYmd) {
  const { unit, meetings, roster, advisedDrop } = report;
  const meetingBlocks = meetings.length
    ? meetings
        .map((mtg) => {
          const absentRows = (mtg.absent || [])
            .map(
              (a) =>
                `<tr style="background:#fef2f2"><td style="padding:6px 8px;border-bottom:1px solid #fecaca;color:#991b1b;font-weight:600">${escapeHtml(a.name)}</td><td style="padding:6px 8px;border-bottom:1px solid #fecaca;color:#991b1b">Missed</td></tr>`
            )
            .join('');
          const excusedRows = (mtg.excused || [])
            .map(
              (e) =>
                `<tr style="background:#fffbeb"><td style="padding:6px 8px;border-bottom:1px solid #fde68a">${escapeHtml(e.name)}</td><td style="padding:6px 8px;border-bottom:1px solid #fde68a;color:#a16207">Excused (${escapeHtml(e.type || 'planned')})</td></tr>`
            )
            .join('');
          const presentRows = (mtg.present || [])
            .map(
              (p) =>
                `<tr><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${escapeHtml(p.name)}${p.late ? ' <span style="color:#c2410c">(late)</span>' : ''}</td><td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#166534">Present</td></tr>`
            )
            .join('');
          return (
            `<h2 style="font-size:15px;margin:22px 0 8px;color:#1e293b">${escapeHtml(mtg.dayName || '')} · ${escapeHtml(mtg.dateYmd)}</h2>` +
            `<p style="margin:0 0 8px;font-size:12px;color:#64748b">${mtg.presentCount || 0} present · ${(mtg.excused || []).length} excused · ${(mtg.absent || []).length} missed · ${mtg.memberCount || 0} on roster</p>` +
            `<table style="width:100%;border-collapse:collapse;font-size:12px">` +
            `<thead><tr style="background:#f1f5f9"><th align="left" style="padding:6px 8px">Name</th><th align="left" style="padding:6px 8px">Status</th></tr></thead>` +
            `<tbody>${absentRows}${excusedRows}${presentRows}</tbody></table>`
          );
        })
        .join('')
    : `<p style="color:#64748b">No meetings recorded for this week.</p>`;

  const strikeRows = roster
    .filter((m) => m.tier && m.tier !== 'ok')
    .map(
      (m) =>
        `<tr style="background:${m.tier === 'withdrawal' ? '#fef2f2' : m.tier === 'final' ? '#fff7ed' : '#fefce8'}">` +
        `<td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;color:${tierColor(m.tier)}">${escapeHtml(m.name)}</td>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${m.strikes || 0} strikes (${m.missed || 0} miss / ${m.late || 0} late)</td>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:700;color:${tierColor(m.tier)}">${escapeHtml(tierLabel(m.tier))}</td>` +
        `</tr>`
    )
    .join('');

  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escapeHtml(unit.label)} attendance</title></head>` +
    `<body style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px;font-size:13px;line-height:1.45">` +
    `<p style="margin:0 0 4px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#8b3a4a;font-weight:700">Dear Daughter Nigeria</p>` +
    `<h1 style="margin:0 0 6px;font-size:22px">${escapeHtml(unit.label)} — Weekly Attendance</h1>` +
    `<p style="margin:0 0 18px;color:#64748b">Week of ${escapeHtml(weekStartYmd)} – ${escapeHtml(weekEndYmd)} (Africa/Lagos)</p>` +
    (advisedDrop.length
      ? `<div style="padding:12px 14px;margin:0 0 18px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px">` +
        `<strong style="color:#991b1b">Advised to drop / final warning (${advisedDrop.length})</strong>` +
        `<ul style="margin:8px 0 0;padding-left:18px">` +
        advisedDrop
          .map(
            (m) =>
              `<li style="color:#991b1b"><strong>${escapeHtml(m.name)}</strong> — ${escapeHtml(tierLabel(m.tier))} (${m.strikes} strikes)</li>`
          )
          .join('') +
        `</ul></div>`
      : '') +
    meetingBlocks +
    `<h2 style="font-size:15px;margin:28px 0 8px;color:#1e293b">8-week attendance standing</h2>` +
    (strikeRows
      ? `<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr style="background:#f1f5f9"><th align="left" style="padding:6px 8px">Name</th><th align="left" style="padding:6px 8px">Window</th><th align="left" style="padding:6px 8px">Status</th></tr></thead><tbody>${strikeRows}</tbody></table>`
      : `<p style="color:#166534">No attendance warnings in the current 8-week window.</p>`) +
    `<p style="margin-top:28px;font-size:11px;color:#94a3b8">Generated for unit leaders only · prayercityhtx.com/ng</p>` +
    `</body></html>`
  );
}

function buildLeaderMail({ leaderName, report, weekStartYmd, weekEndYmd, siteBase }) {
  const { unit, meetings, missedNames, advisedDrop } = report;
  const first = String(leaderName || 'Leader').trim().split(/\s+/)[0] || 'Leader';
  const subject = `${unit.label} — weekly attendance (${weekStartYmd})`;
  const hub = (siteBase || 'https://prayercityhtx.com').replace(/\/$/, '') + '/ng';

  const missLine = missedNames.length
    ? `Missed this week: ${missedNames.join(', ')}`
    : 'No unexcused misses this week.';
  const dropLine = advisedDrop.length
    ? `Advised to drop / final warning: ${advisedDrop.map((m) => m.name).join(', ')}`
    : 'No members currently advised to drop.';

  const plainBody =
    `Hi ${first},\n\n` +
    `Weekly attendance for ${unit.label} (${weekStartYmd} – ${weekEndYmd}, Nigeria time).\n\n` +
    `Meetings in this report: ${meetings.length}\n` +
    `${missLine}\n` +
    `${dropLine}\n\n` +
    `Open the hub for live rosters and check-ins:\n${hub}\n\n` +
    `Dear Daughter Nigeria`;

  const htmlBody =
    `<div style="font-family:system-ui,sans-serif;color:#1e293b;max-width:560px;line-height:1.55">` +
    `<p>Hi <strong>${escapeHtml(first)}</strong>,</p>` +
    `<p>Weekly attendance for <strong>${escapeHtml(unit.label)}</strong> ` +
    `(${escapeHtml(weekStartYmd)} – ${escapeHtml(weekEndYmd)}, Nigeria time).</p>` +
    `<ul>` +
    `<li><strong>Meetings in this report:</strong> ${meetings.length}</li>` +
    `<li style="color:#991b1b"><strong>Missed:</strong> ${escapeHtml(missedNames.length ? missedNames.join(', ') : 'None')}</li>` +
    `<li style="color:#991b1b"><strong>Advised to drop / final warning:</strong> ${escapeHtml(advisedDrop.length ? advisedDrop.map((m) => m.name).join(', ') : 'None')}</li>` +
    `</ul>` +
    `<p>Full present / excused / missed names are in this email and on the hub.</p>` +
    `<p><a href="${escapeHtml(hub)}">Open DDBS Nigeria hub</a></p>` +
    `<p style="color:#64748b;font-size:13px">Dear Daughter Nigeria</p></div>`;

  return { subject, plainBody, htmlBody };
}

function reportLines(report) {
  const missed = report.missedNames.length ? report.missedNames.join(', ') : 'None';
  const drop = report.advisedDrop.length
    ? report.advisedDrop.map((m) => `${m.name} (${tierLabel(m.tier)})`).join(', ')
    : 'None';
  return {
    missed,
    drop,
    meetings: report.meetings.length,
  };
}

function buildOverviewPdfHtml(reports, weekStartYmd, weekEndYmd) {
  const sections = reports
    .map((report) => {
      const missed = report.missedNames.length ? report.missedNames.join(', ') : 'None';
      const drop = report.advisedDrop.length
        ? report.advisedDrop.map((m) => `${m.name} (${tierLabel(m.tier)})`).join(', ')
        : 'None';
      return (
        `<section style="margin:0 0 22px;padding:14px 0;border-bottom:1px solid #e2e8f0">` +
        `<h2 style="margin:0 0 6px;font-size:16px">${escapeHtml(report.unit.label)}</h2>` +
        `<p style="margin:0 0 6px;font-size:12px;color:#64748b">${report.meetings.length} meeting(s) this week</p>` +
        `<p style="margin:0 0 4px;font-size:12px;color:#991b1b"><strong>Missed:</strong> ${escapeHtml(missed)}</p>` +
        `<p style="margin:0;font-size:12px;color:#991b1b"><strong>Advised to drop / final warning:</strong> ${escapeHtml(drop)}</p>` +
        `</section>`
      );
    })
    .join('');

  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>All teams attendance</title></head>` +
    `<body style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px;font-size:13px;line-height:1.45">` +
    `<p style="margin:0 0 4px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#8b3a4a;font-weight:700">Dear Daughter Nigeria</p>` +
    `<h1 style="margin:0 0 6px;font-size:22px">Weekly attendance — all teams</h1>` +
    `<p style="margin:0 0 18px;color:#64748b">Week of ${escapeHtml(weekStartYmd)} – ${escapeHtml(weekEndYmd)} (Africa/Lagos)</p>` +
    sections +
    `<p style="margin-top:20px;font-size:11px;color:#94a3b8">Sent to Dasolami and Abe · prayercityhtx.com/ng</p>` +
    `</body></html>`
  );
}

function buildOverviewPlainLines(reports, weekStartYmd, weekEndYmd, recipientName) {
  const lines = [
    'Dear Daughter Nigeria',
    'Weekly attendance — all teams',
    `Week of ${weekStartYmd} – ${weekEndYmd} (Africa/Lagos)`,
    `To: ${recipientName || 'Leader'}`,
    '',
  ];
  if (!reports.length) {
    lines.push('No team reports were available for this week.');
    return lines;
  }
  reports.forEach((report) => {
    const info = reportLines(report);
    lines.push(report.unit.label);
    lines.push(`  Meetings this week: ${info.meetings}`);
    lines.push(`  Missed: ${info.missed}`);
    lines.push(`  Advised to drop / final warning: ${info.drop}`);
    lines.push('');
  });
  return lines;
}

function buildOverviewMail({ weekStartYmd, weekEndYmd, reports, siteBase, recipientName }) {
  const hub = (siteBase || 'https://prayercityhtx.com').replace(/\/$/, '') + '/ng';
  const name = recipientName || 'there';
  const rows = reports.map((report) => {
    const info = reportLines(report);
    return { label: report.unit.label, ...info };
  });
  const subject = `All teams — weekly attendance (${weekStartYmd})`;
  const plainBody =
    `Hi ${name},\n\n` +
    `This is the weekly attendance summary for every team (${weekStartYmd} – ${weekEndYmd}, Nigeria time).\n\n` +
    (rows.length
      ? rows
          .map(
            (row) =>
              `${row.label}\n  Meetings: ${row.meetings}\n  Missed: ${row.missed}\n  Advised to drop / final warning: ${row.drop}`
          )
          .join('\n\n')
      : 'No team reports were available for this week.') +
      `\n\nThis email is the weekly all-teams attendance summary.\n${hub}\n\nDear Daughter Nigeria`;
  const htmlBody =
    `<div style="font-family:system-ui,sans-serif;color:#1e293b;max-width:680px;line-height:1.55">` +
    `<p style="margin:0 0 4px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#8b3a4a;font-weight:700">All teams summary</p>` +
    `<p>Hi <strong>${escapeHtml(name)}</strong>,</p>` +
    `<p>Weekly attendance for <strong>every team</strong> ` +
    `(${escapeHtml(weekStartYmd)} – ${escapeHtml(weekEndYmd)}, Nigeria time).</p>` +
    (rows.length
      ? `<table style="width:100%;border-collapse:collapse;font-size:14px">` +
        `<thead><tr style="background:#f8fafc">` +
        `<th align="left" style="padding:8px;border-bottom:1px solid #e2e8f0">Team</th>` +
        `<th align="left" style="padding:8px;border-bottom:1px solid #e2e8f0">Missed</th>` +
        `<th align="left" style="padding:8px;border-bottom:1px solid #e2e8f0">Advised to drop / final</th>` +
        `</tr></thead><tbody>` +
        rows
          .map(
            (row) =>
              `<tr>` +
              `<td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:700">${escapeHtml(row.label)}</td>` +
              `<td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#991b1b">${escapeHtml(row.missed)}</td>` +
              `<td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#991b1b">${escapeHtml(row.drop)}</td>` +
              `</tr>`
          )
          .join('') +
        `</tbody></table>`
      : `<p>No team reports were available for this week.</p>`) +
    `<p>This email is the weekly all-teams attendance summary.</p>` +
    `<p><a href="${escapeHtml(hub)}">Open DDBS Nigeria hub</a></p></div>`;
  return { subject, plainBody, htmlBody };
}

async function runNigeriaWeeklyLeaderAttendanceJob(admin, mailOpts, options = {}) {
  const db = admin.firestore();
  const now = options.now instanceof Date ? options.now : new Date();
  const force = options.force === true;
  const dryRun = options.dryRun === true;
  const summaryOnly = options.summaryOnly === true;
  const siteBase = options.siteBase || 'https://prayercityhtx.com';

  const settingsSnap = await db.doc('settings/nigeria_meeting_reminders').get();
  const settings = settingsSnap.exists ? settingsSnap.data() || {} : {};
  if (!force && settings.leaderAttendanceDigestEnabled !== true) {
    return { ok: true, skipped: true, reason: 'leaderAttendanceDigestEnabled_not_true' };
  }

  const bounds = previousWeekBounds(now);
  const weekStartYmd = options.weekStartYmd || bounds.weekStartYmd;
  const weekEndYmd = options.weekEndYmd || bounds.weekEndYmd;
  const weekKey = options.weekKey || bounds.weekKey;

  const undeliverable = await loadUndeliverableEmailSet(admin);
  const stats = {
    units: 0,
    emailsSent: 0,
    emailsFailed: 0,
    skippedNoLeaders: 0,
    skippedAlreadySent: 0,
    overviewSent: false,
    summaryOnly,
    lastMailError: null,
    dryRun,
    weekStartYmd,
    weekEndYmd,
  };

  const overviewReports = [];
  const pendingUnits = [];

  for (const unit of NIGERIA_UNITS) {
    if (unit.rosterOnly) continue;
    stats.units += 1;
    const sentId = `${unit.id}_${weekKey}`;
    const sentRef = db.collection('nigeria_leader_attendance_sent').doc(sentId);
    const leaders = await loadUnitLeaders(db, unit.id);
    if (!leaders.length) stats.skippedNoLeaders += 1;

    const rosterResult = await computeUnitRoster(db, unit.id, now);
    const report = buildUnitWeekReport(unit, rosterResult, weekStartYmd, weekEndYmd);
    overviewReports.push(report);

    const alreadySent = !force && (await sentRef.get()).exists;
    if (alreadySent) {
      stats.skippedAlreadySent += 1;
      continue;
    }
    pendingUnits.push({ unit, report, leaders, sentRef });
  }

  console.log('nigeria weekly attendance reports ready', {
    units: overviewReports.length,
    pendingUnits: pendingUnits.length,
    summaryOnly,
    weekStartYmd,
  });

  let overviewSentCount = 0;
  for (const recipient of ALL_TEAMS_SUMMARY_RECIPIENTS) {
    const overviewEmail = normalizeEmail(recipient.email);
    if (!overviewEmail || isEmailBlocked(overviewEmail) || undeliverable.has(overviewEmail)) continue;
    const overviewId = `all-teams_${overviewEmail}_${weekKey}`;
    const overviewRef = db.collection('nigeria_leader_attendance_sent').doc(overviewId);
    if (!force && (await overviewRef.get()).exists) continue;

    const overviewMail = buildOverviewMail({
      weekStartYmd,
      weekEndYmd,
      reports: overviewReports,
      siteBase,
      recipientName: recipient.name,
    });
    if (dryRun) {
      overviewSentCount += 1;
      stats.emailsSent += 1;
      continue;
    }

    const mailRes = await sendMailViaAppsScript({
      scriptUrl: mailOpts.scriptUrl,
      secret: mailOpts.secret,
      email: overviewEmail,
      subject: overviewMail.subject,
      plainBody: overviewMail.plainBody,
      htmlBody: overviewMail.htmlBody,
    });
    console.log('nigeria all-teams summary send', { email: overviewEmail, ok: mailRes.ok, error: mailRes.error || null });
    if (!mailRes.ok) stats.lastMailError = String(mailRes.error || 'mail_failed').slice(0, 300);
    if (mailRes.ok) {
      overviewSentCount += 1;
      stats.emailsSent += 1;
      await overviewRef.set(
        {
          unitId: 'all-teams',
          recipient: overviewEmail,
          weekKey,
          weekStartYmd,
          weekEndYmd,
          emailsSent: 1,
          sentAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      stats.emailsFailed += 1;
      if (mailRes.permanent || isPermanentDeliveryError(mailRes.error)) {
        await markEmailUndeliverable(admin, overviewEmail, mailRes.error || 'permanent', 'leader_attendance');
        undeliverable.add(overviewEmail);
      }
    }
  }
  stats.overviewSent = overviewSentCount > 0;

  if (!summaryOnly) {
  for (const pending of pendingUnits) {
    const { unit, report, leaders, sentRef } = pending;
    let unitSent = 0;
    const mailed = new Set();
    const recipients = leaders.slice();
    const overviewAddr = normalizeEmail(ALL_TEAMS_ATTENDANCE_EMAIL);
    if (overviewAddr && !recipients.some((l) => normalizeEmail(l.email) === overviewAddr)) {
      recipients.push({ email: overviewAddr, name: 'Dasolami' });
    }

    for (const leader of recipients) {
      const email = normalizeEmail(leader.email);
      if (!email || mailed.has(email) || isEmailBlocked(email) || undeliverable.has(email)) continue;
      mailed.add(email);

      const mail = buildLeaderMail({
        leaderName: leader.name,
        report,
        weekStartYmd,
        weekEndYmd,
        siteBase,
      });

      if (dryRun) {
        stats.emailsSent += 1;
        unitSent += 1;
        continue;
      }

      const mailRes = await sendMailViaAppsScript({
        scriptUrl: mailOpts.scriptUrl,
        secret: mailOpts.secret,
        email,
        subject: mail.subject,
        plainBody: mail.plainBody,
        htmlBody: mail.htmlBody,
      });

      if (mailRes.ok) {
        stats.emailsSent += 1;
        unitSent += 1;
      } else {
        stats.emailsFailed += 1;
        if (mailRes.permanent || isPermanentDeliveryError(mailRes.error)) {
          await markEmailUndeliverable(admin, email, mailRes.error || 'permanent', 'leader_attendance');
          undeliverable.add(email);
        }
      }
    }

    if (!dryRun && unitSent > 0) {
      await sentRef.set(
        {
          unitId: unit.id,
          unitLabel: unit.label,
          weekKey,
          weekStartYmd,
          weekEndYmd,
          emailsSent: unitSent,
          sentAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  }
  }

  return { ok: true, ...stats, ranAt: now.toISOString() };
}

module.exports = {
  runNigeriaWeeklyLeaderAttendanceJob,
  previousWeekBounds,
  buildPdfHtml,
  buildUnitWeekReport,
};
