/**
 * Jesus March Tulsa — mass email to all Prayer City contacts.
 *
 * Sources: PastLeads + volunteer sign-ups + MailingList tab (import outreach/mailing-list.csv).
 * Tab JesusMarchEmail: A Email | B First Name | C Source | D Sent | E LastSent
 *
 * Scheduled: Mondays & Thursdays ~7am Chicago. Copy rotates each run.
 */

var JESUS_MARCH_CONFIG = {
  SPREADSHEET_ID: '1x0OQfAs5z3Ryy7VBdV_fmmRr-yWCT5bEpCNSfEsonXk',
  TRACKING_TAB: 'JesusMarchEmail',
  PAST_LEADS_TAB: 'PastLeads',
  /** Import outreach/mailing-list.csv into this tab (File → Import). */
  MAILING_LIST_TAB: 'MailingList',
  VOLUNTEER_EMAIL_COLUMN: 3,
  VOLUNTEER_NAME_COLUMN: 2,
  COL_EMAIL: 1,
  COL_FIRST_NAME: 2,
  COL_SOURCE: 3,
  COL_SENT: 4,
  COL_LAST_SENT: 5,
  MAX_SEND_PER_RUN: 350,
  SEND_DELAY_MS: 200,
  TRIGGER_HOUR: 7,
  VARIANT_PROP: 'JESUS_MARCH_VARIANT_IDX',
  LOGO_URL: 'https://prayercityhtx.com/images/jesus-march-logo.png',
  FLYER_URL: 'https://www.jesusmarchhtx.com/images/flyer-tulsa.jpg',
  GALLERY_URL: 'https://prayercityhtx.com/gallery.html',
  SITE_URL: 'https://www.jesusmarchhtx.com',
  TULSA_URL: 'https://www.jesusmarchhtx.com/tulsa',
  ZOOM_URL: 'https://us04web.zoom.us/j/78817813182?pwd=EII60Gsab4G8P5vPwHu4qhweZ1pQKa.1',
  SUBJECT: 'Hope for a City — join us for Jesus March Tulsa (September 26)',
  REPLY_EMAIL: 'ddbs.htx@gmail.com',
  EMAIL_BLOCKLIST: ['marykaarto@gmail.com', 'emcocke@gmail.com'],
};

var JESUS_MARCH_SCHEDULED_FN = 'sendJesusMarchOutreachScheduled';

/** Rotating copy — same facts, fresh wording each Mon/Thu run. */
var JESUS_MARCH_VARIANTS = [
  {
    subject: 'Thank you for Prayer City — join us for Jesus March Tulsa (Sept 26)',
    headerEyebrow: 'Thank you · Prayer City family',
    thankYou:
      'On behalf of the <strong>Houston World Cup Prayer City Movement</strong> and <strong>Dear Daughter Bible Study Group</strong>, we thank you from the bottom of our hearts for standing with us in prayer, welcome, and love during Prayer City. Whether you served at a tent, prayed from home, encouraged a guest, or simply said yes to Jesus\' work in Houston — <strong>you were part of something eternal</strong>, and we are grateful to God for you.',
    galleryIntro:
      'If you have not seen them yet, we put together a gallery of moments from our time together — <strong>photos and videos</strong> from serve days, prayer, and fellowship:',
    galleryOutro:
      'We hope these images remind you of what God did in our city and encourage you to keep lifting Houston in prayer.',
    inviteLabel: 'Jesus March Tulsa — September 26, 2026',
    inviteLead:
      'We also want to personally invite you to <strong>Jesus March Tulsa</strong> in Tulsa, Oklahoma on <strong>Saturday, September 26, 2026</strong>.',
    inviteBody:
      'This is the same heart that has fueled Jesus March across our movement: <strong>declaring the Gospel, lifting up the name of Jesus, and winning souls with love</strong>. We would be honored if you would come and march with us — bring a friend, bring your family, and come ready to worship, pray, and share the Good News.',
    replyCta:
      'If you are interested in going — or if you would like help with travel, carpooling, or any questions — please <strong>reply to this email</strong> and let us know. We would love to hear from you.',
    upcomingLead: 'After Tulsa, we are also planning marches in two more cities this fall:',
    socialLead: 'Stay connected for updates, photos, and encouragement as we march together:',
    closing: 'We love you, we thank God for you, and we hope to see you in Tulsa.',
  },
  {
    subject: 'Jesus March Tulsa (Sept 26) — we would love to march with you',
    headerEyebrow: 'From your Prayer City family',
    thankYou:
      'The <strong>Houston World Cup Prayer City Movement</strong> and <strong>Dear Daughter Bible Study Group</strong> are still celebrating what God did through you during Prayer City. Your prayers, your welcome, and your yes to Jesus\' work — at a tent, from home, or in the stadium area — <strong>made an eternal difference</strong>. Thank you.',
    galleryIntro:
      'We gathered <strong>photos and videos</strong> from serve days, prayer, and fellowship so you can relive those moments:',
    galleryOutro:
      'May these reminders stir fresh gratitude and keep Houston lifted before the Lord.',
    inviteLabel: 'You\'re invited · Tulsa',
    inviteLead:
      'Would you march with us in <strong>Tulsa, Oklahoma</strong> on <strong>Saturday, September 26, 2026</strong>?',
    inviteBody:
      'Jesus March is about one thing: <strong>lifting the name of Jesus</strong>, sharing the Gospel with love, and welcoming souls into His kingdom. Come worship, pray, and walk the streets with us — and bring someone who needs to hear the Good News.',
    replyCta:
      'Thinking about Tulsa? Need travel ideas or carpool help? <strong>Hit reply</strong> — we would be glad to connect with you.',
    upcomingLead: 'Two more cities are on the calendar after Tulsa:',
    socialLead: 'Follow along for march updates and encouragement:',
    closing: 'We are grateful for you and hope to walk with you in Tulsa.',
  },
  {
    subject: 'Still thinking about Tulsa? Jesus March · Sept 26',
    headerEyebrow: 'Prayer City · Jesus March',
    thankYou:
      'Greetings again from the <strong>Prayer City</strong> and <strong>Dear Daughter</strong> family. We have not stopped thanking God for everyone who prayed, served, and welcomed guests during the World Cup season in Houston. <strong>You are part of this story.</strong>',
    galleryIntro:
      'Our <strong>Prayer City gallery</strong> captures serve days, prayer, and fellowship — take a look when you have a moment:',
    galleryOutro:
      'These snapshots are a small window into what the Lord did in our city.',
    inviteLabel: 'Jesus March Tulsa · Sept 26',
    inviteLead:
      'Our next march is <strong>Jesus March Tulsa</strong> — <strong>Saturday, September 26, 2026</strong>, starting at <strong>Tulsa City Hall</strong>.',
    inviteBody:
      'We march to <strong>declare Christ</strong>, worship together, and reach people with the love of Jesus. Families and friends are welcome — come as you are, ready to pray and share hope.',
    replyCta:
      'Want to join us or have questions about travel? <strong>Reply to this email</strong> and tell us — we would love to hear from you.',
    upcomingLead: 'Mark your calendar — more marches this fall:',
    socialLead: 'Connect with us on social for photos and updates:',
    closing: 'May we see you in Tulsa — we would be honored to march beside you.',
  },
  {
    subject: 'March with us in Tulsa · Sept 26 (Prayer City thank-you)',
    headerEyebrow: 'Thank you · & invitation',
    thankYou:
      'From the <strong>Houston World Cup Prayer City Movement</strong> and <strong>Dear Daughter Bible Study Group</strong>: thank you for every prayer, every kind word, and every hour you gave during Prayer City. Whether at NRG, from your living room, or on the shuttle route — <strong>you helped welcome the nations to Jesus.</strong>',
    galleryIntro:
      'We built a gallery of <strong>photos and videos</strong> from our time together — serve days, tents, and fellowship:',
    galleryOutro:
      'We hope it encourages you to keep interceding for Houston and beyond.',
    inviteLabel: 'Next stop · Tulsa, Oklahoma',
    inviteLead:
      'We would love for you to join <strong>Jesus March Tulsa</strong> on <strong>Saturday, September 26, 2026</strong>.',
    inviteBody:
      'Same mission as always: <strong>Gospel clarity, worship, prayer, and souls won with love.</strong> Bring a friend, bring family, and come expecting God to move.',
    replyCta:
      'Interested in Tulsa, or need help coordinating travel? <strong>Just reply</strong> — we are here for you.',
    upcomingLead: 'Coming up after Tulsa:',
    socialLead: 'Find us online for march news and community:',
    closing: 'We love you, thank God for you, and hope to march with you soon.',
  },
  {
    subject: 'Jesus March Tulsa · Saturday Sept 26 — reply if you\'re coming',
    headerEyebrow: 'Prayer City family · Jesus March',
    thankYou:
      'The Lord used you during Prayer City — and we have not forgotten. On behalf of <strong>Prayer City HTX</strong> and <strong>Dear Daughter Bible Study Group</strong>, thank you for standing in the gap with prayer, hospitality, and Gospel welcome in Houston.',
    galleryIntro:
      'If you missed them, here are <strong>photos and videos</strong> from serve days and prayer across Prayer City:',
    galleryOutro:
      'Let these memories fuel continued prayer for our city.',
    inviteLabel: 'Jesus March 2026 · Tulsa',
    inviteLead:
      '<strong>Saturday, September 26, 2026</strong> — we gather in <strong>Tulsa, Oklahoma</strong> for Jesus March Tulsa (<strong>Tulsa City Hall</strong>).',
    inviteBody:
      'Come lift the name of Jesus in the streets — worship, prayer, and evangelism with love. All are welcome; bring someone who needs Jesus.',
    replyCta:
      'Planning to come — or exploring options? <strong>Reply to this email</strong> so we can connect (travel, carpooling, questions).',
    upcomingLead: 'Also on the horizon this fall:',
    socialLead: 'Stay in touch between marches:',
    closing: 'We hope to see your face in Tulsa. Until then, grace and peace.',
  },
  {
    subject: 'One more invite — Jesus March Tulsa, Sept 26',
    headerEyebrow: 'Grateful · & marching forward',
    thankYou:
      'We remain thankful for your part in Prayer City — every tent conversation, every whispered prayer, every act of welcome. <strong>Houston World Cup Prayer City</strong> and <strong>Dear Daughter</strong> celebrate you and give God the glory.',
    galleryIntro:
      'Browse our <strong>Prayer City gallery</strong> — moments from serve days, prayer, and fellowship:',
    galleryOutro:
      'We pray these images bless you and stir fresh intercession.',
    inviteLabel: 'Tulsa · September 26',
    inviteLead:
      'Join us for <strong>Jesus March Tulsa</strong> — <strong>Saturday, September 26, 2026</strong> · <strong>Tulsa City Hall</strong>, Tulsa, Oklahoma.',
    inviteBody:
      'We walk to <strong>proclaim Christ</strong>, worship as one body, and reach people with compassion. Come ready to pray, praise, and share the Good News.',
    replyCta:
      'Let us know if you are coming — or if you need help with logistics. <strong>Reply anytime.</strong>',
    upcomingLead: 'Two more marches are planned after Tulsa:',
    socialLead: 'Follow for updates between now and march day:',
    closing: 'With gratitude — we hope to march with you in Tulsa.',
  },
];

function normalizeJesusMarchEmail_(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}

function isJesusMarchEmailBlocked_(email) {
  var e = normalizeJesusMarchEmail_(email);
  if (!e) return false;
  var list = JESUS_MARCH_CONFIG.EMAIL_BLOCKLIST || [];
  for (var i = 0; i < list.length; i++) {
    if (normalizeJesusMarchEmail_(list[i]) === e) return true;
  }
  if (typeof isEmailBlocked_ === 'function' && isEmailBlocked_(email)) return true;
  return false;
}

function validateJesusMarchEmail_(email) {
  if (typeof validateEmailForOutreach_ === 'function') {
    return validateEmailForOutreach_(email);
  }
  var e = normalizeJesusMarchEmail_(email);
  if (!e || e.indexOf('@') < 1) return { ok: false, reason: 'empty' };
  return { ok: true, email: e };
}

function getJesusMarchTrackingSheet_() {
  var ss = SpreadsheetApp.openById(JESUS_MARCH_CONFIG.SPREADSHEET_ID);
  var sh = ss.getSheetByName(JESUS_MARCH_CONFIG.TRACKING_TAB);
  if (!sh) {
    sh = ss.insertSheet(JESUS_MARCH_CONFIG.TRACKING_TAB);
    sh.getRange(1, 1, 1, JESUS_MARCH_CONFIG.COL_LAST_SENT).setValues([
      ['Email', 'First Name', 'Source', 'Sent', 'LastSent'],
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function firstNameFromJesusMarchRow_(row) {
  var fn = String(row[JESUS_MARCH_CONFIG.COL_FIRST_NAME - 1] || '').trim();
  if (!fn) return '';
  fn = fn.split(/\s+/)[0].replace(/[.,;:]+$/g, '');
  if (!fn || fn.indexOf('@') >= 0) return '';
  if (/^(n\/?a|none|unknown|null|undefined|test|firstname|first|friend|dear)$/i.test(fn)) {
    return '';
  }
  if (!/^[A-Za-z][A-Za-z'\-]{0,30}$/.test(fn)) return '';
  if (fn === fn.toUpperCase() || fn === fn.toLowerCase()) {
    return fn.charAt(0).toUpperCase() + fn.slice(1).toLowerCase();
  }
  return fn.charAt(0).toUpperCase() + fn.slice(1);
}

function greetingForJesusMarchRow_(row) {
  var fn = firstNameFromJesusMarchRow_(row);
  return fn ? 'Dear ' + fn + ',' : 'Dear Beloved,';
}

/** Pick next variant and advance rotation (stored in Script Properties). */
function pickJesusMarchVariant_() {
  var variants = JESUS_MARCH_VARIANTS;
  var props = PropertiesService.getScriptProperties();
  var idx = parseInt(props.getProperty(JESUS_MARCH_CONFIG.VARIANT_PROP) || '0', 10);
  if (isNaN(idx) || idx < 0) idx = 0;
  var variant = variants[idx % variants.length];
  props.setProperty(JESUS_MARCH_CONFIG.VARIANT_PROP, String((idx + 1) % variants.length));
  return variant;
}

/** Preview variant for manual send without advancing (optional). */
function peekJesusMarchVariant_() {
  var variants = JESUS_MARCH_VARIANTS;
  var props = PropertiesService.getScriptProperties();
  var idx = parseInt(props.getProperty(JESUS_MARCH_CONFIG.VARIANT_PROP) || '0', 10);
  if (isNaN(idx) || idx < 0) idx = 0;
  return variants[idx % variants.length];
}

function buildJesusMarchSubject_(row, variant) {
  return JESUS_MARCH_CONFIG.SUBJECT || (variant && variant.subject) || '';
}

function buildJesusMarchPlain_(greeting) {
  var c = JESUS_MARCH_CONFIG;
  return (
    greeting +
    '\n\n' +
    'Greetings in the precious name of our Lord Jesus Christ.\n\n' +
    'On behalf of the Houston World Cup Prayer City Movement and Dear Daughter Bible Study Group, we thank you from the bottom of our hearts. Whether you served at a tent, prayed from home, or simply said yes to Jesus’ work — you were part of something eternal, and we are grateful to God for you.\n\n' +
    'We are writing because the march continues. Our next city is Tulsa. We would be honored if you would come — bring a friend, bring your family, and come ready to worship, pray, and share the Good News.\n\n' +
    'Flyer: ' +
    c.FLYER_URL +
    '\n' +
    c.TULSA_URL +
    '\n\n' +
    'JESUS MARCH TULSA\n' +
    'What: Jesus March Tulsa — prayer walk, worship, and prayer\n' +
    'When: Saturday, September 26, 2026\n' +
    'March begins: 12:00 noon\n' +
    'Start: Tulsa City Hall, 175 E. 2nd Street, Tulsa, Oklahoma\n' +
    'Host: Dear Daughter Bible Study Group\n' +
    'Website: ' +
    c.TULSA_URL +
    '\n\n' +
    'If you are coming — or if you need help with travel, carpooling, or lodging — please reply to this email and let us know. We will connect you.\n\n' +
    'THURSDAY PRAYER — 5:00 PM CST\n' +
    'Join us every Thursday at 5:00 PM CST on Zoom:\n' +
    c.ZOOM_URL +
    '\nCome even if you cannot travel to Tulsa — your intercession is part of the march.\n\n' +
    '“If my people, who are called by my name, will humble themselves and pray and seek my face and turn from their wicked ways, then I will hear from heaven.” — 2 Chronicles 7:14\n\n' +
    'Father, bless Tulsa. Fill our streets with worship, our neighborhoods with revival, and every heart with the love of Jesus. Let this city shine with Your light.\n\n' +
    'Father, bless Houston. Fill our streets with worship, our neighborhoods with revival, and every heart with the love of Jesus. Let this city shine with Your light.\n\n' +
    'Father, bless Washington, D.C. Fill our streets with worship, our neighborhoods with revival, and every heart with the love of Jesus. Let this city shine with Your light.\n\n' +
    'Lord Jesus, go before Jesus March. Win souls with love. Take authority over depression, addiction, and violence. Make us a people who carry Your undiluted Word. Amen.\n\n' +
    'MORE JESUS MARCHES\n' +
    'Jesus March DC — October 2026 · Washington, DC — details coming soon\n' +
    'Jesus March Houston — November 2026 · Houston, Texas — details coming soon\n' +
    c.SITE_URL +
    '\n\n' +
    'FOLLOW US\n' +
    'Instagram: @ddbs.global · @ddbs.htx · @_abedamilola\n' +
    'TikTok: @ddbs.global · @ddbs.htx · @_abedamilola\n\n' +
    'May the Lord bless you and keep you. May His face shine upon you and give you peace.\n\n' +
    'We love you, we thank God for you, and we hope to see you in Tulsa.\n\n' +
    'With love in Christ,\n\n' +
    'Damilola\n' +
    'Prayer City HTX\n' +
    'Dear Daughter Bible Study Group\n' +
    c.REPLY_EMAIL +
    '\nZelle: give@jesusmarchhtx.com'
  );
}

function buildJesusMarchHtml_(greeting) {
  var c = JESUS_MARCH_CONFIG;
  var safeGreeting = String(greeting || 'Dear Beloved,')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return (
    '<div style="font-family:system-ui,Segoe UI,Roboto,sans-serif;color:#0f172a;max-width:640px;line-height:1.65;padding:16px;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0 0 28px;border-radius:20px;overflow:hidden;box-shadow:0 12px 36px rgba(251,146,60,0.2);">' +
    '<tr><td style="background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 25%,#fed7aa 50%,#fbcfe8 75%,#bae6fd 100%);padding:28px 20px 26px;text-align:center;border-bottom:3px solid #f59e0b;">' +
    '<div style="font-size:11px;font-weight:900;letter-spacing:0.22em;color:#c2410c;margin-bottom:10px;text-transform:uppercase;">You are invited · Tulsa</div>' +
    '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:26px;font-weight:900;color:#1e293b;line-height:1.15;">Hope for a City<br /><span style="color:#ea580c;">Jesus March Tulsa</span></div>' +
    '<div style="margin-top:10px;font-size:16px;font-weight:800;color:#1e293b;">Saturday, September 26 · 12:00 noon</div>' +
    '<div style="margin-top:8px;font-size:12px;font-weight:700;color:#7c3aed;letter-spacing:0.06em;">In the name of our Lord Jesus Christ</div>' +
    '<p style="margin:14px 0 0;"><a href="' +
    c.TULSA_URL +
    '" style="display:inline-block;padding:8px 16px;border-radius:9999px;background:linear-gradient(90deg,#f59e0b,#ea580c);color:#fff;font-weight:800;font-size:13px;text-decoration:none;">www.jesusmarchhtx.com</a></p>' +
    '</td></tr></table>' +
    '<p style="font-size:17px;font-weight:800;margin:0 0 16px;color:#1e293b;">' +
    safeGreeting +
    '</p>' +
    '<p style="font-size:15px;color:#334155;line-height:1.65;margin:0 0 16px;">Greetings in the <strong>precious name of our Lord Jesus Christ</strong>.</p>' +
    '<p style="font-size:15px;color:#334155;line-height:1.65;margin:0 0 16px;">On behalf of the <strong>Houston World Cup Prayer City Movement</strong> and <strong>Dear Daughter Bible Study Group</strong>, we thank you from the bottom of our hearts. Whether you served at a tent, prayed from home, or simply said yes to Jesus’ work — <strong>you were part of something eternal</strong>, and we are grateful to God for you.</p>' +
    '<p style="font-size:15px;color:#334155;line-height:1.65;margin:0 0 16px;">We are writing because the march continues. Our next city is <strong>Tulsa</strong>. We would be honored if you would come — bring a friend, bring your family, and come ready to worship, pray, and share the Good News.</p>' +
    '<div style="margin:22px 0;padding:0;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;background:#fff7ed;text-align:center;">' +
    '<a href="' +
    c.TULSA_URL +
    '" style="display:block;text-decoration:none;"><img src="' +
    c.FLYER_URL +
    '" alt="Jesus March Tulsa flyer — Saturday, September 26, 2026 at 12PM, Tulsa City Hall" width="540" style="width:540px;max-width:100%;height:auto;display:block;margin:0 auto;" /></a>' +
    '<p style="margin:12px 0 18px;padding:0 16px;font-size:13px;color:#9a3412;font-weight:700;">Tap the flyer to open <a href="' +
    c.TULSA_URL +
    '" style="color:#c2410c;">jesusmarchhtx.com/tulsa</a></p></div>' +
    '<div style="margin:22px 0;padding:18px;border-radius:14px;background:#f8fafc;border:1px solid #e2e8f0;">' +
    '<p style="margin:0 0 8px;font-size:11px;font-weight:900;letter-spacing:0.14em;color:#ea580c;text-transform:uppercase;">Jesus March Tulsa — all the details</p>' +
    '<p style="margin:0 0 14px;font-size:14px;color:#334155;line-height:1.65;">This is the same heart that has fueled Jesus March across our movement: <strong>declaring the Gospel, lifting up the name of Jesus, and winning souls with love</strong>. We walk downtown streets, speak the Word, and take spiritual authority over depression, addiction, and violence — with worship and prayer.</p>' +
    '<div style="margin:0 0 16px;padding:14px 16px;border-radius:12px;background:#fff;border:1px solid #e2e8f0;border-left:4px solid #ea580c;">' +
    '<p style="margin:0;font-size:14px;color:#334155;line-height:1.7;"><strong>What:</strong> Jesus March Tulsa — prayer walk, worship, and prayer<br /><strong>When:</strong> Saturday, September 26, 2026<br /><strong>March begins:</strong> 12:00 noon<br /><strong>Start:</strong> Tulsa City Hall, 175 E. 2nd Street, Tulsa, Oklahoma<br /><strong>Host:</strong> Dear Daughter Bible Study Group<br /><strong>Website:</strong> <a href="' +
    c.TULSA_URL +
    '" style="color:#ea580c;font-weight:700;">www.jesusmarchhtx.com/tulsa</a><br /><strong>Questions / travel:</strong> reply to this email — we would love to hear from you</p></div>' +
    '<p style="margin:0;font-size:14px;color:#334155;line-height:1.65;">If you are coming — or if you need help with travel, carpooling, or lodging — please <strong>reply to this email</strong> and let us know. We will connect you.</p></div>' +
    '<div style="margin:22px 0;padding:18px;border-radius:14px;background:#fff7ed;border:1px solid #fed7aa;">' +
    '<p style="margin:0 0 8px;font-size:11px;font-weight:900;letter-spacing:0.14em;color:#c2410c;text-transform:uppercase;">Thursday prayer — cover Tulsa with us</p>' +
    '<p style="margin:0 0 12px;font-size:14px;color:#334155;line-height:1.65;">Before we put our feet on the streets of Tulsa, we want to put Tulsa on the altar. <strong>Join us every Thursday at 5:00 PM CST</strong> as we humble ourselves, seek His face, and ask the Lord to go before the march.</p>' +
    '<p style="margin:0 0 14px;text-align:center;"><a href="' +
    c.ZOOM_URL +
    '" style="display:inline-block;padding:12px 22px;border-radius:9999px;background:#2563eb;color:#fff;font-weight:800;font-size:14px;text-decoration:none;">Join Thursday prayer on Zoom →</a></p>' +
    '<p style="margin:0 0 12px;font-size:13px;color:#475569;line-height:1.6;word-break:break-word;">Zoom: <a href="' +
    c.ZOOM_URL +
    '" style="color:#c2410c;font-weight:700;">us04web.zoom.us/j/78817813182</a><br />Come even if you cannot travel to Tulsa — your intercession is part of the march.</p>' +
    '<p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#9a3412;letter-spacing:0.04em;text-transform:uppercase;">Let us pray — in these words</p>' +
    '<p style="margin:0 0 12px;font-family:Georgia,\'Times New Roman\',serif;font-size:16px;color:#1e293b;line-height:1.55;font-style:italic;">“If my people, who are called by my name, will humble themselves and pray and seek my face and turn from their wicked ways, then I will hear from heaven.”</p>' +
    '<p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#7c3aed;letter-spacing:0.08em;text-transform:uppercase;">2 Chronicles 7:14</p>' +
    '<p style="margin:14px 0 0;font-size:15px;color:#334155;line-height:1.7;">Father, bless <strong>Tulsa</strong>. Fill our streets with worship, our neighborhoods with revival, and every heart with the love of Jesus. Let this city shine with Your light.<br /><br />Father, bless <strong>Houston</strong>. Fill our streets with worship, our neighborhoods with revival, and every heart with the love of Jesus. Let this city shine with Your light.<br /><br />Father, bless <strong>Washington, D.C.</strong>. Fill our streets with worship, our neighborhoods with revival, and every heart with the love of Jesus. Let this city shine with Your light.<br /><br />Lord Jesus, go before Jesus March. Win souls with love. Take authority over depression, addiction, and violence. Make us a people who carry Your undiluted Word. Amen.</p></div>' +
    '<div style="margin:22px 0;padding:18px;border-radius:14px;background:#f8fafc;border:1px solid #e2e8f0;">' +
    '<p style="margin:0 0 8px;font-size:11px;font-weight:900;letter-spacing:0.14em;color:#ea580c;text-transform:uppercase;">More Jesus Marches coming up</p>' +
    '<p style="margin:0 0 14px;font-size:14px;color:#334155;line-height:1.65;">After Tulsa, we are also planning marches in two more cities this fall. Mark your calendar:</p>' +
    '<div style="margin:0 0 12px;padding:14px 16px;border-radius:12px;background:#fff;border:1px solid #e2e8f0;border-left:4px solid #ea580c;"><p style="margin:0 0 4px;font-size:17px;font-weight:900;color:#1e293b;">Jesus March DC</p><p style="margin:0;font-size:14px;color:#334155;">October 2026 · Washington, DC — details coming soon</p></div>' +
    '<div style="margin:0;padding:14px 16px;border-radius:12px;background:#fff;border:1px solid #e2e8f0;border-left:4px solid #ea580c;"><p style="margin:0 0 4px;font-size:17px;font-weight:900;color:#1e293b;">Jesus March Houston</p><p style="margin:0;font-size:14px;color:#334155;">November 2026 · Houston, Texas — details coming soon</p></div>' +
    '<p style="margin:14px 0 0;text-align:center;"><a href="' +
    c.SITE_URL +
    '" style="display:inline-block;padding:12px 24px;border-radius:9999px;background:#ea580c;color:#fff;font-weight:900;font-size:14px;text-decoration:none;">Visit jesusmarchhtx.com →</a></p></div>' +
    '<div style="margin:22px 0;padding:18px;border-radius:14px;background:#f8fafc;border:1px solid #e2e8f0;">' +
    '<p style="margin:0 0 8px;font-size:11px;font-weight:900;letter-spacing:0.14em;color:#ea580c;text-transform:uppercase;">Follow us</p>' +
    '<p style="margin:0 0 8px;font-size:14px;color:#334155;line-height:1.8;"><strong>Instagram:</strong> <a href="https://www.instagram.com/ddbs.global/" style="color:#ea580c;font-weight:700;">@ddbs.global</a> · <a href="https://www.instagram.com/ddbs.htx/" style="color:#ea580c;font-weight:700;">@ddbs.htx</a> · <a href="https://www.instagram.com/_abedamilola/" style="color:#ea580c;font-weight:700;">@_abedamilola</a></p>' +
    '<p style="margin:0;font-size:14px;color:#334155;line-height:1.8;"><strong>TikTok:</strong> <a href="https://www.tiktok.com/@ddbs.global" style="color:#ea580c;font-weight:700;">@ddbs.global</a> · <a href="https://www.tiktok.com/@ddbs.htx" style="color:#ea580c;font-weight:700;">@ddbs.htx</a> · <a href="https://www.tiktok.com/@_abedamilola" style="color:#ea580c;font-weight:700;">@_abedamilola</a></p></div>' +
    '<p style="font-size:15px;color:#334155;line-height:1.65;margin:0 0 8px;">May the Lord bless you and keep you. May His face shine upon you and give you peace.</p>' +
    '<p style="font-size:15px;color:#334155;line-height:1.65;margin:0 0 24px;">We love you, we thank God for you, and we hope to see you in Tulsa.</p>' +
    '<p style="margin-top:24px;font-size:15px;color:#334155;">With love in Christ,<br /><br /><strong style="color:#1e293b;">Damilola</strong><br />Prayer City HTX<br />Dear Daughter Bible Study Group<br /><a href="mailto:' +
    c.REPLY_EMAIL +
    '" style="color:#737373;">' +
    c.REPLY_EMAIL +
    '</a><br />Zelle: give@jesusmarchhtx.com</p></div>'
  );
}

function buildJesusMarchBodies_(greeting) {
  return {
    plain: buildJesusMarchPlain_(greeting),
    html: buildJesusMarchHtml_(greeting),
  };
}

function sendJesusMarchEmail_(email, subject, bodies) {
  if (isJesusMarchEmailBlocked_(email)) {
    throw new Error('blocked: do not email ' + normalizeJesusMarchEmail_(email));
  }
  if (typeof isInUndeliverableRegistry_ === 'function' && isInUndeliverableRegistry_(email)) {
    throw new Error('undeliverable: previously bounced ' + normalizeJesusMarchEmail_(email));
  }
  GmailApp.sendEmail(email, subject, bodies.plain, {
    htmlBody: bodies.html,
    name: 'Jesus March · Prayer City HTX',
    replyTo: JESUS_MARCH_CONFIG.REPLY_EMAIL,
  });
}

function sleepJesusMarchSend_() {
  if (JESUS_MARCH_CONFIG.SEND_DELAY_MS > 0) {
    Utilities.sleep(JESUS_MARCH_CONFIG.SEND_DELAY_MS);
  }
}

function todayYmdChicagoJesusMarch_() {
  return Utilities.formatDate(new Date(), 'America/Chicago', 'yyyy-MM-dd');
}

function isJesusMarchSendDayChicago_() {
  var day = parseInt(Utilities.formatDate(new Date(), 'America/Chicago', 'u'), 10);
  return day === 1 || day === 4;
}

function alertJesusMarch_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {
    Logger.log(msg);
  }
}

function syncJesusMarchRecipientList() {
  var stats = syncJesusMarchRecipientListCore_();
  var msg =
    'Jesus March recipient list synced.\n\n' +
    'Added this run: ' +
    stats.added +
    ' (PastLeads ' +
    stats.fromPastLeads +
    ', Volunteers ' +
    stats.fromVolunteers +
    ', MailingList ' +
    stats.fromMailingList +
    ')\n' +
    'Total on JesusMarchEmail tab: ' +
    stats.total;
  if (stats.fromMailingList === 0 && stats.mailingListTabMissing) {
    msg +=
      '\n\nNote: MailingList tab not found. Import outreach/mailing-list.csv as tab "MailingList".';
  }
  alertJesusMarch_(msg);
  return stats;
}

function sendJesusMarchOutreachCore_(opts) {
  opts = opts || {};
  var silent = opts.silent === true;
  var advanceVariant = opts.advanceVariant !== false;
  var variant = advanceVariant ? pickJesusMarchVariant_() : peekJesusMarchVariant_();

  syncJesusMarchRecipientListCore_();

  var sh = getJesusMarchTrackingSheet_();
  var data = sh.getDataRange().getValues();
  var todayYmd = todayYmdChicagoJesusMarch_();
  var sent = 0;
  var skippedSent = 0;
  var skippedBad = 0;
  var skippedUndeliverable = 0;
  var failedTemp = 0;
  var max = JESUS_MARCH_CONFIG.MAX_SEND_PER_RUN;

  var remaining = -1;
  try {
    remaining = MailApp.getRemainingDailyQuota();
    if (remaining >= 0) max = Math.min(max, remaining);
  } catch (q) {}

  if (remaining === 0) {
    var zeroMsg = 'Gmail daily send quota is 0. Jesus March send paused until next run.';
    Logger.log('[sendJesusMarchOutreach] ' + zeroMsg);
    if (!silent) alertJesusMarch_(zeroMsg);
    return { sent: 0, quotaZero: true, variantSubject: variant.subject };
  }

  for (var r = 1; r < data.length && sent < max; r++) {
    var row = data[r];
    var status = String(row[JESUS_MARCH_CONFIG.COL_SENT - 1] || '').trim();
    if (/^sent$/i.test(status)) {
      skippedSent++;
      continue;
    }
    if (/^skip/i.test(status)) {
      skippedSent++;
      continue;
    }

    var v = validateJesusMarchEmail_(row[JESUS_MARCH_CONFIG.COL_EMAIL - 1]);
    if (!v.ok) {
      sh.getRange(r + 1, JESUS_MARCH_CONFIG.COL_SENT).setValue('Skip — bad address');
      skippedBad++;
      continue;
    }
    var email = v.email;

    if (isJesusMarchEmailBlocked_(email)) {
      sh.getRange(r + 1, JESUS_MARCH_CONFIG.COL_SENT).setValue('Skip — do not email');
      skippedSent++;
      continue;
    }

    var greeting = greetingForJesusMarchRow_(row);
    try {
      sendJesusMarchEmail_(
        email,
        buildJesusMarchSubject_(row, variant),
        buildJesusMarchBodies_(greeting)
      );
      sh.getRange(r + 1, JESUS_MARCH_CONFIG.COL_SENT).setValue('Sent');
      sh.getRange(r + 1, JESUS_MARCH_CONFIG.COL_LAST_SENT).setValue(todayYmd);
      sent++;
      sleepJesusMarchSend_();
    } catch (e) {
      var kind = typeof classifySendError_ === 'function' ? classifySendError_(e) : 'temporary';
      Logger.log('Jesus March send failed row ' + (r + 1) + ' ' + email + ' [' + kind + ']: ' + e);
      if (kind === 'permanent') {
        sh.getRange(r + 1, JESUS_MARCH_CONFIG.COL_SENT).setValue('Skip — undeliverable');
        skippedUndeliverable++;
      } else {
        failedTemp++;
        break;
      }
    }
  }

  var stats = {
    sent: sent,
    skippedSent: skippedSent,
    skippedBad: skippedBad,
    skippedUndeliverable: skippedUndeliverable,
    failedTemp: failedTemp,
    variantSubject: variant.subject,
  };
  Logger.log('[sendJesusMarchOutreach] ' + JSON.stringify(stats));

  if (!silent) {
    alertJesusMarch_(
      'Jesus March email batch complete.\n\nSubject variant: ' +
        variant.subject +
        '\n\nSent: ' +
        sent +
        '\nAlready sent / skipped: ' +
        skippedSent +
        '\nBad address: ' +
        skippedBad +
        '\nUndeliverable: ' +
        skippedUndeliverable +
        '\nStopped (Gmail limit): ' +
        failedTemp +
        (remaining >= 0 ? '\n\nGmail quota remaining: ' + remaining : '')
    );
  }
  return stats;
}

function findMailingListColumns_(headerRow) {
  var emailIdx = -1;
  var firstIdx = -1;
  for (var i = 0; i < headerRow.length; i++) {
    var h = String(headerRow[i] || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');
    if (h === 'email' || h === 'email_address' || h === 'e-mail') emailIdx = i;
    if (h === 'first_name' || h === 'firstname' || h === 'first') firstIdx = i;
  }
  if (emailIdx < 0) emailIdx = 2;
  if (firstIdx < 0) firstIdx = 0;
  return { emailIdx: emailIdx, firstIdx: firstIdx };
}

function appendJesusMarchRowsFromMailingList_(ss, existing, rows) {
  var ml = ss.getSheetByName(JESUS_MARCH_CONFIG.MAILING_LIST_TAB);
  if (!ml) {
    return { added: 0, tabMissing: true };
  }
  var mlData = ml.getDataRange().getValues();
  if (mlData.length < 2) {
    return { added: 0, tabMissing: false };
  }
  var cols = findMailingListColumns_(mlData[0]);
  var added = 0;
  for (var m = 1; m < mlData.length; m++) {
    var mv = validateJesusMarchEmail_(mlData[m][cols.emailIdx]);
    if (!mv.ok || existing[mv.email]) continue;
    var mFn = String(mlData[m][cols.firstIdx] || '').trim();
    rows.push([mv.email, mFn.split(/\s+/)[0] || '', 'MailingList', '', '']);
    existing[mv.email] = true;
    added++;
  }
  return { added: added, tabMissing: false };
}

function syncJesusMarchRecipientListCore_() {
  var sh = getJesusMarchTrackingSheet_();
  var existing = {};
  var data = sh.getDataRange().getValues();
  for (var r = 1; r < data.length; r++) {
    var e = normalizeJesusMarchEmail_(data[r][JESUS_MARCH_CONFIG.COL_EMAIL - 1]);
    if (e) existing[e] = true;
  }

  var ss = SpreadsheetApp.openById(JESUS_MARCH_CONFIG.SPREADSHEET_ID);
  var rows = [];
  var fromPastLeads = 0;
  var fromVolunteers = 0;
  var fromMailingList = 0;
  var mailingListTabMissing = false;

  var past = ss.getSheetByName(JESUS_MARCH_CONFIG.PAST_LEADS_TAB);
  if (past) {
    var pastData = past.getDataRange().getValues();
    for (var p = 1; p < pastData.length; p++) {
      var pv = validateJesusMarchEmail_(pastData[p][0]);
      if (!pv.ok || existing[pv.email]) continue;
      var pStatus = String(pastData[p][4] || '').trim();
      if (/^skip\s*[—\-]\s*(undeliverable|bad address|do not email)/i.test(pStatus)) continue;
      var pFn = String(pastData[p][1] || '').trim();
      rows.push([pv.email, pFn.split(/\s+/)[0] || '', 'PastLeads', '', '']);
      existing[pv.email] = true;
      fromPastLeads++;
    }
  }

  var vol = ss.getSheets()[0];
  var volData = vol.getDataRange().getValues();
  var emailCol = JESUS_MARCH_CONFIG.VOLUNTEER_EMAIL_COLUMN - 1;
  var nameCol = JESUS_MARCH_CONFIG.VOLUNTEER_NAME_COLUMN - 1;
  for (var v = 1; v < volData.length; v++) {
    var vv = validateJesusMarchEmail_(volData[v][emailCol]);
    if (!vv.ok || existing[vv.email]) continue;
    var vName = String(volData[v][nameCol] || '').trim();
    rows.push([vv.email, vName.split(/\s+/)[0] || '', 'Volunteer', '', '']);
    existing[vv.email] = true;
    fromVolunteers++;
  }

  var mlStats = appendJesusMarchRowsFromMailingList_(ss, existing, rows);
  fromMailingList = mlStats.added;
  mailingListTabMissing = mlStats.tabMissing;

  if (rows.length) {
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, 5).setValues(rows);
  }

  return {
    added: rows.length,
    fromPastLeads: fromPastLeads,
    fromVolunteers: fromVolunteers,
    fromMailingList: fromMailingList,
    mailingListTabMissing: mailingListTabMissing,
    total: Math.max(0, sh.getLastRow() - 1),
  };
}

/**
 * Upsert a Jesus March website form signup into MailingList + JesusMarchEmail.
 * Call from webhook / FormSubmit so new signups join the list automatically.
 */
function upsertJesusMarchFormSignup(data) {
  data = data || {};
  var email = normalizeJesusMarchEmail_(
    data.email || data.Email || data.EMAIL || data.emailAddress || ''
  );
  var v = validateJesusMarchEmail_(email);
  if (!v.ok) return { ok: false, error: v.reason || 'invalid_email', email: email };

  var first = String(
    data.firstName || data.first_name || data.FirstName || data.first || data['First Name'] || ''
  ).trim();
  var last = String(
    data.lastName || data.last_name || data.LastName || data.last || data['Last Name'] || ''
  ).trim();
  if (!first && data.name && !/jesus march/i.test(String(data.name))) {
    var parts = String(data.name).trim().split(/\s+/);
    first = parts[0] || '';
    last = parts.slice(1).join(' ');
  }
  var phone = String(data.phone || data.Phone || '').trim();
  var city = String(data.city || data.City || '').trim();
  var how = String(data.how || data.How || '').trim();
  var source = String(data.formName || data.name || data.source || 'Jesus March form').trim();

  var ss = SpreadsheetApp.openById(JESUS_MARCH_CONFIG.SPREADSHEET_ID);
  var track = getJesusMarchTrackingSheet_();
  var trackData = track.getDataRange().getValues();
  var alreadyTracked = false;
  for (var r = 1; r < trackData.length; r++) {
    if (normalizeJesusMarchEmail_(trackData[r][0]) === v.email) {
      alreadyTracked = true;
      if (first) track.getRange(r + 1, 2).setValue(first.split(/\s+/)[0] || first);
      break;
    }
  }
  if (!alreadyTracked) {
    track.appendRow([v.email, first.split(/\s+/)[0] || first || '', source, '', '']);
  }

  var ml = ss.getSheetByName(JESUS_MARCH_CONFIG.MAILING_LIST_TAB);
  var mlResult = { tabMissing: !ml };
  if (ml) {
    var mlData = ml.getDataRange().getValues();
    var cols = findMailingListColumns_(mlData[0] || []);
    var found = false;
    for (var m = 1; m < mlData.length; m++) {
      if (normalizeJesusMarchEmail_(mlData[m][cols.emailIdx]) === v.email) {
        found = true;
        if (first) ml.getRange(m + 1, cols.firstIdx + 1).setValue(first);
        break;
      }
    }
    if (!found) {
      var header = (mlData[0] || []).map(function (h) {
        return String(h || '').toLowerCase().trim();
      });
      var row = header.map(function () {
        return '';
      });
      while (row.length < Math.max(cols.emailIdx, cols.firstIdx) + 1) row.push('');
      row[cols.firstIdx] = first;
      if (header.indexOf('last') >= 0 || header.indexOf('last_name') >= 0 || header.indexOf('last name') >= 0) {
        var lastCol = header.indexOf('last_name');
        if (lastCol < 0) lastCol = header.indexOf('last name');
        if (lastCol < 0) lastCol = header.indexOf('last');
        if (lastCol >= 0) row[lastCol] = last;
      }
      row[cols.emailIdx] = v.email;
      var phoneCol = header.indexOf('phone');
      if (phoneCol >= 0) row[phoneCol] = phone;
      var sourceCol = header.indexOf('source');
      if (sourceCol >= 0) row[sourceCol] = source;
      var notesCol = header.indexOf('notes');
      if (notesCol >= 0) row[notesCol] = [how, city].filter(Boolean).join(' | ');
      ml.appendRow(row);
      mlResult = { added: true };
    } else {
      mlResult = { already: true };
    }
  }

  return {
    ok: true,
    email: v.email,
    first: first,
    tracked: alreadyTracked ? 'updated' : 'added',
    mailingList: mlResult,
    source: source,
  };
}

/** Queue a one-shot send (for remote/web-app kickoff). Runs in ~30s. */
function queueJesusMarchSendNow() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendJesusMarchOutreach') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('sendJesusMarchOutreach')
    .timeBased()
    .after(30 * 1000)
    .create();
  Logger.log('[queueJesusMarchSendNow] Send queued in ~30 seconds.');
  return { ok: true, queued: true, runsInSeconds: 30 };
}

/** Menu / one-shot trigger: send Jesus March email now. */
function sendJesusMarchOutreach() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendJesusMarchOutreach') {
      try {
        ScriptApp.deleteTrigger(t);
      } catch (e) {}
    }
  });
  return sendJesusMarchOutreachCore_({ silent: true, advanceVariant: false });
}

/** Scheduled entry point — Mon & Thu ~7am Chicago only. */
function sendJesusMarchOutreachScheduled() {
  if (!isJesusMarchSendDayChicago_()) {
    Logger.log('[sendJesusMarchOutreachScheduled] Skipped — not Monday or Thursday (Chicago).');
    return;
  }
  sendJesusMarchOutreachCore_({ silent: true, advanceVariant: true });
}

/** @deprecated — alias for old daily trigger; remove if present. */
function sendJesusMarchOutreachDaily() {
  sendJesusMarchOutreachScheduled();
}

function removeJesusMarchScheduleTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (
      fn === JESUS_MARCH_SCHEDULED_FN ||
      fn === 'sendJesusMarchOutreachDaily'
    ) {
      ScriptApp.deleteTrigger(t);
    }
  });
}

function installJesusMarchScheduleTriggers_() {
  removeJesusMarchScheduleTriggers_();
  var hour = JESUS_MARCH_CONFIG.TRIGGER_HOUR;
  ScriptApp.newTrigger(JESUS_MARCH_SCHEDULED_FN)
    .timeBased()
    .everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(hour)
    .create();
  ScriptApp.newTrigger(JESUS_MARCH_SCHEDULED_FN)
    .timeBased()
    .everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.THURSDAY)
    .atHour(hour)
    .create();
}

/** Menu: Mon & Thu ~7am Chicago, rotating copy each run. */
function installJesusMarchScheduleTriggers() {
  installJesusMarchScheduleTriggers_();
  alertJesusMarch_(
    'Jesus March send is ON.\n\n' +
      JESUS_MARCH_SCHEDULED_FN +
      ' runs Mondays & Thursdays around ' +
      JESUS_MARCH_CONFIG.TRIGGER_HOUR +
      ':00 (America/Chicago).\n' +
      'Email wording rotates automatically (' +
      JESUS_MARCH_VARIANTS.length +
      ' variants).\n\n' +
      'If you had the old daily trigger on, it was replaced.'
  );
}

function removeJesusMarchScheduleTriggers() {
  removeJesusMarchScheduleTriggers_();
  alertJesusMarch_('Jesus March scheduled send is OFF.');
}

/** @deprecated — use installJesusMarchScheduleTriggers */
function installJesusMarchDailyTrigger() {
  installJesusMarchScheduleTriggers();
}

/** @deprecated — use removeJesusMarchScheduleTriggers */
function removeJesusMarchDailyTrigger() {
  removeJesusMarchScheduleTriggers();
}
