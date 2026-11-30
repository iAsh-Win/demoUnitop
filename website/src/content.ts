// Company facts from unitopaquacare.com (Nov 2026) — confirm with Unitop before publishing.
// Footage: Pexels (free licence), re-encoded into short loops under /public/media.

const m = (n: string) => ({ src: `./media/${n}.mp4`, poster: `./media/${n}.jpg` });
export const MEDIA = {
  hero: m('tanks'),
  drop: m('drop'),
  welding: m('welding'),
  clarifier: m('clarifier'),
  valves: m('cutting'),
  bubbles: m('bubbles'),
  vessels: m('hero'),
  lab: m('lab'),
  refinery: m('refinery'),
  textile: m('textile'),
};

export const NAV = [
  { label: 'Technology', href: '#technology' },
  { label: 'Process', href: '#process' },
  { label: 'Industries', href: '#industries' },
  { label: 'Company', href: '#company' },
];

export const TECHNOLOGIES = [
  { code: 'MVRE', name: 'Mechanical Vapour Recompression evaporators', body: 'Vapour is compressed and reused as the heating medium — the lowest-energy route to concentrate effluent.', media: MEDIA.vessels },
  { code: 'MEE', name: 'Multiple Effect Evaporators for high-TDS RO reject', body: 'Cascaded effects reuse each stage’s vapour, concentrating RO reject before drying.', media: MEDIA.valves },
  { code: 'ATFD', name: 'Agitated Thin Film Dryers for free-flowing solids', body: 'A wiped thin film turns concentrate into dry, free-flowing solids in a single pass.', media: MEDIA.welding },
  { code: 'CRY', name: 'Continuous Crystallizers for salt recovery', body: 'Chilled slurry goes to a pusher centrifuge, separating clean salt from mother liquor.', media: MEDIA.clarifier },
  { code: 'CRP', name: 'Caustic Recovery Plants for textile mercerising', body: 'Weak caustic from mercerizer wash liquor is concentrated and recycled straight back.', media: MEDIA.textile },
  { code: 'WWTP', name: 'Wastewater & effluent treatment plants', body: 'Effluent treatment engineered to the stream, as the first stage of a closed loop.', media: MEDIA.hero },
  { code: 'STC', name: 'Stripping Columns for solvent-laden streams', body: 'Strips solvents from streams that bypass ETP and RO, before they reach the evaporator.', media: MEDIA.lab },
];

export const FEATURES = [
  { title: 'Recover water, not just treat it.', body: 'Evaporator condensate returns to your process as reusable water — the cheapest litre is the one you already paid for.' },
  { title: 'Reach zero liquid discharge.', body: 'Evaporation, crystallisation and drying close the loop, so nothing leaves the site as liquid effluent.' },
  { title: 'Cut steam and energy demand.', body: 'MVR recompresses its own vapour as the heating medium — the most thermodynamically efficient route to concentrate.' },
  { title: 'Run it one-touch.', body: 'Automated plants with real-time MIS, remote control and mobile alerts keep operators ahead of the process.' },
];

export const CERTS: [string, string][] = [['ISO 9001:2015', 'Quality'], ['ISO 14001:2015', 'Environment'], ['ISO 45001:2018', 'Safety'], ['CE · PED', 'Europe'], ['ASME VIII', 'Pressure vessels'], ['EAC', 'Eurasia']];

export const STATS = [
  { value: 600, suffix: '+', label: 'Evaporation plants supplied' },
  { value: 950, suffix: '+', label: 'Industrial clients served' },
  { value: 22, suffix: '', label: 'Countries with running plants' },
  { value: 10, suffix: '', label: 'Plants fabricated per month, at capacity' },
  { value: 1974, suffix: '', label: 'Engineering water recovery since' },
];

export const INDUSTRIES = [
  { name: 'Textiles', note: 'Caustic recovery & dye-house ZLD', media: MEDIA.textile },
  { name: 'Pharmaceuticals', note: 'Solvent stripping & high-COD streams', media: MEDIA.lab },
  { name: 'Chemicals & food', note: 'Concentration & salt recovery', media: MEDIA.vessels },
  { name: 'Refineries', note: 'Spent caustic & process water', media: MEDIA.refinery },
];

export const CONTACT = {
  phone: '+91 22 4192 9300',
  linkedin: 'https://www.linkedin.com/company/unitopaquacare',
  offices: [
    { name: 'Head office', lines: ['501, Dosti Pinnacle, Road No. 22', 'Wagle Estate, Thane 400 604', 'Maharashtra, India'] },
    { name: 'Export unit (SEZ)', lines: ['Survey No. 281, 282, 849, Vankas Village', 'Umbergaon, Valsad 396 150', 'Gujarat, India'] },
  ],
};

// Pinned "journey" scene — one chapter per stage of a ZLD plant.
export const JOURNEY = [
  {
    n: '01', name: 'Characterise', title: 'Every stream starts in the lab.',
    body: 'Dissolved solids, organic load, solvents and scaling salts are measured before a single drawing is made — the plant is designed around your chemistry, not a catalogue.',
    stats: [['TDS', 'dissolved solids'], ['COD', 'organic load'], ['pH', 'scaling risk']],
    status: ['Stream', 'Raw effluent · sampled'], media: MEDIA.lab,
  },
  {
    n: '02', name: 'Concentrate', title: 'Boil it down. Keep the water.',
    body: 'Multiple effect and MVR evaporators concentrate the reject. Every kilogram of vapour condensed becomes clean water returned to your process.',
    stats: [['MEE', 'multiple effect'], ['MVR', 'vapour recompression'], ['H₂O', 'condensate reused']],
    status: ['State', 'Concentrating · evaporator'], media: MEDIA.valves,
  },
  {
    n: '03', name: 'Crystallise', title: 'Salt out. Liquor separated.',
    body: 'Supersaturated concentrate crystallises continuously; a pusher centrifuge separates clean salt from the mother liquor.',
    stats: [['24/7', 'continuous operation'], ['Pusher', 'centrifuge'], ['NaCl', 'recoverable salts']],
    status: ['State', 'Crystallising · centrifuge'], media: MEDIA.clarifier,
  },
  {
    n: '04', name: 'Reuse', title: 'Nothing leaves as liquid.',
    body: 'Agitated thin film dryers turn what remains into free-flowing solids. Water goes back to the process. The loop is closed.',
    stats: [['0', 'liquid discharge'], ['ATFD', 'thin film dryer'], ['Loop', 'closed']],
    status: ['Output', 'Reuse-grade water'], media: MEDIA.bubbles,
  },
];

export const COMPARE = {
  left: {
    title: 'Conventional treatment', sub: 'Compliant, but water still leaves the site.',
    rows: ['Treats effluent to discharge limits', 'RO reject leaves the boundary wall', 'Salts end up as sludge or in rivers', 'Fresh water bought in every day'],
  },
  right: {
    title: 'Unitop zero liquid discharge', sub: 'Every litre recovered, every salt accounted for.',
    rows: ['Recovers water for reuse in the process', 'Nothing leaves the site as liquid', 'Salts recovered as dry, free-flowing solids', 'Condensate replaces fresh-water intake'],
  },
};
