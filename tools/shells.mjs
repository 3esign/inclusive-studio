// Rewrites the static shell of every page from one source: assets/core.js → NAV and
// identity.js, and the flow strip from data/tok.json. The shells carry a working baseline
// for readers without JavaScript, so the markup is duplicated in every file; it must never
// be maintained by hand. The surface is Serbian — the course is taught in Serbian — and the
// toggle to English is a runtime choice, never a mixed first paint.
// Run: node tools/shells.mjs — after every change to the navigation or the flow.

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { NAV, FLOW_ZONES } from '../assets/core.js';
import { identity } from '../assets/identity.js';
import { validateTok } from '../assets/tok-core.js';

const root = new URL('../', import.meta.url);
const esc = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const primary = NAV.filter(item => item.group === 'primary');
const footer = NAV.filter(item => item.group === 'footer');

// Specific Serbian page titles for routes outside primary/archive NAV.
const TITLE = {
  'index.html': 'Održano na času',
  'poseta.html': 'Poseta udruženju · 2. nedelja',
  'poseta-w04.html': 'Poseta udruženju · 4. nedelja',
  'poseta-w05.html': 'Poseta udruženju · 5. nedelja',
  'poseta-w06.html': 'Poseta udruženju · 6. nedelja',
  'poseta-w11.html': 'Poseta udruženju · 11. nedelja',
  'cas-03.html': 'Treći čas',
  'cas-04.html': 'Četvrti čas',
  'cas-05.html': 'Peti čas',
  'cas-06.html': 'Šesti čas',
  'cas-07.html': 'Sedmi čas',
  'cas-08.html': 'Osmi čas · Kolokvijum 1',
  'cas-09.html': 'Deveti čas',
  'cas-11.html': 'Jedanaesti čas',
  'dnevnik.html': 'Dnevnik predmeta'
};

// One true Serbian sentence per page, stamped into <title> and meta description.
const DESC = {
  'naslovna.html': 'Naslovna strana predmeta: radna sveska koja raste nedelju po nedelju.',
  'index.html': 'Održani časovi redom, sa rezultatima, gradivom i radovima sa časa — plus materijal koji pomaže.',
  'sledeci.html': 'Priprema sledećeg časa: šta se radi, šta se donosi, koji list se pravi — naslonjeno na prošli čas.',
  'oblak.html': 'Oblasti i ideje u razvoju: sve što još nema nedelju, sa izvorom i datumom.',
  'udruzenje.html': 'Prostor za udruženje: protokol probavanja prototipova, prava korisnika i bezbednosna provera.',
  'predmet.html': 'Predmet, ispit i način ocenjivanja: A3 radna sveska, štampana i digitalna.',
  'predavanje.html': 'Gradivo časa kao predavanje: slajdovi, mere i pitanja.',
  'prototipovi.html': 'Radovi i primeri iz nastave: studentski prototipovi, tehnički crteži i profesorski primeri sa fotografijama, autorstvom i nedeljom dokumentovanja.',
  'poseta.html': 'Poseta udruženju „Živimo zajedno”: temeljna analiza interakcije korisnika sa studentskim prototipovima — šta se videlo i šta je sledeći korak svakog rada.',
  'poseta-w04.html': 'Poseta udruženju „Živimo zajedno” (23.10.2026): hronološka priča u 31 fotografiji i zapažanja o prototipovima u rukama korisnika.',
  'poseta-w05.html': 'Poseta udruženju „Živimo zajedno” (30.10.2026): hronološka priča u 10 fotografija i zapažanja o prototipovima u rukama korisnika.',
  'poseta-w06.html': 'Četvrta poseta udruženju „Živimo zajedno” (06.11.2026): hronološka priča u 20 fotografija, 22 studenta i zapažanja o 12 prototipova u rukama korisnika.',
  'poseta-w11.html': 'Peta poseta udruženju „Živimo zajedno” (11.12.2026): četiri fotografije zajedničkog stola — igra kartama, velika slagalica i jelka od kićanke.',
  'cas-03.html': 'Treći čas: galerije skica, igara i prototipova.',
  'cas-04.html': 'Četvrti čas (23.10.2026): spisak radova, fotografije prototipova i presek nedelje.',
  'cas-05.html': 'Peti čas (30.10.2026): spisak radova, fotografije prototipova i presek nedelje.',
  'cas-06.html': 'Šesti čas (06.11.2026): dva dosijea po studentu — prototip igračke i reciklaža tekstila.',
  'cas-07.html': 'Sedmi čas (13.11.2026): pretraživi kolaž radova sa časa i spisak prisutnih studenata.',
  'cas-08.html': 'Osmi čas — Kolokvijum 1 (20.11.2026): kolokvijumske predaje 11 studenata kroz 15 galerija prototipova igračaka i reciklaže tekstila.',
  'cas-09.html': 'Deveti čas (27.11.2026): reciklaža tekstila — 15 fotografisanih radova u 15 galerija i spisak 22 prisutna studenta.',
  'cas-11.html': 'Jedanaesti čas (11.12.2026): reciklaža tekstila u udruženju — 20 fotografija u 8 galerija i spisak 14 prisutnih studenata.',
  'dnevnik.html': 'Dnevnik predmeta: svaki student, svaka nedelja, radovi i posete udruženju na jednom mestu.',
  'laboratorija.html': 'Ogledi pristupačnosti u pregledaču: šta se oseća, šta se meri, šta se zaključuje.',
  'igracka.html': 'Igračka koja uči prostor: referentne igračke i način analize.',
  'godista.html': 'Granice po godištima: šta je zakon, šta standard, šta podatak.',
  'ideja.html': 'Radionica ideja: izvori, semena i otvorena pitanja.',
  'atlas.html': 'Digitalni kontekst i Tekstilni atlas za Prvi zadatak: 32 fotografije konkretnih primera, 100 projekata u enciklopediji, 7 koraka dizajna, 16 vrsta predmeta dizajna, 7 tema, 115 dokaznih kartica, 41 kategorija odluka (P1–P6, V1–V4, A1–F4) i interaktivni kalkulator mase za saradnju sa udruženjem „Živimo zajedno”.',
  'studio.html': 'Faze projekta kroz semestar.',
  'zadatak.html': 'Aplikacija za jednu osobu: zadatak semestra.',
  'program.html': 'Kalendar susreta i rokova.',
  'standard.html': 'Projektni zadatak: uslovi, merila i predaja.',
  'vezbe.html': 'Banka vežbi celog predmeta.',
  'resources.html': 'Biblioteka i izvori.',
  'ucestvuj.html': 'Javna tabla — neobavezno, nije predaja.',
  'uredi.html': 'Profesor: priprema gradiva nedelje.',
  'etika.html': 'Kako sarađujemo: pravila rada u studiju.',
  'pristupacnost.html': 'Pristupačnost ovog sajta: šta je urađeno i kako se proverava.'
};

// The strip is stamped from the flow data itself, so the static page tells the truth:
// how many classes are held, which week the next class is, how many ideas wait.
const tok = JSON.parse(await readFile(new URL('data/tok.json', root), 'utf8'));
const tokProblems = validateTok(tok);
if (tokProblems.length) {
  console.error('data/tok.json does not pass its own rules — the strip is not stamped:');
  for (const problem of tokProblems) console.error('  ' + problem);
  process.exit(1);
}
const nextCas = tok.sledeci.filter(item => item.vrsta === 'cas' && typeof item.nedelja === 'number')[0];
const counts = {
  odrzano: String(tok.odrzano.length),
  sledeciNedelja: nextCas ? String(nextCas.nedelja) : '',
  'oblak-ideja': String(tok.ideje.length)
};

function mainNav(page) {
  // 20.10.2026 (kanon predmeta): the navigation carries the five main destinations
  // (sources included); the material pages stay published through in-content links.
  const current = item => (item.href === page ? ' aria-current="page"' : '');
  const head = primary.map(item => `<a data-nav="${item.id}" href="${item.href}"${current(item)}>${esc(item.sr)}</a>`).join('\n');
  return `<nav class="main-nav" aria-label="Glavna navigacija">${head}</nav>`;
}

function tabbar(page) {
  const current = item => (item.href === page ? ' aria-current="page"' : '');
  const head = primary.map(item => `<a href="${item.href}"${current(item)}>${esc(item.sr)}</a>`).join('');
  const rest = archive.concat(footer).map(item => `<a href="${item.href}"${current(item)}>${esc(item.sr)}</a>`).join('');
  return `<nav class="tabbar" aria-label="Odeljci">${head}<details class="tab-more"><summary${inArchive(page) ? ' aria-current="true"' : ''}>Više</summary><div>${rest}</div></details></nav>`;
}

function flowStrip() {
  const anchor = zone => {
    const value = counts[zone.kind === 'nedelja' ? 'sledeciNedelja' : zone.id];
    const suffix = zone.kind === 'nedelja'
      ? (value ? ` · nedelja ${esc(value)}` : '')
      : (value ? ` · ${esc(value)}` : '');
    return `<a data-flow="${zone.id}" data-count="${esc(value)}" href="${zone.href}">${esc(zone.sr)}${suffix}</a>`;
  };
  return `<nav class="flow-strip" aria-label="Tok predmeta">${FLOW_ZONES.map(anchor).join('')}</nav>`;
}

const courseBand = () => `<p id="course-line"><strong>${esc(identity.title.sr)}</strong> <span>${esc(identity.institution.sr)} · ${esc(identity.faculty.sr)}</span> <span>${esc(identity.term.sr)}</span></p>`;

// The brand is chrome like the band and the strip: one Serbian mark on every page,
// stamped from identity.js — never half the site „Universal Design”, half „Univerzalni dizajn”.
const brandSr = esc(identity.short.sr).replace(' ', '<br>');

const pages = (await readdir(root)).filter(name => name.endsWith('.html')).sort();
let changed = 0;
for (const page of pages) {
  const url = new URL(page, root);
  const before = await readFile(url, 'utf8');
  const galleryTitle = page.startsWith('galerija-') ? before.match(/<h1>(.*?)<\/h1>/)?.[1] : null;
  const srTitle = galleryTitle || TITLE[page] || NAV.find(item => item.href === page)?.sr || identity.short.sr;
  const description = (galleryTitle ? 'Galerija rada: ' + galleryTitle + '.' : DESC[page]) || `Strana predmeta „${identity.title.sr}”.`;
  let after = before
    .replace(/<html lang="en">/, '<html lang="sr-Latn">')
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(srTitle)} — ${esc(identity.title.sr)} · ${esc(identity.institution.sr)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/<a id="skip-link" class="skip" href="#main">[^<]*<\/a>/, '<a id="skip-link" class="skip" href="#main">Pređi na sadržaj</a>')
    .replace(/<a class="brand" href="(?:naslovna|index)\.html"><span class="brand-mark" aria-hidden="true"><\/span><span>[\s\S]*?<\/span><\/a>/, `<a class="brand" href="naslovna.html"><span class="brand-mark" aria-hidden="true"></span><span>${brandSr}</span></a>`)
    .replace(/<nav class="main-nav"[\s\S]*?<\/nav>/, mainNav(page))
    .replace(/<nav class="tabbar"[\s\S]*?<\/nav>\n?/, '')
    .replace(/<p id="course-line">[\s\S]*?<\/p>/, courseBand())
    .replace(/<button id="reading-toggle" aria-pressed="false" hidden>[^<]*<\/button>/, '<button id="reading-toggle" aria-pressed="false" hidden>Jednostavan prikaz</button>')
    .replace(/<button id="language-toggle" class="language" lang="sr-Latn" hidden>[^<]*<\/button>/, '<button id="language-toggle" class="language" lang="en" hidden>English</button>')
    .replace(/<p id="footer-note">[^<]*<\/p>/, `<p id="footer-note">${esc(identity.title.sr)} · ${esc(identity.institution.sr)}</p>`)
    // 12.10.2026 (course lead): the two footer links are withdrawn to the cloud of ideas.
    .replace(/<a id="footer-ethics" href="etika.html">[^<]*<\/a>/, '')
    .replace(/<a id="footer-access" href="pristupacnost.html">[^<]*<\/a>/, '');
  const strip = flowStrip();
  if (after.includes('<nav class="flow-strip"')) after = after.replace(/<nav class="flow-strip"[\s\S]*?<\/nav>/, strip);
  else after = after.replace(/(<div class="course-band">[\s\S]*?<\/div>)/, `$1\n${strip}`);
  // The cover tells the truth without scripting too: its counts are stamped from the flow,
  // exactly like the strip. If the numbers no longer match, the cover test fails the build.
  if (page === 'naslovna.html') {
    const srNoun = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
    const odrzanoN = Number(counts.odrzano) || 0;
    const oblakN = Number(counts['oblak-ideja']) || 0;
    after = after
      .replace(/(<div class="cover-stage" data-odrzano=")\d*(" data-sledeci-nedelja=")\d*(")/, `$1${counts.odrzano}$2${counts.sledeciNedelja}$3`)
      .replace(/(<b data-count="odrzano">)[^<]*(<\/b>)\s*(?:održan čas|održana časa|održanih časova)/, `$1${counts.odrzano}$2 ${srNoun(odrzanoN, 'održan čas', 'održana časa', 'održanih časova')}`)
      .replace(/(<b data-count="sledeci-nedelja">)[^<]*(<\/b>)/, `$1${counts.sledeciNedelja || '—'}$2`)
      .replace(/(<b data-count="oblak">)[^<]*(<\/b>)\s*(?:ideja|ideje)/, `$1${counts['oblak-ideja']}$2 ${srNoun(oblakN, 'ideja', 'ideje', 'ideja')}`);
  }
  if (after !== before) { await writeFile(url, after); changed += 1; }
}
console.log(`${pages.length} pages, ${changed} rewritten`);
