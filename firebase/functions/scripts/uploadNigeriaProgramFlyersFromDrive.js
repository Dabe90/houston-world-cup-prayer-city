'use strict';

/**
 * Sync DDBS Nigeria program flyers (Nov/Dec) from Google Drive or a local folder
 * into images/ddbs-nigeria/programs/ and regenerate js/ddbs-nigeria-flyer-manifest.js
 *
 * Drive folders (share as Viewer with firebase-adminsdk-fbsvc@bible-study-dashboard-99f2d.iam.gserviceaccount.com):
 *   November: 1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-
 *   December 2026: 1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05
 *   All 2027 months: 1dE4P5FLVzAd9noFclZPsd7yJ9hw3E89C
 *
 * Usage (from firebase/functions):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="..\..\bible-study-dashboard-99f2d-firebase-adminsdk-fbsvc-acf38364bd.json"
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --folder=november --commit
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --folder=december --commit
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --folder=2027 --month=1 --year=2027 --commit
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --local="C:\path\to\December 2026" --month=12 --commit
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { GoogleAuth } = require('google-auth-library');
let RUN_YEAR = 2026;

const JANUARY_2027_TEMPLATES = [
  { month: 1, day: 4, endDay: 9, title: 'Fasting and Prayer', dateKeySuffix: '-01-04' },
  { month: 1, day: 4, endDay: 30, title: 'Bring Forth', dateKeySuffix: '-01-04' },
  { month: 1, day: 27, endDay: 31, title: '10th Year Anniversary: Bring Forth', dateKeySuffix: '-01-27' },
  { month: 1, day: 30, title: 'Jesus March Nigeria', dateKeySuffix: '-01-30' },
];

const EVENTS_TEMPLATES = [
  { month: 1, day: 5, endDay: 10, title: 'Fasting and Prayer', dateKeySuffix: '-01-05' },
  { month: 1, day: 5, endDay: 31, title: 'Jesus March Pre-Prayer', dateKeySuffix: '-01-05' },
  { month: 1, day: 29, title: '9th Year Anniversary: Bring Forth', dateKeySuffix: '-01-29' },
  { month: 1, day: 31, title: 'Jesus March Nigeria', dateKeySuffix: '-01-31' },
  { month: 1, day: 7, title: 'Harvest of Thanks', dateKeySuffix: '-01-07', kind: 'midweek' },
  { month: 11, day: 9, title: 'Workers Prayer and Fasting', dateKeySuffix: '-11-09' },
  { month: 11, day: 27, title: 'Holy Ghost Special Service: The Ever-Present Help', dateKeySuffix: '-11-27' },
  { month: 11, day: 28, title: 'Special Monthly Bible Study: How to avoid a Bed of thorns', dateKeySuffix: '-11-28' },
  { month: 11, day: 4, title: 'Raptured in His Word 1', dateKeySuffix: '-11-04' },
  { month: 11, day: 11, title: 'Movie Night', dateKeySuffix: '-11-11' },
  { month: 11, day: 18, title: 'Moderators: How to tell your Christian Parents about your relationship', dateKeySuffix: '-11-18' },
  { month: 11, day: 25, title: 'Raptured in His Word 2', dateKeySuffix: '-11-25' },
  { month: 12, day: 7, endDay: 11, title: 'Dear Daughter Leadership Conference', dateKeySuffix: '-12-07' },
  { month: 12, day: 11, title: 'Christmas Carol: Jesus, our Joy!', dateKeySuffix: '-12-11' },
  { month: 12, day: 25, title: 'Holy Ghost Special Service: Open Doors', dateKeySuffix: '-12-25' },
  { month: 12, day: 26, title: 'Special Monthly Bible Study: Ask Dad', dateKeySuffix: '-12-26' },
  { month: 12, day: 2, title: 'Heroes of Faith: Reverend Uma Ukpai', dateKeySuffix: '-12-02' },
  { month: 12, day: 9, title: 'Faith-Possible', dateKeySuffix: '-12-09' },
  { month: 12, day: 16, title: "Moderators: What to do when your parents don't accept him/her", dateKeySuffix: '-12-16' },
];

const PROMO_FLYER_NAME =
  /happy-new-month|happy-new-week|coming-up-next-week|-\d+-days-to-go|coming-soon|2-months-to-go|this-month|gallery-alternate|january-celebration-to-bring-forth/i;

const MONTH_INDEX = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function parseFlyerDateFromName(name, fallbackYear) {
  const n = String(name).toLowerCase();
  const m = n.match(/(\d{1,2})[-_\s](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[-_\s](\d{4})/);
  if (m) {
    const month = MONTH_INDEX[m[2]];
    if (month) return `${m[3]}-${pad2(month)}-${pad2(parseInt(m[1], 10))}`;
  }
  const m2 = n.match(/(\d{4})[-_](\d{2})[-_](\d{2})/);
  if (m2) return `${m2[1]}-${m2[2]}-${m2[3]}`;
  if (fallbackYear && /december[-_\s]2026/.test(n)) return `${fallbackYear}-12-01`;
  return null;
}

function isPromoFlyerName(name) {
  const n = String(name).toLowerCase();
  if (PROMO_FLYER_NAME.test(n) && !/main-flyer|main_flyer/i.test(n)) return true;
  if (/programme-calendar|program-calendar/i.test(n)) return true;
  return false;
}

function eventsForRunYear(year) {
  const y = year || 2026;
  let templates = EVENTS_TEMPLATES;
  if (y === 2027) {
    templates = EVENTS_TEMPLATES.filter((t) => t.month !== 1).concat(JANUARY_2027_TEMPLATES);
  }
  return templates.map((t) => ({
    year: y,
    month: t.month,
    day: t.day,
    endDay: t.endDay,
    title:
      y === 2027 && /9th Year/.test(t.title)
        ? t.title.replace('9th Year', '10th Year')
        : t.title,
    dateKey: y + t.dateKeySuffix,
    kind: t.kind,
  }));
}

const ROOT = path.join(__dirname, '..', '..', '..');
const IMG_ROOT = path.join(ROOT, 'images', 'ddbs-nigeria', 'programs');
const MANIFEST_PATH = path.join(ROOT, 'js', 'ddbs-nigeria-flyer-manifest.js');
const PROGRAMS_PATH = path.join(ROOT, 'js', 'ddbs-nigeria-programs.js');
let cachedSitePrograms = null;

function getSitePrograms() {
  if (cachedSitePrograms) return cachedSitePrograms;
  if (!fs.existsSync(PROGRAMS_PATH)) return null;
  const sandbox = { global: {}, window: {} };
  sandbox.global = sandbox.window;
  try {
    vm.runInNewContext(fs.readFileSync(PROGRAMS_PATH, 'utf8'), sandbox, {
      filename: 'ddbs-nigeria-programs.js',
    });
  } catch (e) {
    console.warn('Could not load site calendar:', e.message);
    return null;
  }
  cachedSitePrograms = sandbox.global.DDBSNigeriaPrograms || sandbox.window.DDBSNigeriaPrograms;
  return cachedSitePrograms;
}
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];
const FOLDER_MIME = 'application/vnd.google-apps.folder';

const DRIVE_FOLDERS = {
  november: '1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-',
  december: '1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05',
  '2027': '1dE4P5FLVzAd9noFclZPsd7yJ9hw3E89C',
  all2027: '1dE4P5FLVzAd9noFclZPsd7yJ9hw3E89C',
};

const MONTH_SHORT = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseArgs(argv) {
  const out = { commit: false };
  for (const arg of argv.slice(2)) {
    const m = arg.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
    else if (arg.startsWith('--')) out[arg.slice(2)] = true;
  }
  return out;
}

function slug(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeText(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function scoreMatch(fileName, title, event) {
  if (isPromoFlyerName(fileName)) return 0;
  const f = normalizeText(fileName);
  const t = normalizeText(title);
  if (!f || !t) return 0;
  const words = t.split(/\s+/).filter((w) => w.length > 2);
  let hit = 0;
  words.forEach((w) => {
    if (f.indexOf(w) >= 0) hit++;
  });
  let score = hit / Math.max(words.length, 1);
  const parsed = parseFlyerDateFromName(fileName, event && event.year);
  if (parsed && event && event.dateKey === parsed) score += 0.55;
  if (t === 'bring forth' && /teaching[_\s-]*series/i.test(f)) score += 0.55;
  if (t === 'bring forth' && /main[_\s-]*flyer/i.test(f) && !/teaching[_\s-]*series/i.test(f)) score -= 0.4;
  if (/anniversary/i.test(t) && /main[_\s-]*flyer/i.test(f) && !/teaching[_\s-]*series/i.test(f)) score += 0.25;
  return score;
}

async function listDriveChildren(auth, folderId) {
  const client = await auth.getClient();
  const q = `'${folderId}' in parents and trashed=false`;
  let pageToken = '';
  const items = [];
  do {
    const url =
      `${DRIVE_API}/files?q=${encodeURIComponent(q)}` +
      '&fields=nextPageToken,files(id,name,mimeType)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      (pageToken ? `&pageToken=${pageToken}` : '');
    const res = await client.request({ url });
    items.push(...(res.data.files || []));
    pageToken = res.data.nextPageToken || '';
  } while (pageToken);
  return items;
}

async function listDriveFiles(auth, folderId, depth) {
  depth = depth || 0;
  if (depth > 8) return [];
  const items = await listDriveChildren(auth, folderId);
  const files = [];
  for (const f of items) {
    if (f.mimeType === FOLDER_MIME) {
      files.push(...(await listDriveFiles(auth, f.id, depth + 1)));
      continue;
    }
    if (/^image\//.test(f.mimeType) || /\.(png|jpe?g|webp|gif)$/i.test(f.name)) {
      files.push(f);
    }
  }
  return files;
}

function eventsForMonth(month) {
  const P = getSitePrograms();
  if (P && Array.isArray(P.EVENTS)) {
    return P.EVENTS.filter((e) => e.month === month && e.year === RUN_YEAR).map((e) => ({
      year: e.year,
      month: e.month,
      day: e.day,
      endDay: e.endDay,
      title: e.title,
      dateKey: e.dateKey,
      kind: e.kind,
    }));
  }
  return eventsForRunYear(RUN_YEAR).filter((e) => e.month === month);
}

function monthFolderPattern(month) {
  const mm = String(month).padStart(2, '0');
  const name = MONTH_SHORT[month] || '';
  return new RegExp('(^|/)' + mm + '[_\\-]?' + name + '|' + name + '\\s*' + RUN_YEAR, 'i');
}

/** Name of the 2027 flyer folder on Drive (sits beside the 2026 folders). Found by name, so a new folder is picked up automatically. */
const FLYER_FOLDER_NAMES = { '2027': /ddbs\s*2027\s*flyers?/i, all2027: /ddbs\s*2027\s*flyers?/i };

async function findFolderByName(auth, pattern) {
  const client = await auth.getClient();
  const q = "mimeType='" + FOLDER_MIME + "' and name contains '2027' and trashed=false";
  const url =
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}` +
    '&fields=files(id,name,modifiedTime)&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true&corpora=allDrives&orderBy=modifiedTime desc';
  const res = await client.request({ url });
  const hit = (res.data.files || []).find((f) => pattern.test(f.name));
  return hit || null;
}

async function resolveDriveRoot(auth, args) {
  const key = String(args.folder || '');
  let rootId = args['folder-id'] ? String(args['folder-id']) : DRIVE_FOLDERS[key];
  if (!rootId) return null;
  if (key !== '2027' && key !== 'all2027') return rootId;
  if (!args['folder-id'] && FLYER_FOLDER_NAMES[key]) {
    try {
      const named = await findFolderByName(auth, FLYER_FOLDER_NAMES[key]);
      if (named) {
        console.log('Using Drive folder "' + named.name + '" (' + named.id + ')');
        rootId = named.id;
      } else {
        console.log('No folder named "ddbs 2027 flyer" shared with the service account yet; using the saved 2027 folder.');
      }
    } catch (e) {
      console.warn('Folder lookup by name failed, using the saved 2027 folder:', e.message || e);
    }
  }
  const month = parseInt(args.month, 10);
  if (!month) return rootId;
  const children = await listDriveChildren(auth, rootId);
  const hit = children.find(
    (c) => c.mimeType === FOLDER_MIME && monthFolderPattern(month).test(c.name)
  );
  return hit ? hit.id : rootId;
}

function preferSiteFlyerFiles(files) {
  const list = files.slice();
  const instagram = list.filter((f) => {
    const name = typeof f === 'string' ? path.basename(f) : f.name;
    return /instagram/i.test(name) && /main_flyer|main-flyer|main flyer/i.test(name);
  });
  if (instagram.length) return instagram;
  const ig = list.filter((f) => {
    const name = typeof f === 'string' ? path.basename(f) : f.name;
    return /instagram/i.test(name);
  });
  if (ig.length) return ig;
  return list;
}

function readExistingManifest() {
  const out = {
    driveFolders: {
      november2026: DRIVE_FOLDERS.november,
      december2026: DRIVE_FOLDERS.december,
      all2027: DRIVE_FOLDERS.all2027,
    },
    byDateKey: {},
    byDateTitleKey: {},
    byTitlePattern: [],
  };
  if (!fs.existsSync(MANIFEST_PATH)) return out;
  const text = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const dk = text.match(/byDateKey:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*byDateTitleKey/);
  const dt = text.match(/byDateTitleKey:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*byTitlePattern/);
  if (dt) {
    const reDt = /'([^']+)':\s*BASE\s*\+\s*'([^']+)'/g;
    let m2;
    while ((m2 = reDt.exec(dt[1]))) {
      out.byDateTitleKey[m2[1]] = 'images/ddbs-nigeria/programs/' + m2[2];
    }
  }
  if (dk) {
    const re = /'(\d{4}-\d{2}-\d{2})':\s*BASE\s*\+\s*'([^']+)'/g;
    let m;
    while ((m = re.exec(dk[1]))) {
      out.byDateKey[m[1]] = 'images/ddbs-nigeria/programs/' + m[2];
    }
  }
  return out;
}

function writeManifest(manifest) {
  const dateLines = Object.keys(manifest.byDateKey)
    .sort()
    .map((k) => "      '" + k + "': " + pathToJs(manifest.byDateKey[k]))
    .join(',\n');
  const body =
    '/**\n * Program flyer images (synced from Google Drive — see uploadNigeriaProgramFlyersFromDrive.js).\n' +
    ' * November 2026: folder 1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-\n' +
    ' * December 2026: folder 1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05\n' +
    ' */\n(function (global) {\n' +
    "  var BASE = 'images/ddbs-nigeria/programs/';\n" +
    '  global.DDBS_NIGERIA_FLYER_MANIFEST = {\n' +
    '    driveFolders: ' +
    JSON.stringify(manifest.driveFolders, null, 6).replace(/\n/g, '\n    ') +
    ',\n' +
    '    byDateKey: {\n' +
    dateLines +
    '\n    },\n' +
    '    byDateTitleKey: {\n' +
    Object.keys(manifest.byDateTitleKey || {})
      .sort()
      .map((k) => "      '" + k + "': " + pathToJs(manifest.byDateTitleKey[k]))
      .join(',\n') +
    '\n    },\n' +
    '    byTitlePattern: ' +
    JSON.stringify(manifest.byTitlePattern || [], null, 2) +
    ',\n' +
    '  };\n})(typeof window !== \'undefined\' ? window : this);\n';
  fs.writeFileSync(MANIFEST_PATH, body, 'utf8');
  console.log('Wrote', MANIFEST_PATH);
}

function pathToJs(webPath) {
  const prefix = 'images/ddbs-nigeria/programs/';
  if (webPath.indexOf(prefix) === 0) {
    return "BASE + '" + webPath.slice(prefix.length) + "'";
  }
  return "'" + webPath + "'";
}

function fileBaseName(f) {
  if (typeof f === 'string') return path.basename(f);
  return f.name || '';
}

function assignFilesToEvents(files, month, outDir, commit) {
  const events = eventsForMonth(month);
  const manifest = readExistingManifest();
  const used = new Set();
  const monthTag = `${RUN_YEAR}-${String(month).padStart(2, '0')}`;
  events.forEach((ev) => {
    let best = null;
    let bestScore = 0.35;
    files.forEach((f) => {
      const name = fileBaseName(f);
      const sc = scoreMatch(name, ev.title, ev);
      if (sc > bestScore) {
        bestScore = sc;
        best = f;
      }
    });
    if (!best || bestScore < 0.38) return;
    const srcPath = typeof best === 'string' ? best : null;
    const srcName = fileBaseName(best);
  const ext = path.extname(srcName) || '.png';
    const rel = `${monthTag}/${slug(srcName)}${ext}`;
    const dest = path.join(outDir, path.basename(rel));
    const alreadyInMonthDir =
      srcPath &&
      path.resolve(path.dirname(srcPath)) === path.resolve(outDir);
    if (alreadyInMonthDir) {
      const webPath = `images/ddbs-nigeria/programs/${monthTag}/${srcName}`;
      if (manifest.byDateKey[ev.dateKey] && manifest.byDateKey[ev.dateKey] !== webPath) {
        const k = ev.dateKey + '\u241e' + ev.title;
        manifest.byDateTitleKey = manifest.byDateTitleKey || {};
        manifest.byDateTitleKey[k] = webPath;
        if (commit) console.log('Mapped', ev.title, '(by title) →', monthTag + '/' + srcName);
        else console.log('DRY', ev.title, '(by title) ←', srcName);
      } else {
        manifest.byDateKey[ev.dateKey] = webPath;
        if (commit) console.log('Mapped', ev.title, '→', monthTag + '/' + srcName);
        else console.log('DRY', ev.title, '←', srcName, '→', monthTag + '/' + srcName);
      }
      used.add(srcName);
      return;
    }
    const webCopy = `images/ddbs-nigeria/programs/${rel}`;
    if (manifest.byDateKey[ev.dateKey] && manifest.byDateKey[ev.dateKey] !== webCopy) {
      const k = ev.dateKey + '\u241e' + ev.title;
      manifest.byDateTitleKey = manifest.byDateTitleKey || {};
      manifest.byDateTitleKey[k] = webCopy;
    } else {
      manifest.byDateKey[ev.dateKey] = webCopy;
    }
    if (commit) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (srcPath) {
        if (path.resolve(srcPath) !== path.resolve(dest)) {
          fs.copyFileSync(srcPath, dest);
        }
      }
      console.log('Mapped', ev.title, '→', rel);
    } else {
      console.log('DRY', ev.title, '←', srcName, '→', rel);
    }
    used.add(srcName);
  });
  const byDate = {};
  Object.keys(manifest.byDateKey).forEach((k) => {
    byDate[k] = manifest.byDateKey[k];
  });
  manifest.byDateKey = byDate;
  manifest.byDateTitleKey = manifest.byDateTitleKey || {};
  return manifest;
}

async function downloadDriveFile(auth, file, dest) {
  const client = await auth.getClient();
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const url = `${DRIVE_API}/files/${file.id}?alt=media`;
  const res = await client.request({ url, responseType: 'arraybuffer' });
  fs.writeFileSync(dest, Buffer.from(res.data));
}

async function main() {
  const args = parseArgs(process.argv);
  RUN_YEAR = args.year != null ? parseInt(args.year, 10) : 2026;
  const month =
    args.month != null
      ? parseInt(args.month, 10)
      : args.folder === 'december'
        ? 12
        : args.folder === 'november'
          ? 11
          : 0;
  if (!month) {
    console.error('Use --folder=november|december|2027 with --month=1-12, or --local=... --month=');
    process.exit(1);
  }

  let files = [];
  if (args.local) {
    const dir = String(args.local);
    if (!fs.existsSync(dir)) {
      console.error('Local folder not found:', dir);
      process.exit(1);
    }
    files = fs
      .readdirSync(dir)
      .filter((n) => /\.(png|jpe?g|webp|gif)$/i.test(n))
      .map((n) => path.join(dir, n));
  } else {
    const folderKey = String(args.folder || '');
    if (!DRIVE_FOLDERS[folderKey]) {
      console.error('Use --folder=november, december, or 2027');
      process.exit(1);
    }
    const auth = new GoogleAuth({ scopes: SCOPES });
    const folderId = await resolveDriveRoot(auth, args);
    const driveFiles = await listDriveFiles(auth, folderId);
    if (!driveFiles.length) {
      const top = await listDriveChildren(auth, folderId);
      console.error(
        'No images in Drive folder (top-level items: ' +
          top.length +
          '). Share the folder (Viewer) with firebase-adminsdk-fbsvc@bible-study-dashboard-99f2d.iam.gserviceaccount.com or use --local.'
      );
      if (top.length) {
        top.slice(0, 12).forEach((f) => console.error(' -', f.name, '|', f.mimeType));
      }
      process.exit(2);
    }
    files = preferSiteFlyerFiles(driveFiles);
    if (args.commit) {
      for (const f of driveFiles) {
        const dest = path.join(
          IMG_ROOT,
          `${RUN_YEAR}-${String(month).padStart(2, '0')}`,
          slug(path.basename(f.name)) + path.extname(f.name)
        );
        await downloadDriveFile(auth, f, dest);
        console.log('Downloaded', f.name);
      }
      files = preferSiteFlyerFiles(
        driveFiles.map((f) =>
          path.join(
            IMG_ROOT,
            `${RUN_YEAR}-${String(month).padStart(2, '0')}`,
            slug(path.basename(f.name)) + path.extname(f.name)
          )
        )
      );
    }
  }

  const monthDir = path.join(IMG_ROOT, `${RUN_YEAR}-${String(month).padStart(2, '0')}`);
  const manifest = assignFilesToEvents(preferSiteFlyerFiles(files), month, monthDir, !!args.commit);
  if (args.commit) writeManifest(manifest);
  else console.log('Add --commit to copy/download and write manifest.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});