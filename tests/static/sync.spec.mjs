import { test, expect } from "../helpers/fixtures.mjs";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const nts = path.join(root, "site/_nts");
const run = (cwd, env = {}) => spawnSync(process.execPath, [path.join(root, "tools/sync.mjs"), "--check"], { cwd, encoding: "utf8", env: { ...process.env, ...env } });

test("S1: sync is clean (generated regions match their sources)", () => {
  const r = run(root);
  expect(
    r.status,
    `tools/sync.mjs --check would change files; run \`node tools/sync.mjs\` and commit the result.\n${r.stdout}${r.stderr}`
  ).toBe(0);
});

// S2 the code regions: the list in sync.mjs's head and the table in
// INTERNALS.md ("Regions in the shared CSS and JS") name the same regions in
// the same files, and each file has each of its regions exactly once, and no
// other. This is the check that keeps the two lists and the files in step.
const listed = (text, re) => [...text.matchAll(re)].map((m) => `${m[1]} ${m[2]}`).sort();
test("S2: each code region is listed in sync.mjs and INTERNALS.md, and sits once in its file", () => {
  const head = listed(readFileSync(path.join(root, "tools/sync.mjs"), "utf8"), /^ {5}nts:([a-z-]+) +([a-z-]+\.(?:css|js)):/gm);
  const doc = listed(readFileSync(path.join(root, "INTERNALS.md"), "utf8"), /^\| `([a-z-]+)` \| `([a-z-]+\.(?:css|js))` \|/gm);
  expect(head.length, "sync.mjs lists its code regions").toBeGreaterThan(0);
  expect(doc, "INTERNALS.md's table lists the regions sync.mjs lists").toEqual(head);
  const found = [];
  const walk = (d) => { for (const n of readdirSync(d)) { const p = path.join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(css|js)$/.test(n)) for (const m of readFileSync(p, "utf8").matchAll(/\/\* (\/?)nts:([a-z-]+) \*\//g)) found.push(`${m[2]} ${n}${m[1] ? " close" : ""}`); } };
  walk(nts);
  expect(found.filter((f) => !f.endsWith(" close")).sort(), "open markers").toEqual(head);
  expect(found.filter((f) => f.endsWith(" close")).map((f) => f.replace(/ close$/, "")).sort(), "close markers").toEqual(head);
});

// S3 sync refuses a broken source instead of passing it: a misspelt or
// missing region marker, a region with no close, and a world entry without
// its colours each exit 1 with a message naming what is wrong.
test.describe("S3: sync --check fails on a broken source", () => {
  let dir;
  test.beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "nts-sync-")); cpSync(path.join(root, "site"), path.join(dir, "site"), { recursive: true }); });
  test.afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const edit = (rel, fn) => { const p = path.join(dir, rel); writeFileSync(p, fn(readFileSync(p, "utf8"))); };
  const fails = (re) => { const r = run(dir, { NTS_SYNC_ROOT: dir }); expect(r.status, r.stdout + r.stderr).toBe(1); expect(r.stdout + r.stderr).toMatch(re); };

  test("the copy itself is clean", () => { const r = run(dir, { NTS_SYNC_ROOT: dir }); expect(r.status, r.stdout + r.stderr).toBe(0); });
  test("a misspelt region", () => { edit("site/_nts/apertures.css", (s) => s.replace(/nts:dots \*\//g, "nts:dotz */")); fails(/dotz/); });
  test("a region removed", () => { edit("site/_nts/apertures.css", (s) => s.replace(/^\/\* \/?nts:dots \*\/\n/gm, "")); fails(/dots.*apertures\.css/); });
  test("every region of a file removed", () => { edit("site/_nts/orrery.css", (s) => s.replace(/^[ \t]*\/\* \/?nts:[a-z-]+ \*\/\n/gm, "")); fails(/orrery\.css/); });
  test("a region with no close", () => { edit("site/_nts/nts.css", (s) => s.replace("/* /nts:kinds */", "")); fails(/kinds/); });
  test("a region in another file", () => { edit("site/_nts/nts.css", (s) => s.replace("/* nts:kinds */", "/* nts:dots */").replace("/* /nts:kinds */", "/* /nts:dots */")); fails(/dots.*nts\.css|nts\.css.*dots/); });
  test("a world without its colours", () => {
    edit("site/_nts/content/site.json", (s) => { const j = JSON.parse(s); delete j.initiatives[1].colours.face.sigil; return JSON.stringify(j, null, 2); });
    fails(/not-not-philo.*colours\.face\.sigil/);
  });
});

// S4 the EMBERS wordmark: the copy holds plain "EMBERS" and sync wraps each E
// of a data-nts-xi element in <span class="xi">, so editing the copy cannot
// lose the Ξ. Only the marked elements are touched.
test.describe("S4: the wordmark's Es are wrapped by sync", () => {
  const XI = '<span class="xi">E</span>MB<span class="xi">E</span>RS';
  const pages = [["site/embers/index.html", "embers.title"], ["site/index.html", "home.embers.label"]];
  let dir;
  test.beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "nts-sync-")); cpSync(path.join(root, "site"), path.join(dir, "site"), { recursive: true }); });
  test.afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const sync = (flags) => spawnSync(process.execPath, [path.join(root, "tools/sync.mjs"), ...flags], { cwd: dir, encoding: "utf8", env: { ...process.env, NTS_SYNC_ROOT: dir } });
  const dropSpans = (file) => { const p = path.join(dir, file); writeFileSync(p, readFileSync(p, "utf8").replaceAll(XI, "EMBERS")); return p; };

  test("the copy holds plain EMBERS", () => {
    const copy = JSON.parse(readFileSync(path.join(nts, "content/copy.json"), "utf8"));
    for (const [, key] of pages) expect(copy[key]).toBe("EMBERS");
  });
  for (const [file, key] of pages) {
    test(`${key}: sync yields exactly the two spans`, () => {
      const p = dropSpans(file);
      expect(sync([]).status).toBe(0);
      const html = readFileSync(p, "utf8");
      expect(html).toContain("data-nts-xi");
      expect(html.match(/<span class="xi">E<\/span>/g)).toHaveLength(2);
      expect(html).toContain(XI);
    });
    test(`${key}: --check reports a hand-edit that drops the spans`, () => {
      dropSpans(file);
      const r = sync(["--check"]);
      expect(r.status).toBe(1);
      expect(r.stdout).toContain(`would change ${file}`);
    });
  }
  test("only a data-nts-xi element is wrapped", () => {
    const p = path.join(dir, "site/embers/index.html");
    const marked = '<span data-nts-copy="embers.title" data-nts-xi>';
    const html = readFileSync(p, "utf8");
    expect(html).toContain(marked);
    const plain = (attr) => `<span data-nts-copy="embers.title"${attr}>EMBERS</span>`;
    const stale = (attr) => `<span data-nts-copy="embers.title"${attr}>`;
    writeFileSync(p, html.replace(marked, stale("") + "x</span>" + stale(" data-nts-xiph") + "x</span>" + marked));
    expect(sync([]).status).toBe(0);
    const out = readFileSync(p, "utf8");
    expect(out).toContain(plain(""));
    expect(out).toContain(plain(" data-nts-xiph"));
  });
});

// S5 an event page follows the day: while the event is ahead it links its calendar
// file and shows its entry; once past it says when it took place and links neither.
// The calendar file beside it is Geneva's hours in RFC 5545 form, and sync checks it.
test.describe("S5: event pages: upcoming or past, and the calendar file", () => {
  const VOL4 = "site/events/not-not-philo-vol-4/";
  const ICS = 'href="/events/not-not-philo-vol-4/event.ics"';
  let dir;
  test.beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "nts-sync-")); cpSync(path.join(root, "site"), path.join(dir, "site"), { recursive: true }); });
  test.afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const sync = (flags, today) => spawnSync(process.execPath, [path.join(root, "tools/sync.mjs"), ...flags], { cwd: dir, encoding: "utf8", env: { ...process.env, NTS_SYNC_ROOT: dir, NTS_TODAY: today } });
  const page = (rel) => readFileSync(path.join(dir, rel, "index.html"), "utf8");

  test("on the day itself the event is upcoming: calendar link and entry, no past line", () => {
    expect(sync([], "2026-10-27").status).toBe(0);
    const html = page(VOL4);
    expect(html).toContain(ICS);
    expect(html).toContain('data-nts-copy="event.nnp-4.entry"');
    expect(html).not.toContain('class="ev-past"');
  });
  test("the day after, it is past: the day it took place, no calendar link, no entry", () => {
    expect(sync([], "2026-10-28").status).toBe(0);
    const html = page(VOL4);
    expect(html).toMatch(/class="ev-past"><span data-nts-copy="event.past">[^<]+<\/span> <time datetime="2026-10-27">Tuesday 27 October 2026<\/time>\.<\/p>/);
    expect(html).not.toContain(ICS);
    expect(html).not.toContain('data-nts-copy="event.nnp-4.entry"');
  });
  test("the calendar file holds the evening in Geneva's time, in folded CRLF lines", () => {
    expect(sync([], "2026-10-01").status).toBe(0);
    const ics = readFileSync(path.join(dir, VOL4, "event.ics"), "utf8");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line), line).toBeLessThanOrEqual(75);
    const flat = ics.replace(/\r\n /g, "");
    expect(flat).toContain("TZID:Europe/Zurich\r\n");
    expect(flat).toContain("DTSTART;TZID=Europe/Zurich:20261027T200000\r\n");
    expect(flat).toContain("DTEND;TZID=Europe/Zurich:20261027T220000\r\n");
    expect(flat).toContain("UID:nnp-4@nexttuesday.art\r\n");
    expect(flat).toContain("URL:https://nexttuesday.art/events/not-not-philo-vol-4/\r\n");
  });
  test("--check reports a calendar file edited by hand", () => {
    const p = path.join(dir, VOL4, "event.ics");
    writeFileSync(p, readFileSync(p, "utf8").replace("T200000", "T190000"));
    const r = sync(["--check"], "2026-10-01");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain(`would change ${VOL4}event.ics`);
  });

  const copy = () => JSON.parse(readFileSync(path.join(nts, "content/copy.json"), "utf8"));
  const region = (html, name) => html.match(new RegExp(`<!-- nts:${name} -->([\\s\\S]*?)<!-- /nts:${name} -->`))[1];
  const series = () => readFileSync(path.join(dir, "site/not-not-philo/index.html"), "utf8");

  test("the series page: on the day Vol 4 is the next volume and not in the list", () => {
    expect(sync([], "2026-10-27").status).toBe(0);
    const html = series();
    expect(region(html, "next")).toContain("The Shape of the Unspoken");
    expect(region(html, "next")).not.toContain(copy()["philo.next.body1"]);
    expect(region(html, "volumes")).not.toContain('id="vol-4"');
    expect(region(html, "volumes")).toContain('id="vol-3"');
  });
  test("the series page: the day after, Vol 4 is in the list and the placeholder is back", () => {
    expect(sync([], "2026-10-28").status).toBe(0);
    const html = series();
    expect(region(html, "volumes")).toContain('id="vol-4"');
    expect(region(html, "volumes")).toContain("<small>Volume 4</small>");
    expect(region(html, "volumes")).toContain('<p class="num">IV<');
    expect(region(html, "next")).toContain(copy()["philo.next.body1"]);
    expect(region(html, "next")).not.toContain("/events/not-not-philo-vol-4/");
  });
  test("each page links its neighbours in the series: none before Vol 1 or after Vol 4", () => {
    expect(sync([], "2026-10-01").status).toBe(0);
    const rels = (n) => [...page(`site/events/not-not-philo-vol-${n}/`).matchAll(/ rel="(prev|next)"/g)].map((m) => m[1]).sort();
    expect(rels(1)).toEqual(["next"]);
    expect(rels(2)).toEqual(["next", "prev"]);
    expect(rels(4)).toEqual(["prev"]);
  });
  test("the back links go to the next-volume band while upcoming, to the volume's place once past", () => {
    expect(sync([], "2026-10-01").status).toBe(0);
    expect(page(VOL4)).toContain('href="/not-not-philo/#next" data-nts-copy="event.back"');
    expect(page(VOL4)).toContain('href="/not-not-philo/#next" data-nts-copy="event.all"');
    expect(sync([], "2026-10-28").status).toBe(0);
    expect(page(VOL4)).toContain('href="/not-not-philo/#vol-4" data-nts-copy="event.back"');
    expect(page(VOL4)).toContain('href="/not-not-philo/#vol-4" data-nts-copy="event.all"');
  });
  test("an ISO month ends with the month; a weekly event never ends", () => {
    const li = (id, today) => { expect(sync([], today).status).toBe(0); return readFileSync(path.join(dir, "site/events/index.html"), "utf8").match(new RegExp(`<li class="([a-z]+)"[^>]*id="ev-${id}"`))[1]; };
    expect(li("ravember-2026", "2026-11-30")).toBe("upcoming");
    expect(li("ravember-2026", "2026-12-01")).toBe("past");
    expect(li("tuesdays", "2030-01-01")).toBe("upcoming");
  });
  test("the calendar file's place line escapes its commas, and its stamp is fixed", () => {
    expect(sync([], "2026-10-01").status).toBe(0);
    const ics = readFileSync(path.join(dir, VOL4, "event.ics"), "utf8");
    expect(ics).toContain("LOCATION:La Galerie\\, Rue de l'Industrie 13\\, 1201 Genève\r\n");
    expect(ics).toContain("DTSTAMP:20261025T000000Z\r\n");
  });
  test("hours past midnight end on the next day, and copy entities are decoded", () => {
    const ev = path.join(dir, "site/_nts/content/events.json"), cp = path.join(dir, "site/_nts/content/copy.json");
    const events = JSON.parse(readFileSync(ev, "utf8"));
    events.find((e) => e.id === "nnp-4").time = "22:00-01:00";
    writeFileSync(ev, JSON.stringify(events, null, 2));
    const c = JSON.parse(readFileSync(cp, "utf8"));
    c["event.nnp-4.tagline"] = "Salt &amp; light &lt;3 &rsquo;n&#39; &#x41;";
    writeFileSync(cp, JSON.stringify(c, null, 2));
    expect(sync([], "2026-10-01").status).toBe(0);
    const flat = readFileSync(path.join(dir, VOL4, "event.ics"), "utf8").replace(/\r\n /g, "");
    expect(flat).toContain("DTSTART;TZID=Europe/Zurich:20261027T220000\r\n");
    expect(flat).toContain("DTEND;TZID=Europe/Zurich:20261028T010000\r\n");
    expect(flat).toContain("DESCRIPTION:Salt & light <3 ’n' A\\n\\nhttps");
  });
  test("a missing copy key fails with its name; a non-philo event page is refused", () => {
    const cp = path.join(dir, "site/_nts/content/copy.json"), ev = path.join(dir, "site/_nts/content/events.json");
    const c = JSON.parse(readFileSync(cp, "utf8"));
    delete c["event.nnp-4.alt"];
    writeFileSync(cp, JSON.stringify(c, null, 2));
    let r = sync(["--check"], "2026-10-01");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("event.nnp-4.alt");
    writeFileSync(cp, JSON.stringify({ ...c, "event.nnp-4.alt": "x" }, null, 2));
    const events = JSON.parse(readFileSync(ev, "utf8"));
    events.find((e) => e.id === "nnp-4").world = "embers";
    writeFileSync(ev, JSON.stringify(events, null, 2));
    r = sync(["--check"], "2026-10-01");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/nnp-4.*philo/);
  });
});

// S6 the copy of an event page and its row in events.json tell the same day and hours:
// the row drives the calendar file and the ledger, the copy is what the page says.
test("S6: an event page's `when` copy agrees with its row's date and time", () => {
  const events = JSON.parse(readFileSync(path.join(nts, "content/events.json"), "utf8"));
  const copy = JSON.parse(readFileSync(path.join(nts, "content/copy.json"), "utf8"));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const paged = events.filter((e) => /^events\/[^/]+\/$/.test(e.link));
  expect(paged.length).toBeGreaterThan(0);
  for (const e of paged) {
    const [y, m, d] = e.date.split("-").map(Number);
    const hours = (e.time || "").split("-").map((t) => t.replace(":", "h"));
    const n = e.id.split("-")[1];
    const long = new RegExp(`\\b${d} ${MONTHS[m - 1]} ${y}\\b`);
    const short = new RegExp(`\\b${d} ${MONTHS[m - 1].slice(0, 3)} ${y}\\b`);
    const when = copy[`event.${e.id}.when`];
    expect(when, `event.${e.id}.when`).toMatch(long);
    for (const h of hours) expect(when, `event.${e.id}.when hours`).toContain(h);
    if (e.world === "philo") expect(copy[`philo.vol${n}.when`], `philo.vol${n}.when`).toMatch(short);
    expect(e.display_date, `${e.id} display_date`).toMatch(short);
  }
});
