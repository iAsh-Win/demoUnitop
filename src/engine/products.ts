// Product-aware technical intake: field sets modelled on Unitop's public CRP, ETP and ZLD enquiry forms.
import type { ProductKey } from '../data/types';

export interface Field { key: string; label: string; units?: string[]; options?: string[]; req?: boolean; group: string; aliases?: string[] }
export interface Product { key: ProductKey; name: string; short: string; queue: string; docs: string[]; fields: Field[]; blurb: string }

const f = (group: string, key: string, label: string, units: string[] = [], req = false, extra: Partial<Field> = {}): Field => ({ group, key, label, units, req, ...extra });
const yn = { options: ['Yes', 'No'] };

const water = (reqs: string[]) => {
  const r = (k: string) => reqs.includes(k);
  return [
    f('Feed analysis', 'ph', 'pH', ['—'], r('ph')),
    f('Feed analysis', 'tds', 'TDS', ['mg/L', 'g/L', 'ppm', '% w/w'], r('tds'), { aliases: ['total dissolved solids', 'tds'] }),
    f('Feed analysis', 'tss', 'TSS', ['mg/L', 'ppm'], r('tss'), { aliases: ['total suspended solids', 'tss'] }),
    f('Feed analysis', 'bod', 'BOD', ['mg/L', 'ppm'], r('bod'), { aliases: ['biochemical oxygen demand', 'bod'] }),
    f('Feed analysis', 'cod', 'COD', ['mg/L', 'ppm'], r('cod'), { aliases: ['chemical oxygen demand', 'cod'] }),
  ];
};

const zldFields: Field[] = [
  f('Process', 'feedType', 'Feed type', [], true, { options: ['RO reject', 'Process effluent', 'Mother liquor', 'Spent wash', 'Mixed stream'] }),
  f('Process', 'feedFlow', 'Available feed flow', ['m³/day', 'kL/day', 'm³/h'], true, { aliases: ['feed flow', 'flow rate', 'flow'] }),
  f('Process', 'opHours', 'Operating profile', ['h/day'], true, { aliases: ['operating hours'] }),
  f('Process', 'existing', 'Existing RO / treatment process', [], false),
  f('Process', 'objective', 'Recovery / concentration objective', [], true),
  ...water(['ph', 'tds', 'tss', 'cod']),
  f('Ion chemistry', 'hardness', 'Total hardness (as CaCO₃)', ['mg/L', 'ppm'], true, { aliases: ['total hardness', 'hardness'] }),
  f('Ion chemistry', 'sodium', 'Sodium', ['mg/L', 'ppm'], false, { aliases: ['sodium'] }),
  f('Ion chemistry', 'calcium', 'Calcium', ['mg/L', 'ppm'], false, { aliases: ['calcium'] }),
  f('Ion chemistry', 'sulphate', 'Sulphates', ['mg/L', 'ppm'], true, { aliases: ['sulphate', 'sulfate'] }),
  f('Ion chemistry', 'chloride', 'Chlorides', ['mg/L', 'ppm'], true, { aliases: ['chloride'] }),
  f('Ion chemistry', 'bicarbonate', 'Bicarbonates', ['mg/L', 'ppm'], false, { aliases: ['bicarbonate'] }),
  f('Ion chemistry', 'silica', 'Silica', ['mg/L', 'ppm'], true, { aliases: ['silica'] }),
  f('Ion chemistry', 'solvent', 'Low-boiling solvent information', [], false),
];

const crpFields: Field[] = [
  f('Liquor', 'washStrength', 'Wash liquor strength', ['g/L', '°Tw'], true),
  f('Liquor', 'concStrength', 'Concentrated liquor strength required', ['g/L', '°Tw'], true),
  f('Liquor', 'washGen', 'Wash liquor generation', ['kL/day'], true, { aliases: ['wash liquor generation', 'wash liquor'] }),
  f('Liquor', 'solidCaustic', 'Required solid caustic capacity', ['TPD'], true),
  f('Liquor', 'moc', 'Material of construction', [], true, { options: ['SS 304', 'SS 316L', 'Carbon steel', 'Duplex 2205', 'To be advised'] }),
  f('Mercerising', 'clothWidth', 'Cloth width', ['inch', 'cm'], true),
  f('Mercerising', 'speed', 'Merceriser speed', ['m/min'], true),
  f('Mercerising', 'density', 'Cloth density (GSM)', ['g/m²'], true),
  f('Mercerising', 'fabricPerDay', 'Fabric processed per day', ['m/day', 'kg/day'], true),
  f('Mercerising', 'shifts', 'Shifts per day', [], true, { options: ['1', '2', '3'] }),
  f('Mercerising', 'opHours', 'Operating hours', ['h/day'], true),
  f('Mercerising', 'expeller', 'Expeller ratio', ['%'], false),
  f('Mercerising', 'fabricCat', 'Fabric category', [], true, { options: ['Cotton woven', 'Cotton knit', 'Blends', 'Yarn'] }),
  f('Mercerising', 'mercType', 'Mercerising process type', [], true, { options: ['Chain', 'Chainless', 'Knit tubular'] }),
  f('Mercerising', 'mercMake', 'Merceriser manufacturer & type', [], false),
  f('Options', 'weakFilter', 'Weak lye filtration required', [], true, yn),
  f('Options', 'purify', 'Concentrated lye purification required', [], true, yn),
  f('Options', 'scada', 'Advanced instrumentation & data acquisition', [], false, yn),
  f('Utilities', 'steam', 'Available steam pressure', ['bar(g)', 'kg/cm²'], true),
  f('Utilities', 'cwFlow', 'Cooling water flow', ['m³/h'], true),
  f('Utilities', 'cwTemp', 'Cooling water temperature', ['°C'], true),
  f('Utilities', 'hwReq', 'Hot water requirement', ['m³/h'], false),
  f('Utilities', 'hwTemp', 'Hot water temperature', ['°C'], false),
  f('Utilities', 'acidCost', 'Cost of neutralising acid', ['₹/kg'], false),
];

const etpFields: Field[] = [
  f('Process', 'inlet', 'Inlet flow', ['m³/day', 'kL/day'], true, { aliases: ['inlet flow', 'flow rate', 'flow'] }),
  ...water(['ph', 'tds', 'tss', 'bod', 'cod']),
  f('Feed analysis', 'og', 'Oil & grease', ['mg/L', 'ppm'], true, { aliases: ['oil and grease', 'oil & grease', 'o&g'] }),
  f('Feed analysis', 'colour', 'Colour', ['Pt-Co', 'Hazen'], false, { aliases: ['colour', 'color'] }),
  f('Feed analysis', 'temp', 'Temperature', ['°C'], true, { aliases: ['temperature'] }),
  f('Sampling', 'sampleDate', 'Sampling date', [], true, { aliases: ['sampling date', 'sample date'] }),
  f('Sampling', 'sampleId', 'Sample identification', [], true, { aliases: ['sample id', 'sample identification'] }),
  f('Sampling', 'outcome', 'Desired treatment outcome', [], true),
  f('Sampling', 'constraints', 'Site constraints', [], false),
  f('Sampling', 'existing', 'Existing treatment process', [], false),
];

const evapCommon = zldFields.filter((x) => !['bicarbonate', 'sodium'].includes(x.key));

export const PRODUCTS: Record<ProductKey, Product> = {
  CRP: { key: 'CRP', short: 'CRP', name: 'Caustic Recovery Plant', queue: 'Textile process engineering', docs: ['Wash liquor / water test report', 'Merceriser data sheet'], fields: crpFields, blurb: 'Recover and concentrate caustic from mercerizer wash liquor.' },
  ETP: { key: 'ETP', short: 'WWTP / ETP', name: 'Wastewater Treatment Plant', queue: 'Water treatment engineering', docs: ['Effluent laboratory report', 'Site layout'], fields: etpFields, blurb: 'Effluent treatment for reuse or compliant discharge.' },
  ZLD: { key: 'ZLD', short: 'ZLD', name: 'Zero Liquid Discharge System', queue: 'Evaporation & ZLD engineering', docs: ['Water analysis report', 'Process flow description'], fields: zldFields, blurb: 'Integrated ETP, RO, evaporation and drying.' },
  MEE: { key: 'MEE', short: 'MEE', name: 'Multiple Effect Evaporator', queue: 'Evaporation & ZLD engineering', docs: ['Water analysis report', 'Steam & utility data'], fields: [...evapCommon, f('Utilities', 'steam', 'Available steam pressure', ['bar(g)', 'kg/cm²'], true), f('Utilities', 'cwTemp', 'Cooling water temperature', ['°C'], true)], blurb: 'Concentrate high-TDS RO reject ahead of drying.' },
  MVRE: { key: 'MVRE', short: 'MVRE', name: 'Mechanical Vapour Recompression Evaporator', queue: 'Evaporation & ZLD engineering', docs: ['Water analysis report', 'Electrical load availability'], fields: [...evapCommon, f('Utilities', 'power', 'Available connected power', ['kW'], true), f('Utilities', 'bpe', 'Boiling point elevation (if known)', ['°C'], false)], blurb: 'Energy-efficient evaporation by recompressing vapour.' },
  CRYS: { key: 'CRYS', short: 'Crystallizer', name: 'Crystallizer', queue: 'Evaporation & ZLD engineering', docs: ['Salt composition report', 'Solubility data'], fields: [...evapCommon, f('Utilities', 'saltType', 'Target salt', [], true)], blurb: 'Continuous crystallisation with centrifuge separation.' },
  ATFD: { key: 'ATFD', short: 'ATFD', name: 'Agitated Thin Film Dryer', queue: 'Drying systems engineering', docs: ['Concentrate analysis report', 'Rheology / viscosity note'], fields: [
    f('Process', 'feedFlow', 'Feed rate', ['kg/h', 'm³/day'], true, { aliases: ['feed rate', 'feed flow'] }), f('Process', 'solids', 'Feed total solids', ['% w/w'], true, { aliases: ['total solids'] }),
    f('Process', 'moisture', 'Required product moisture', ['% w/w'], true), f('Process', 'viscosity', 'Viscosity at feed temperature', ['cP'], false),
    f('Process', 'nature', 'Product nature', [], true, { options: ['Free flowing', 'Sticky', 'Hygroscopic', 'Heat sensitive'] }), ...water(['ph']),
    f('Utilities', 'steam', 'Available steam pressure', ['bar(g)', 'kg/cm²'], true), f('Ion chemistry', 'chloride', 'Chlorides', ['mg/L', 'ppm'], true, { aliases: ['chloride'] }), f('Ion chemistry', 'solvent', 'Low-boiling solvent information', [], false)], blurb: 'Dry concentrate to a handleable solid.' },
  STRIP: { key: 'STRIP', short: 'Stripping column', name: 'Stripping Column', queue: 'Distillation & solvent engineering', docs: ['Solvent analysis (GC) report', 'Flame-proof area classification'], fields: [
    f('Process', 'feedFlow', 'Feed flow', ['m³/day', 'kL/day', 'm³/h'], true, { aliases: ['feed flow', 'flow rate'] }), f('Process', 'solventName', 'Solvent(s) present', [], true),
    f('Process', 'solventConc', 'Solvent concentration in feed', ['% w/w', 'mg/L'], true), f('Process', 'target', 'Target outlet concentration', ['mg/L', 'ppm'], true), ...water(['ph', 'tds', 'cod']),
    f('Utilities', 'steam', 'Available steam pressure', ['bar(g)', 'kg/cm²'], true), f('Utilities', 'area', 'Hazardous area classification', [], true, { options: ['Zone 1', 'Zone 2', 'Safe area', 'To be confirmed'] })], blurb: 'Remove solvents before ETP, RO and evaporation.' },
  UAC24: { key: 'UAC24', short: 'UAC24', name: 'UAC24 Chemical Programme', queue: 'Chemical applications', docs: ['Process water report'], fields: [
    f('Process', 'system', 'Application system', [], true), f('Process', 'inlet', 'Process volume', ['m³/day', 'kL/day'], true, { aliases: ['flow rate', 'process volume'] }), ...water(['ph', 'tds']), f('Process', 'outcome', 'Desired outcome', [], true)], blurb: 'Chemistry to reduce waste generation and optimise energy.' },
};

export const PRODUCT_KEYS = Object.keys(PRODUCTS) as ProductKey[];

export const SAMPLE_REPORT = `ASTRA ENVIRO LABS (FICTIONAL DEMO LABORATORY)
Water Analysis Report            Report No: AEL/DEMO/2611
Client: Northwind Pharma (demo)  Sample ID: SMP-RO-REJ-04
Sampling Date: 2026-11-18        Reported: 2026-11-24
Sample: RO reject, combined header
------------------------------------------------------------
Parameter                     Result        Unit
------------------------------------------------------------
pH                            7.8           -
Total Dissolved Solids        38.4          g/L
Total Suspended Solids        210           mg/L
Chemical Oxygen Demand        4250          mg/L
BOD (3 day, 27 C)             860           mg/L
Total Hardness as CaCO3       1180          mg/L
Chloride                      14600         mg/L
Sulphate                      5200          mg/L
Sodium                        11900         mg/L
Calcium                       310           mg/L
Silica                        ~ 90 (illegible)
Feed flow (stated by client)  180           m3/day
------------------------------------------------------------
Remarks: Silica value partially illegible on field sheet.
Bicarbonate not tested.
`;

export interface Extraction { key: string; label: string; value: string; unit: string; confidence: number; line: number; flag?: string }

/** Deterministic text extraction: matches checklist aliases line by line. Nothing is inferred or converted. */
export function extractReport(text: string, product: ProductKey): { items: Extraction[]; missed: Field[]; date?: string } {
  const lines = text.split(/\r?\n/);
  const items: Extraction[] = [];
  const date = text.match(/sampl\w*\s*date\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/i)?.[1];
  for (const field of PRODUCTS[product].fields) {
    const aliases = field.key === 'ph' ? ['ph'] : field.aliases;
    if (!aliases) continue;
    for (let i = 0; i < lines.length; i++) {
      const low = lines[i].toLowerCase();
      const alias = aliases.find((a) => new RegExp(`(^|[^a-z])${a.replace(/[&]/g, '\\&')}([^a-z]|$)`, 'i').test(low));
      if (!alias) continue;
      let rest = lines[i].slice(low.indexOf(alias) + alias.length).replace(/\(.*?\)/g, (m) => (/\d/.test(m) && !/illegible/i.test(m) ? ' ' : m)).replace(/as\s+caco3/i, ' ');
      if (field.key === 'sampleDate' || field.key === 'sampleId') {
        const v = rest.match(/[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]+)/i)?.[1];
        if (v) { items.push({ key: field.key, label: field.label, value: v, unit: '', confidence: 96, line: i }); break; }
        continue;
      }
      const m = rest.match(/(~|<|>)?\s*(\d[\d,]*(?:\.\d+)?)\s*(mg\/l|g\/l|ppm|m3\/day|m³\/day|kl\/day|m3\/h|%|°c|deg c|pt-co|hazen|kg\/h)?/i);
      if (!m) continue;
      const unclear = /illegible|approx|~|<|>|\?/i.test(lines[i]);
      const rawUnit = (m[3] || '').toLowerCase();
      const unit = ({ 'mg/l': 'mg/L', 'g/l': 'g/L', ppm: 'ppm', 'm3/day': 'm³/day', 'm³/day': 'm³/day', 'kl/day': 'kL/day', 'm3/h': 'm³/h', '%': '% w/w', '°c': '°C', 'deg c': '°C', 'pt-co': 'Pt-Co', hazen: 'Hazen', 'kg/h': 'kg/h' } as Record<string, string>)[rawUnit] ?? (field.key === 'ph' ? '—' : '');
      let flag: string | undefined; let confidence = 97;
      if (unclear) { flag = 'Value marked uncertain in source — confirm with laboratory'; confidence = 41; }
      else if (!unit) { flag = 'No unit found beside value — not assumed'; confidence = 55; }
      else if (field.units?.length && unit !== field.units[0] && field.units[0] !== '—') { flag = `Reported in ${unit}; form default is ${field.units[0]}. Value kept as reported.`; confidence = 82; }
      if (/client|stated/i.test(lines[i])) { confidence = Math.min(confidence, 74); flag = flag ?? 'Client-stated figure, not a measured result'; }
      items.push({ key: field.key, label: field.label, value: m[2].replace(/,/g, ''), unit, confidence, line: i, flag });
      break;
    }
  }
  const missed = PRODUCTS[product].fields.filter((fl) => fl.aliases && !items.some((x) => x.key === fl.key));
  return { items, missed, date };
}
