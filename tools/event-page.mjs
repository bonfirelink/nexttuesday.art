// TODO: event pages render through sync as a stopgap; move them to content/events/*.md plus a generator (content proposal, build step 1).
//
// The page of one event (site/<link>index.html), as the skeleton tools/sync.mjs
// then fills: its shared regions and every data-nts-copy slot. One template for
// every volume of NOT NOT PHILO; the event is a row of events.json, its words are
// the copy keys `event.<id>.*` (tagline, when, p1..pN, fig, alt, meta, og, entry).
// eventIcs writes its calendar file, event.ics beside the page.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fail = (msg) => { console.error(`sync: ${msg}`); process.exit(1); };
const ORIGIN = 'https://nexttuesday.art';
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%23f4ecdc'/%3E%3Cg fill='none' stroke='%23141312' stroke-width='3'%3E%3Ccircle cx='32' cy='32' r='26'/%3E%3Cpath d='M32 11L41.3 51.8L15.2 19.1L52.9 37.3L11.1 37.3L48.8 19.1L22.7 51.8Z'/%3E%3C/g%3E%3C/svg%3E";
const FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,400..700,0..100,0..1;1,9..144,400..700,0..100,0..1&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=Archivo:wdth,wght@100..125,600..900&family=Red+Hat+Mono:wght@400;500;700&display=swap';
const NAV_FACE = 'https://fonts.gstatic.com/s/instrumentsans/v4/pxiTypc9vsFDm051Uf6KVwgkfoSxQ0GsQv8ToedPibnr0SZe1Q.woff2';

// the venue's address on OpenStreetMap: a plain link, no embed and no script
const mapHref = (address) => `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;
// drawn icons, stroked in currentColor (pages.css sets the stroke)
const ICON = {
  pin: '<svg class="ev-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.5s4.8-4.4 4.8-8.1a4.8 4.8 0 0 0-9.6 0c0 3.7 4.8 8.1 4.8 8.1Z"/><circle cx="8" cy="6.4" r="1.7"/></svg>',
  cal: '<svg class="ev-ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="1"/><path d="M2 6.5h12M5 1.5v3M11 1.5v3M8 8.5v4M6 10.5h4"/></svg>',
};

// `nav` holds the volume's neighbours in the series, by date: { prev, next }, each an event or
// undefined. An upcoming event offers its .ics and its entry; a past one says when it took place.
export function eventPage(e, COPY, nav = {}) {
  const k = `event.${e.id}.`;
  // a copy key the page cannot do without: missing is a build error naming it, not a TypeError
  const need = (key) => COPY[key] ?? fail(`copy.json has no ${key}, which the page of ${e.id} needs`);
  const c = (key) => need(k + key);
  const opt = (key) => COPY[k + key];
  const g = (key) => need('event.' + key);
  if (e.world !== 'philo') fail(`${e.id} (${e.link}): only the philo event page template exists, not world ${e.world}`);
  const dir = e.link.replace(/\/$/, '');
  const num = e.id.split('-')[1];
  const past = e.status === 'past';
  // an upcoming volume is the series page's next-volume band; a past one has its place in the list
  const back = past ? `/not-not-philo/#vol-${num}` : '/not-not-philo/#next';
  // "NOT NOT PHILO, Vol. 4: The Shape of the Unspoken": the series bar, then the name
  const [series, ...rest] = e.title.split(': ');
  const paras = [];
  for (let n = 1; opt('p' + n) !== undefined; n++) paras.push(`<p data-nts-copy="${k}p${n}">${opt('p' + n)}</p>`);
  // "Tuesday 27 October 2026, 20h00 ~ 22h00": the day as the strong line, the hours under it
  const when = c('when'), cut = when.lastIndexOf(', ');
  const day = cut < 0 ? when : when.slice(0, cut), hours = cut < 0 ? '' : when.slice(cut + 2);
  // "La Galerie, Rue de l'Industrie 13, 1201 Genève": the venue, then the address the map searches
  const at = e.place.indexOf(', ');
  const venue = at < 0 ? e.place : e.place.slice(0, at), address = at < 0 ? '' : e.place.slice(at + 2);
  const row = (label, value, attr) => `<div><dt data-nts-copy="event.facts.${label}">${g('facts.' + label)}</dt><dd${attr || ''}>${value}</dd></div>`;
  const facts = [
    row('when', `<time class="ev-main" datetime="${e.date}">${day}</time>${hours ? `<span class="ev-sub">${hours}</span>` : ''}`),
    row('where', `<span class="ev-main">${esc(venue)}</span>${address ? `<a class="ev-sub ev-map" href="${mapHref(address)}">${ICON.pin}${address.split(', ').map((part) => `<span class="ev-nb">${esc(part)}</span>`).join(', ')}</a>` : ''}`),
    row('spoken', g('spoken'), ' data-nts-copy="event.spoken"'),
    !past && opt('entry') !== undefined ? row('entry', `<span class="ev-free philo-bar caps" data-nts-copy="${k}entry">${opt('entry')}</span>`) : '',
  ].filter(Boolean).join('\n');
  const status = past
    ? `<p class="ev-past"><span data-nts-copy="event.past">${g('past')}</span> <time datetime="${e.date}">${day}</time>.</p>`
    : `<p class="ev-act"><a class="ev-cal" href="/${dir}/event.ics">${ICON.cal}<span data-nts-copy="event.calendar">${g('calendar')}</span></a></p>`;
  const vol = (side) => {
    const v = nav[side];
    if (!v) return '';
    return `<a class="ev-vol ${side}" href="/${v.link}" rel="${side}"><span class="ev-vol-k" data-nts-copy="event.${side}">${g(side)}</span> <span class="ev-vol-n">${esc(v.title.split(': ').slice(1).join(': '))}</span></a>`;
  };
  const poster = `/${dir}/poster`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title data-nts-copy="${k}meta.title">${esc(c('meta.title'))}</title>
<meta name="description" data-nts-copy="${k}meta.description" content="${esc(c('meta.description'))}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Next Tuesday Society">
<meta property="og:title" data-nts-copy="${k}og.title" content="${esc(c('og.title'))}">
<meta property="og:description" data-nts-copy="${k}og.description" content="${esc(c('og.description'))}">
<meta property="og:image" content="${ORIGIN}${poster}-1200.webp">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="1200">
<meta name="theme-color" content="#e6e6e8">
<link rel="icon" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" href="${NAV_FACE}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/_nts/nts.css">
<link rel="stylesheet" href="/_nts/worlds/philo.css">
<link rel="stylesheet" href="/_nts/pages.css">
<link rel="stylesheet" href="/_nts/orrery.css">
<link rel="stylesheet" href="/_nts/apertures.css">
<script src="/_nts/nts-head.js"></script>
<link rel="expect" href="#title" blocking="render">
<script src="/_nts/nts.js" defer></script>
</head>
<body data-world="philo">
<!-- nts:sprite -->
<!-- /nts:sprite -->
<!-- nts:header -->
<!-- /nts:header -->

<main class="event wrap">
  <a class="ev-back" href="${back}" data-nts-copy="event.back">${g('back')}</a>
  <header class="ev-head">
    <h1 id="title" class="ev-title"><span class="series"><span class="philo-bar caps wrap-ok">${esc(series)}:</span></span> <span class="name philo-key">${esc(rest.join(': '))}</span></h1>
    <p class="ev-tag" data-nts-copy="${k}tagline">${c('tagline')}</p>
  </header>
  <div class="ev-grid">
    <div class="ev-card">
      <dl class="ev-facts">
${facts}
      </dl>
      ${status}
    </div>
    <figure class="ev-plate">
      <div class="mat"><img src="${poster}-1200.webp" srcset="${poster}-600.webp 600w, ${poster}-1200.webp 1200w" sizes="(min-width: 900px) 20rem, calc(100vw - 32px)" width="1200" height="1200" decoding="async" alt="${esc(c('alt'))}"></div>
      <figcaption class="ev-cap" data-nts-copy="${k}fig">${c('fig')}</figcaption>
    </figure>
    <div class="ev-body prose">
${paras.join('\n')}
    </div>
  </div>
  <footer class="ev-foot">
    <nav class="ev-vols" aria-label="${esc(g('volumes'))}">
      ${vol('prev')}
      ${vol('next')}
    </nav>
    <p class="ev-sign"><a href="${back}" data-nts-copy="event.all">${g('all')}</a> <span data-nts-copy="event.sign">${g('sign')}</span></p>
  </footer>
</main>

<!-- nts:footer -->
<!-- /nts:footer -->
</body>
</html>
`;
}

// The event as an iCalendar file (RFC 5545), for "Add to calendar": the hours of `time`
// ("20:00-22:00") on `date`, in Geneva's time zone, which the file carries as a VTIMEZONE so
// every calendar app reads the hours the same. DTSTAMP is a fixed past instant, so the file is stable and
// sync --check can compare it. Undefined when the event has no time or no full date.
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c' };
const decode = (s) => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (m, dec, hex, name) => dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (ENTITY[name.toLowerCase()] ?? m));
const DTSTAMP = '20261025T000000Z';
// the day after an ISO day, as YYYYMMDD
const nextDay = (iso) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
const icsText = (s) => decode(String(s).replace(/<[^>]+>/g, '')).replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\n/g, '\\n');
// a line longer than 75 octets folds onto continuation lines, each starting with a space
const fold = (line) => {
  const out = [];
  let cur = '', n = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join('\r\n ');
};
export function eventIcs(e, COPY) {
  const m = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(e.time || '');
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return undefined;
  const d = e.date.replace(/-/g, '');
  const url = `${ORIGIN}/${e.link}`;
  // hours that end before they start run past midnight
  const end = m[3] + m[4] < m[1] + m[2] ? nextDay(e.date) : d;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Next Tuesday Society//nexttuesday.art//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Zurich',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${e.id}@nexttuesday.art`,
    `DTSTAMP:${DTSTAMP}`,
    `DTSTART;TZID=Europe/Zurich:${d}T${m[1]}${m[2]}00`,
    `DTEND;TZID=Europe/Zurich:${end}T${m[3]}${m[4]}00`,
    `SUMMARY:${icsText(e.title)}`,
    `LOCATION:${icsText(e.place)}`,
    `DESCRIPTION:${icsText(`${COPY[`event.${e.id}.tagline`] ?? fail(`copy.json has no event.${e.id}.tagline`)}\n\n${url}`)}`,
    `URL:${url}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}
