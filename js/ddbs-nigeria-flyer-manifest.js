/**
 * Program flyer images (synced from Google Drive — see uploadNigeriaProgramFlyersFromDrive.js).
 * November 2026: folder 1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-
 * December 2026: folder 1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05
 */
(function (global) {
  var BASE = 'images/ddbs-nigeria/programs/';
  global.DDBS_NIGERIA_FLYER_MANIFEST = {
    driveFolders: {
      november2026: '1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-',
      december2026: '1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05',
    },
    byDateKey: {
      '2026-11-09': BASE + '2026-11/workers-prayer-fasting.png',
      '2026-11-11': BASE + '2026-11/movie-night.png',
      '2026-11-18': BASE + '2026-11/moderators-tell-parents.png',
      '2026-11-04': BASE + '2026-11/raptured-in-his-word.png',
      '2026-11-25': BASE + '2026-11/raptured-in-his-word.png',
      '2026-11-27': BASE + '2026-11/holy-ghost-ever-present-help.png',
    },
    byTitlePattern: [
      [/workers.*(prayer|fasting)/i, BASE + '2026-11/workers-prayer-fasting.png'],
      [/movie night/i, BASE + '2026-11/movie-night.png'],
      [/tell your christian parents/i, BASE + '2026-11/moderators-tell-parents.png'],
      [/raptured in his word/i, BASE + '2026-11/raptured-in-his-word.png'],
      [/ever-present help/i, BASE + '2026-11/holy-ghost-ever-present-help.png'],
    ],
  };
})(typeof window !== 'undefined' ? window : this);