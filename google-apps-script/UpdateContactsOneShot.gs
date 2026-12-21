/**
 * One-shot: update Overzenia Ojuri email and add Jack Zuniga.
 * Run once from the Apps Script editor as ddbs.htx@gmail.com, then delete if desired.
 */
function updateOverzeniaAndAddJack() {
  var ss = SpreadsheetApp.openById(JESUS_MARCH_CONFIG.SPREADSHEET_ID);
  var oldEmail = 'overzenia@fortbendcountytx.gov';
  var newEmail = 'overzenia.ojuri@co.wharton.tx.us';
  var jackEmail = 'zunigajc053@gmail.com';
  var result = {
    mailingList: patchTabEmail_(ss, JESUS_MARCH_CONFIG.MAILING_LIST_TAB, oldEmail, newEmail, 'Overzenia', 'Ojuri'),
    jesusMarchEmail: patchTabEmail_(ss, JESUS_MARCH_CONFIG.TRACKING_TAB, oldEmail, newEmail, 'Overzenia', ''),
    pastLeads: patchTabEmail_(ss, JESUS_MARCH_CONFIG.PAST_LEADS_TAB, oldEmail, newEmail, 'Overzenia', 'Ojuri'),
    jackMailingList: addJackToMailingList_(ss, jackEmail),
    jackJesusMarch: addJackToJesusMarch_(ss, jackEmail),
  };
  Logger.log(JSON.stringify(result));
  return result;
}

function patchTabEmail_(ss, tabName, oldEmail, newEmail, firstName, lastName) {
  var sh = ss.getSheetByName(tabName);
  if (!sh) return { tabMissing: true, tab: tabName };
  var data = sh.getDataRange().getValues();
  if (!data.length) return { empty: true, tab: tabName };
  var header = data[0].map(function (h) {
    return String(h || '').toLowerCase().trim();
  });
  var emailCol = -1;
  var firstCol = -1;
  var lastCol = -1;
  for (var c = 0; c < header.length; c++) {
    var h = header[c];
    if (emailCol < 0 && (h === 'email' || h.indexOf('email') >= 0)) emailCol = c;
    if (firstCol < 0 && (h === 'first_name' || h === 'first name' || h === 'firstname')) firstCol = c;
    if (lastCol < 0 && (h === 'last_name' || h === 'last name' || h === 'lastname')) lastCol = c;
  }
  if (emailCol < 0) emailCol = 0;
  var updated = 0;
  for (var r = 1; r < data.length; r++) {
    var email = String(data[r][emailCol] || '')
      .trim()
      .toLowerCase();
    var first = firstCol >= 0 ? String(data[r][firstCol] || '') : '';
    var last = lastCol >= 0 ? String(data[r][lastCol] || '') : '';
    if (
      email === oldEmail ||
      email === newEmail ||
      (/overzenia/i.test(first) && /ojuri/i.test(last || firstName))
    ) {
      sh.getRange(r + 1, emailCol + 1).setValue(newEmail);
      if (firstCol >= 0) sh.getRange(r + 1, firstCol + 1).setValue(firstName);
      if (lastCol >= 0 && lastName) sh.getRange(r + 1, lastCol + 1).setValue(lastName);
      updated++;
    }
  }
  return { tab: tabName, updated: updated };
}

function addJackToMailingList_(ss, jackEmail) {
  var sh = ss.getSheetByName(JESUS_MARCH_CONFIG.MAILING_LIST_TAB);
  if (!sh) return { tabMissing: true };
  var data = sh.getDataRange().getValues();
  var header = data[0].map(function (h) {
    return String(h || '').toLowerCase().trim();
  });
  for (var r = 1; r < data.length; r++) {
    for (var c = 0; c < data[r].length; c++) {
      if (String(data[r][c] || '').trim().toLowerCase() === jackEmail) {
        return { already: true };
      }
    }
  }
  var emailCol = header.indexOf('email');
  var firstCol = header.indexOf('first_name');
  var phoneCol = header.indexOf('phone');
  var sourceCol = header.indexOf('source');
  if (emailCol < 0) emailCol = 2;
  if (firstCol < 0) firstCol = 0;
  var row = header.map(function () {
    return '';
  });
  row[firstCol] = 'Jack';
  row[emailCol] = jackEmail;
  if (phoneCol >= 0) row[phoneCol] = '9182645113';
  if (sourceCol >= 0) row[sourceCol] = 'Manual add';
  sh.appendRow(row);
  return { added: true };
}

function addJackToJesusMarch_(ss, jackEmail) {
  var sh = ss.getSheetByName(JESUS_MARCH_CONFIG.TRACKING_TAB);
  if (!sh) return { tabMissing: true };
  var data = sh.getDataRange().getValues();
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0] || '').trim().toLowerCase() === jackEmail) {
      return { already: true };
    }
  }
  sh.appendRow([jackEmail, 'Jack', 'Manual add', '', '']);
  return { added: true };
}
