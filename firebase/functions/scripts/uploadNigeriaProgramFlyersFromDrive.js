'use strict';

/**
 * Sync DDBS Nigeria program flyers (Nov/Dec) from Google Drive or a local folder
 * into images/ddbs-nigeria/programs/ and regenerate js/ddbs-nigeria-flyer-manifest.js
 *
 * Drive folders (share as Viewer with firebase-adminsdk-fbsvc@bible-study-dashboard-99f2d.iam.gserviceaccount.com):
 *   November: 1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-
 *   December: 1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05
 *
 * Usage (from firebase/functions):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="..\..\bible-study-dashboard-99f2d-firebase-adminsdk-fbsvc-acf38364bd.json"
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --folder=november --commit
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --folder=december --commit
 *   node scripts/uploadNigeriaProgramFlyersFromDrive.js --local="C:\path\to\December 2026" --month=12 --commit
 */

const fs = require('fs');
const path = require('path');
const { GoogleAuth } = require('google-auth-library');
const YEAR = 2026;
const EVENTS = [
  { year: 2026, month: 11, day: 9, title: 'Workers Prayer and Fasting', dateKey: '2026-11-09' },
  { year: 2026, month: 11, day: 27, title: 'Holy Ghost Special Service: The Ever-Present Help', dateKey: '2026-11-27' },
  { year: 2026, month: 11, day: 28, title: 'Special Monthly Bible Study: How to avoid a Bed of thorns', dateKey: '2026-11-28' },
  { year: 2026, month: 11, day: 4, title: 'Raptured in His Word 1', dateKey: '2026-11-04' },
  { year: 2026, month: 11, day: 11, title: 'Movie Night', dateKey: '2026-11-11' },
  { year: 2026, month: 11, day: 18, title: 'Moderators: How to tell your Christian Parents about your relationship', dateKey: '2026-11-18' },
  { year: 2026, month: 11, day: 25, title: 'Raptured in His Word 2', dateKey: '2026-11-25' },
  { year: 2026, month: 12, day: 7, title: 'Dear Daughter Leadership Conference', dateKey: '2026-12-07' },
  { year: 2026, month: 12, day: 23, title: 'Christmas Carol: Jesus, our Joy!', dateKey: '2026-12-23' },
  { year: 2026, month: 12, day: 25, title: 'Holy Ghost Special Service: Open Doors', dateKey: '2026-12-25' },
  { year: 2026, month: 12, day: 26, title: 'Special Monthly Bible Study: Ask Dad', dateKey: '2026-12-26' },
  { year: 2026, month: 12, day: 2, title: 'Heroes of Faith: Reverend Uma Ukpai', dateKey: '2026-12-02' },
  { year: 2026, month: 12, day: 9, title: 'Faith-Possible', dateKey: '2026-12-09' },
  { year: 2026, month: 12, day: 16, title: "Moderators: What to do when your parents don't accept him/her", dateKey: '2026-12-16' },
  { year: 2026, month: 12, day: 23, title: 'Carol - Tentative', dateKey: '2026-12-23' },
];

const ROOT = path.join(__dirname, '..', '..', '..');
const IMG_ROOT = path.join(ROOT, 'images', 'ddbs-nigeria', 'programs');
const MANIFEST_PATH = path.join(ROOT, 'js', 'ddbs-nigeria-flyer-manifest.js');
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];
const FOLDER_MIME = 'application/vnd.google-apps.folder';

const DRIVE_FOLDERS = {
  november: '1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-',
  december: '1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05',
};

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

function scoreMatch(fileName, title) {
  const f = normalizeText(fileName);
  const t = normalizeText(title);
  if (!f || !t) return 0;
  const words = t.split(/\s+/).filter((w) => w.length > 2);
  let hit = 0;
  words.forEach((w) => {
    if (f.indexOf(w) >= 0) hit++;
  });
  return hit / Math.max(words.length, 1);
}

async function listDriveFiles(auth, folderId) {
  const client = await auth.getClient();
  const q = `'${folderId}' in parents and trashed=false`;
  let pageToken = '';
  const files = [];
  do {
    const url =
      `${DRIVE_API}/files?q=${encodeURIComponent(q)}` +
      '&fields=nextPageToken,files(id,name,mimeType)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      (pageToken ? `&pageToken=${pageToken}` : '');
    const res = await client.request({ url });
    for (const f of res.data.files || []) {
      if (f.mimeType === FOLDER_MIME) continue;
      if (/^image\//.test(f.mimeType) || /\.(png|jpe?g|webp|gif)$/i.test(f.name)) {
        files.push(f);
      }
    }
    pageToken = res.data.nextPageToken || '';
  } while (pageToken);
  return files;
}

function eventsForMonth(month) {
  return EVENTS.filter((e) => e.month === month && e.year === YEAR);
}

function readExistingManifest() {
  const out = {
    driveFolders: { november2026: DRIVE_FOLDERS.november, december2026: DRIVE_FOLDERS.december },
    byDateKey: {},
    byTitlePattern: [],
  };
  if (!fs.existsSync(MANIFEST_PATH)) return out;
  const text = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const dk = text.match(/byDateKey:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*byTitlePattern/);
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

function assignFilesToEvents(files, month, outDir, commit) {
  const events = eventsForMonth(month);
  const manifest = readExistingManifest();
  const used = new Set();
  events.forEach((ev) => {
    let best = null;
    let bestScore = 0.35;
    files.forEach((f) => {
      const name = typeof f === 'string' ? path.basename(f) : f.name;
      const sc = scoreMatch(name, ev.title);
      if (sc > bestScore) {
        bestScore = sc;
        best = f;
      }
    });
    if (!best) return;
    const srcName = typeof best === 'string' ? best : best.name;
    const ext = path.extname(srcName) || '.png';
    const safe = slug(srcName) + ext;
    const rel = `2026-${String(month).padStart(2, '0')}/${safe}`;
    const dest = path.join(outDir, rel);
    manifest.byDateKey[ev.dateKey] = `images/ddbs-nigeria/programs/${rel}`;
    if (commit) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (typeof best === 'string') {
        fs.copyFileSync(best, dest);
      }
      console.log('Mapped', ev.title, '→', rel);
    } else {
      console.log('DRY', ev.title, '←', srcName, '→', rel);
    }
    used.add(srcName);
  });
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
  const month =
    args.month != null
      ? parseInt(args.month, 10)
      : args.folder === 'december'
        ? 12
        : args.folder === 'november'
          ? 11
          : 0;
  if (!month) {
    console.error('Use --folder=november|december or --local=... --month=11|12');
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
    const folderId = DRIVE_FOLDERS[String(args.folder || '')];
    if (!folderId) {
      console.error('Use --folder=november or --folder=december');
      process.exit(1);
    }
    const auth = new GoogleAuth({ scopes: SCOPES });
    const driveFiles = await listDriveFiles(auth, folderId);
    if (!driveFiles.length) {
      console.error(
        'No images in Drive folder. Share the folder (Viewer) with firebase-adminsdk-fbsvc@bible-study-dashboard-99f2d.iam.gserviceaccount.com or use --local.'
      );
      process.exit(2);
    }
    files = driveFiles;
    if (args.commit) {
      for (const f of driveFiles) {
        const dest = path.join(IMG_ROOT, `2026-${String(month).padStart(2, '0')}`, slug(f.name) + path.extname(f.name));
        await downloadDriveFile(auth, f, dest);
        console.log('Downloaded', f.name);
      }
      files = driveFiles.map((f) =>
        path.join(IMG_ROOT, `2026-${String(month).padStart(2, '0')}`, slug(f.name) + path.extname(f.name))
      );
    }
  }

  const monthDir = path.join(IMG_ROOT, `2026-${String(month).padStart(2, '0')}`);
  const manifest = assignFilesToEvents(files, month, monthDir, !!args.commit);
  if (args.commit) writeManifest(manifest);
  else console.log('Add --commit to copy/download and write manifest.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});