// Procurement abbreviations and spelling variants. Related trades stay distinct.
const vocabulary = [
  ['pump', 'pumps', 'pump set', 'pump sets', 'pumpset', 'pumpsets', 'பம்ப்', 'பம்புகள்'],
  ['pumphouse', 'pump house', 'pump houses'],
  ['cctv', 'closed circuit television', 'closed circuit tv'],
  ['cnc', 'computer numerical control', 'computer numerically controlled'],
  ['ups', 'uninterruptible power supply', 'uninterrupted power supply'],
  ['air conditioner', 'air conditioning units', 'air conditioning unit', 'air conditioning', 'air conditioners', 'airconditioner', 'airconditioners', 'ac units', 'ac unit'],
  ['maintenance', 'annual maintenance contract', 'annual maintenance', 'amc', 'servicing', 'maintain'],
  ['housekeeping', 'house keeping'],
  ['uniform', 'uniforms', 'சீருடை', 'சீருடைகள்'],
  ['motor', 'motors', 'மோட்டார்'],
  ['computer', 'computers', 'pc', 'pcs', 'கணினி'],
  ['photocopier', 'photocopiers', 'photo copier', 'photocopy machine'],
  ['sheet metal', 'sheetmetal'],
  ['paver', 'paving block', 'paver block', 'paver blocks'],
];

const filler = new Set(('i we am are our my a an the of for to as is in from do does run have can business company enterprise enterprises msme '
  + 'specialise specialize specialises specializes specialising specializing based deal deals dealing with sell sells selling '
  + 'resell reseller supplier suppliers supply supplies supplying distribute distributor distributors distributing '
  + 'manufacture manufactures manufacturing manufacturer manufacturers stitch stitched stitching sew sewn sewing make makes making produce producing provide provides providing '
  + 'offer offering undertake contractor contractors looking need needs work works tender tenders bid bids order orders '
  + 'product products item items service services and also').split(/\s+/));
const generic = new Set(('industrial general equipment material goods solution spare part component accessory system unit set kit '
  + 'installation repair maintenance servicing operation fabrication machine machinery electrical mechanical electronic '
  + 'custom precision heavy new commercial technical experienced').split(/\s+/));

function clean(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function containsPhrase(text, phrase) {
  return ` ${text} `.includes(` ${phrase} `);
}

const aliases = vocabulary.flatMap(([canonical, ...variants]) => variants.map(variant => [variant, canonical]))
  .sort(([a], [b]) => b.length - a.length);

function replaceAliases(value, query = false) {
  let text = ` ${clean(value)} `;
  // AC alone in a notice can mean alternating current. Expand it only when
  // the equipment or maintenance context identifies air conditioners.
  const electrical = /\b(?:motor|drive|current|voltage|converter|electrical|power supply)s?\b/.test(text);
  const cooling = /\b(?:split|window|tonnage|ton|cooling|hvac|amc|servicing|maintenance|repair|installation|service)s?\b/.test(text);
  if (!electrical && (cooling || query)) text = text.replace(/\bacs?\b/g, 'air conditioner');
  for (const [variant, canonical] of aliases) {
    text = text.replaceAll(` ${variant} `, ` ${canonical} `);
  }
  return text.trim();
}

function canonicalText(value) {
  return replaceAliases(value).split(' ').map(word => {
    if (/^[a-z]{3,}ies$/.test(word)) return `${word.slice(0, -3)}y`;
    if (/^[a-z]{3,}s$/.test(word) && !/(?:ss|us|is)$/.test(word)) return word.slice(0, -1);
    return word;
  }).join(' ');
}

// A place is compared only with the published work/delivery place.
const places = [
  ['chennai', 'madras', 'சென்னை'], ['coimbatore', 'kovai', 'கோவை'],
  ['tiruchirappalli', 'trichy', 'tiruchirapalli', 'திருச்சி'], ['thoothukudi', 'tuticorin'],
  ['tiruppur', 'tirupur'], ['bengaluru', 'bangalore'], ['tamil nadu', 'tamilnadu'],
];
function placeName(value) {
  let place = ` ${clean(value)} `;
  for (const [canonical, ...variants] of places) {
    for (const variant of variants) place = place.replaceAll(` ${variant} `, ` ${canonical} `);
  }
  return place.trim();
}

function tradePhrases(query, place) {
  const locationNames = new Set([...places.flat(), clean(place), 'hosur', 'madurai', 'salem', 'erode']);
  const phrases = [];
  const clauses = String(query ?? '').slice(0, 600).split(/[,;\n/&+]|\band\b|\bor\b/i);
  for (const clause of clauses) {
    let words = clean(clause).split(' ');
    // "We supply pumps in Chennai" should keep the product as the search phrase.
    const preposition = words.findLastIndex(word => ['in', 'near', 'from', 'around', 'across'].includes(word));
    if (preposition >= 0 && locationNames.has(words.slice(preposition + 1).join(' '))) words = words.slice(0, preposition);
    const wording = words.filter(word => !filler.has(word)).join(' ');
    const canonicalWords = replaceAliases(words.join(' '), true).split(' ');
    const term = canonicalText(canonicalWords.filter(word => !filler.has(word)).join(' '));
    if (!term || !term.split(' ').some(word => !generic.has(word) && word.length > 1)) continue;
    if (!phrases.some(phrase => phrase.term === term)) phrases.push({term, wording: wording || term});
  }
  return phrases;
}

// A portal index usually finds a title substring. Search equipment names
// first, then use the complete business wording to evaluate the returned notices.
const indexVocabulary = [
  ['air conditioner', 'air conditioning'], ['impeller'], ['pump'], ['uniform'], ['motor'],
  ['photocopier'], ['housekeeping'], ['cctv'], ['computer'], ['cnc'], ['ups'],
];

function indexTermsFor(phrases) {
  const terms = new Set();
  for (const {term} of phrases) {
    const subjects = indexVocabulary.filter(([subject]) => containsPhrase(term, subject));
    if (!subjects.length) terms.add(term);
    for (const variants of subjects) for (const variant of variants) terms.add(variant);
  }
  return [...terms].slice(0, 3);
}

export function indexSearchTerms(query) {
  return indexTermsFor(tradePhrases(query));
}

function searchSuggestions(phrases) {
  const suggestions = new Set(phrases.map(({wording}) => wording));
  for (const {term} of phrases) {
    suggestions.add(term);
    for (const [canonical, ...variants] of vocabulary) {
      // Supply one useful alternate English portal spelling, retaining qualifiers.
      const variant = variants.find(value => value.includes(' ') && !value.endsWith('s'));
      if (variant && containsPhrase(term, canonical)) {
        suggestions.add(` ${term} `.replace(` ${canonical} `, ` ${variant} `).trim());
      }
    }
  }
  return [...new Set([...suggestions, ...indexTermsFor(phrases)])];
}

function inferredScope(query) {
  const supply = /\b(?:sell|supply|supplier|manufacture|manufacturer|reseller|distributor)\b/i.test(query);
  const service = /\b(?:repair|maintenance|servicing|service|services|installation|amc)\b/i.test(query);
  if (supply === service) return '';
  return supply ? 'supply' : 'service';
}

function closingTime(value) {
  // Reject timezone-dependent browser parsing and impossible dates (e.g. 31 February).
  const date = /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!date) return NaN;
  const [, year, month, day] = date.map(Number);
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return NaN;
  return Date.parse(value);
}

const uniformAccessory = /\b(?:belt|cloth|fabric|button|badge|buckle|footwear|shoe|sock|cap|tie|epaulette|insignia|accessory)\b/;
// Exclude mentions where ‘uniform’ describes an accessory or the intended use
// of fabric. Keep other occurrences: a notice can buy both uniforms and belts.
const accessoryAfterUniform = /\buniform (?:(?:web|woven|leather|waist|cotton|polyester|metal|khaki) )*(?:belt|cloth|fabric|button|badge|buckle|footwear|shoe|sock|cap|tie|epaulette|insignia|accessory)\b/g;
const fabricForUniform = /\b(?:cloth|fabric|material|textile) (?:for |of |to |be |used |in |making |stitching |sewing |the |supply |school |student |police |dress )+uniform\b/g;

function evidenceScore(phrase, fields) {
  const words = phrase.split(' ');
  let best = 0;
  const wantsUniforms = containsPhrase(phrase, 'uniform') && !uniformAccessory.test(phrase);
  for (const original of fields) {
    const field = wantsUniforms ? original.replace(accessoryAfterUniform, ' ').replace(fabricForUniform, ' ') : original;
    if (containsPhrase(field, phrase)) best = Math.max(best, 4 * words.length + Number(field === phrase));
    else if (words.every(word => containsPhrase(field, word))) best = Math.max(best, 2 * words.length);
  }
  return best;
}

export function searchTenders(records, {query = '', scope = '', place = ''} = {}, now = new Date()) {
  const phrases = tradePhrases(query, place);
  const searchTerms = searchSuggestions(phrases);
  if (!phrases.length) return {matches: [], searchTerms};
  const requiredPlace = placeName(place);
  const requiredScope = scope === 'all' ? '' : scope || inferredScope(query);
  const ranked = [];
  for (const notice of records) {
    const closes = closingTime(notice.deadline);
    if (!(closes > Number(now))) continue;
    if (requiredScope && requiredScope !== notice.scope) continue;
    if (requiredPlace && !containsPhrase(placeName(notice.place), requiredPlace)) continue;
    // Curated terms describe what is being bought. A buyer name or incidental
    // site reference such as "construction of a pump house" is not a supply need.
    const fields = (notice.terms?.length ? notice.terms : [notice.title]).map(canonicalText);
    const matchedTerms = [];
    let score = 0;
    for (const {term} of phrases) {
      if (requiredScope==='supply' && term==='paver' &&
          /\b(?:machines?|machinery|laying|installation|fixing|construction)\b/i.test(notice.title)) continue;
      const evidence = evidenceScore(term, fields);
      if (evidence) { matchedTerms.push(term); score += evidence; }
    }
    if (score) ranked.push({notice, matchedTerms, score, closes});
  }
  ranked.sort((a, b) => b.score - a.score || a.closes - b.closes || String(a.notice.id).localeCompare(String(b.notice.id)));
  return {matches: ranked.map(({notice, matchedTerms}) => ({notice, matchedTerms})), searchTerms};
}

export function matchesPlace(listed, requested) {
  const name = placeName(requested);
  return Boolean(name && containsPhrase(placeName(listed), name));
}
