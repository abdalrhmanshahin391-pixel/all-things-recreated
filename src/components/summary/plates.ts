/**
 * The drawing on a summary's cover. The first line whose words are in the title (or the subject and the
 * course it came from) gives its drawing; a title that names nothing we have drawn gets the microscope.
 * The files are drawn by us, in the hand of the sign-in screens. heart, brain, hand, key and print are
 * those screens' own.
 */
export type Plate = { file: string; name: string };

const plate = (file: string, name: string): Plate => ({ file, name });
const MICROSCOPE = plate("/plates/microscope.svg", "A microscope");

const PLATES: [RegExp, Plate][] = [
  [
    /\b(kidney|renal|nephr|glomerul|urin|urolog|bladder|dialysis|diure|electrolyte|acid.base)/i,
    plate("/plates/kidney.svg", "A kidney, cut open"),
  ],
  [
    /\b(lung|pulmon|respirat|pneumo|asthma|copd|bronch|pleur|tubercul|airway|ventilat)/i,
    plate("/plates/lungs.svg", "The lungs"),
  ],
  [
    /\b(eye|ophthalm|ocular|retin|glaucoma|cataract|cornea|vision|optic)/i,
    plate("/plates/eye.svg", "An eye, cut through"),
  ],
  [
    /\b(stroke|brain|neuro|cerebr|cerebell|mening|epilep|seizure|psychi|depress|schizo|dementia|parkinson|spinal|cranial|cns)/i,
    plate("/sign-in/brain.svg", "The brain"),
  ],
  [
    /\b(obstet|gyn|uter|ovar|pregnan|menstr|cervi(x|cal ca)|placent|labou?r|contracept|reproduct|preeclampsia|endometri)/i,
    plate("/plates/womb.svg", "The womb, tubes and ovaries"),
  ],
  [
    /\b(pharmac|drug|antibiotic|dose|dosing|toxicolog|poison|overdose|anticoagul|opioid|nsaid)/i,
    plate("/plates/pills.svg", "A bottle, a capsule and tablets"),
  ],
  [
    /\b(microb|bacter|virus|viral|virolog|infect|sepsis|septic|fung|parasit|staph|strep|hiv|covid|influenza|malaria)/i,
    plate("/plates/microbe.svg", "Bacteria and a phage"),
  ],
  [
    /\b(blood|h(a)?emat|h(a)?emo|an(a)?emi|leuk(a)?emi|lymphom|coagul|platelet|transfus|immun|thalass|sickle)/i,
    plate("/plates/blood.svg", "Blood cells"),
  ],
  [
    /\b(heart|cardi|coronary|myocard|infarct|angina|arrhythm|ecg|ekg|valv|aort|hypertens|vascul|atrial|ventric|shock)/i,
    plate("/sign-in/heart.svg", "The heart"),
  ],
  [
    /\b(stomach|gastr|liver|hepat|cirrho|bile|bilia|gallbl|cholecyst|pancrea|bowel|intestin|colon|colitis|crohn|appendic|digest|abdom|peptic|(o)?esophag|gi\b)/i,
    plate("/plates/belly.svg", "The liver and the stomach"),
  ],
  [
    /\b(bone|skelet|fractur|orthop|joint|arthrit|limb|hand\b|wrist|muscul|muscle|osteo|rheumat|anatom)/i,
    plate("/sign-in/hand.svg", "The bones of the hand"),
  ],
  [
    /\b(skin|dermat|rash|eczema|psoria|melanom|burns?\b|wound)/i,
    plate("/sign-in/print.svg", "A fingerprint"),
  ],
  [
    /\b(biochem|enzym|metabol|chemi|protein|amino|genet|dna|rna|molecul|vitamin|diabet|insulin|glucose)/i,
    plate("/sign-in/key.svg", "A key and its enzyme"),
  ],
];

export function plateFor(...words: (string | null | undefined)[]): Plate {
  // the title decides first; what it came from only helps when the title says nothing
  for (const text of words) {
    const hit = text && PLATES.find(([is]) => is.test(text));
    if (hit) return hit[1];
  }
  return MICROSCOPE;
}
