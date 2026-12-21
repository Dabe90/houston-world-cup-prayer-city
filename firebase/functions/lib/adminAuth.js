'use strict';

const { HttpsError } = require('firebase-functions/v2/https');

const DIGEST_ADMIN_EMAILS = new Set([
  'ddbs.htx@gmail.com',
  'abuxberkeley@gmail.com',
]);

/** Coordinators — full access to ops tools and preview all regional dashboards. */
const SUPER_USER_EMAILS = DIGEST_ADMIN_EMAILS;

/**
 * Can open the Nigeria hub “all unit reports” overview (every group’s submitted reports).
 * Includes super users plus designated Nigeria leaders.
 */
const NIGERIA_REPORT_OVERVIEW_EMAILS = new Set([
  ...SUPER_USER_EMAILS,
  'lizojenor1@gmail.com',
  'oluwadasolamiegbewunmi@gmail.com',
]);

/** May promote workers to unit leaders across Groups 1–6 (Workers Coordinator authority). */
const WORKERS_COORDINATOR_LEADER_EMAILS = new Set([
  ...SUPER_USER_EMAILS,
  'oluwadasolamiegbewunmi@gmail.com',
  'lizojenor1@gmail.com',
]);

function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}

function isDigestAdminEmail(email) {
  return DIGEST_ADMIN_EMAILS.has(normalizeEmail(email));
}

function isSuperUserEmail(email) {
  return SUPER_USER_EMAILS.has(normalizeEmail(email));
}

function canViewAllNigeriaUnitReports(email) {
  return NIGERIA_REPORT_OVERVIEW_EMAILS.has(normalizeEmail(email));
}

/** @param {import('firebase-functions/v2/https').CallableRequest} request */
function assertDigestAdmin(request) {
  const email = normalizeEmail(request.auth?.token?.email);
  if (!request.auth?.uid || !email) {
    throw new HttpsError('unauthenticated', 'Sign in required.');
  }
  if (!isDigestAdminEmail(email)) {
    throw new HttpsError('permission-denied', 'Admin access required.');
  }
  return email;
}

/** @param {import('firebase-functions/v2/https').CallableRequest} request */
function assertSuperUser(request) {
  const email = normalizeEmail(request.auth?.token?.email);
  if (!request.auth?.uid || !email) {
    throw new HttpsError('unauthenticated', 'Sign in required.');
  }
  if (!isSuperUserEmail(email)) {
    throw new HttpsError('permission-denied', 'Super-user access required.');
  }
  return email;
}

function isWorkersCoordinatorLeaderEmail(email) {
  return WORKERS_COORDINATOR_LEADER_EMAILS.has(normalizeEmail(email));
}

module.exports = {
  DIGEST_ADMIN_EMAILS,
  SUPER_USER_EMAILS,
  NIGERIA_REPORT_OVERVIEW_EMAILS,
  WORKERS_COORDINATOR_LEADER_EMAILS,
  normalizeEmail,
  isDigestAdminEmail,
  isSuperUserEmail,
  isWorkersCoordinatorLeaderEmail,
  canViewAllNigeriaUnitReports,
  assertDigestAdmin,
  assertSuperUser,
};
