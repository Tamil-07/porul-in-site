import { tenderNotices } from "../data/tender-notices.mjs";
import { fitNotes } from "./tender-fit.mjs";

const noticePatterns = {
  bid: /^GEM\/\d{4}\/(?:B|R|RA)\/\d{1,12}$/i,
  "tn-tender": /^\d{4}_[A-Z0-9][A-Z0-9-]{0,39}_\d{1,12}_\d{1,4}$/i,
};

function closingTime(value) {
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!match) return "";
  const calendarDay = new Date(match[1] + "T00:00:00Z");
  if (Number.isNaN(calendarDay.getTime()) || calendarDay.toISOString().slice(0, 10) !== match[1]) return "";
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "Asia/Kolkata",
  }).format(instant) + " IST";
}

export function tenderEnquiryText(params) {
  const service = params.get("service");
  if (service !== "bid" && service !== "tn-tender") return "";
  const notice = params.get("notice") ?? "";
  if (!noticePatterns[service].test(notice) || notice.trim() !== notice) return "";
  const label = service === "bid" ? "GeM bid" : "Tamil Nadu tender";
  const lines = [`Please review ${label} ${notice}.`];
  const closes = closingTime(params.get("closes") ?? "");
  if (closes) lines.push(`Closing time to confirm on the portal: ${closes}.`);
  const record = tenderNotices.find(candidate => candidate.id === notice);
  if (record) lines.push("Source: " + record.source);
  else if (service === "tn-tender") lines.push("Indexed notice: https://tenders.reclaimchennai.city/tender/" + notice);
  const answers = params.get("fit");
  if (!answers?.startsWith('w') || service==='tn-tender') lines.push(...fitNotes(answers));
  return lines.join("\n");
}

export function searchEnquiryText(service, fragment) {
  if (service !== 'other') return '';
  const params = new URLSearchParams(fragment);
  const clean = (name, limit) => (params.get(name) || '').replace(/\s+/g, ' ').trim().slice(0, limit);
  const trade = clean('trade', 160);
  if (!trade) return '';
  const portal = params.get('portal');
  const where = portal === 'GeM' ? 'GeM bids' : portal === 'TN Tenders' ? 'Tamil Nadu tenders' : 'GeM or Tamil Nadu tenders';
  const lines = ['Could Porul help me look for ' + where + '?', 'My product or service: ' + trade];
  const types = new Map([['supply', 'Supply of goods'], ['service', 'Services'], ['works', 'Works contracts']]);
  const scope = types.get(params.get('scope'));
  if (scope) lines.push('Type of work: ' + scope);
  const place = clean('place', 80);
  if (place) lines.push('Where I can work or deliver: ' + place);
  return lines.join('\n');
}
