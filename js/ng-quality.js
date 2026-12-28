/**
 * DDBS Nigeria — Quality & Product tracker (/ng-quality).
 * For the Global Quality Manager and Global Product Manager roles (and coordinators).
 * Data lives in Firestore collections ng_qp_*; every change is also written to ng_qp_audit.
 */
(function () {
  'use strict';

  var QUALITY_UNIT = 'global-quality-manager';
  var PRODUCT_UNIT = 'quality-product-manager';
  var SUPER_EMAILS = { 'ddbs.htx@gmail.com': true, 'abuxberkeley@gmail.com': true };

  var STEPS = [
    { key: 'flyer', label: 'Flyer approval', offset: -60, from: 'start', auto: true,
      help: 'Comes from the Product Manager\u2019s review. Approved means the flyer and marketing met all five standards.' },
    { key: 'kickoff', label: 'Kick-off', offset: -30, from: 'start', options: ['Done'], pass: ['Done'],
      checks: ['The organising unit has met', 'A program lead is named', 'Every role has an owner',
        'Ministers and speakers are confirmed', 'Date, time, time zone and platform are confirmed'] },
    { key: 'walkthrough', label: 'Walkthrough', offset: -14, from: 'start',
      options: ['Ready', 'Ready with actions', 'Not ready'], pass: ['Ready', 'Ready with actions'],
      strict: ['Ready'],
      checks: ['The program was walked through from start to finish', 'Every segment has an owner',
        'Links, slides, music and media were tested', 'There is a backup plan if the tech fails',
        'Every open item is logged as an action with an owner and a due date'] },
    { key: 'actions', label: 'Close actions', offset: -7, from: 'start', auto: true,
      help: 'Complete when every action for this program is marked Done.' },
    { key: 'final', label: 'Final check', offset: -2, from: 'start', options: ['Passed', 'Issues found'], pass: ['Passed'],
      checks: ['The flyer is out on every channel', 'Links were tested again',
        'Everyone on the program was reminded of their part', 'Workers\u2019 prayer is arranged with the Prayer team'] },
    { key: 'review', label: 'Review', offset: 7, from: 'end', options: ['Done'], pass: ['Done'], lessons: true,
      checks: ['Attendance is recorded', 'What went well is written down', 'What to improve is written down'] },
  ];

  var STANDARDS = [
    ['word', 'Word', 'Scripture and teaching are quoted and used faithfully.'],
    ['clarity', 'Clarity', 'Anyone can see what it is, when, where, and how to join.'],
    ['dates', 'Dates and time zone', 'The date matches the calendar and the time zone is shown.'],
    ['anywhere', 'Works anywhere', 'Reads well on a phone and on WhatsApp; links work.'],
    ['privacy', 'Privacy', 'No member\u2019s phone number, address or private detail without consent.'],
  ];
  var ITEMS = ['Flyer', 'Marketing plan', 'Video', 'Template', 'Other'];
  var ACTION_STATUS = ['Open', 'In progress', 'Blocked', 'Done'];
  var ISSUE_STATUS = ['Open', 'In progress', 'Fixed'];
  var ISSUE_WHERE = ['Flyer', 'Website', 'Hub', 'WhatsApp', 'Video', 'Other'];

  var app, auth, db, FV;
  var S = {
    user: null, name: '', isSuper: false, isQuality: false, isProduct: false, isLeader: false, access: [],
    tab: 'overview', programFilter: 'open', reviewFilter: 'open', actionFilter: 'open', moreTab: 'lessons',
    search: '',
    programsDoc: {}, reviews: [], actions: [], lessons: [], issues: [], audit: [],
    loaded: {}, listeners: [],
  };
  var root;

  // ---------- small helpers ----------
  function $(sel, el) { return (el || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() {
    var P = window.DDBSNigeriaPrograms;
    if (P && P.lagosTodayYmd) return P.lagosTodayYmd();
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function dayNum(ymd) {
    if (!ymd) return NaN;
    var p = String(ymd).split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5;
  }
  function addDays(ymd, n) {
    var d = new Date((dayNum(ymd) + n) * 864e5);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmt(ymd, withYear) {
    if (!ymd) return '';
    var p = String(ymd).split('-');
    return +p[2] + ' ' + MON[+p[1] - 1] + (withYear === false ? '' : ' ' + p[0]);
  }
  function fmtRange(a, b) {
    if (!b || a === b) return fmt(a);
    var pa = a.split('-'), pb = b.split('-');
    if (pa[0] === pb[0] && pa[1] === pb[1]) return +pa[2] + '\u2013' + +pb[2] + ' ' + MON[+pa[1] - 1] + ' ' + pa[0];
    return fmt(a, false) + ' \u2013 ' + fmt(b);
  }
  function daysFrom(ymd) { return dayNum(ymd) - dayNum(today()); }
  function relDays(ymd) {
    var n = daysFrom(ymd);
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    return n > 0 ? 'in ' + n + ' days' : Math.abs(n) + ' days ago';
  }
  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  }
  function stamp() {
    return {
      updatedAt: FV.serverTimestamp(),
      updatedByUid: S.user.uid,
      updatedBy: S.name,
    };
  }
  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'qp-toast' + (kind === 'error' ? ' is-error' : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); }, 2600);
    setTimeout(function () { t.remove(); }, 3100);
  }
  function fail(err) {
    console.error(err);
    var msg = (err && err.code === 'permission-denied')
      ? 'You don\u2019t have permission to make that change.'
      : 'Could not save. Check your connection and try again.';
    toast(msg, 'error');
  }
  function audit(what, ref) {
    return db.collection('ng_qp_audit').add({
      at: FV.serverTimestamp(), byUid: S.user.uid, byName: S.name, what: what, ref: ref || '',
    }).catch(function (e) { console.warn('audit', e); });
  }

  // ---------- programs ----------
  function seedPrograms() {
    var P = window.DDBSNigeriaPrograms;
    var list = (P && P.EVENTS_2027) || [];
    return list.filter(function (e) {
      var t = e.title || '';
      if (e.kind === 'midweek') return /Special Program|Conference|Choir Special/.test(t);
      return !/Workers (Fasting|Prayer)/.test(t);
    }).map(function (e) {
      var end = e.endDay ? e.year + '-' + pad(e.month) + '-' + pad(e.endDay) : e.dateKey;
      return { id: e.dateKey + '-' + slug(e.title), title: e.title, start: e.dateKey, end: end };
    });
  }
  var SEEDS = [];

  function allPrograms() {
    var map = {};
    SEEDS.forEach(function (s) { map[s.id] = Object.assign({}, s); });
    Object.keys(S.programsDoc).forEach(function (id) {
      var d = S.programsDoc[id];
      if (d.removed) { delete map[id]; return; }
      map[id] = Object.assign({}, map[id] || {}, d, { id: id });
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .filter(function (p) { return p.title && p.start; })
      .sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : a.title < b.title ? -1 : 1; });
  }
  function programById(id) {
    var list = allPrograms();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function stepDue(p, step) {
    return addDays(step.from === 'end' ? (p.end || p.start) : p.start, step.offset);
  }
  function flyerState(p) {
    var revs = S.reviews.filter(function (r) { return r.programId === p.id && r.item === 'Flyer'; });
    var approved = revs.filter(function (r) { return /^Approved/.test(r.result || ''); })
      .sort(function (a, b) { return (a.approvedAt || '') < (b.approvedAt || '') ? -1 : 1; })[0];
    if (approved) return { done: true, status: approved.result, by: approved.approvedBy, at: approved.approvedAt };
    if (revs.some(function (r) { return r.result === 'Sent back'; })) return { done: false, status: 'Sent back' };
    if (revs.length) return { done: false, status: 'In review' };
    return { done: false, status: 'Not yet' };
  }
  function programActions(p) { return S.actions.filter(function (a) { return a.programId === p.id; }); }
  function stepState(p, step) {
    if (step.key === 'flyer') return flyerState(p);
    if (step.key === 'actions') {
      var acts = programActions(p);
      var open = acts.filter(function (a) { return a.status !== 'Done'; });
      var wt = stepState(p, STEPS[2]);
      if (!wt.done) return { done: false, status: open.length ? open.length + ' open' : 'Waiting for walkthrough' };
      if (open.length) return { done: false, status: open.length + ' open' };
      var last = acts.map(function (a) { return a.closedAt || ''; }).sort().pop();
      return { done: true, status: acts.length ? 'All done' : 'None needed', at: last || (p.walkthrough && p.walkthrough.at), by: acts.length ? '' : '' };
    }
    var s = p[step.key] || {};
    return { done: !!(s.status && step.pass.indexOf(s.status) >= 0), status: s.status || 'Not yet', by: s.by, at: s.at, checks: s.checks || [], note: s.note || '' };
  }
  function nextStep(p) {
    for (var i = 0; i < STEPS.length; i++) {
      var st = stepState(p, STEPS[i]);
      if (!st.done) {
        var due = stepDue(p, STEPS[i]);
        return { step: STEPS[i], state: st, due: due, overdue: dayNum(due) < dayNum(today()) };
      }
    }
    return null;
  }
  function onTime(st, due) {
    if (!st.done || !st.at) return null;
    return dayNum(st.at) <= dayNum(due);
  }

  // ---------- metrics ----------
  function metrics() {
    var progs = allPrograms();
    var t = today();
    var overdue = 0, soon = 0, complete = 0, signed = 0, signedOnTime = 0;
    progs.forEach(function (p) {
      var n = nextStep(p);
      if (!n) complete++;
      else if (n.overdue) overdue++;
      else if (daysFrom(n.due) <= 14) soon++;
      STEPS.forEach(function (s) {
        var st = stepState(p, s);
        var ot = onTime(st, stepDue(p, s));
        if (ot !== null) { signed++; if (ot) signedOnTime++; }
      });
    });
    var openActs = S.actions.filter(function (a) { return a.status !== 'Done'; });
    var lateActs = openActs.filter(function (a) { return a.due && a.due < t; });
    var appr = S.reviews.filter(function (r) { return r.result === 'Approved'; }).length;
    var apprFix = S.reviews.filter(function (r) { return r.result === 'Approved after fixes'; }).length;
    return {
      programs: progs.length, overdue: overdue, soon: soon, complete: complete,
      onTimePct: signed ? Math.round(100 * signedOnTime / signed) : null, signed: signed,
      openActions: openActs.length, lateActions: lateActs.length,
      firstTimePct: appr + apprFix ? Math.round(100 * appr / (appr + apprFix)) : null, approvals: appr + apprFix,
      waiting: S.reviews.filter(function (r) { return r.result === 'Waiting'; }).length,
      openIssues: S.issues.filter(function (i) { return i.status !== 'Fixed'; }).length,
    };
  }

  // ---------- render: shell ----------
  var TABS = [
    ['overview', 'Overview'], ['programs', 'Programs'], ['reviews', 'Reviews'], ['actions', 'Actions'], ['more', 'More'],
  ];
  function roleLabel() {
    var r = [];
    if (S.isQuality) r.push('Quality Manager');
    if (S.isProduct) r.push('Product Manager');
    if (!r.length && S.isSuper) r.push('Coordinator');
    if (!r.length && S.isLeader) r.push('Leadership, view only');
    return r.join(' \u00b7 ');
  }
  function canEdit() { return S.isQuality || S.isProduct || S.isSuper; }
  function render() {
    if (!S.user) return;
    var body = '';
    if (S.tab === 'overview') body = renderOverview();
    else if (S.tab === 'programs') body = renderPrograms();
    else if (S.tab === 'reviews') body = renderReviews();
    else if (S.tab === 'actions') body = renderActions();
    else body = renderMore();
    var m = metrics();
    var nav = TABS.map(function (t) {
      var badge = '';
      if (t[0] === 'programs' && m.overdue) badge = '<span class="qp-badge">' + m.overdue + '</span>';
      if (t[0] === 'reviews' && m.waiting) badge = '<span class="qp-badge is-soft">' + m.waiting + '</span>';
      if (t[0] === 'actions' && m.lateActions) badge = '<span class="qp-badge">' + m.lateActions + '</span>';
      return '<button type="button" class="qp-nav-btn' + (S.tab === t[0] ? ' is-on' : '') + '" data-tab="' + t[0] + '"' +
        (S.tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + badge + '</button>';
    }).join('');
    root.innerHTML =
      '<header class="qp-top"><div class="qp-top-in">' +
      '<a class="qp-brand" href="/ng-hub" aria-label="Back to the DDBS Nigeria hub"><img src="/images/dear-daughter-logo.png" alt="" width="36" height="36" /></a>' +
      '<div class="qp-title"><h1>Quality &amp; Product</h1><p>' + esc(S.name) + (roleLabel() ? ' \u00b7 ' + esc(roleLabel()) : '') + '</p></div>' +
      '<a class="qp-back" href="/ng-hub" aria-label="Back to the DDBS Nigeria hub"><span aria-hidden="true">\u2190</span> <span class="qp-back-long">Back to </span>hub</a></div>' +
      '<nav class="qp-nav" aria-label="Sections">' + nav + '</nav></header>' +
      '<main class="qp-main" id="qp-main">' + body + '</main>';
    wireVideos();
  }

  // ---------- render: overview ----------
  function tile(n, label, tone, sub) {
    return '<div class="qp-tile' + (tone ? ' is-' + tone : '') + '"><b>' + (n == null ? '\u2014' : n) + '</b><span>' + label + '</span>' +
      (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function programRow(p, extra) {
    var n = nextStep(p);
    var chip = n
      ? '<span class="qp-chip ' + (n.overdue ? 'is-red' : daysFrom(n.due) <= 7 ? 'is-amber' : 'is-plain') + '">' + esc(n.step.label) + '</span>'
      : '<span class="qp-chip is-green">Complete</span>';
    var when = n
      ? (n.overdue ? '<span class="qp-late">Due ' + fmt(n.due, false) + ' \u00b7 ' + Math.abs(daysFrom(n.due)) + ' days late</span>'
        : 'Due ' + fmt(n.due, false) + ' \u00b7 ' + relDays(n.due))
      : 'All checkpoints signed off';
    return '<button type="button" class="qp-row" data-open-program="' + esc(p.id) + '">' +
      '<span class="qp-row-date"><b>' + fmt(p.start, false).split(' ')[0] + '</b>' + fmt(p.start, false).split(' ')[1] + '</span>' +
      '<span class="qp-row-main"><span class="qp-row-title">' + esc(p.title) + '</span>' +
      '<span class="qp-row-sub">' + when + (p.unit ? ' \u00b7 ' + esc(unitLabel(p.unit)) : '') + (extra || '') + '</span></span>' +
      chip + '</button>';
  }
  function renderOverview() {
    var m = metrics();
    var progs = allPrograms();
    var late = progs.filter(function (p) { var n = nextStep(p); return n && n.overdue; });
    var soon = progs.filter(function (p) { var n = nextStep(p); return n && !n.overdue && daysFrom(n.due) <= 14; });
    var lateActs = S.actions.filter(function (a) { return a.status !== 'Done' && a.due && a.due < today(); });
    var waiting = S.reviews.filter(function (r) { return r.result === 'Waiting'; });
    var html = '<section class="qp-tiles">' +
      tile(m.overdue, 'Programs overdue', m.overdue ? 'red' : '', m.soon + ' due in the next 14 days') +
      tile(m.onTimePct == null ? null : m.onTimePct + '%', 'Signed off on time', '', m.signed ? m.signed + ' sign-offs so far' : 'No sign-offs yet') +
      tile(m.firstTimePct == null ? null : m.firstTimePct + '%', 'Approved first time', '', m.approvals ? m.approvals + ' approvals so far' : 'No approvals yet') +
      tile(m.openActions, 'Open actions', m.lateActions ? 'red' : '', m.lateActions ? m.lateActions + ' past due' : 'None past due') +
      '</section>';
    html += '<section class="qp-sec"><h2>Needs attention</h2>';
    if (!late.length && !lateActs.length) html += '<p class="qp-empty">Nothing is overdue.</p>';
    else {
      html += '<div class="qp-list">' + late.map(function (p) { return programRow(p); }).join('') + '</div>';
      if (lateActs.length) {
        html += '<h3 class="qp-h3">Actions past due</h3><div class="qp-list">' + lateActs.map(actionRow).join('') + '</div>';
      }
    }
    html += '</section>';
    if (waiting.length && (S.isProduct || S.isSuper)) {
      html += '<section class="qp-sec"><h2>Waiting for your review</h2><div class="qp-list">' + waiting.map(reviewRow).join('') + '</div></section>';
    }
    html += '<section class="qp-sec"><h2>Coming up in the next 14 days</h2>' +
      (soon.length ? '<div class="qp-list">' + soon.map(function (p) { return programRow(p); }).join('') + '</div>' : '<p class="qp-empty">No checkpoints due in the next 14 days.</p>') +
      '</section>';
    html += '<p class="qp-lede">You get an email in the morning when something is due or has just gone late, and a summary every Monday.</p>';
    html += howToCta();
    return html;
  }

  // ---------- render: programs ----------
  function unitLabel(id) {
    var U = window.NigeriaUnits && NigeriaUnits.getUnit && NigeriaUnits.getUnit(id);
    return U ? U.label : id;
  }
  function unitOptions(sel) {
    var units = ((window.NigeriaUnits && NigeriaUnits.NIGERIA_UNITS) || []).filter(function (u) { return !u.rosterOnly; });
    return '<option value="">Not set</option>' + units.map(function (u) {
      return '<option value="' + esc(u.id) + '"' + (u.id === sel ? ' selected' : '') + '>' + esc(u.label) + '</option>';
    }).join('');
  }
  function filterChips(name, current, opts) {
    return '<div class="qp-filters" role="group">' + opts.map(function (o) {
      return '<button type="button" class="qp-filter' + (current === o[0] ? ' is-on' : '') + '" data-filter="' + name + '" data-value="' + o[0] + '"' +
        ' aria-pressed="' + (current === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function renderPrograms() {
    var f = S.programFilter, q = S.search.trim().toLowerCase();
    var list = allPrograms().filter(function (p) {
      var n = nextStep(p);
      if (q && p.title.toLowerCase().indexOf(q) < 0) return false;
      if (f === 'open') return !!n;
      if (f === 'overdue') return n && n.overdue;
      if (f === 'complete') return !n;
      return true;
    });
    var html = '<div class="qp-bar"><h2>Programs</h2>' +
      ((S.isQuality || S.isSuper) ? '<button type="button" class="qp-btn" data-action="new-program">Add program</button>' : '') + '</div>' +
      '<input class="qp-search" type="search" placeholder="Search programs" value="' + esc(S.search) + '" data-search aria-label="Search programs" />' +
      filterChips('program', f, [['open', 'Not finished'], ['overdue', 'Overdue'], ['complete', 'Complete'], ['all', 'All']]);
    if (!list.length) return html + '<p class="qp-empty">No programs here.</p>';
    var month = '';
    html += '<div class="qp-list">';
    list.forEach(function (p) {
      var m = p.start.slice(0, 7);
      if (m !== month) {
        month = m;
        html += '<p class="qp-month">' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '</p>';
      }
      html += programRow(p);
    });
    return html + '</div>';
  }

  function programDetail(id) {
    var p = programById(id);
    if (!p) return;
    var canQ = S.isQuality || S.isSuper;
    var steps = STEPS.map(function (s, i) {
      var st = stepState(p, s);
      var due = stepDue(p, s);
      var ot = onTime(st, due);
      var tone = st.done ? 'done' : dayNum(due) < dayNum(today()) ? 'late' : 'todo';
      var sign = st.done
        ? (st.by ? 'Signed off by ' + esc(st.by) + ' on ' + fmt(st.at, false) : st.at ? 'Completed ' + fmt(st.at, false) : 'Completed') +
          (ot === false ? ' \u00b7 <span class="qp-late">' + (dayNum(st.at) - dayNum(due)) + ' days late</span>' : ot ? ' \u00b7 on time' : '')
        : esc(st.status) + (st.by ? ' \u00b7 ' + esc(st.by) + ' on ' + fmt(st.at, false) : '');
      var act = '';
      if (!s.auto && canQ) act = '<button type="button" class="qp-link" data-action="step" data-program="' + esc(p.id) + '" data-step="' + s.key + '">' + (st.status && st.status !== 'Not yet' ? 'Update' : 'Sign off') + '</button>';
      return '<li class="qp-step is-' + tone + '"><span class="qp-step-n">' + (i + 1) + '</span><div class="qp-step-b">' +
        '<div class="qp-step-h"><b>' + s.label + '</b><span>Due ' + fmt(due, false) + '</span></div>' +
        '<p>' + sign + '</p>' + (st.note ? '<p class="qp-note">' + esc(st.note) + '</p>' : '') +
        (s.help && !st.done ? '<p class="qp-help">' + s.help + '</p>' : '') + act + '</div></li>';
    }).join('');
    var acts = programActions(p);
    var revs = S.reviews.filter(function (r) { return r.programId === p.id; });
    var lessons = S.lessons.filter(function (l) { return l.programId === p.id; });
    var html = '<div class="qp-sheet-h"><div><p class="qp-kicker">' + fmtRange(p.start, p.end) + '</p><h2>' + esc(p.title) + '</h2></div>' +
      '<button type="button" class="qp-x" data-action="close" aria-label="Close">\u00d7</button></div>' +
      '<div class="qp-sheet-b">' +
      '<div class="qp-meta"><label>Organising unit' + (canQ ? '<select data-field="unit" data-program="' + esc(p.id) + '">' + unitOptions(p.unit) + '</select>' : '<span>' + esc(unitLabel(p.unit) || 'Not set') + '</span>') + '</label></div>' +
      '<ol class="qp-steps">' + steps + '</ol>' +
      '<div class="qp-bar"><h3>Actions</h3>' + (canEdit() ? '<button type="button" class="qp-btn is-ghost" data-action="new-action" data-program="' + esc(p.id) + '">Add action</button>' : '') + '</div>' +
      (acts.length ? '<div class="qp-list">' + acts.map(actionRow).join('') + '</div>' : '<p class="qp-empty">No actions for this program.</p>') +
      '<div class="qp-bar"><h3>Reviews</h3>' + ((S.isProduct || S.isSuper) ? '<button type="button" class="qp-btn is-ghost" data-action="new-review" data-program="' + esc(p.id) + '">Log an item</button>' : '') + '</div>' +
      (revs.length ? '<div class="qp-list">' + revs.map(reviewRow).join('') + '</div>' : '<p class="qp-empty">Nothing received for review yet.</p>') +
      (lessons.length ? '<h3 class="qp-h3">Lessons learned</h3>' + lessons.map(lessonCard).join('') : '') +
      (canQ ? '<label class="qp-field">Notes<textarea data-field="notes" data-program="' + esc(p.id) + '" rows="3" placeholder="Anything the team should know">' + esc(p.notes || '') + '</textarea></label>' : (p.notes ? '<p class="qp-note">' + esc(p.notes) + '</p>' : '')) +
      (canQ && p.custom ? '<button type="button" class="qp-link is-danger" data-action="remove-program" data-program="' + esc(p.id) + '">Remove this program</button>' : '') +
      '</div>';
    openSheet(html, 'program:' + id);
  }

  function stepForm(pid, key) {
    var p = programById(pid);
    var s = STEPS.filter(function (x) { return x.key === key; })[0];
    var st = (p && p[key]) || {};
    var checks = (s.checks || []).map(function (c, i) {
      return '<label class="qp-check"><input type="checkbox" name="c' + i + '"' + (st.checks && st.checks[i] ? ' checked' : '') + ' /><span>' + esc(c) + '</span></label>';
    }).join('');
    var opts = s.options.map(function (o) {
      return '<label class="qp-radio"><input type="radio" name="status" value="' + esc(o) + '"' + (st.status === o ? ' checked' : '') + ' /><span>' + esc(o) + '</span></label>';
    }).join('');
    var lessons = s.lessons
      ? '<label class="qp-field">What went well<textarea name="wentWell" rows="2"></textarea></label>' +
        '<label class="qp-field">What to improve<textarea name="improve" rows="2"></textarea></label>' +
        '<label class="qp-field">Action for next time<textarea name="nextTime" rows="2"></textarea></label>'
      : '';
    var html = '<div class="qp-sheet-h"><div><p class="qp-kicker">' + esc(p.title) + '</p><h2>' + s.label + '</h2></div>' +
      '<button type="button" class="qp-x" data-action="close" aria-label="Close">\u00d7</button></div>' +
      '<form class="qp-sheet-b" data-form="step" data-program="' + esc(pid) + '" data-step="' + key + '">' +
      '<p class="qp-help">Due ' + fmt(stepDue(p, s)) + '. Tick each item that is true.</p>' +
      '<fieldset class="qp-fs"><legend>Done means</legend>' + checks + '</fieldset>' +
      '<fieldset class="qp-fs"><legend>Result</legend><div class="qp-radios">' + opts + '</div></fieldset>' +
      lessons +
      '<label class="qp-field">Note<textarea name="note" rows="2" placeholder="Optional">' + esc(st.note || '') + '</textarea></label>' +
      '<p class="qp-form-err" role="alert" hidden></p>' +
      '<div class="qp-form-foot"><button type="button" class="qp-btn is-ghost" data-action="back-program" data-program="' + esc(pid) + '">Cancel</button>' +
      '<button type="submit" class="qp-btn">Save sign-off</button></div></form>';
    openSheet(html, 'step');
  }

  function saveStep(form) {
    var pid = form.getAttribute('data-program');
    var key = form.getAttribute('data-step');
    var s = STEPS.filter(function (x) { return x.key === key; })[0];
    var p = programById(pid);
    var statusEl = form.querySelector('input[name="status"]:checked');
    var err = form.querySelector('.qp-form-err');
    function bad(m) { err.textContent = m; err.hidden = false; }
    if (!statusEl) return bad('Choose a result.');
    var status = statusEl.value;
    var checks = (s.checks || []).map(function (_, i) { return !!form.querySelector('input[name="c' + i + '"]').checked; });
    var allTicked = checks.every(Boolean);
    var needsAll = (s.strict || s.pass).indexOf(status) >= 0;
    if (needsAll && !allTicked) {
      if (s.options.length === 1) return bad('Tick every item before you sign this off.');
      return bad('Every item must be ticked before you mark this ' + status + '. Otherwise choose ' +
        (s.key === 'walkthrough' ? 'Ready with actions or Not ready' : s.options[s.options.length - 1]) + '.');
    }
    if (status === 'Ready with actions' && !programActions(p).some(function (a) { return a.status !== 'Done'; })) {
      return bad('Add the open actions for this program first, then mark it Ready with actions.');
    }
    var data = { title: p.title, start: p.start, end: p.end || p.start };
    data[key] = { status: status, checks: checks, by: S.name, byUid: S.user.uid, at: today(), note: form.note.value.trim() };
    Object.assign(data, stamp());
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    var jobs = [db.collection('ng_qp_programs').doc(pid).set(data, { merge: true })];
    if (s.lessons && status === 'Done') {
      var l = { wentWell: form.wentWell.value.trim(), improve: form.improve.value.trim(), nextTime: form.nextTime.value.trim() };
      if (l.wentWell || l.improve || l.nextTime) {
        jobs.push(db.collection('ng_qp_lessons').add(Object.assign({
          programId: pid, programTitle: p.title, date: today(), createdBy: S.name, createdByUid: S.user.uid,
        }, l, stamp())));
      }
    }
    Promise.all(jobs).then(function () {
      audit(s.label + ': ' + status + ' \u2014 ' + p.title, 'program:' + pid);
      toast(s.label + ' saved');
      programDetail(pid);
    }).catch(function (e) { btn.disabled = false; fail(e); });
  }

  // ---------- reviews ----------
  function reviewRow(r) {
    var tone = r.result === 'Waiting' ? 'blue' : r.result === 'Sent back' ? 'red' : 'green';
    var fixes = STANDARDS.filter(function (s) { return r.std && r.std[s[0]] === 'Fix'; }).map(function (s) { return s[1]; });
    return '<button type="button" class="qp-row" data-open-review="' + esc(r.id) + '">' +
      '<span class="qp-row-main"><span class="qp-row-title">' + esc(r.item) + ' \u00b7 ' + esc(r.programTitle || '') + '</span>' +
      '<span class="qp-row-sub">Received ' + fmt(r.received, false) +
      (r.approvedBy ? ' \u00b7 approved by ' + esc(r.approvedBy) + ' on ' + fmt(r.approvedAt, false) : '') +
      (fixes.length ? ' \u00b7 fix: ' + esc(fixes.join(', ')) : '') + '</span></span>' +
      '<span class="qp-chip is-' + tone + '">' + esc(r.result) + '</span></button>';
  }
  function renderReviews() {
    var f = S.reviewFilter;
    var list = S.reviews.filter(function (r) {
      if (f === 'open') return r.result === 'Waiting' || r.result === 'Sent back';
      if (f === 'approved') return /^Approved/.test(r.result);
      return true;
    }).sort(function (a, b) { return (b.received || '') < (a.received || '') ? -1 : 1; });
    return '<div class="qp-bar"><h2>Reviews</h2>' + ((S.isProduct || S.isSuper) ? '<button type="button" class="qp-btn" data-action="new-review">Log an item</button>' : '') + '</div>' +
      '<p class="qp-lede">Every flyer, marketing plan, video or template is checked against the five standards before it goes out.</p>' +
      filterChips('review', f, [['open', 'Waiting or sent back'], ['approved', 'Approved'], ['all', 'All']]) +
      (list.length ? '<div class="qp-list">' + list.map(reviewRow).join('') + '</div>' : '<p class="qp-empty">Nothing here yet.</p>') +
      (S.isProduct ? howToCta() : '');
  }
  function programOptions(sel) {
    return '<option value="">Choose a program</option>' + allPrograms().map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(fmt(p.start, false) + ' \u00b7 ' + p.title) + '</option>';
    }).join('');
  }
  function reviewForm(id, presetProgram) {
    var r = id ? S.reviews.filter(function (x) { return x.id === id; })[0] : null;
    r = r || { programId: presetProgram || '', item: 'Flyer', received: today(), result: 'Waiting', std: {} };
    var canP = S.isProduct || S.isSuper;
    var dis = canP ? '' : ' disabled';
    var stds = STANDARDS.map(function (s) {
      var v = (r.std || {})[s[0]] || '';
      return '<div class="qp-std"><div><b>' + s[1] + '</b><small>' + s[2] + '</small></div><div class="qp-seg" role="radiogroup" aria-label="' + s[1] + '">' +
        ['Pass', 'Fix'].map(function (o) {
          return '<label class="' + (o === 'Fix' ? 'is-fix' : 'is-pass') + '"><input type="radio" name="std_' + s[0] + '" value="' + o + '"' + (v === o ? ' checked' : '') + dis + ' /><span>' + o + '</span></label>';
        }).join('') + '</div></div>';
    }).join('');
    var signed = r.approvedBy ? '<p class="qp-signed">' + esc(r.result) + ' by ' + esc(r.approvedBy) + ' on ' + fmt(r.approvedAt) + '</p>' : '';
    var html = '<div class="qp-sheet-h"><div><p class="qp-kicker">' + (id ? 'Review' : 'New review') + '</p><h2>' + esc(r.item) + (r.programTitle ? ' \u00b7 ' + esc(r.programTitle) : '') + '</h2></div>' +
      '<button type="button" class="qp-x" data-action="close" aria-label="Close">\u00d7</button></div>' +
      '<form class="qp-sheet-b" data-form="review" data-id="' + esc(id || '') + '">' + signed +
      '<label class="qp-field">Program<select name="programId" required' + dis + '>' + programOptions(r.programId) + '</select></label>' +
      '<div class="qp-two"><label class="qp-field">Item<select name="item"' + dis + '>' + ITEMS.map(function (i) { return '<option' + (i === r.item ? ' selected' : '') + '>' + i + '</option>'; }).join('') + '</select></label>' +
      '<label class="qp-field">Received<input type="date" name="received" value="' + esc(r.received) + '" required' + dis + ' /></label></div>' +
      '<fieldset class="qp-fs"><legend>Five standards</legend>' + stds + '</fieldset>' +
      '<label class="qp-field">Fixes asked for<textarea name="fixes" rows="2"' + dis + ' placeholder="What needs to change, in plain words">' + esc(r.fixes || '') + '</textarea></label>' +
      '<label class="qp-field">Notes<textarea name="notes" rows="2"' + dis + '>' + esc(r.notes || '') + '</textarea></label>' +
      '<p class="qp-form-err" role="alert" hidden></p>' +
      (canP ? '<div class="qp-form-foot is-three">' +
        '<button type="submit" class="qp-btn is-ghost" data-intent="save">Save</button>' +
        '<button type="submit" class="qp-btn is-warn" data-intent="send-back">Send back</button>' +
        '<button type="submit" class="qp-btn" data-intent="approve">Approve</button></div>' : '') +
      '</form>';
    openSheet(html, 'review');
  }
  function saveReview(form, intent) {
    var id = form.getAttribute('data-id');
    var old = id ? S.reviews.filter(function (x) { return x.id === id; })[0] : null;
    var err = form.querySelector('.qp-form-err');
    function bad(m) { err.textContent = m; err.hidden = false; }
    var pid = form.programId.value;
    if (!pid) return bad('Choose the program.');
    var p = programById(pid);
    var std = {};
    STANDARDS.forEach(function (s) {
      var el = form.querySelector('input[name="std_' + s[0] + '"]:checked');
      std[s[0]] = el ? el.value : '';
    });
    var vals = STANDARDS.map(function (s) { return std[s[0]]; });
    var data = {
      programId: pid, programTitle: p ? p.title : '', programStart: p ? p.start : '',
      item: form.item.value, received: form.received.value, std: std,
      fixes: form.fixes.value.trim(), notes: form.notes.value.trim(),
    };
    var result = old ? old.result : 'Waiting';
    if (intent === 'approve') {
      if (vals.some(function (v) { return v !== 'Pass'; })) return bad('All five standards must be Pass before you approve.');
      result = (old && (old.everSentBack || old.result === 'Sent back')) ? 'Approved after fixes' : 'Approved';
      data.approvedBy = S.name; data.approvedByUid = S.user.uid; data.approvedAt = today();
    } else if (intent === 'send-back') {
      if (vals.indexOf('Fix') < 0) return bad('Mark at least one standard as Fix before sending it back.');
      if (!data.fixes) return bad('Write what needs fixing so the unit knows what to change.');
      result = 'Sent back'; data.everSentBack = true;
      data.approvedBy = ''; data.approvedByUid = ''; data.approvedAt = '';
    } else if (/^Approved/.test(result) && vals.some(function (v) { return v === 'Fix'; })) {
      return bad('This item is approved but a standard now says Fix. Send it back instead.');
    }
    data.result = result;
    Object.assign(data, stamp());
    var ref = id ? db.collection('ng_qp_reviews').doc(id) : db.collection('ng_qp_reviews').doc();
    if (!id) { data.createdBy = S.name; data.createdByUid = S.user.uid; data.createdAt = FV.serverTimestamp(); }
    var btns = form.querySelectorAll('button[type="submit"]');
    btns.forEach(function (b) { b.disabled = true; });
    ref.set(data, { merge: true }).then(function () {
      audit(data.item + ' for ' + data.programTitle + ': ' + result, 'review:' + ref.id);
      toast(intent === 'approve' ? 'Approved' : intent === 'send-back' ? 'Sent back for fixes' : 'Saved');
      closeSheet();
    }).catch(function (e) { btns.forEach(function (b) { b.disabled = false; }); fail(e); });
  }

  // ---------- actions ----------
  function actionRow(a) {
    var late = a.status !== 'Done' && a.due && a.due < today();
    var tone = a.status === 'Done' ? 'green' : a.status === 'Blocked' || late ? 'red' : a.status === 'In progress' ? 'blue' : 'plain';
    return '<button type="button" class="qp-row' + (a.status === 'Done' ? ' is-muted' : '') + '" data-open-action="' + esc(a.id) + '">' +
      '<span class="qp-row-main"><span class="qp-row-title">' + esc(a.text) + '</span>' +
      '<span class="qp-row-sub">' + esc(a.programTitle || '') + (a.owner ? ' \u00b7 ' + esc(a.owner) : '') +
      (a.due ? ' \u00b7 ' + (late ? '<span class="qp-late">due ' + fmt(a.due, false) + '</span>' : 'due ' + fmt(a.due, false)) : '') + '</span></span>' +
      '<span class="qp-chip is-' + tone + '">' + esc(a.status) + '</span></button>';
  }
  function renderActions() {
    var f = S.actionFilter, t = today();
    var list = S.actions.filter(function (a) {
      if (f === 'open') return a.status !== 'Done';
      if (f === 'late') return a.status !== 'Done' && a.due && a.due < t;
      if (f === 'done') return a.status === 'Done';
      return true;
    }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; });
    return '<div class="qp-bar"><h2>Actions</h2>' + (canEdit() ? '<button type="button" class="qp-btn" data-action="new-action">Add action</button>' : '') + '</div>' +
      filterChips('action', f, [['open', 'Open'], ['late', 'Past due'], ['done', 'Done'], ['all', 'All']]) +
      (list.length ? '<div class="qp-list">' + list.map(actionRow).join('') + '</div>' : '<p class="qp-empty">No actions here.</p>');
  }
  function actionForm(id, presetProgram) {
    var a = id ? S.actions.filter(function (x) { return x.id === id; })[0] : null;
    a = a || { programId: presetProgram || '', status: 'Open', due: '' };
    var html = '<div class="qp-sheet-h"><div><p class="qp-kicker">' + (id ? 'Action' : 'New action') + '</p><h2>' + esc(a.text || 'Add an action') + '</h2></div>' +
      '<button type="button" class="qp-x" data-action="close" aria-label="Close">\u00d7</button></div>' +
      '<form class="qp-sheet-b" data-form="action" data-id="' + esc(id || '') + '">' +
      '<label class="qp-field">Program<select name="programId" required>' + programOptions(a.programId) + '</select></label>' +
      '<label class="qp-field">What needs to happen<textarea name="text" rows="2" required>' + esc(a.text || '') + '</textarea></label>' +
      '<div class="qp-two"><label class="qp-field">Owner<input name="owner" value="' + esc(a.owner || '') + '" placeholder="Name" required /></label>' +
      '<label class="qp-field">Due<input type="date" name="due" value="' + esc(a.due || '') + '" required /></label></div>' +
      '<fieldset class="qp-fs"><legend>Status</legend><div class="qp-radios">' + ACTION_STATUS.map(function (s) {
        return '<label class="qp-radio"><input type="radio" name="status" value="' + s + '"' + (a.status === s ? ' checked' : '') + ' /><span>' + s + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<label class="qp-field">Notes<textarea name="notes" rows="2">' + esc(a.notes || '') + '</textarea></label>' +
      (a.closedAt ? '<p class="qp-signed">Closed by ' + esc(a.closedBy || '') + ' on ' + fmt(a.closedAt) + '</p>' : '') +
      '<p class="qp-form-err" role="alert" hidden></p>' +
      (canEdit() ? '<div class="qp-form-foot"><button type="button" class="qp-btn is-ghost" data-action="close">Cancel</button><button type="submit" class="qp-btn">Save</button></div>' : '') + '</form>';
    openSheet(html, 'action');
  }
  function saveAction(form) {
    var id = form.getAttribute('data-id');
    var old = id ? S.actions.filter(function (x) { return x.id === id; })[0] : null;
    var err = form.querySelector('.qp-form-err');
    var pid = form.programId.value;
    if (!pid) { err.textContent = 'Choose the program.'; err.hidden = false; return; }
    var p = programById(pid);
    var status = (form.querySelector('input[name="status"]:checked') || {}).value || 'Open';
    var data = {
      programId: pid, programTitle: p ? p.title : '', text: form.text.value.trim(), owner: form.owner.value.trim(),
      due: form.due.value, status: status, notes: form.notes.value.trim(),
    };
    if (status === 'Done' && !(old && old.status === 'Done')) { data.closedAt = today(); data.closedBy = S.name; }
    if (status !== 'Done') { data.closedAt = ''; data.closedBy = ''; }
    Object.assign(data, stamp());
    var ref = id ? db.collection('ng_qp_actions').doc(id) : db.collection('ng_qp_actions').doc();
    if (!id) { data.createdBy = S.name; data.createdByUid = S.user.uid; }
    ref.set(data, { merge: true }).then(function () {
      audit('Action ' + (id ? status.toLowerCase() : 'added') + ': ' + data.text + ' (' + data.programTitle + ')', 'action:' + ref.id);
      toast('Action saved');
      closeSheet();
    }).catch(fail);
  }

  // ---------- more: lessons, member issues, activity ----------
  function lessonCard(l) {
    return '<article class="qp-lesson"><p class="qp-kicker">' + esc(l.programTitle || '') + ' \u00b7 ' + fmt(l.date, false) + (l.createdBy ? ' \u00b7 ' + esc(l.createdBy) : '') + '</p>' +
      (l.wentWell ? '<p><b>Went well.</b> ' + esc(l.wentWell) + '</p>' : '') +
      (l.improve ? '<p><b>To improve.</b> ' + esc(l.improve) + '</p>' : '') +
      (l.nextTime ? '<p><b>Next time.</b> ' + esc(l.nextTime) + '</p>' : '') + '</article>';
  }
  function issueRow(i) {
    var tone = i.status === 'Fixed' ? 'green' : i.status === 'In progress' ? 'blue' : 'red';
    return '<button type="button" class="qp-row' + (i.status === 'Fixed' ? ' is-muted' : '') + '" data-open-issue="' + esc(i.id) + '">' +
      '<span class="qp-row-main"><span class="qp-row-title">' + esc(i.issue) + '</span>' +
      '<span class="qp-row-sub">' + esc(i.where || '') + ' \u00b7 ' + fmt(i.date, false) + (i.owner ? ' \u00b7 ' + esc(i.owner) : '') + '</span></span>' +
      '<span class="qp-chip is-' + tone + '">' + esc(i.status) + '</span></button>';
  }
  // ---------- more: how to (training videos) ----------
  var VIDEOS = {
    quality: { title: 'Global Quality Manager training', len: '4 min', file: 'quality-manager-training',
      expect: [
        'Sign off the kick-off 30 days before each program, after ticking every item that is true.',
        'Sign off the walkthrough 14 days before. Log anything still open as an action with an owner and a due date.',
        'Make sure every action is Done by 7 days before, so Close actions completes.',
        'Sign off the final check 2 days before.',
        'Sign off the review within 7 days after the program ends, with what went well and what to improve.',
        'Check the Overview each day and clear anything late first.',
      ] },
    product: { title: 'Global Product Manager training', len: '3\u00bd min', file: 'product-manager-training',
      expect: [
        'Check every flyer, marketing plan, video or template against the five standards before it goes out.',
        'Approve each program\u2019s flyer at least 60 days before the program.',
        'When something needs fixing, send it back with a clear note of what to change.',
        'Don\u2019t leave items waiting: you get a reminder email once an item has waited two days.',
        'Log member issues, like a wrong time on a flyer, and mark them Fixed when they are.',
        'Read Lessons learned before you check a new flyer.',
      ] },
    overview: { title: 'The tracker in one minute', len: '1 min', file: 'tracker-overview', expect: [],
      desc: 'The six checkpoints, what each manager does, and what you see each day. Good to share with hub coordinators.' },
  };
  function videoCard(key, mine) {
    var v = VIDEOS[key], src = '/videos/ng-quality/' + v.file;
    return '<article class="qp-video' + (mine ? ' is-mine' : '') + '">' +
      '<div class="qp-video-frame"><video controls playsinline preload="none" poster="' + src + '.jpg" data-video>' +
      '<source src="' + src + '.mp4" type="video/mp4" /></video>' +
      '<p class="qp-video-soon" hidden>This video is being added. Check back soon.</p></div>' +
      '<div class="qp-video-text"><p class="qp-kicker">' + (mine ? 'Your role \u00b7 ' : '') + v.len + '</p><h3>' + v.title + '</h3>' +
      (v.desc ? '<p class="qp-video-desc">' + esc(v.desc) + '</p>' : '') +
      (v.expect.length ? '<p class="qp-video-sub">What\u2019s expected</p><ul class="qp-expect">' +
        v.expect.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '</div></article>';
  }
  function howToCta() {
    return '<button type="button" class="qp-howto-cta" data-action="howto"><span><b>How to use the tracker</b>' +
      '<small>' + (S.isQuality || S.isProduct ? 'Watch your training video and see what\u2019s expected of you' : 'Watch the training videos') + '</small></span><span aria-hidden="true">\u25B6</span></button>';
  }
  function renderHowTo() {
    var order = [];
    if (S.isQuality) order.push(['quality', true]);
    if (S.isProduct) order.push(['product', true]);
    order.push(['overview', false]);
    if (!S.isQuality) order.push(['quality', false]);
    if (!S.isProduct) order.push(['product', false]);
    return '<p class="qp-lede">Watch the video for your role to see how to use the tracker and what\u2019s expected of you. Turn your phone sideways for the clearest view.</p>' +
      '<div class="qp-videos">' + order.map(function (o) { return videoCard(o[0], o[1]); }).join('') + '</div>';
  }
  var CHECKED = {};
  function wireVideos() {
    root.querySelectorAll('[data-video]').forEach(function (v) {
      var src = v.querySelector('source');
      var fail = function () {
        var f = v.parentNode; v.hidden = true; f.classList.add('is-soon');
        f.style.backgroundImage = 'url("' + v.getAttribute('poster') + '")';
        var n = f.querySelector('.qp-video-soon'); if (n) n.hidden = false;
      };
      if (src) {
        src.addEventListener('error', fail);
        var url = src.getAttribute('src');
        if (!CHECKED.hasOwnProperty(url)) {
          CHECKED[url] = null;
          fetch(url, { method: 'HEAD' }).then(function (r) { CHECKED[url] = r.ok; if (!r.ok) fail(); }).catch(function () {});
        } else if (CHECKED[url] === false) fail();
      }
      v.addEventListener('play', function () {
        root.querySelectorAll('[data-video]').forEach(function (o) { if (o !== v && !o.paused) o.pause(); });
      });
    });
  }

  function renderMore() {
    var t = S.moreTab;
    var chips = [['howto', 'How to'], ['lessons', 'Lessons learned'], ['issues', 'Member issues'], ['activity', 'Activity']];
    if (S.isSuper) chips.push(['access', 'Who can see this']);
    if (t === 'access' && !S.isSuper) t = 'lessons';
    var html = filterChips('more', t, chips);
    if (t === 'access') return html + renderAccess();
    if (t === 'howto') return html + renderHowTo();
    if (t === 'lessons') {
      var ls = S.lessons.slice().sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : 1; });
      html += '<p class="qp-lede">Saved from each program review. Read these before planning the next one.</p>' +
        (ls.length ? ls.map(lessonCard).join('') : '<p class="qp-empty">No lessons yet. They appear when a review is signed off.</p>');
    } else if (t === 'issues') {
      var is = S.issues.slice().sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : 1; });
      html += '<div class="qp-bar"><p class="qp-lede">Problems members report: a wrong date, a broken link, an unclear flyer.</p>' +
        (canEdit() ? '<button type="button" class="qp-btn" data-action="new-issue">Log an issue</button>' : '') + '</div>' +
        (is.length ? '<div class="qp-list">' + is.map(issueRow).join('') + '</div>' : '<p class="qp-empty">No issues logged.</p>');
    } else {
      html += '<p class="qp-lede">Every change, who made it and when. Entries can\u2019t be edited or deleted.</p>' +
        (S.audit.length ? '<ul class="qp-audit">' + S.audit.map(function (a) {
          var d = a.at && a.at.toDate ? a.at.toDate() : null;
          var when = d ? d.getDate() + ' ' + MON[d.getMonth()] + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : 'just now';
          return '<li><time>' + when + '</time><span><b>' + esc(a.byName || '') + '</b> ' + esc(a.what || '') + '</span></li>';
        }).join('') + '</ul>' : '<p class="qp-empty">No activity yet.</p>');
    }
    return html;
  }
  function renderAccess() {
    var list = S.access.slice().sort(function (a, b) { return (a.name || a.id) < (b.name || b.id) ? -1 : 1; });
    return '<p class="qp-lede">The Quality Manager and the Product Manager get in through their roles in the hub. ' +
      'Add other leaders here by the email they sign in with. They can see everything but change nothing.</p>' +
      (list.length ? '<div class="qp-list">' + list.map(function (a) {
        return '<div class="qp-row"><span class="qp-row-main"><span class="qp-row-title">' + esc(a.name || a.id) + '</span>' +
          '<span class="qp-row-sub">' + esc(a.id) + ' \u00b7 view only</span></span>' +
          '<button type="button" class="qp-btn is-ghost" data-action="remove-access" data-email="' + esc(a.id) + '">Remove</button></div>';
      }).join('') + '</div>' : '<p class="qp-empty">No leaders added yet.</p>') +
      '<form class="qp-add" data-form="access"><h3 class="qp-h3">Add a leader</h3>' +
      '<div class="qp-two"><label class="qp-field">Name<input name="name" required autocomplete="off" /></label>' +
      '<label class="qp-field">Email they sign in with<input name="email" type="email" required autocomplete="off" /></label></div>' +
      '<p class="qp-form-err" role="alert" hidden></p>' +
      '<button type="submit" class="qp-btn">Give view access</button></form>';
  }
  function saveAccess(form) {
    var email = form.email.value.trim().toLowerCase();
    var name = form.elements.namedItem('name').value.trim();
    var err = form.querySelector('.qp-form-err');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Enter a full email address.'; err.hidden = false; return; }
    db.collection('ng_qp_access').doc(email).set(Object.assign({ name: name, email: email, level: 'view' }, stamp())).then(function () {
      audit('View access given to ' + name + ' (' + email + ')', 'access:' + email);
      toast(name + ' can now view the tracker');
    }).catch(fail);
  }

  function issueForm(id) {
    var i = id ? S.issues.filter(function (x) { return x.id === id; })[0] : null;
    i = i || { date: today(), status: 'Open', where: 'Flyer' };
    var html = '<div class="qp-sheet-h"><div><p class="qp-kicker">' + (id ? 'Member issue' : 'New member issue') + '</p><h2>' + esc(i.issue || 'Log an issue') + '</h2></div>' +
      '<button type="button" class="qp-x" data-action="close" aria-label="Close">\u00d7</button></div>' +
      '<form class="qp-sheet-b" data-form="issue" data-id="' + esc(id || '') + '">' +
      '<label class="qp-field">What was reported<textarea name="issue" rows="2" required>' + esc(i.issue || '') + '</textarea></label>' +
      '<div class="qp-two"><label class="qp-field">Where<select name="where">' + ISSUE_WHERE.map(function (w) { return '<option' + (w === i.where ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select></label>' +
      '<label class="qp-field">Date reported<input type="date" name="date" value="' + esc(i.date) + '" required /></label></div>' +
      '<div class="qp-two"><label class="qp-field">Reported by<input name="reportedBy" value="' + esc(i.reportedBy || '') + '" /></label>' +
      '<label class="qp-field">Owner<input name="owner" value="' + esc(i.owner || '') + '" /></label></div>' +
      '<label class="qp-field">Fix<textarea name="fix" rows="2">' + esc(i.fix || '') + '</textarea></label>' +
      '<fieldset class="qp-fs"><legend>Status</legend><div class="qp-radios">' + ISSUE_STATUS.map(function (s) {
        return '<label class="qp-radio"><input type="radio" name="status" value="' + s + '"' + (i.status === s ? ' checked' : '') + ' /><span>' + s + '</span></label>';
      }).join('') + '</div></fieldset>' +
      (canEdit() ? '<div class="qp-form-foot"><button type="button" class="qp-btn is-ghost" data-action="close">Cancel</button><button type="submit" class="qp-btn">Save</button></div>' : '') + '</form>';
    openSheet(html, 'issue');
  }
  function saveIssue(form) {
    var id = form.getAttribute('data-id');
    var data = {
      issue: form.issue.value.trim(), where: form.where.value, date: form.date.value, reportedBy: form.reportedBy.value.trim(),
      owner: form.owner.value.trim(), fix: form.fix.value.trim(),
      status: (form.querySelector('input[name="status"]:checked') || {}).value || 'Open',
    };
    Object.assign(data, stamp());
    var ref = id ? db.collection('ng_qp_issues').doc(id) : db.collection('ng_qp_issues').doc();
    ref.set(data, { merge: true }).then(function () {
      audit('Member issue ' + data.status.toLowerCase() + ': ' + data.issue, 'issue:' + ref.id);
      toast('Issue saved');
      closeSheet();
    }).catch(fail);
  }
  function programForm() {
    var html = '<div class="qp-sheet-h"><div><p class="qp-kicker">New program</p><h2>Add a program</h2></div>' +
      '<button type="button" class="qp-x" data-action="close" aria-label="Close">\u00d7</button></div>' +
      '<form class="qp-sheet-b" data-form="program">' +
      '<label class="qp-field">Program name<input name="title" required /></label>' +
      '<div class="qp-two"><label class="qp-field">Starts<input type="date" name="start" required /></label>' +
      '<label class="qp-field">Ends<input type="date" name="end" /></label></div>' +
      '<label class="qp-field">Organising unit<select name="unit">' + unitOptions('') + '</select></label>' +
      '<div class="qp-form-foot"><button type="button" class="qp-btn is-ghost" data-action="close">Cancel</button><button type="submit" class="qp-btn">Add program</button></div></form>';
    openSheet(html, 'program-new');
  }
  function saveProgram(form) {
    var title = form.elements.namedItem('title').value.trim(), start = form.start.value, end = form.end.value || start;
    if (!title || !start) return;
    if (end < start) end = start;
    var id = start + '-' + slug(title);
    var data = Object.assign({ title: title, start: start, end: end, unit: form.unit.value, custom: true }, stamp());
    db.collection('ng_qp_programs').doc(id).set(data, { merge: true }).then(function () {
      audit('Program added: ' + title, 'program:' + id);
      toast('Program added');
      programDetail(id);
    }).catch(fail);
  }

  // ---------- sheet (modal) ----------
  var lastFocus = null;
  function openSheet(html, key) {
    var wrap = $('#qp-sheet');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'qp-sheet';
      wrap.className = 'qp-sheet-wrap';
      wrap.innerHTML = '<div class="qp-scrim" data-action="close"></div><div class="qp-sheet" role="dialog" aria-modal="true"></div>';
      document.body.appendChild(wrap);
      lastFocus = document.activeElement;
    }
    var same = wrap.getAttribute('data-key') === (key || '');
    wrap.setAttribute('data-key', key || '');
    var sheet = $('.qp-sheet', wrap);
    sheet.innerHTML = html;
    var h = $('h2', sheet);
    if (h) { h.id = 'qp-sheet-title'; sheet.setAttribute('aria-labelledby', 'qp-sheet-title'); }
    document.body.classList.add('qp-locked');
    if (!same) {
      sheet.scrollTop = 0;
      setTimeout(function () { var f = $('.qp-x', sheet); if (f) f.focus(); }, 30);
    }
  }
  function closeSheet() {
    var wrap = $('#qp-sheet');
    if (wrap) wrap.remove();
    document.body.classList.remove('qp-locked');
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { /* ignore */ }
    render();
  }
  function refreshSheet() {
    var wrap = $('#qp-sheet');
    if (!wrap) return;
    var key = wrap.getAttribute('data-key') || '';
    var focused = document.activeElement;
    if (focused && wrap.contains(focused) && /^(TEXTAREA|INPUT|SELECT)$/.test(focused.tagName)) return;
    if (key.indexOf('program:') === 0) {
      var sheet = $('.qp-sheet', wrap), top = sheet ? sheet.scrollTop : 0;
      programDetail(key.slice(8));
      sheet = $('.qp-sheet', wrap);
      if (sheet) sheet.scrollTop = top;
    }
  }

  // ---------- events ----------
  function onClick(e) {
    var t = e.target.closest('[data-tab],[data-filter],[data-action],[data-open-program],[data-open-review],[data-open-action],[data-open-issue]');
    if (!t) return;
    if (t.hasAttribute('data-tab')) { S.tab = t.getAttribute('data-tab'); render(); window.scrollTo(0, 0); return; }
    if (t.hasAttribute('data-filter')) {
      var name = t.getAttribute('data-filter'), v = t.getAttribute('data-value');
      if (name === 'program') S.programFilter = v;
      if (name === 'review') S.reviewFilter = v;
      if (name === 'action') S.actionFilter = v;
      if (name === 'more') S.moreTab = v;
      render(); return;
    }
    if (t.hasAttribute('data-open-program')) return programDetail(t.getAttribute('data-open-program'));
    if (t.hasAttribute('data-open-review')) return reviewForm(t.getAttribute('data-open-review'));
    if (t.hasAttribute('data-open-action')) return actionForm(t.getAttribute('data-open-action'));
    if (t.hasAttribute('data-open-issue')) return issueForm(t.getAttribute('data-open-issue'));
    var a = t.getAttribute('data-action');
    if (a === 'close') return closeSheet();
    if (a === 'howto') { S.tab = 'more'; S.moreTab = 'howto'; render(); window.scrollTo(0, 0); return; }
    if (a === 'step') return stepForm(t.getAttribute('data-program'), t.getAttribute('data-step'));
    if (a === 'back-program') return programDetail(t.getAttribute('data-program'));
    if (a === 'new-review') return reviewForm(null, t.getAttribute('data-program'));
    if (a === 'new-action') return actionForm(null, t.getAttribute('data-program'));
    if (a === 'new-issue') return issueForm(null);
    if (a === 'new-program') return programForm();
    if (a === 'remove-access') {
      var em = t.getAttribute('data-email');
      db.collection('ng_qp_access').doc(em).delete().then(function () {
        audit('View access removed for ' + em, 'access:' + em);
        toast('Access removed');
      }).catch(fail);
      return;
    }
    if (a === 'remove-program') {
      var pid = t.getAttribute('data-program');
      var p = programById(pid);
      if (!window.confirm('Remove ' + p.title + ' from the tracker?')) return;
      db.collection('ng_qp_programs').doc(pid).set(Object.assign({ removed: true }, stamp()), { merge: true }).then(function () {
        audit('Program removed: ' + p.title, 'program:' + pid);
        closeSheet();
      }).catch(fail);
    }
  }
  function onSubmit(e) {
    var form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    var kind = form.getAttribute('data-form');
    var intent = e.submitter && e.submitter.getAttribute('data-intent');
    if (kind === 'step') saveStep(form);
    else if (kind === 'review') saveReview(form, intent || 'save');
    else if (kind === 'action') saveAction(form);
    else if (kind === 'issue') saveIssue(form);
    else if (kind === 'program') saveProgram(form);
    else if (kind === 'access') saveAccess(form);
  }
  function onChange(e) {
    var el = e.target;
    var pid = el.getAttribute && el.getAttribute('data-program');
    var field = el.getAttribute && el.getAttribute('data-field');
    if (!pid || !field) return;
    var p = programById(pid);
    var data = { title: p.title, start: p.start, end: p.end || p.start };
    data[field] = el.value;
    Object.assign(data, stamp());
    db.collection('ng_qp_programs').doc(pid).set(data, { merge: true }).then(function () {
      audit((field === 'unit' ? 'Organising unit set to ' + unitLabel(el.value) : 'Notes updated') + ' \u2014 ' + p.title, 'program:' + pid);
      toast('Saved');
    }).catch(fail);
  }
  function onInput(e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-search')) {
      S.search = e.target.value;
      var pos = e.target.selectionStart;
      render();
      var s = $('[data-search]');
      if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (x) { /* ignore */ } }
    }
  }
  function onKey(e) {
    if (e.key === 'Escape' && $('#qp-sheet')) closeSheet();
  }

  // ---------- data ----------
  function listen() {
    function coll(name, key, query) {
      var ref = query || db.collection(name);
      S.listeners.push(ref.onSnapshot(function (snap) {
        var rows = [];
        snap.forEach(function (d) { rows.push(Object.assign({ id: d.id }, d.data())); });
        if (key === 'programsDoc') {
          var map = {};
          rows.forEach(function (r) { map[r.id] = r; });
          S.programsDoc = map;
        } else S[key] = rows;
        S.loaded[key] = true;
        render();
        refreshSheet();
      }, function (err) {
        console.error(name, err);
        if (err && err.code === 'permission-denied') showGate('noaccess');
      }));
    }
    coll('ng_qp_programs', 'programsDoc');
    coll('ng_qp_reviews', 'reviews');
    coll('ng_qp_actions', 'actions');
    coll('ng_qp_lessons', 'lessons');
    coll('ng_qp_issues', 'issues');
    coll('ng_qp_audit', 'audit', db.collection('ng_qp_audit').orderBy('at', 'desc').limit(80));
    if (S.isSuper) coll('ng_qp_access', 'access');
  }

  function showGate(kind) {
    var msg = {
      signin: ['Sign in first', 'Open the DDBS Nigeria hub and sign in with your email, as you always do. Then come back here, or tap Open the Quality & Product tracker on your role card.', '<a class="qp-btn" href="/ng-hub">Go to the hub</a>'],
      noaccess: ['You don\u2019t have access', 'The Quality & Product tracker is for the Global Quality Manager, the Global Product Manager and the leaders Damilola adds. If you should have access, ask Damilola.', '<a class="qp-btn" href="/ng-hub">Back to the hub</a>'],
      error: ['Could not load', 'Check your connection and reload the page.', '<button type="button" class="qp-btn" onclick="location.reload()">Reload</button>'],
    }[kind];
    S.listeners.forEach(function (u) { try { u(); } catch (e) { /* ignore */ } });
    S.listeners = [];
    root.innerHTML = '<div class="qp-gate"><img src="/images/dear-daughter-logo.png" alt="Dear Daughter" width="64" height="64" />' +
      '<h1>' + msg[0] + '</h1><p>' + msg[1] + '</p>' + msg[2] + '</div>';
  }

  function hasUnit(profile, unitId) {
    if (!profile) return false;
    if (profile.unitId === unitId) return true;
    if (Array.isArray(profile.unitIds) && profile.unitIds.indexOf(unitId) >= 0) return true;
    return Array.isArray(profile.units) && profile.units.some(function (u) { return u && u.unitId === unitId; });
  }

  function start(user) {
    S.user = user;
    var email = String(user.email || '').trim().toLowerCase();
    S.isSuper = !!SUPER_EMAILS[email];
    db.collection('nigeria_volunteers').doc(user.uid).get().then(function (snap) {
      var prof = snap.exists ? snap.data() : null;
      S.isQuality = hasUnit(prof, QUALITY_UNIT);
      S.isProduct = hasUnit(prof, PRODUCT_UNIT);
      S.name = (prof && prof.name) || user.displayName || (S.isSuper ? 'Coordinator' : user.phoneNumber || 'You');
      if (S.isQuality || S.isProduct || S.isSuper) return go();
      if (!email) return showGate('noaccess');
      return db.collection('ng_qp_access').doc(email).get().then(function (a) {
        if (!a.exists) return showGate('noaccess');
        S.isLeader = true;
        S.name = (prof && prof.name) || (a.data() && a.data().name) || S.name;
        go();
      }, function () { showGate('noaccess'); });
      function go() {
        if (S.isProduct && !S.isQuality) S.tab = 'reviews';
        root.innerHTML = '<p class="qp-loading">Loading the tracker\u2026</p>';
        render();
        listen();
      }
    }).catch(function (e) {
      console.error(e);
      showGate('error');
    });
  }

  function boot() {
    root = document.getElementById('qp-app');
    var cfg = window.__FIREBASE_CONFIG__;
    if (!window.firebase || !cfg) return showGate('error');
    app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
    auth = firebase.auth();
    db = firebase.firestore();
    FV = firebase.firestore.FieldValue;
    SEEDS = seedPrograms();
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
    auth.onAuthStateChanged(function (user) {
      if (user) start(user);
      else showGate('signin');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
