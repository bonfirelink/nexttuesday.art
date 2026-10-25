// TODO: event pages render through sync as a stopgap; move them to content/events/*.md plus a generator (content proposal, build step 1).
//
// The page of one event (site/<link>index.html), as the skeleton tools/sync.mjs
// then fills: its shared regions and every data-nts-copy slot. One template for
// every volume of NOT NOT PHILO; the event is a row of events.json, its words are
// the copy keys `event.<id>.*` (tagline, when, p1..pN, fig, meta, og, entry).
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ORIGIN = 'https://nexttuesday.art';
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%23f4ecdc'/%3E%3Cg fill='none' stroke='%23141312' stroke-width='3'%3E%3Ccircle cx='32' cy='32' r='26'/%3E%3Cpath d='M32 11L41.3 51.8L15.2 19.1L52.9 37.3L11.1 37.3L48.8 19.1L22.7 51.8Z'/%3E%3C/g%3E%3C/svg%3E";
const FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,400..700,0..100,0..1;1,9..144,400..700,0..100,0..1&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=Archivo:wdth,wght@100..125,600..900&family=Red+Hat+Mono:wght@400;500;700&display=swap';
const NAV_FACE = 'https://fonts.gstatic.com/s/instrumentsans/v4/pxiTypc9vsFDm051Uf6KVwgkfoSxQ0GsQv8ToedPibnr0SZe1Q.woff2';

export function eventPage(e, COPY) {
  const k = `event.${e.id}.`;
  const c = (key) => COPY[k + key];
  const dir = e.link.replace(/\/$/, '');
  const num = e.id.split('-')[1];
  // "NOT NOT PHILO, Vol. 4: The Shape of the Unspoken": the series bar, then the name
  const [series, ...rest] = e.title.split(': ');
  const paras = [];
  for (let n = 1; c('p' + n) !== undefined; n++) paras.push(`<p data-nts-copy="${k}p${n}">${c('p' + n)}</p>`);
  const row = (label, value, attr) => `<div><dt data-nts-copy="event.facts.${label}">${COPY['event.facts.' + label]}</dt><dd${attr || ''}>${value}</dd></div>`;
  const facts = [
    row('when', c('when'), ` data-nts-copy="${k}when"`),
    row('where', esc(e.place)),
    row('spoken', COPY['event.spoken'], ' data-nts-copy="event.spoken"'),
    c('entry') !== undefined ? row('entry', c('entry'), ` class="free" data-nts-copy="${k}entry"`) : '',
  ].join('\n');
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
  <a class="ev-back" href="/not-not-philo/#vol-${num}" data-nts-copy="event.back">${COPY['event.back']}</a>
  <header class="ev-head">
    <p class="ev-eyebrow" data-nts-copy="event.eyebrow">${COPY['event.eyebrow']}</p>
    <h1 id="title" class="ev-title"><span class="series"><span class="philo-bar caps wrap-ok">${esc(series)}:</span></span> <span class="name philo-key">${esc(rest.join(': '))}</span></h1>
    <p class="ev-tag" data-nts-copy="${k}tagline">${c('tagline')}</p>
  </header>
  <div class="ev-grid">
    <dl class="ev-facts">
${facts}
    </dl>
    <figure class="ev-plate">
      <div class="mat"><img src="${poster}-1200.webp" srcset="${poster}-600.webp 600w, ${poster}-1200.webp 1200w" sizes="(min-width: 900px) 17rem, calc(100vw - 32px)" width="1200" height="1200" loading="lazy" decoding="async" alt="${esc(`The poster for ${e.title}: red and charcoal lettering over swirling grey stripes`)}"></div>
      <figcaption class="ev-cap" data-nts-copy="${k}fig">${c('fig')}</figcaption>
    </figure>
    <div class="ev-body prose">
${paras.join('\n')}
    </div>
  </div>
</main>

<!-- nts:footer -->
<!-- /nts:footer -->
</body>
</html>
`;
}
