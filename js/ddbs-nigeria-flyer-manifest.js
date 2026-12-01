/**
 * Program flyer images (synced from Google Drive — see uploadNigeriaProgramFlyersFromDrive.js).
 * November 2026: 1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-
 * December 2026: 1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05
 * All 2027 monthly flyers: 1dE4P5FLVzAd9noFclZPsd7yJ9hw3E89C
 */
(function (global) {
  var BASE = 'images/ddbs-nigeria/programs/';
  global.DDBS_NIGERIA_FLYER_MANIFEST = {
    driveFolders: {
      november2026: '1SPfR2AyckR9iqGD6DRLCBq4JYiu1b2p-',
      december2026: '1T15uZ5fz7rqYhzbPsLRDiYUWVnxPp_05',
      all2027: '1dE4P5FLVzAd9noFclZPsd7yJ9hw3E89C',
    },
    byDateKey: {
      '2026-11-04': BASE + '2026-11/raptured-in-his-word.png',
      '2026-11-09': BASE + '2026-11/workers-prayer-fasting.png',
      '2026-11-11': BASE + '2026-11/movie-night.png',
      '2026-11-18': BASE + '2026-11/moderators-tell-parents.png',
      '2026-11-25': BASE + '2026-11/raptured-in-his-word.png',
      '2026-11-27': BASE + '2026-11/holy-ghost-ever-present-help.png',
      '2026-12-02': BASE + '2026-12/heroes-of-faith-reverend-uma-ukpai-instagram-1080x1350.png',
      '2026-12-09': BASE + '2026-12/faith-possible-midweek-bible-study-instagram-1080x1350.png',
      '2026-12-16':
        BASE + '2026-12/moderators-parents-dont-accept-him-her-16-dec-2026-approved-instagram-1080x1350.png',
      '2026-12-23': BASE + '2026-12/christmas-carol-jesus-our-joy-11-dec-2026-instagram-1080x1350.png',
      '2026-12-25': BASE + '2026-12/open-doors-ministering-abe-damilola-instagram-1080x1350.png',
      '2026-12-26': BASE + '2026-12/ask-dad-corrected-original-photo-instagram-1080x1350.png',
    },
    byTitlePattern: [
      [/workers.*(prayer|fasting)/i, BASE + '2026-11/workers-prayer-fasting.png'],
      [/movie night/i, BASE + '2026-11/movie-night.png'],
      [/tell your christian parents/i, BASE + '2026-11/moderators-tell-parents.png'],
      [/raptured in his word/i, BASE + '2026-11/raptured-in-his-word.png'],
      [/ever-present help/i, BASE + '2026-11/holy-ghost-ever-present-help.png'],
      [/uma ukpai/i, BASE + '2026-12/heroes-of-faith-reverend-uma-ukpai-instagram-1080x1350.png'],
      [/faith-possible/i, BASE + '2026-12/faith-possible-midweek-bible-study-instagram-1080x1350.png'],
      [/parents don't accept/i, BASE + '2026-12/moderators-parents-dont-accept-him-her-16-dec-2026-approved-instagram-1080x1350.png'],
      [/christmas carol|jesus, our joy/i, BASE + '2026-12/christmas-carol-jesus-our-joy-11-dec-2026-instagram-1080x1350.png'],
      [/open doors/i, BASE + '2026-12/open-doors-ministering-abe-damilola-instagram-1080x1350.png'],
      [/ask dad/i, BASE + '2026-12/ask-dad-corrected-original-photo-instagram-1080x1350.png'],
    ],
  };
})(typeof window !== 'undefined' ? window : this);