/**
 * Upcoming programs tiles.
 * Public page: next gatherings (Jesus March Houston first). Dashboard: a volunteer's
 * saved World Cup shift dates (history) plus ministry tiles.
 */
(function (global) {
  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var WC_VOLUNTEER_TILES = [
    {
      dateBadge: 'June 14, 2026',
      title: 'Sunday · Volunteer shifts',
      body: '11:00 AM – 3:00 PM · Hourly slots (11–12 … 2–3) · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1507692049790-de58290a4334?w=800&q=80',
      imgAlt: 'Hands raised in worship',
    },
    {
      dateBadge: 'June 17, 2026',
      title: 'Wednesday · Volunteer shifts',
      body: '11:00 AM – 3:00 PM · Hourly slots (11–12 … 2–3) · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80',
      imgAlt: 'Soccer ball on field',
    },
    {
      dateBadge: 'June 20, 2026',
      title: 'Saturday · Volunteer shifts',
      body: '11:00 AM – 3:00 PM · Hourly slots (11–12 … 2–3) · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=800&q=80',
      imgAlt: 'Crowd at outdoor gathering',
    },
    {
      dateBadge: 'June 23, 2026',
      title: 'Tuesday · Volunteer shifts',
      body: '11:00 AM – 3:00 PM · Hourly slots (11–12 … 2–3) · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&q=80',
      imgAlt: 'Sunrise over hills',
    },
    {
      dateBadge: 'June 26, 2026',
      title: 'Friday evening · Volunteer shifts',
      body: '6:00 PM – 10:00 PM · Hourly slots · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&q=80',
      imgAlt: 'Evening event lights',
    },
    {
      dateBadge: 'June 29, 2026',
      title: 'Monday · Volunteer shifts',
      body: '11:00 AM – 3:00 PM · Hourly slots (11–12 … 2–3) · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=800&q=80',
      imgAlt: 'Friends together',
    },
    {
      dateBadge: 'July 4, 2026',
      title: 'Saturday · Holiday weekend',
      body: '11:00 AM – 3:00 PM · Hourly slots (11–12 … 2–3) · Prayer tents · NRG Stadium area',
      img: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&q=80&auto=format&fit=crop',
      imgAlt: 'Celebration and community',
    },
  ];

  var MINISTRY_TILES = [
    {
      dateBadge: 'November 21, 2026',
      title: 'Jesus March Houston',
      body: 'Saturday · 1:00 PM CST · Parking Lot C, Hermann Park · 1500 Hermann Drive, Houston, TX 77004. Families welcome.',
      href: 'https://www.jesusmarchhtx.com/houston',
      img: 'https://www.jesusmarchhtx.com/images/flyer-houston.jpg',
      imgAlt: 'Jesus March Houston flyer',
      accent: 'from-orange-700/95 via-slate-900/70',
    },
    {
      dateBadge: 'Every Thursday',
      title: 'Thursday prayer · 5:00 PM CST',
      body: 'Zoom prayer over Houston and Jesus March. You do not need to live in Houston to join.',
      href: 'https://us06web.zoom.us/j/82248986793?pwd=8d5i9hrb0TzgpGpKabYefFzugtpW5P.1',
      img: 'https://images.unsplash.com/photo-1507692049790-de58290a4334?w=800&q=80&auto=format&fit=crop',
      imgAlt: 'People in prayer',
      accent: 'from-sky-700/95 via-slate-900/70',
    },
    {
      dateBadge: 'In session',
      title: 'Class of David 2026/2027',
      body: 'Nine months of prayer, Bible study, and discipleship. Register if you are hungry for more of God.',
      href: '/cod/',
      img: 'https://images.unsplash.com/photo-1529390079861-591de354faf5?w=800&q=80',
      imgAlt: 'Young people in community',
      accent: 'from-slate-800/95 via-slate-900/70',
    },
    {
      dateBadge: 'June 12, 2027',
      title: 'Alive Hangout · Nigeria',
      body: 'An outdoor gathering of joy, holiness, and fellowship. Registration required.',
      href: '/alive',
      img: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&q=80',
      imgAlt: 'Outdoor gathering in light',
      accent: 'from-emerald-700/95 via-slate-900/70',
    },
    {
      dateBadge: 'Date TBD',
      title: 'The Rec Special Service',
      body: 'An evening of worship, prayer, and Holy Spirit–filled Word.',
      img: 'https://images.unsplash.com/photo-1507692049790-de58290a4334?w=800&q=80&auto=format&fit=crop',
      imgAlt: 'Worship stage lights',
      accent: 'from-violet-600/95 via-indigo-900/70',
    },
  ];

  /** Strip trailing "(Sunday)" etc. so sheet/form dates match tile dateBadge. */
  function normalizeProgramDateKey(dateStr) {
    return String(dateStr || '')
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Map date label (e.g. June 14, 2026) → display lines "time · role" */
  function parseShiftsByDate(shiftsText) {
    var map = {};
    String(shiftsText || '')
      .split(/\r?\n/)
      .map(function (l) {
        return l.trim();
      })
      .filter(Boolean)
      .forEach(function (line) {
        var parts = line.split(/\s*—\s*/);
        if (parts.length < 2) return;
        var date = normalizeProgramDateKey(parts[0].trim());
        if (!date) return;
        var rest;
        if (parts.length >= 3) {
          var time = parts[1].trim();
          var role = parts.slice(2).join(' — ').trim();
          rest = time + ' · ' + role;
        } else {
          rest = parts.slice(1).join(' — ').trim();
        }
        if (!map[date]) map[date] = [];
        map[date].push(rest);
      });
    return map;
  }

  function tileArticle(tile, extraClass) {
    var grad = tile.accent || 'from-black/70';
    var imgSrc = tile.img;
    if (
      typeof window !== 'undefined' &&
      window.PrayerCityStockImages &&
      typeof window.PrayerCityStockImages.fixUrl === 'function'
    ) {
      imgSrc = window.PrayerCityStockImages.fixUrl(imgSrc);
    }
    var imgFallback =
      (typeof window !== 'undefined' &&
        window.PrayerCityStockImages &&
        window.PrayerCityStockImages.FALLBACK) ||
      'https://images.unsplash.com/photo-1438232992991-995b7058bbb3?w=800&q=80&auto=format&fit=crop';
    var cls =
      'program-card group bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden ' +
      (extraClass || '');
    var openTag = tile.href
      ? '<a class="' +
        cls +
        ' block no-underline text-inherit" href="' +
        escapeHtml(tile.href) +
        '"' +
        (String(tile.href).indexOf('http') === 0
          ? ' target="_blank" rel="noopener noreferrer"'
          : '') +
        '>'
      : '<article class="' + cls + '">';
    var closeTag = tile.href ? '</a>' : '</article>';
    return (
      openTag +
      '<div class="h-36 sm:h-44 overflow-hidden relative">' +
      '<img class="program-card-img w-full h-full object-cover" src="' +
      escapeHtml(imgSrc) +
      '" alt="' +
      escapeHtml(tile.imgAlt) +
      '" loading="lazy" onerror="this.onerror=null;this.src=\'' +
      imgFallback.replace(/'/g, "\\'") +
      '\'" />' +
      '<div class="absolute inset-0 bg-gradient-to-t ' + grad + ' to-transparent"></div>' +
      '<span class="absolute bottom-3 left-3 text-white font-bold text-sm drop-shadow-md">' +
      escapeHtml(tile.dateBadge) +
      '</span>' +
      '</div>' +
      '<div class="p-4 min-w-0">' +
      '<h3 class="font-semibold text-slate-900 break-words">' +
      escapeHtml(tile.title) +
      '</h3>' +
      (tile.bodyLines && tile.bodyLines.length
        ? '<ul class="mt-2 space-y-1.5 text-sm text-slate-700 list-none pl-0">' +
          tile.bodyLines
            .map(function (l) {
              return (
                '<li class="flex gap-2"><span class="text-brand shrink-0 font-bold" aria-hidden="true">·</span><span>' +
                escapeHtml(l) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="text-sm text-slate-600 mt-1 break-words">' +
          tile.body +
          '</p>') +
      '</div>' +
      closeTag
    );
  }

  function renderPublicBoard(container) {
    if (!container) return;
    var html = '';
    MINISTRY_TILES.forEach(function (t) {
      html += tileArticle(t);
    });
    container.innerHTML = html;
  }

  function renderDashboardBoard(container, opts) {
    if (!container) return;
    opts = opts || {};
    var byDate = parseShiftsByDate(opts.shiftsText || '');

    var html = '';
    WC_VOLUNTEER_TILES.forEach(function (t) {
      var badgeKey = normalizeProgramDateKey(t.dateBadge);
      var mine = byDate[badgeKey] || byDate[t.dateBadge];
      if (!mine || !mine.length) return;

      var dayPart = t.title.indexOf('·') !== -1 ? t.title.split('·')[0].trim() : t.title;
      var tile = {
        dateBadge: t.dateBadge,
        title: dayPart + ' · Your shift(s)',
        body: '',
        img: t.img,
        imgAlt: t.imgAlt,
        accent: t.accent,
        bodyLines: mine,
      };
      html += tileArticle(tile, 'ring-2 ring-brand/20');
    });

    MINISTRY_TILES.forEach(function (t) {
      html += tileArticle(t);
    });
    container.innerHTML = html;
  }

  global.PrayerCityPrograms = {
    renderPublicBoard: renderPublicBoard,
    renderDashboardBoard: renderDashboardBoard,
    WC_VOLUNTEER_TILES: WC_VOLUNTEER_TILES,
    MINISTRY_TILES: MINISTRY_TILES,
  };
})(typeof window !== 'undefined' ? window : this);
