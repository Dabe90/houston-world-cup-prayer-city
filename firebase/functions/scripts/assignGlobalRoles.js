'use strict';

/**
 * One-off: assign Global Quality Manager and Global Product Manager leader roles
 * in nigeria_volunteers without removing other units.
 *
 * Usage (from firebase/functions):
 *   node scripts/assignGlobalRoles.js
 *   node scripts/assignGlobalRoles.js --commit   # only after typing "yes" at prompt
 *
 * Optional emails: node scripts/assignGlobalRoles.js --email-ozi=... --email-oyewunmi=...
 */

const path = require('path');
const readline = require('readline');
const admin = require('firebase-admin');

const serviceAccountPath = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'bible-study-dashboard-99f2d-firebase-adminsdk-fbsvc-acf38364bd.json'
);

const ASSIGNMENTS = [
  {
    key: 'ozi',
    searchNames: ['ozi'],
    unitId: 'global-quality-manager',
    unitLabel: 'Global Quality Manager',
  },
  {
    key: 'oyewunmi',
    searchNames: ['oyewunmi', 'egbewunmi'],
    unitId: 'quality-product-manager',
    unitLabel: 'Global Product Manager',
  },
];

function norm(s) {
  return String(s || '')
    .trim()
    .toLowerCase();
}

function normalizeUnits(profile) {
  if (Array.isArray(profile.units) && profile.units.length) {
    return profile.units
      .filter((u) => u && u.unitId && (u.role === 'leader' || u.role === 'member'))
      .map((u) => ({
        unitId: u.unitId,
        unitLabel: u.unitLabel || u.unitId,
        role: u.role === 'leader' ? 'leader' : 'member',
      }));
  }
  if (profile.unitId) {
    return [
      {
        unitId: profile.unitId,
        unitLabel: profile.unitLabel || profile.unitId,
        role: profile.role === 'leader' ? 'leader' : 'member',
      },
    ];
  }
  return [];
}

function parseEmailOverrides(argv) {
  const out = {};
  argv.forEach((arg) => {
    const m = arg.match(/^--email-(ozi|oyewunmi)=(.+)$/i);
    if (m) out[m[1].toLowerCase()] = norm(m[2]);
  });
  return out;
}

function nameMatches(profileName, searchNames) {
  const name = norm(profileName);
  if (!name) return false;
  return searchNames.some((needle) => name.includes(needle));
}

function describeUnits(units) {
  if (!units.length) return '(no units yet)';
  return units.map((u) => `${u.unitId} (${u.role})`).join(', ');
}

function plannedUnits(units, assignment) {
  const next = units.map((u) => ({ ...u }));
  const existing = next.find((u) => u.unitId === assignment.unitId);
  if (existing) {
    return {
      units: next,
      action: `set ${assignment.unitId} role to leader (was ${existing.role})`,
    };
  }
  next.push({
    unitId: assignment.unitId,
    unitLabel: assignment.unitLabel,
    role: 'leader',
  });
  return { units: next, action: `add ${assignment.unitId} as leader` };
}

async function findMatchesByName(db, searchNames) {
  const snap = await db.collection('nigeria_volunteers').get();
  const matches = [];
  snap.docs.forEach((doc) => {
    const data = doc.data() || {};
    if (nameMatches(data.name, searchNames)) {
      matches.push({ id: doc.id, data });
    }
  });
  return matches;
}

async function findByEmail(db, email) {
  const e = norm(email);
  if (!e) return null;
  const snap = await db.collection('nigeria_volunteers').where('email', '==', e).limit(5).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, data: doc.data() || {} };
}

function askLine(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function pickProfile(db, assignment, emailOverride) {
  if (emailOverride) {
    const hit = await findByEmail(db, emailOverride);
    if (!hit) {
      throw new Error(`No nigeria_volunteers profile for email ${emailOverride} (${assignment.key})`);
    }
    return hit;
  }

  const matches = await findMatchesByName(db, assignment.searchNames);
  if (!matches.length) {
    throw new Error(`No profile name match for ${assignment.key} (${assignment.searchNames.join(', ')})`);
  }
  if (matches.length === 1) return matches[0];

  console.log(`\nMultiple matches for ${assignment.key}:`);
  matches.forEach((m, i) => {
    const d = m.data;
    console.log(
      `  [${i + 1}] ${d.name || '(no name)'} | ${d.email || '(no email)'} | id=${m.id} | units: ${describeUnits(normalizeUnits(d))}`
    );
  });
  const pick = norm(await askLine(`Type the number for ${assignment.key} (1-${matches.length}): `));
  const idx = parseInt(pick, 10) - 1;
  if (Number.isNaN(idx) || idx < 0 || idx >= matches.length) {
    throw new Error(`Invalid pick for ${assignment.key}`);
  }
  return matches[idx];
}

async function main() {
  const argv = process.argv.slice(2);
  const commit = argv.includes('--commit');
  const emailOverrides = parseEmailOverrides(argv);

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(require(serviceAccountPath)),
    });
  }
  const db = admin.firestore();

  const plans = [];
  for (const assignment of ASSIGNMENTS) {
    const emailOverride = emailOverrides[assignment.key];
    const profile = await pickProfile(db, assignment, emailOverride);
    const before = normalizeUnits(profile.data);
    const { units: after, action } = plannedUnits(before, assignment);
    plans.push({
      assignment,
      profileId: profile.id,
      name: profile.data.name,
      email: profile.data.email,
      before,
      after,
      action,
    });
  }

  console.log('\n=== Global role assignment (preview) ===\n');
  for (const p of plans) {
    console.log(`${p.assignment.key.toUpperCase()} → ${p.assignment.unitLabel}`);
    console.log(`  Profile: ${p.name || '(no name)'} <${p.email || 'no email'}>`);
    console.log(`  Doc id:  ${p.profileId}`);
    console.log(`  Current units: ${describeUnits(p.before)}`);
    console.log(`  Will: ${p.action}`);
    console.log(`  After units:   ${describeUnits(p.after)}`);
    console.log('');
  }

  if (!commit) {
    console.log('No changes written. Re-run with --commit after you type "yes" at the prompt.');
    return;
  }

  const answer = norm(await askLine('Type "yes" to write these updates to Firestore: '));
  if (answer !== 'yes') {
    console.log('Aborted — no Firestore writes.');
    return;
  }

  for (const p of plans) {
    const unitIds = [...new Set(p.after.map((u) => u.unitId))];
    await db.collection('nigeria_volunteers').doc(p.profileId).set(
      {
        units: p.after,
        unitIds,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`Updated ${p.profileId} (${p.name})`);
  }
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});