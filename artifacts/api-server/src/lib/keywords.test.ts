import assert from "node:assert/strict";
import { matchesKeywords } from "./keywords";

type Case = { desc: string; text: string; kw: string[]; want: string[] };

const cases: Case[] = [
  { desc: "AV does not match 'available'", text: "products available for delivery", kw: ["AV"], want: [] },
  { desc: "AV equipment matches exact phrase", text: "Supply of AV equipment for conference", kw: ["AV equipment"], want: ["AV equipment"] },
  { desc: "stage does not match 'staging'", text: "IT staging environment setup", kw: ["stage"], want: [] },
  { desc: "stage matches standalone", text: "Provision of stage and rigging for gala dinner", kw: ["stage", "rigging"], want: ["stage", "rigging"] },
  { desc: "performance matches as standalone word (reason it was removed)", text: "Quarterly performance management review", kw: ["performance"], want: ["performance"] },
  { desc: "PA system matches", text: "Hire of PA system for public address", kw: ["PA system", "public address"], want: ["PA system", "public address"] },
  { desc: "event décor matches (accented)", text: "Event décor and draping for year-end function", kw: ["event décor", "draping"], want: ["event décor", "draping"] },
  { desc: "sound does not match 'unsound'", text: "Unsound practices in procurement", kw: ["sound"], want: [] },
  { desc: "LED screen matches", text: "Supply LED screen and LED wall for auditorium", kw: ["LED screen", "LED wall"], want: ["LED screen", "LED wall"] },
  { desc: "generator hire matches", text: "Generator hire for outdoor music festival", kw: ["generator hire"], want: ["generator hire"] },
  { desc: "mixing console matches", text: "Purchase of mixing console and amplifier", kw: ["mixing console", "amplifier"], want: ["mixing console", "amplifier"] },
  { desc: "no match returns empty", text: "Repair of municipal roads and stormwater drains", kw: ["stage", "sound", "lighting"], want: [] },
  { desc: "ceremony matches event tender", text: "Hire of equipment for award ceremony and gala dinner", kw: ["ceremony", "gala"], want: ["ceremony", "gala"] },
  { desc: "decorations matches event tender", text: "TENT, STAGE, GENERATOR, DECORATIONS, CATERING for provincial awareness event", kw: ["decorations", "ceremony", "stage"], want: ["decorations", "stage"] },
  { desc: "event services matches service-oriented tender", text: "Appointment of service provider for entertainment services and event catering", kw: ["event services", "entertainment services", "event catering"], want: ["entertainment services", "event catering"] },
  { desc: "stage hire matches hire tender", text: "Request for quotation: stage hire and sound hire for youth day celebrations", kw: ["stage hire", "sound hire"], want: ["stage hire", "sound hire"] },
];

let passed = 0;
let failed = 0;

for (const { desc, text, kw, want } of cases) {
  const got = matchesKeywords(text, kw);
  const pass = JSON.stringify(got) === JSON.stringify(want);
  if (pass) {
    passed++;
    console.log(`  PASS  ${desc}`);
  } else {
    failed++;
    console.error(`  FAIL  ${desc}`);
    console.error(`        want: ${JSON.stringify(want)}`);
    console.error(`        got:  ${JSON.stringify(got)}`);
  }
}

console.log(`\n${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
