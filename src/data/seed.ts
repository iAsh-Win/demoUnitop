// Entirely synthetic demo dataset. Customers, people, vendors, orders and equipment are fictional.
import type { DB, User, Customer, Activity, Doc, DocStatus, Param, Basis, Rule, Operation, Project, Revision, ProductKey } from './types';
import { PRODUCTS, SAMPLE_REPORT } from '../engine/products';
import { addDays, TODAY } from '../engine/core';

const U = (id: string, name: string, role: User['role'], title: string, extra: Partial<User> = {}): User =>
  ({ id, name, role, title, email: `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@demo.invalid`, active: true, ...extra });

export const users: User[] = [
  U('USR-01', 'Arjun Mehta', 'exec', 'Director — Projects', { approvalLimit: 100_000_000 }),
  U('USR-02', 'Priya Nair', 'sales', 'Regional Sales Manager', { approvalLimit: 5_000_000 }),
  U('USR-03', 'Dr. Kiran Deshpande', 'process', 'Head — Process Engineering'),
  U('USR-04', 'Sameer Kulkarni', 'design', 'Lead — Mechanical Design'),
  U('USR-05', 'Rohit Sharma', 'pm', 'Senior Project Manager'),
  U('USR-06', 'Neha Joshi', 'procurement', 'Procurement Lead'),
  U('USR-07', 'Mahesh Pawar', 'stores', 'Stores In-charge'),
  U('USR-08', 'Vikram Patil', 'production', 'Works Manager'),
  U('USR-09', 'Anjali Rao', 'quality', 'QA/QC Manager'),
  U('USR-10', 'Imran Shaikh', 'dispatch', 'Logistics Coordinator'),
  U('USR-11', 'Suresh Iyer', 'site', 'Commissioning Manager'),
  U('USR-12', 'Kavita Menon', 'service', 'Service Manager'),
  U('USR-13', 'Deepak Agarwal', 'finance', 'Finance Controller'),
  U('USR-14', 'Ravi Krishnan', 'customer', 'Plant Head, Aster Specialty Chemicals', { orgId: 'CUS-001' }),
  U('USR-15', 'Farhan Qureshi', 'supplier', 'Sales Desk, Veloce Process Pumps', { orgId: 'SUP-001' }),
  U('USR-16', 'TechSentinals Admin', 'admin', 'System Administrator'),
];

const contact = (name: string, role: string) => ({ name, role, email: `${name.split(' ')[0].toLowerCase()}@demo-customer.invalid`, phone: '+91 90000 0' + (1000 + name.length * 37), pref: 'Email' });
const cust = (id: string, name: string, industry: string, type: string, city: string, region: string, contacts: [string, string][], plant: string, extra: Partial<Customer> = {}): Customer => ({
  id, name, industry, type, city, country: 'India', region, territory: region + ' India', gstin: `27DEMO${id.slice(-3)}F1Z5`, website: name.toLowerCase().split(' ')[0] + '.demo.invalid',
  owner: 'Priya Nair', address: `Plot 14, Industrial Estate, ${city}`, profile: `${industry} ${type.toLowerCase()} (fictional demo account).`,
  contacts: contacts.map(([n, r]) => contact(n, r)), plants: [{ id: id + '-P1', name: plant, location: city }], ...extra,
});

const customers: Customer[] = [
  cust('CUS-001', 'Aster Specialty Chemicals', 'Specialty chemicals', 'End user', 'Dahej', 'West', [['Ravi Krishnan', 'Plant Head'], ['Meera Shah', 'Purchase Manager'], ['Amit Desai', 'EHS Lead']], 'Dahej Unit II', { profile: 'Fictional specialty-chemical manufacturer expanding effluent recovery at its Dahej unit.' }),
  cust('CUS-002', 'Meridian Textile Mills', 'Textile processing', 'End user', 'Surat', 'West', [['Harsh Vora', 'Technical Director'], ['Nisha Patel', 'Purchase']], 'Pandesara Process House'),
  cust('CUS-003', 'Saffron Dyechem Industries', 'Dyes & intermediates', 'End user', 'Vapi', 'West', [['Jignesh Modi', 'GM Operations']], 'Vapi GIDC Works'),
  cust('CUS-004', 'Kaveri Distilleries', 'Distillery', 'End user', 'Mandya', 'South', [['S. Ramesh', 'Unit Head'], ['Latha Gowda', 'Utilities Manager']], 'Mandya Distillery'),
  cust('CUS-005', 'Northwind Pharma Labs', 'Pharmaceuticals', 'End user', 'Hyderabad', 'South', [['Dr. Farah Ali', 'VP Manufacturing']], 'Jeedimetla API Plant'),
  cust('CUS-006', 'Indus Process Consultants', 'Engineering consultancy', 'Consultant', 'Pune', 'West', [['Nitin Gokhale', 'Principal Consultant']], 'Pune Office'),
  cust('CUS-007', 'Orbit EPC Projects', 'EPC contracting', 'EPC', 'Chennai', 'South', [['Karthik V', 'Package Manager']], 'Chennai HQ'),
  cust('CUS-008', 'Sutlej Fabrics', 'Textile processing', 'End user', 'Ludhiana', 'North', [['Gurpreet Singh', 'Director']], 'Ludhiana Mill'),
  cust('CUS-009', 'Aster Speciality Chemical Pvt', 'Specialty chemicals', 'End user', 'Dahej', 'West', [['Meera Shah', 'Purchase']], 'Dahej', { duplicateFlag: 'CUS-001', profile: 'Imported from an exhibition lead list.' }),
];

const A = (id: string, projectId: string, name: string, dept: string, owner: string, start: string, end: string, days: number, deps: string[], extra: Partial<Activity> = {}): Activity =>
  ({ id, projectId, name, dept, owner, kind: 'task', start, end, days, deps, ...extra });

const activities: Activity[] = [
  A('UA026-A01', 'UA-DEMO-026', 'Contract kick-off', 'Project', 'Rohit Sharma', '2026-07-15', '2026-07-24', 8, [], { done: '2026-07-24' }),
  A('UA026-A02', 'UA-DEMO-026', 'Process design & P&ID approval', 'Process', 'Dr. Kiran Deshpande', '2026-07-25', '2026-08-28', 30, ['UA026-A01'], { done: '2026-08-27' }),
  A('UA026-A03', 'UA-DEMO-026', 'Calandria GA drawing approval', 'Design', 'Sameer Kulkarni', '2026-08-10', '2026-09-10', 30, ['UA026-A01'], { kind: 'drawing', ref: 'UA026-GA-101', done: '2026-09-12' }),
  A('UA026-A04', 'UA-DEMO-026', 'Vapour separator drawing approval (Rev C)', 'Design', 'Sameer Kulkarni', '2026-10-20', '2026-11-24', 25, ['UA026-A02'], { kind: 'drawing', ref: 'UA026-GA-201', milestone: true }),
  A('UA026-A05', 'UA-DEMO-026', 'BOM release', 'Design', 'Sameer Kulkarni', '2026-09-01', '2026-09-15', 14, ['UA026-A02'], { done: '2026-09-14' }),
  A('UA026-A06', 'UA-DEMO-026', 'Purchase requisitions & RFQ', 'Procurement', 'Neha Joshi', '2026-09-10', '2026-09-30', 20, ['UA026-A05'], { done: '2026-09-29' }),
  A('UA026-A07', 'UA-DEMO-026', 'Plate & tube material receipt', 'Stores', 'Mahesh Pawar', '2026-10-01', '2026-11-05', 35, ['UA026-A06'], { done: '2026-11-06' }),
  A('UA026-A08', 'UA-DEMO-026', 'Duplex plate material certificate verification', 'Quality', 'Anjali Rao', '2026-11-06', '2026-12-04', 3, ['UA026-A07'], { kind: 'cert', ref: 'MTC-DEMO-117' }),
  A('UA026-A09', 'UA-DEMO-026', 'Recirculation pump delivery', 'Procurement', 'Neha Joshi', '2026-10-01', '2026-11-26', 56, ['UA026-A06'], { kind: 'po', ref: 'PO-DEMO-0412', milestone: true }),
  A('UA026-A10', 'UA-DEMO-026', 'Calandria fabrication (WO-026-01)', 'Manufacturing', 'Vikram Patil', '2026-10-15', '2026-12-08', 20, ['UA026-A03', 'UA026-A07'], { kind: 'workorder', ref: 'WO-026-01' }),
  A('UA026-A11', 'UA-DEMO-026', 'Vapour separator fabrication (WO-026-02)', 'Manufacturing', 'Vikram Patil', '2026-11-18', '2026-12-10', 16, ['UA026-A04', 'UA026-A07'], { kind: 'workorder', ref: 'WO-026-02' }),
  A('UA026-A12', 'UA-DEMO-026', 'Pump skid assembly (WO-026-03)', 'Manufacturing', 'Vikram Patil', '2026-11-28', '2026-12-09', 8, ['UA026-A05', 'UA026-A09'], { kind: 'workorder', ref: 'WO-026-03' }),
  A('UA026-A13', 'UA-DEMO-026', 'Final inspection & hydrotest', 'Quality', 'Anjali Rao', '2026-12-11', '2026-12-16', 5, ['UA026-A08', 'UA026-A10', 'UA026-A11', 'UA026-A12'], { kind: 'inspection', ref: 'INSP-026-04' }),
  A('UA026-A14', 'UA-DEMO-026', 'Quality release & dossier', 'Quality', 'Anjali Rao', '2026-12-17', '2026-12-18', 2, ['UA026-A13'], { kind: 'release' }),
  A('UA026-A15', 'UA-DEMO-026', 'Dispatch to site', 'Logistics', 'Imran Shaikh', '2026-12-19', '2026-12-22', 4, ['UA026-A14'], { kind: 'dispatch', ref: 'SHP-DEMO-026', milestone: true }),
  A('UA026-A16', 'UA-DEMO-026', 'Site installation', 'Site', 'Suresh Iyer', '2026-12-28', '2027-01-20', 22, ['UA026-A15'], { kind: 'install', ref: 'COM-DEMO-026' }),
  A('UA026-A17', 'UA-DEMO-026', 'Commissioning & performance test', 'Site', 'Suresh Iyer', '2027-01-21', '2027-02-05', 15, ['UA026-A16'], { kind: 'commission', ref: 'COM-DEMO-026', milestone: true }),

  A('UA019-A01', 'UA-DEMO-019', 'Design & GA approval', 'Design', 'Sameer Kulkarni', '2026-08-05', '2026-09-20', 40, [], { done: '2026-09-18' }),
  A('UA019-A02', 'UA-DEMO-019', 'Material procurement', 'Procurement', 'Neha Joshi', '2026-09-21', '2026-11-10', 45, ['UA019-A01'], { done: '2026-11-08' }),
  A('UA019-A03', 'UA-DEMO-019', 'CRP effect bodies fabrication', 'Manufacturing', 'Vikram Patil', '2026-10-20', '2026-12-18', 34, ['UA019-A02'], { kind: 'workorder', ref: 'WO-019-01' }),
  A('UA019-A04', 'UA-DEMO-019', 'Inspection & release', 'Quality', 'Anjali Rao', '2026-12-21', '2026-12-30', 8, ['UA019-A03'], { kind: 'release' }),
  A('UA019-A05', 'UA-DEMO-019', 'Dispatch', 'Logistics', 'Imran Shaikh', '2027-01-02', '2027-01-08', 6, ['UA019-A04'], { kind: 'dispatch', ref: 'SHP-DEMO-019', milestone: true }),
  A('UA019-A06', 'UA-DEMO-019', 'Commissioning', 'Site', 'Suresh Iyer', '2027-01-15', '2027-02-26', 40, ['UA019-A05'], { kind: 'commission', ref: 'COM-DEMO-019', milestone: true }),

  A('UA014-A01', 'UA-DEMO-014', 'Engineering & procurement', 'Project', 'Rohit Sharma', '2026-03-01', '2026-07-15', 130, [], { done: '2026-07-20' }),
  A('UA014-A02', 'UA-DEMO-014', 'MVRE fabrication', 'Manufacturing', 'Vikram Patil', '2026-06-01', '2026-09-15', 100, ['UA014-A01'], { done: '2026-09-22' }),
  A('UA014-A03', 'UA-DEMO-014', 'Dispatch', 'Logistics', 'Imran Shaikh', '2026-09-20', '2026-09-30', 8, ['UA014-A02'], { kind: 'dispatch', ref: 'SHP-DEMO-014', done: '2026-10-06' }),
  A('UA014-A04', 'UA-DEMO-014', 'Site installation', 'Site', 'Suresh Iyer', '2026-10-10', '2026-11-12', 30, ['UA014-A03'], { kind: 'install', ref: 'COM-DEMO-014', done: '2026-11-16' }),
  A('UA014-A05', 'UA-DEMO-014', 'Commissioning & acceptance', 'Site', 'Suresh Iyer', '2026-11-16', '2026-12-05', 5, ['UA014-A04'], { kind: 'commission', ref: 'COM-DEMO-014', milestone: true }),

  A('UA031-A01', 'UA-DEMO-031', 'Process data sheet', 'Process', 'Dr. Kiran Deshpande', '2026-10-20', '2026-11-15', 20, [], { done: '2026-11-13' }),
  A('UA031-A02', 'UA-DEMO-031', 'Column GA drawing approval', 'Design', 'Sameer Kulkarni', '2026-11-05', '2026-11-27', 20, ['UA031-A01'], { kind: 'drawing', ref: 'UA031-GA-001', milestone: true }),
  A('UA031-A03', 'UA-DEMO-031', 'Long-lead material ordering', 'Procurement', 'Neha Joshi', '2026-11-28', '2026-12-20', 20, ['UA031-A02']),
  A('UA031-A04', 'UA-DEMO-031', 'Column fabrication', 'Manufacturing', 'Vikram Patil', '2026-12-21', '2027-02-20', 60, ['UA031-A03'], { kind: 'workorder', ref: 'WO-031-01' }),
  A('UA031-A05', 'UA-DEMO-031', 'Dispatch', 'Logistics', 'Imran Shaikh', '2027-02-22', '2027-03-05', 10, ['UA031-A04'], { kind: 'dispatch', milestone: true }),

  A('UA008-A01', 'UA-DEMO-008', 'Engineering to dispatch', 'Project', 'Rohit Sharma', '2025-01-10', '2025-07-30', 200, [], { done: '2025-08-02' }),
  A('UA008-A02', 'UA-DEMO-008', 'Commissioning & acceptance', 'Site', 'Suresh Iyer', '2025-08-10', '2025-09-20', 40, ['UA008-A01'], { kind: 'commission', done: '2025-09-18', milestone: true }),
];

const proj = (p: Omit<Project, 'engLead' | 'procLead' | 'prodLead' | 'qaLead' | 'siteLead' | 'notes' | 'closure' | 'pm'> & Partial<Project>): Project => ({
  pm: 'Rohit Sharma', engLead: 'Sameer Kulkarni', procLead: 'Neha Joshi', prodLead: 'Vikram Patil', qaLead: 'Anjali Rao', siteLead: 'Suresh Iyer', notes: [],
  closure: ['All dossier documents approved', 'Customer acceptance signed', 'As-built documents issued', 'Final billing raised', 'Equipment passport created'].map((item) => ({ item, done: false })), ...p,
});
const pk = (e: number[], p: number[], m: number, q: number[], s: number[], extra: Partial<Record<'e' | 'p', { activity: string; bonus: number }[]>> = {}) => [
  { name: 'Engineering', weight: 20, planned: e[0], base: e[1], gates: extra.e ?? [] },
  { name: 'Procurement', weight: 25, planned: p[0], base: p[1], gates: extra.p ?? [] },
  { name: 'Manufacturing', weight: 35, planned: m, base: 0, gates: [], opsDriven: true },
  { name: 'Quality & dispatch', weight: 10, planned: q[0], base: q[1], gates: [] },
  { name: 'Site & commissioning', weight: 10, planned: s[0], base: s[1], gates: [] },
];

const projects: Project[] = [
  proj({ id: 'UA-DEMO-026', customerId: 'CUS-001', plant: 'Dahej Unit II', name: 'ZLD evaporation & drying system — 180 m³/day', type: 'ZLD / evaporation solution', product: 'ZLD', value: 24_000_000, budget: 18_600_000, contractDate: '2026-07-15', plannedDispatch: '2026-12-22', plannedCommissioning: '2027-02-05', factory: 'Umbargaon Works (Valsad)', quoteId: 'QT-DEMO-044', enquiryId: 'ENQ-DEMO-058', stage: 'Manufacturing',
    packages: pk([100, 85], [92, 80], 57, [20, 33], [0, 0], { e: [{ activity: 'UA026-A04', bonus: 15 }], p: [{ activity: 'UA026-A09', bonus: 15 }, { activity: 'UA026-A08', bonus: 5 }] }),
    notes: [
      { kind: 'Decision', date: '2026-09-02', by: 'Dr. Kiran Deshpande', text: 'Duplex 2205 selected for vapour-contact parts based on recorded chloride level (illustrative).' },
      { kind: 'Meeting', date: '2026-11-19', by: 'Rohit Sharma', text: 'Weekly review: customer requested nozzle orientation change on vapour separator; Rev C submitted.' },
      { kind: 'Action', date: '2026-11-27', by: 'Rohit Sharma', text: 'Procurement to obtain written revised pump commitment from Veloce.' }] }),
  proj({ id: 'UA-DEMO-019', customerId: 'CUS-002', plant: 'Pandesara Process House', name: 'Caustic Recovery Plant — 3 effect', type: 'Caustic recovery', product: 'CRP', value: 16_800_000, budget: 12_900_000, contractDate: '2026-08-01', plannedDispatch: '2027-01-08', plannedCommissioning: '2027-02-26', factory: 'Bhiwandi Works', stage: 'Manufacturing', packages: pk([100, 100], [95, 96], 52, [10, 12], [0, 0]) }),
  proj({ id: 'UA-DEMO-014', customerId: 'CUS-003', plant: 'Vapi GIDC Works', name: 'MVRE evaporator package — 120 m³/day', type: 'MVRE', product: 'MVRE', value: 31_500_000, budget: 24_200_000, contractDate: '2026-03-01', plannedDispatch: '2026-09-30', plannedCommissioning: '2026-12-05', factory: 'Umbargaon Works (Valsad)', stage: 'Commissioning', packages: pk([100, 100], [100, 100], 100, [100, 100], [80, 70]) }),
  proj({ id: 'UA-DEMO-031', customerId: 'CUS-004', plant: 'Mandya Distillery', name: 'Spent-wash stripping column', type: 'Stripping column', product: 'STRIP', value: 8_900_000, budget: 6_700_000, contractDate: '2026-10-15', plannedDispatch: '2027-03-05', plannedCommissioning: '2027-04-15', factory: 'Digha Works', stage: 'Engineering', packages: pk([70, 45], [10, 0], 0, [0, 0], [0, 0]) }),
  proj({ id: 'UA-DEMO-008', customerId: 'CUS-005', plant: 'Jeedimetla API Plant', name: 'ETP upgrade & ATFD', type: 'WWTP + ATFD', product: 'ATFD', value: 12_400_000, budget: 9_600_000, contractDate: '2025-01-10', plannedDispatch: '2025-07-30', plannedCommissioning: '2025-09-20', factory: 'Bhiwandi Works', stage: 'Closed', closed: true, packages: pk([100, 100], [100, 100], 100, [100, 100], [100, 100]) }),
];
projects[4].closure.forEach((c) => (c.done = true));

type R = [string, string, DocStatus, string, Partial<Doc['revisions'][0]>?];
const doc = (id: string, projectId: string, title: string, type: string, tag: string, discipline: string, revs: R[], flags: Partial<Doc> = {}, sections: [string, string][] = []): Doc => ({
  id, projectId, title, type, tag, discipline, mfgGate: false, customerVisible: true, dossier: false, comments: [],
  revisions: revs.map(([rev, date, status, changes, extra]) => ({ rev, date, status, changes, by: 'Sameer Kulkarni', ...(status.startsWith('Approved') ? { approvedBy: 'Dr. Kiran Deshpande', approvedAt: addDays(date, 6) } : {}), ...extra })),
  sections: sections.map(([t, text]) => ({ title: t, text })), ...flags,
});

const docs: Doc[] = [
  doc('UA026-PID-001', 'UA-DEMO-026', 'P&ID — Evaporation and drying section', 'P&ID', 'Z-2600', 'Process', [['A', '2026-08-02', 'Superseded', 'First issue'], ['B', '2026-08-21', 'Approved', 'Added condensate recovery loop']], { dossier: true }, [['Scope', 'Covers triple-effect evaporator train, vapour separator VS-201, recirculation pumps P-201A/B and ATFD feed.'], ['Instrumentation', 'Level, temperature and conductivity transmitters on each effect; high-level interlock on VS-201.']]),
  doc('UA026-GA-101', 'UA-DEMO-026', 'GA drawing — Calandria E-101', 'GA Drawing', 'E-101', 'Mechanical', [['A', '2026-08-18', 'Superseded', 'First issue'], ['B', '2026-09-06', 'Approved for Manufacture', 'Tube sheet thickness revised after review']], { mfgGate: true, dossier: true }, [['Construction', 'Tube side Duplex 2205; shell SS 316L; design code ASME Section VIII Div.1 (illustrative).'], ['Testing', 'Hydrostatic test of tube and shell side at 1.3 × design pressure with calibrated gauges.']]),
  doc('UA026-GA-201', 'UA-DEMO-026', 'GA drawing — Vapour separator VS-201', 'GA Drawing', 'VS-201', 'Mechanical', [
    ['A', '2026-09-24', 'Superseded', 'First issue'], ['B', '2026-10-22', 'Superseded', 'Demister support ring added'],
    ['C', '2026-11-17', 'Submitted to Customer', 'Nozzle N3 rotated from 90° to 135°; N5 size increased DN80 → DN100; added access platform lugs', { submitted: '2026-11-17', expected: '2026-12-03' }]],
    { mfgGate: true, dossier: true }, [['Nozzle schedule', 'N1 vapour inlet DN400; N2 vapour outlet DN350; N3 recirculation DN150 at 135° (Rev C); N5 drain DN100 (Rev C).'], ['Construction', 'Shell and dished ends Duplex 2205; demister pad SS 316L.'], ['Approval note', 'Nozzle fit-up and welding to start only against an approved revision.']]),
  doc('UA026-DS-301', 'UA-DEMO-026', 'Datasheet — Recirculation pump P-201A/B', 'Datasheet', 'P-201', 'Mechanical', [['A', '2026-09-08', 'Approved', 'Issued for purchase']], { dossier: true }, [['Duty', 'Axial-flow recirculation pump, wetted parts Duplex 2205, double mechanical seal with seal-pot (illustrative).'], ['Required certificates', 'Material certificate EN 10204 3.1 for casing and impeller; performance test certificate; seal certificate.']]),
  doc('UA026-SP-401', 'UA-DEMO-026', 'Specification — Welding & NDT', 'Specification', 'E-101 / VS-201', 'Quality', [['A', '2026-08-30', 'Approved', 'Issued']], { customerVisible: false, dossier: true }, [['Welding', 'Qualified WPS/PQR required for Duplex 2205; interpass temperature controlled.'], ['NDT', '10% radiography on butt welds, 100% dye penetrant on nozzle welds. Certificates required: MTC 3.1, WPS, welder qualification, NDT reports, hydrotest certificate.']]),
  doc('UA026-CAL-501', 'UA-DEMO-026', 'Calculation — Heat & mass balance', 'Calculation', 'Z-2600', 'Process', [['A', '2026-08-09', 'Superseded', 'First issue'], ['B', '2026-08-20', 'Approved', 'Updated to verified feed TDS']], { customerVisible: false }, [['Basis', 'Feed 180 m³/day RO reject; verified TDS per enquiry ENQ-DEMO-058.']]),
  doc('UA026-OM-601', 'UA-DEMO-026', 'Operation & maintenance manual', 'Manual', 'Z-2600', 'Service', [['0', '2026-11-20', 'Draft', 'Draft compilation']], { dossier: true }, [['Safety', 'Isolate steam and electrical supply and follow site permit procedure before opening any equipment.']]),
  doc('UA019-GA-101', 'UA-DEMO-019', 'GA drawing — Effect bodies', 'GA Drawing', 'E-101/103', 'Mechanical', [['B', '2026-09-12', 'Approved for Manufacture', 'Approved']], { mfgGate: true }),
  doc('UA031-GA-001', 'UA-DEMO-031', 'GA drawing — Stripping column C-001', 'GA Drawing', 'C-001', 'Mechanical', [['A', '2026-11-18', 'Submitted to Customer', 'First submission', { submitted: '2026-11-18', expected: '2026-12-05' }]], { mfgGate: true }),
  doc('UA014-OM-001', 'UA-DEMO-014', 'O&M manual — MVRE package', 'Manual', 'MVR-01', 'Service', [['A', '2026-09-25', 'Approved', 'Issued']], { dossier: true }),
  doc('UA008-OM-001', 'UA-DEMO-008', 'O&M manual — Agitated Thin Film Dryer', 'Manual', 'D-401', 'Service', [['A', '2025-07-20', 'Approved', 'Issued']], { dossier: true }, [['Safety', 'Isolate the rotor drive, depressurise the heating jacket and cool below 45 °C before opening the shell.'], ['Vibration', 'For rotor vibration: check feed continuity, scale build-up on the heated wall, bottom bush wear and bearing temperature, in that order.']]),
];

const op = (id: string, name: string, workCenter: string, status: Operation['status'], plannedHours: number, extra: Partial<Operation> = {}): Operation =>
  ({ id, name, workCenter, status, plannedHours, actualHours: status === 'Done' ? Math.round(plannedHours * 1.05) : status === 'In Progress' ? Math.round(plannedHours * 0.4) : 0, ...(status === 'Done' ? { completed: '2026-11-12', by: 'Vikram Patil' } : {}), ...extra });

const param = (value: string, unit: string, source: string, basis: Basis = 'Measured', verified = true): Param =>
  ({ value, unit, source, basis, received: '2026-06-02', verified, reviewer: verified ? 'Dr. Kiran Deshpande' : undefined, history: [] });

const rev = (rev: string, date: string, total: number, note: string, extra: Partial<Revision> = {}): Revision => {
  const base = total / 1.28;
  const split = { Engineering: 0.09, Manufacturing: 0.34, 'Bought-out equipment': 0.37, Subcontracting: 0.07, 'Installation & commissioning': 0.08, Freight: 0.05 };
  const costs = Object.fromEntries(Object.entries(split).map(([k, v]) => [k, Math.round((base * v) / 1000) * 1000]));
  const drift = Math.round(total / 1.28) - Object.values(costs).reduce((a, b) => a + b, 0); costs['Bought-out equipment'] += drift;
  return {
    rev, date, by: 'Priya Nair', note, costs, marginPct: 28, taxPct: 18, currency: 'INR', deliveryWeeks: 22, warrantyMonths: 12, validity: addDays(date, 45),
    techSummary: 'Evaporation-based ZLD package for RO reject, comprising triple-effect evaporator, vapour separator and ATFD, subject to verified feed analysis.',
    scope: ['Process & mechanical engineering', 'Triple-effect evaporator with vapour separator', 'Agitated thin film dryer', 'Recirculation pumps and piping', 'Instrumentation & control panel', 'Erection supervision and commissioning'],
    optional: ['Advanced data acquisition package', 'Second-year spares kit'], exclusions: ['Civil foundations', 'Utilities up to battery limit', 'Statutory approvals'],
    customerResp: ['Steam, power and cooling water at battery limit', 'Representative feed sample', 'Site storage and unloading'],
    payment: [{ milestone: 'Advance with order', pct: 20 }, { milestone: 'Drawing approval', pct: 10 }, { milestone: 'Material readiness / before dispatch', pct: 55 }, { milestone: 'Commissioning', pct: 10 }, { milestone: 'Performance retention', pct: 5 }],
    assumptions: ['Feed analysis represents normal operation', 'No scaling inhibitor trial included'], ...extra,
  };
};

const R = (id: string, category: string, name: string, trigger: Rule['trigger'], conditions: string, action: string, owner: string, escalationDays: number, approval = 'None', enabled = true): Rule =>
  ({ id, category, name, trigger, conditions, action, owner, channel: 'In-app + email (simulated)', escalationDays, approval, failure: 'Log failure and notify system administrator', enabled, fired: [] });

export const seedRules = (): Rule[] => [
  R('RUL-01', 'Sales', 'Quotation expiry reminder', 'quote_expiry', 'Submitted offer valid for 10 days or less', 'Create follow-up task and notify sales owner', 'Priya Nair', 5),
  R('RUL-02', 'Sales', 'Lead follow-up escalation', 'lead_followup', 'Next action overdue on an open lead', 'Create follow-up task', 'Priya Nair', 2),
  R('RUL-03', 'Sales', 'New enquiry creates CRM lead', 'event_enquiry', 'Any new technical enquiry', 'Create linked lead, assign owner, notify', 'Priya Nair', 1),
  R('RUL-04', 'Sales', 'Won opportunity handover', 'event_won', 'Quotation marked won', 'Create order handover checklist', 'Rohit Sharma', 2),
  R('RUL-05', 'Engineering', 'Incomplete enquiry clarification', 'enquiry_incomplete', 'Mandatory inputs missing', 'Place in clarification queue and task technical owner', 'Dr. Kiran Deshpande', 3),
  R('RUL-06', 'Engineering', 'Drawing approval SLA', 'drawing_sla', 'Submitted revision older than approval SLA', 'Task design lead and remind customer', 'Sameer Kulkarni', 3),
  R('RUL-07', 'Engineering', 'Approved feasibility creates proposal task', 'event_feasibility', 'Feasibility approved by authorised engineer', 'Create proposal task', 'Priya Nair', 3),
  R('RUL-08', 'Procurement', 'Critical purchase order overdue', 'po_overdue', 'Critical item, active project, quantity open', 'Raise exception, notify buyer, alert project manager', 'Neha Joshi', 2, 'Substitution requires approval'),
  R('RUL-09', 'Procurement', 'Material shortage alert', 'material_shortage', 'BOM demand not covered by stock or open order', 'Create draft requisition task for buyer', 'Neha Joshi', 3, 'Purchase approval matrix'),
  R('RUL-10', 'Manufacturing', 'Dispatch baseline risk', 'dispatch_slip', 'Forecast dispatch later than planned', 'Notify project manager and request schedule review', 'Rohit Sharma', 1),
  R('RUL-11', 'Quality', 'Material certificate verification', 'cert_pending', 'Certificate pending beyond SLA', 'Task QA to verify', 'Anjali Rao', 3),
  R('RUL-12', 'Quality', 'Failed inspection places hold', 'event_inspection_fail', 'Any inspection failed', 'Hold work order and raise NCR with owner', 'Anjali Rao', 2),
  R('RUL-13', 'Quality', 'Corrective action overdue', 'ncr_overdue', 'Open NCR past due date', 'Escalate to QA manager', 'Anjali Rao', 2),
  R('RUL-14', 'Delivery and service', 'Dispatch confirmation follow-through', 'event_dispatch', 'Shipment confirmed dispatched', 'Update milestone, notify PM and customer, plan installation', 'Imran Shaikh', 1),
  R('RUL-15', 'Delivery and service', 'Commissioning handover', 'event_commission', 'Customer acceptance recorded', 'Create equipment passport, start warranty and maintenance plan', 'Suresh Iyer', 1),
  R('RUL-16', 'Delivery and service', 'High severity ticket escalation', 'ticket_escalate', 'Critical/High ticket open', 'Notify service manager', 'Kavita Menon', 1),
  R('RUL-17', 'Delivery and service', 'Warranty expiry reminder', 'warranty_expiry', 'Warranty ends within 60 days', 'Create AMC proposal task', 'Kavita Menon', 15),
  R('RUL-18', 'Delivery and service', 'AMC renewal notification', 'amc_renewal', 'Contract ends within 45 days', 'Create renewal task', 'Kavita Menon', 10),
  R('RUL-19', 'Delivery and service', 'Preventive maintenance reminder', 'maintenance_due', 'Maintenance due within 14 days', 'Create service planning task', 'Kavita Menon', 3),
  R('RUL-21', 'Sales', 'Overdue receivable follow-up', 'receivable', 'Invoice past due date', 'Create collection task', 'Deepak Agarwal', 7),
  R('RUL-22', 'Manufacturing', 'Cost variance early warning', 'cost_variance', 'Estimate at completion above configured variance threshold', 'Task finance to review margin drivers', 'Deepak Agarwal', 3),
  R('RUL-20', 'Procurement', 'Spare part reorder', 'low_spare', 'Stock below reorder level', 'Create replenishment task', 'Mahesh Pawar', 5, 'None', false),
];

export function seed(): DB {
  const crp = Object.fromEntries(PRODUCTS.CRP.fields.slice(0, 9).map((f, i) => [f.key, param(['55', '320', '240', '36', 'SS 316L', '63', '45', '130', '60000'][i], f.units?.[0] ?? '', 'CRP enquiry form', 'Customer estimate', false)]));
  const zld = (v: Record<string, [string, string]>, src: string, verified = true) => Object.fromEntries(Object.entries(v).map(([k, [val, u]]) => [k, param(val, u, src, 'Measured', verified)]));
  const full: Record<string, [string, string]> = { feedType: ['RO reject', ''], feedFlow: ['180', 'm³/day'], opHours: ['22', 'h/day'], existing: ['ETP followed by two-stage RO', ''], objective: ['Recover condensate; dry solids (ZLD)', ''], ph: ['7.6', '—'], tds: ['36200', 'mg/L'], tss: ['180', 'mg/L'], cod: ['3900', 'mg/L'], bod: ['720', 'mg/L'], hardness: ['960', 'mg/L'], sulphate: ['4800', 'mg/L'], chloride: ['13900', 'mg/L'], silica: ['85', 'mg/L'], sodium: ['11200', 'mg/L'] };

  const db: DB = {
    users, customers, projects, activities, docs, rules: seedRules(), ruleLog: [], notifications: [], audit: [], alerts: [], alarmAcks: {}, seq: 100,
    settings: { slaDrawingDays: 7, slaCertDays: 7, costVarianceThreshold: 3, quoteApprovalLimit: 5_000_000, leadSlaDays: 2, company: 'Unitop Aquacare Limited' },
    master: {
      'Lead sources': ['Website enquiry', 'Direct sales', 'Existing customer', 'Consultant recommendation', 'EPC relationship', 'Exhibition or industry event', 'Tender', 'Referral', 'Other approved sources'],
      'Industries': ['Textile processing', 'Distillery', 'Specialty chemicals', 'Pharmaceuticals', 'Dyes & intermediates', 'Engineering consultancy', 'EPC contracting', 'Food & beverage'],
      'Factories': ['Umbargaon Works (Valsad)', 'Bhiwandi Works', 'Digha Works', 'Kandla SEZ Workshop'],
      'Warehouses': ['Umbargaon Main Store', 'Umbargaon Quarantine Bay', 'Bhiwandi Store', 'Digha Store'],
      'Operation types': ['Plate cutting', 'Plate rolling', 'Machining', 'Drilling', 'Welding', 'Tube expansion', 'Assembly', 'Surface preparation', 'Inspection', 'Testing'],
      'Lost reasons': ['Price', 'Delivery period', 'Technical preference', 'Project deferred', 'No response'],
      'Currencies & tax': ['INR — GST 18%', 'USD — Export (LUT)', 'EUR — Export (LUT)'],
    },
    leads: [
      { id: 'LD-DEMO-201', company: 'Sutlej Fabrics', customerId: 'CUS-008', contact: 'Gurpreet Singh', source: 'Exhibition or industry event', product: 'CRP', application: 'Mercerising wash liquor recovery', value: 14_500_000, decisionDate: '2027-01-31', status: 'Qualified', owner: 'Priya Nair', nextAction: 'Collect merceriser data sheet', nextDue: '2026-11-26', requirements: '3-effect CRP, two merceriser ranges', created: '2026-11-04', enquiryId: 'ENQ-DEMO-061', interactions: [{ date: '2026-11-06', by: 'Priya Nair', text: 'Plant visit completed; operator confirms 2 shifts.' }] },
      { id: 'LD-DEMO-202', company: 'Orbit EPC Projects', customerId: 'CUS-007', contact: 'Karthik V', source: 'EPC relationship', product: 'MEE', application: 'Pharma park common evaporator', value: 42_000_000, decisionDate: '2027-02-28', status: 'Contacted', owner: 'Priya Nair', nextAction: 'Send MEE questionnaire', nextDue: '2026-12-03', requirements: '300 KLD common facility', created: '2026-11-17', interactions: [] },
      { id: 'LD-DEMO-203', company: 'Konkan Agro Foods', contact: 'Sneha Pednekar', source: 'Website enquiry', product: 'ETP', application: 'Food processing effluent', value: 3_800_000, decisionDate: '2027-01-15', status: 'New', owner: 'Priya Nair', nextAction: 'First response call', nextDue: '2026-11-27', requirements: '', created: '2026-11-25', interactions: [] },
      { id: 'LD-DEMO-204', company: 'Indus Process Consultants', customerId: 'CUS-006', contact: 'Nitin Gokhale', source: 'Consultant recommendation', product: 'MVRE', application: 'ZLD for agrochemical client', value: 27_000_000, decisionDate: '2027-03-15', status: 'Qualified', owner: 'Priya Nair', nextAction: 'Technical presentation', nextDue: '2026-12-08', requirements: 'MVRE preferred, limited boiler capacity', created: '2026-11-11', interactions: [] },
      { id: 'LD-DEMO-205', company: 'Deccan Organics', contact: 'Vivek Rao', source: 'Tender', product: 'ZLD', application: 'Intermediates effluent', value: 19_000_000, decisionDate: '2026-10-30', status: 'Lost', owner: 'Priya Nair', nextAction: '—', nextDue: '2026-10-30', requirements: '', lostReason: 'Delivery period', created: '2026-09-02', interactions: [] },
      { id: 'LD-DEMO-206', company: 'Kaveri Distilleries', customerId: 'CUS-004', contact: 'Latha Gowda', source: 'Existing customer', product: 'MEE', application: 'Spent wash concentration', value: 22_000_000, decisionDate: '2027-01-20', status: 'Converted', owner: 'Priya Nair', nextAction: 'Await feasibility', nextDue: '2026-12-04', requirements: 'Integrate with stripping column', created: '2026-11-02', enquiryId: 'ENQ-DEMO-063', interactions: [] },
    ],
    enquiries: [
      { id: 'ENQ-DEMO-063', leadId: 'LD-DEMO-206', customerId: 'CUS-004', site: 'Mandya Distillery', contact: 'Latha Gowda', designation: 'Utilities Manager', email: 'latha@demo-customer.invalid', phone: '+91 90000 01444', country: 'India', industry: 'Distillery', application: 'Spent wash concentration', product: 'MEE', outcome: 'Concentrate spent wash ahead of incineration', capacity: '250 m³/day', process: 'Bio-methanation, then storage lagoon', timeline: 'Commission before Q4 2027', salesOwner: 'Priya Nair', techOwner: 'Dr. Kiran Deshpande', priority: 'High', status: 'Technical Review', created: '2026-11-09', version: 1, clarifications: [], attachments: [{ id: 'ATT-063-1', name: 'Spent_wash_analysis.pdf', kind: 'Water analysis report', date: '2026-11-09' }],
        params: zld({ feedType: ['Spent wash', ''], feedFlow: ['250', 'm³/day'], opHours: ['22', 'h/day'], objective: ['Concentrate to 55% solids', ''], ph: ['7.4', '—'], tds: ['42000', 'mg/L'], tss: ['2100', 'mg/L'], cod: ['38000', 'mg/L'], hardness: ['2300', 'mg/L'], sulphate: ['3900', 'mg/L'], chloride: ['6100', 'mg/L'], silica: ['140', 'mg/L'], steam: ['3.5', 'bar(g)'], cwTemp: ['32', '°C'] }, 'Water analysis report', false) },
      { id: 'ENQ-DEMO-062', customerId: 'CUS-005', site: 'Jeedimetla API Plant', contact: 'Dr. Farah Ali', designation: 'VP Manufacturing', email: 'farah@demo-customer.invalid', phone: '+91 90000 01370', country: 'India', industry: 'Pharmaceuticals', application: 'High-TDS mother liquor', product: 'ZLD', outcome: 'ZLD with solvent removal', capacity: '90 m³/day', process: 'Stripper + MEE in service', timeline: '9 months', salesOwner: 'Priya Nair', techOwner: 'Dr. Kiran Deshpande', priority: 'Medium', status: 'Clarification', created: '2026-11-16', version: 1,
        clarifications: [{ id: 'CLR-062-1', date: '2026-11-20', text: 'Please share silica and total hardness results and the operating profile.', status: 'Sent' }], attachments: [{ id: 'ATT-062-1', name: 'Sample_water_analysis.txt', kind: 'Water analysis report', date: '2026-11-24', content: SAMPLE_REPORT }],
        params: zld({ feedType: ['Mother liquor', ''], feedFlow: ['90', 'm³/day'], objective: ['Zero liquid discharge', ''] }, 'ZLD enquiry form', false) },
      { id: 'ENQ-DEMO-061', leadId: 'LD-DEMO-201', customerId: 'CUS-008', site: 'Ludhiana Mill', contact: 'Gurpreet Singh', designation: 'Director', email: 'gurpreet@demo-customer.invalid', phone: '+91 90000 01481', country: 'India', industry: 'Textile processing', application: 'Mercerising caustic recovery', product: 'CRP', outcome: 'Recover caustic to 320 g/L', capacity: '240 kL/day', process: 'Wash liquor drained to ETP', timeline: '8 months', salesOwner: 'Priya Nair', techOwner: 'Dr. Kiran Deshpande', priority: 'Medium', status: 'Clarification', created: '2026-11-12', version: 1, clarifications: [], attachments: [], params: crp },
      { id: 'ENQ-DEMO-058', customerId: 'CUS-001', site: 'Dahej Unit II', contact: 'Ravi Krishnan', designation: 'Plant Head', email: 'ravi@demo-customer.invalid', phone: '+91 90000 01518', country: 'India', industry: 'Specialty chemicals', application: 'RO reject — zero liquid discharge', product: 'ZLD', outcome: 'ZLD with condensate reuse', capacity: '180 m³/day', process: 'ETP + two-stage RO', timeline: 'Commission by Feb 2027', salesOwner: 'Priya Nair', techOwner: 'Dr. Kiran Deshpande', priority: 'High', status: 'Won', created: '2026-05-28', version: 2, clarifications: [{ id: 'CLR-058-1', date: '2026-06-01', text: 'Confirm peak chloride and silica.', status: 'Answered', response: 'Chloride 13,900 mg/L; silica 85 mg/L (lab report).' }], attachments: [{ id: 'ATT-058-1', name: 'Aster_RO_reject_lab_report.pdf', kind: 'Water analysis report', date: '2026-06-02' }, { id: 'ATT-058-2', name: 'Process_flow_description.pdf', kind: 'Process flow description', date: '2026-06-02' }], params: zld(full, 'Aster lab report (fictional)') },
    ],
    reviews: [
      { id: 'FR-DEMO-063', enquiryId: 'ENQ-DEMO-063', assignee: 'Dr. Kiran Deshpande', discipline: 'Process', queue: 'Evaporation & ZLD engineering', status: 'In review', assumptions: ['Spent wash solids to be confirmed after bio-methanation'], scope: ['Multiple-effect evaporator', 'Forced circulation finisher', 'Surface condenser'], utilities: ['Steam at 3.5 bar(g)', 'Cooling water 32 °C'], risks: [{ text: 'High COD may cause foaming and fouling', level: 'High' }], comments: [{ date: '2026-11-23', by: 'Dr. Kiran Deshpande', text: 'Need viscosity trend at 40–50% solids before fixing effect count.' }] },
      { id: 'FR-DEMO-058', enquiryId: 'ENQ-DEMO-058', assignee: 'Dr. Kiran Deshpande', discipline: 'Process', queue: 'Evaporation & ZLD engineering', status: 'Approved', assumptions: ['Feed analysis represents normal operation'], scope: ['Triple-effect evaporator', 'Vapour separator', 'ATFD'], utilities: ['Steam 4 bar(g)', 'Cooling water 450 m³/h'], risks: [{ text: 'Chloride level drives material of construction', level: 'Medium' }], comments: [], decision: { by: 'Dr. Kiran Deshpande', date: '2026-06-12', outcome: 'Feasible — proceed to proposal', note: 'Subject to listed assumptions.' } },
    ],
    quotes: [
      { id: 'QT-DEMO-044', enquiryId: 'ENQ-DEMO-058', customerId: 'CUS-001', title: 'ZLD evaporation & drying system', product: 'ZLD', status: 'Won', approval: { by: 'Arjun Mehta', date: '2026-06-30' }, submitted: '2026-07-01', projectId: 'UA-DEMO-026',
        revisions: [rev('A', '2026-06-18', 25_600_000, 'First offer', { deliveryWeeks: 24 }), rev('B', '2026-06-29', 24_000_000, 'Commercial revision after negotiation; delivery shortened')],
        negotiation: [{ date: '2026-06-24', by: 'Priya Nair', text: 'Customer asked for shorter delivery and revised price.' }],
        po: { no: 'ASC/PO/26-27/1184', date: '2026-07-14', file: 'Aster_PO_1184.pdf', clauses: [
          { clause: 'Order value', offer: '₹2.40 Cr + GST', po: '₹2.40 Cr + GST', severity: 'Match' }, { clause: 'Delivery', offer: '22 weeks', po: '22 weeks', severity: 'Match' },
          { clause: 'Warranty', offer: '12 months from commissioning', po: '12 months from commissioning', severity: 'Match' }] },
        handover: ['PO reviewed against offer', 'Project created', 'Kick-off meeting held', 'Milestone plan issued', 'Advance received'].map((item) => ({ item, done: true, by: 'Rohit Sharma', date: '2026-07-18' })) },
      { id: 'QT-DEMO-052', enquiryId: 'ENQ-DEMO-059', customerId: 'CUS-002', title: 'CRP capacity expansion', product: 'CRP', status: 'Submitted', approval: { by: 'Arjun Mehta', date: '2026-10-24' }, submitted: '2026-10-25', negotiation: [{ date: '2026-11-10', by: 'Priya Nair', text: 'Customer comparing delivery terms; decision expected early December.' }],
        revisions: [rev('A', '2026-10-24', 9_600_000, 'Expansion offer', { validity: '2026-12-08', techSummary: 'Additional effect for existing caustic recovery plant.', scope: ['One additional effect', 'Pumps & piping', 'Commissioning'] })],
        po: { no: 'MTM/DRAFT-PO/0921', date: '2026-11-27', file: 'Meridian_draft_PO.pdf', clauses: [
          { clause: 'Payment terms', offer: '20% advance, 55% before dispatch', po: '10% advance, 60% 30 days after delivery', severity: 'High' }, { clause: 'Delivery date', offer: '22 weeks', po: '18 weeks', severity: 'High' },
          { clause: 'Warranty', offer: '12 months from commissioning', po: '18 months from dispatch', severity: 'Medium' }, { clause: 'Liquidated damages', offer: 'Not offered', po: '0.5% per week, max 10%', severity: 'High' },
          { clause: 'Scope', offer: 'As offer Rev A', po: 'Adds civil foundation drawings', severity: 'Medium' }, { clause: 'Taxes', offer: 'GST extra at 18%', po: 'GST extra at 18%', severity: 'Match' }, { clause: 'Referenced documents', offer: 'Technical annexure A', po: 'Annexure B referenced — not attached', severity: 'Low' }] } },
      { id: 'QT-DEMO-049', enquiryId: 'ENQ-DEMO-055', customerId: 'CUS-007', title: 'Common MEE facility', product: 'MEE', status: 'Submitted', submitted: '2026-11-05', approval: { by: 'Arjun Mehta', date: '2026-11-04' }, negotiation: [], revisions: [rev('A', '2026-11-04', 38_500_000, 'Budgetary offer', { validity: '2026-12-20' })] },
      { id: 'QT-DEMO-041', enquiryId: 'ENQ-DEMO-050', customerId: 'CUS-003', title: 'Stripping column retrofit', product: 'STRIP', status: 'Lost', lostReason: 'Price', submitted: '2026-08-12', negotiation: [], revisions: [rev('A', '2026-08-12', 6_400_000, 'Offer')] },
    ],
    tasks: [
      { id: 'TSK-001', projectId: 'UA-DEMO-026', title: 'Obtain written revised pump commitment from Veloce', owner: 'Neha Joshi', due: '2026-11-30', status: 'Open', priority: 'High', link: 'PO-DEMO-0412', source: 'Manual', created: '2026-11-27' },
      { id: 'TSK-002', projectId: 'UA-DEMO-026', title: 'Follow up Rev C approval with customer', owner: 'Sameer Kulkarni', due: '2026-11-28', status: 'Open', priority: 'High', link: 'UA026-GA-201', source: 'Manual', created: '2026-11-24' },
      { id: 'TSK-003', projectId: 'UA-DEMO-019', title: 'Confirm third-party inspection slot', owner: 'Anjali Rao', due: '2026-12-09', status: 'Open', priority: 'Medium', link: 'UA-DEMO-019', source: 'Manual', created: '2026-11-25' },
      { id: 'TSK-004', projectId: 'UA-DEMO-014', title: 'Close commissioning punch list', owner: 'Suresh Iyer', due: '2026-12-03', status: 'Open', priority: 'Medium', link: 'COM-DEMO-014', source: 'Manual', created: '2026-11-26' },
    ],
    risks: [
      { id: 'RSK-026-1', projectId: 'UA-DEMO-026', title: 'Long-lead pump supply slippage', probability: 'High', impact: 'High', owner: 'Neha Joshi', mitigation: 'Written recovery plan; evaluate approved alternate (Hydrex).', status: 'Open' },
      { id: 'RSK-026-2', projectId: 'UA-DEMO-026', title: 'Customer drawing approval cycle', probability: 'Medium', impact: 'High', owner: 'Sameer Kulkarni', mitigation: 'Joint review call; proceed with non-affected operations.', status: 'Open' },
      { id: 'RSK-026-3', projectId: 'UA-DEMO-026', title: 'Site readiness of utility tie-ins', probability: 'Low', impact: 'Medium', owner: 'Suresh Iyer', mitigation: 'Site visit in first week of December.', status: 'Open' },
      { id: 'RSK-019-1', projectId: 'UA-DEMO-019', title: 'Third-party inspector availability', probability: 'Low', impact: 'Medium', owner: 'Anjali Rao', mitigation: 'Book slot two weeks ahead.', status: 'Open' },
    ],
    changes: [
      { id: 'CR-026-01', projectId: 'UA-DEMO-026', title: 'Vapour separator nozzle re-orientation', description: 'Customer piping layout change requires N3 rotation and N5 size increase.', cost: 145_000, days: 3, status: 'Awaiting Approval', raised: '2026-11-12', impact: 'Drawing revision C; 3 days fabrication impact; one extra DN100 forging.' },
      { id: 'CR-026-02', projectId: 'UA-DEMO-026', title: 'Add conductivity analyser on condensate', description: 'Customer requests online analyser.', cost: 210_000, days: 0, status: 'Impact Assessment', raised: '2026-11-21' },
    ],
    transmittals: [{ id: 'TRN-026-007', projectId: 'UA-DEMO-026', docs: ['UA026-GA-201'], date: '2026-11-17', to: 'Ravi Krishnan (Aster)', by: 'Sameer Kulkarni' }],
    bom: [
      { id: 'BOM-026-010', projectId: 'UA-DEMO-026', equipment: 'Pump skid P-201', description: 'Axial-flow recirculation pump, Duplex 2205', spec: 'Datasheet UA026-DS-301', category: 'Rotating equipment', qty: 2, uom: 'Nos', requiredBy: '2026-11-27', stockQty: 0, reserved: 0, poId: 'PO-DEMO-0412', woIds: ['WO-026-03'], critical: true, unitCost: 840_000 },
      { id: 'BOM-026-020', projectId: 'UA-DEMO-026', equipment: 'Calandria E-101', description: 'Duplex 2205 plate 8 mm', spec: 'ASME SA-240 UNS S32205', category: 'Raw material', qty: 4200, uom: 'kg', requiredBy: '2026-11-05', stockQty: 4200, reserved: 4200, poId: 'PO-DEMO-0398', woIds: ['WO-026-01', 'WO-026-02'], critical: true, unitCost: 520 },
      { id: 'BOM-026-030', projectId: 'UA-DEMO-026', equipment: 'Calandria E-101', description: 'Duplex 2205 tubes 38 OD', spec: 'ASME SA-789', category: 'Raw material', qty: 640, uom: 'Nos', requiredBy: '2026-11-05', stockQty: 640, reserved: 640, poId: 'PO-DEMO-0399', woIds: ['WO-026-01'], critical: true, unitCost: 3100 },
      { id: 'BOM-026-040', projectId: 'UA-DEMO-026', equipment: 'Vapour separator VS-201', description: 'Demister pad SS 316L', spec: '150 mm thick', category: 'Bought-out', qty: 1, uom: 'Set', requiredBy: '2026-12-05', stockQty: 1, reserved: 1, woIds: ['WO-026-02'], critical: false, unitCost: 96_000 },
      { id: 'BOM-026-050', projectId: 'UA-DEMO-026', equipment: 'Pump skid P-201', description: 'Skid structural steel & base frame', spec: 'IS 2062', category: 'Raw material', qty: 850, uom: 'kg', requiredBy: '2026-11-25', stockQty: 850, reserved: 850, woIds: ['WO-026-03'], critical: false, unitCost: 82 },
      { id: 'BOM-026-060', projectId: 'UA-DEMO-026', equipment: 'Instrumentation', description: 'Level & conductivity transmitters', spec: 'Datasheet set IN-260', category: 'Instrumentation', qty: 9, uom: 'Nos', requiredBy: '2026-12-12', stockQty: 3, reserved: 3, poId: 'PO-DEMO-0421', woIds: ['WO-026-03'], critical: false, unitCost: 46_000 },
      { id: 'BOM-026-070', projectId: 'UA-DEMO-026', equipment: 'Pump skid P-201', description: 'Manual isolation valves DN150', spec: 'Duplex wetted', category: 'Bought-out', qty: 6, uom: 'Nos', requiredBy: '2026-12-08', stockQty: 2, reserved: 2, woIds: ['WO-026-03'], critical: false, unitCost: 38_000 },
      { id: 'BOM-019-010', projectId: 'UA-DEMO-019', equipment: 'Effect bodies', description: 'SS 316L plate 6 mm', spec: 'SA-240', category: 'Raw material', qty: 5200, uom: 'kg', requiredBy: '2026-10-20', stockQty: 5200, reserved: 5200, poId: 'PO-DEMO-0405', woIds: ['WO-019-01'], critical: true, unitCost: 335 },
    ],
    suppliers: [
      { id: 'SUP-001', name: 'Veloce Process Pumps', category: 'Rotating equipment', city: 'Pune', contact: 'Farhan Qureshi', email: 'sales@veloce.demo.invalid', phone: '+91 90000 02001', gstin: '27DEMOV001F1Z1', pan: 'DEMOV0001A', certs: ['ISO 9001:2015'], status: 'Approved', bank: 'Demo Bank · A/c XXXX-4471 · IFSC DEMO0000123', onTime: 71, rejection: 1.8, approvedFor: ['Rotating equipment'], documents: [{ name: 'GST certificate', status: 'Verified' }, { name: 'ISO certificate', status: 'Verified' }, { name: 'Cancelled cheque', status: 'Verified' }], history: [{ date: '2026-11-26', by: 'System', text: 'Delivery commitment missed for PO-DEMO-0412.' }, { date: '2026-06-10', by: 'Neha Joshi', text: 'Delivery delayed 6 days on an earlier order.' }] },
      { id: 'SUP-002', name: 'Hydrex Rotodynamics', category: 'Rotating equipment', city: 'Ahmedabad', contact: 'Parth Shah', email: 'rfq@hydrex.demo.invalid', phone: '+91 90000 02002', gstin: '24DEMOH002F1Z2', pan: 'DEMOH0002B', certs: ['ISO 9001:2015', 'CE'], status: 'Approved', bank: 'Demo Bank · A/c XXXX-8820 · IFSC DEMO0000456', onTime: 92, rejection: 0.6, approvedFor: ['Rotating equipment'], documents: [{ name: 'GST certificate', status: 'Verified' }, { name: 'ISO certificate', status: 'Verified' }], history: [] },
      { id: 'SUP-003', name: 'Trinetra Alloys & Tubes', category: 'Raw material', city: 'Mumbai', contact: 'Rakesh Jain', email: 'sales@trinetra.demo.invalid', phone: '+91 90000 02003', gstin: '27DEMOT003F1Z3', pan: 'DEMOT0003C', certs: ['ISO 9001:2015', 'PED 2014/68/EU'], status: 'Approved', bank: 'Demo Bank · A/c XXXX-1902 · IFSC DEMO0000789', onTime: 88, rejection: 1.1, approvedFor: ['Raw material'], documents: [{ name: 'GST certificate', status: 'Verified' }, { name: 'Mill approval list', status: 'Verified' }], history: [] },
      { id: 'SUP-004', name: 'Sahyadri Instruments', category: 'Instrumentation', city: 'Nashik', contact: 'Pallavi Kale', email: 'orders@sahyadri.demo.invalid', phone: '+91 90000 02004', gstin: '27DEMOS004F1Z4', pan: 'DEMOS0004D', certs: ['ISO 9001:2015'], status: 'Conditional', bank: 'Demo Bank · A/c XXXX-3355', onTime: 83, rejection: 2.4, approvedFor: ['Instrumentation'], documents: [{ name: 'GST certificate', status: 'Verified' }, { name: 'Calibration accreditation', status: 'Missing' }], history: [] },
      { id: 'SUP-005', name: 'Nova Fab Engineering', category: 'Fabrication subcontract', city: 'Vapi', contact: 'Dinesh Tandel', email: 'info@novafab.demo.invalid', phone: '+91 90000 02005', gstin: '24DEMON005F1Z5', pan: 'DEMON0005E', certs: [], status: 'Pending Verification', bank: 'Submitted — unverified', onTime: 0, rejection: 0, approvedFor: [], documents: [{ name: 'GST certificate', status: 'Pending' }, { name: 'ISO certificate', status: 'Missing' }, { name: 'Welder qualification list', status: 'Pending' }], history: [{ date: '2026-11-24', by: 'Portal', text: 'Vendor registration submitted.' }] },
    ],
    requisitions: [
      { id: 'PR-DEMO-115', projectId: 'UA-DEMO-026', bomIds: ['BOM-026-010'], status: 'Ordered', by: 'Sameer Kulkarni', date: '2026-09-16', approval: { by: 'Arjun Mehta', date: '2026-09-18' } },
      { id: 'PR-DEMO-129', projectId: 'UA-DEMO-026', bomIds: ['BOM-026-070'], status: 'Pending Approval', by: 'Neha Joshi', date: '2026-11-25' },
    ],
    rfqs: [
      { id: 'RFQ-DEMO-088', projectId: 'UA-DEMO-026', title: 'Recirculation pumps P-201A/B', bomIds: ['BOM-026-010'], supplierIds: ['SUP-001', 'SUP-002'], deadline: '2026-09-26', status: 'Awarded', awardedTo: 'SUP-001', quotes: [
        { id: 'SQ-DEMO-201', supplierId: 'SUP-001', date: '2026-09-23', item: 'Axial-flow pump, Duplex 2205', spec: 'As datasheet', qty: 2, unitPrice: 840_000, taxPct: 18, deliveryWeeks: 8, payment: '20% advance, balance before dispatch', warranty: '12 months from commissioning', exceptions: [] },
        { id: 'SQ-DEMO-202', supplierId: 'SUP-002', date: '2026-09-24', item: 'Axial-flow pump, Duplex 2205 impeller', spec: 'Casing offered in SS 316L', qty: 2, unitPrice: 915_000, taxPct: 18, deliveryWeeks: 10, payment: '30% advance, balance before dispatch', warranty: '18 months from supply', exceptions: ['Casing material deviates from datasheet', 'Seal-pot not included'] }] },
      { id: 'RFQ-DEMO-097', projectId: 'UA-DEMO-026', title: 'Isolation valves DN150', bomIds: ['BOM-026-070'], supplierIds: ['SUP-002', 'SUP-003'], deadline: '2026-12-04', status: 'Open', quotes: [] },
    ],
    pos: [
      { id: 'PO-DEMO-0412', projectId: 'UA-DEMO-026', supplierId: 'SUP-001', rfqId: 'RFQ-DEMO-088', date: '2026-10-01', promised: '2026-11-26', status: 'Acknowledged', revision: 0, critical: true, lines: [{ bomId: 'BOM-026-010', description: 'Axial-flow recirculation pump, Duplex 2205', qty: 2, price: 840_000, received: 0 }], approval: { by: 'Arjun Mehta', date: '2026-10-01' }, supplierNote: 'Casing casting under rework at foundry (supplier update, 25 Nov). Indicative delivery 04 Dec — not yet confirmed in writing.', history: [{ date: '2026-10-01', by: 'Neha Joshi', text: 'PO issued.' }, { date: '2026-10-04', by: 'Veloce', text: 'Acknowledged; delivery 26 Nov.' }, { date: '2026-11-25', by: 'Veloce', text: 'Reported casting rework; no firm date.' }] },
      { id: 'PO-DEMO-0398', projectId: 'UA-DEMO-026', supplierId: 'SUP-003', date: '2026-09-22', promised: '2026-11-05', status: 'Received', revision: 0, critical: true, lines: [{ bomId: 'BOM-026-020', description: 'Duplex 2205 plate 8 mm', qty: 4200, price: 520, received: 4200 }], history: [{ date: '2026-11-04', by: 'Mahesh Pawar', text: 'Received — GRN-DEMO-388.' }] },
      { id: 'PO-DEMO-0399', projectId: 'UA-DEMO-026', supplierId: 'SUP-003', date: '2026-09-22', promised: '2026-11-06', status: 'Received', revision: 0, critical: true, lines: [{ bomId: 'BOM-026-030', description: 'Duplex 2205 tubes', qty: 640, price: 3100, received: 640 }], history: [] },
      { id: 'PO-DEMO-0421', projectId: 'UA-DEMO-026', supplierId: 'SUP-004', date: '2026-11-02', promised: '2026-12-09', status: 'Partially Received', revision: 0, critical: false, lines: [{ bomId: 'BOM-026-060', description: 'Level & conductivity transmitters', qty: 6, price: 46_000, received: 0 }], history: [] },
      { id: 'PO-DEMO-0405', projectId: 'UA-DEMO-019', supplierId: 'SUP-003', date: '2026-09-25', promised: '2026-11-08', status: 'Received', revision: 0, critical: true, lines: [{ bomId: 'BOM-019-010', description: 'SS 316L plate', qty: 5200, price: 335, received: 5200 }], history: [] },
    ],
    receipts: [
      { id: 'GRN-DEMO-388', poId: 'PO-DEMO-0398', supplierId: 'SUP-003', date: '2026-11-04', lines: [{ bomId: 'BOM-026-020', qty: 4200 }], by: 'Mahesh Pawar', inspectionId: 'INSP-026-01', location: 'Umbargaon Main Store' },
      { id: 'GRN-DEMO-391', poId: 'PO-DEMO-0399', supplierId: 'SUP-003', date: '2026-11-06', lines: [{ bomId: 'BOM-026-030', qty: 640 }], by: 'Mahesh Pawar', location: 'Umbargaon Main Store' },
    ],
    batches: [
      { id: 'LOT-DEMO-2205-091', item: 'Duplex 2205 plate 8 mm', bomId: 'BOM-026-020', heatNo: 'H-D2205-8841', grnId: 'GRN-DEMO-388', poId: 'PO-DEMO-0398', supplierId: 'SUP-003', qty: 4200, uom: 'kg', issued: 3100, status: 'Quarantine', certId: 'MTC-DEMO-117', location: 'Umbargaon Quarantine Bay', projectId: 'UA-DEMO-026' },
      { id: 'LOT-DEMO-2205-TB4', item: 'Duplex 2205 tubes', bomId: 'BOM-026-030', heatNo: 'H-TB-22917', grnId: 'GRN-DEMO-391', poId: 'PO-DEMO-0399', supplierId: 'SUP-003', qty: 640, uom: 'Nos', issued: 640, status: 'Released', certId: 'MTC-DEMO-118', location: 'Umbargaon Main Store', projectId: 'UA-DEMO-026' },
    ],
    certs: [
      { id: 'MTC-DEMO-117', batchId: 'LOT-DEMO-2205-091', projectId: 'UA-DEMO-026', type: 'EN 10204 3.1 material test certificate', heatNo: 'H-D2205-8841', supplierId: 'SUP-003', status: 'Pending Verification', received: '2026-11-18', values: [{ element: 'Cr %', required: '22.0 – 23.0', reported: '22.4' }, { element: 'Ni %', required: '4.5 – 6.5', reported: '5.3' }, { element: 'Mo %', required: '3.0 – 3.5', reported: '3.1' }, { element: 'N %', required: '0.14 – 0.20', reported: '0.17' }, { element: 'C %', required: '≤ 0.030', reported: '0.022' }, { element: 'Yield MPa', required: '≥ 450', reported: '538' }] },
      { id: 'MTC-DEMO-118', batchId: 'LOT-DEMO-2205-TB4', projectId: 'UA-DEMO-026', type: 'EN 10204 3.1 material test certificate', heatNo: 'H-TB-22917', supplierId: 'SUP-003', status: 'Verified', received: '2026-11-07', verifiedBy: 'Anjali Rao', verifiedAt: '2026-11-09', values: [{ element: 'Cr %', required: '22.0 – 23.0', reported: '22.2' }] },
    ],
    stock: [
      { id: 'ITM-PL-D2205', description: 'Duplex 2205 plate (project lot)', category: 'Raw material', location: 'Umbargaon Quarantine Bay', onHand: 1100, reserved: 1100, uom: 'kg', min: 0 },
      { id: 'ITM-PL-316L', description: 'SS 316L plate 6 mm', category: 'Raw material', location: 'Bhiwandi Store', onHand: 1850, reserved: 600, uom: 'kg', min: 2000 },
      { id: 'ITM-ST-2062', description: 'Structural steel IS 2062', category: 'Raw material', location: 'Umbargaon Main Store', onHand: 5400, reserved: 850, uom: 'kg', min: 2000 },
      { id: 'ITM-GSK-150', description: 'PTFE gasket set DN150', category: 'Consumable', location: 'Umbargaon Main Store', onHand: 36, reserved: 12, uom: 'Nos', min: 50 },
      { id: 'ITM-WLD-2209', description: 'Welding filler ER2209', category: 'Consumable', location: 'Umbargaon Main Store', onHand: 210, reserved: 80, uom: 'kg', min: 100 },
      { id: 'ITM-VLV-150', description: 'Isolation valve DN150 duplex', category: 'Bought-out', location: 'Umbargaon Main Store', onHand: 2, reserved: 2, uom: 'Nos', min: 0 },
      { id: 'ITM-DEM-316', description: 'Demister pad SS 316L', category: 'Bought-out', location: 'Umbargaon Main Store', onHand: 1, reserved: 1, uom: 'Set', min: 0 },
      { id: 'ITM-ASM-TS101', description: 'Tube sheet assembly E-101', category: 'Fabricated assembly', location: 'Umbargaon Main Store', onHand: 2, reserved: 2, uom: 'Nos', min: 0 },
      { id: 'ITM-FG-MVR14', description: 'MVRE skid (dispatched, awaiting acceptance)', category: 'Finished equipment', location: 'Customer site', onHand: 1, reserved: 1, uom: 'Set', min: 0 },
    ],
    movements: [
      { id: 'MOV-001', date: '2026-11-04', type: 'Receipt', item: 'Duplex 2205 plate 8 mm', batchId: 'LOT-DEMO-2205-091', qty: 4200, by: 'Mahesh Pawar', note: 'GRN-DEMO-388' },
      { id: 'MOV-002', date: '2026-11-08', type: 'Issue', item: 'Duplex 2205 plate 8 mm', batchId: 'LOT-DEMO-2205-091', qty: 3100, woId: 'WO-026-01', by: 'Mahesh Pawar', note: 'Conditional issue for cutting & rolling under deviation; hydrotest held pending certificate.' },
      { id: 'MOV-003', date: '2026-11-07', type: 'Issue', item: 'Duplex 2205 tubes', batchId: 'LOT-DEMO-2205-TB4', qty: 640, woId: 'WO-026-01', by: 'Mahesh Pawar', note: 'Tube bundle' },
    ],
    workOrders: [
      { id: 'WO-026-01', projectId: 'UA-DEMO-026', equipment: 'Calandria (first effect)', tag: 'E-101', factory: 'Umbargaon Works (Valsad)', start: '2026-10-15', end: '2026-12-08', status: 'In Progress', owner: 'Vikram Patil', scrapKg: 42, logs: [{ date: '2026-11-28', by: 'Shift A', text: '410 of 640 tube ends expanded.' }], operations: [
        op('OP-10', 'Plate cutting', 'CNC plasma', 'Done', 24, { materialGate: ['BOM-026-020'] }), op('OP-20', 'Plate rolling & long seams', 'Rolling bay', 'Done', 48, { docGate: 'UA026-GA-101' }), op('OP-30', 'Tube sheet drilling', 'Drilling', 'Done', 36),
        op('OP-40', 'Tube expansion', 'Assembly bay 2', 'In Progress', 56, { materialGate: ['BOM-026-030'] }), op('OP-50', 'Shell welding & fit-up', 'Welding bay', 'Pending', 40, { docGate: 'UA026-GA-101' })] },
      { id: 'WO-026-02', projectId: 'UA-DEMO-026', equipment: 'Vapour separator', tag: 'VS-201', factory: 'Umbargaon Works (Valsad)', start: '2026-11-18', end: '2026-12-10', status: 'In Progress', owner: 'Vikram Patil', scrapKg: 18, logs: [], operations: [
        op('OP-10', 'Shell & dished end preparation', 'Rolling bay', 'Done', 30, { materialGate: ['BOM-026-020'] }), op('OP-20', 'Nozzle fit-up & welding', 'Welding bay', 'Pending', 44, { docGate: 'UA026-GA-201' }), op('OP-30', 'Demister & internals assembly', 'Assembly bay 1', 'Pending', 20, { materialGate: ['BOM-026-040'] }), op('OP-40', 'Surface preparation', 'Finishing', 'Pending', 16)] },
      { id: 'WO-026-03', projectId: 'UA-DEMO-026', equipment: 'Recirculation pump skid', tag: 'P-201', factory: 'Umbargaon Works (Valsad)', start: '2026-11-28', end: '2026-12-09', status: 'Released', owner: 'Vikram Patil', scrapKg: 0, logs: [], operations: [
        op('OP-10', 'Base frame fabrication', 'Structural bay', 'Pending', 24, { materialGate: ['BOM-026-050'] }), op('OP-20', 'Pump mounting & alignment', 'Assembly bay 1', 'Pending', 18, { materialGate: ['BOM-026-010'] }), op('OP-30', 'Skid piping & run test', 'Testing', 'Pending', 20, { materialGate: ['BOM-026-010'] })] },
      { id: 'WO-019-01', projectId: 'UA-DEMO-019', equipment: 'CRP effect bodies', tag: 'E-101/103', factory: 'Bhiwandi Works', start: '2026-10-20', end: '2026-12-18', status: 'In Progress', owner: 'Vikram Patil', scrapKg: 25, logs: [], operations: [
        op('OP-10', 'Plate cutting', 'CNC plasma', 'Done', 40), op('OP-20', 'Rolling & seam welding', 'Welding bay', 'Done', 80), op('OP-30', 'Assembly', 'Assembly', 'In Progress', 70), op('OP-40', 'Testing', 'Testing', 'Pending', 24)] },
      { id: 'WO-031-01', projectId: 'UA-DEMO-031', equipment: 'Stripping column', tag: 'C-001', factory: 'Digha Works', start: '2026-12-21', end: '2027-02-20', status: 'Planned', owner: 'Vikram Patil', scrapKg: 0, logs: [], operations: [op('OP-10', 'Plate rolling', 'Rolling', 'Pending', 40, { docGate: 'UA031-GA-001' }), op('OP-20', 'Welding', 'Welding', 'Pending', 60), op('OP-30', 'Internals assembly', 'Assembly', 'Pending', 30)] },
    ],
    inspections: [
      { id: 'INSP-026-01', projectId: 'UA-DEMO-026', batchId: 'LOT-DEMO-2205-091', type: 'Incoming material', title: 'Duplex plate visual & PMI check', point: 'Review', status: 'Passed', date: '2026-11-05', inspector: 'Anjali Rao', result: 'Visual and PMI satisfactory. Certificate verification pending.', signedBy: 'Anjali Rao', signedAt: '2026-11-05' },
      { id: 'INSP-026-02', projectId: 'UA-DEMO-026', woId: 'WO-026-01', type: 'In-process', title: 'Long seam radiography — E-101', point: 'Witness', status: 'Passed', date: '2026-11-14', inspector: 'Anjali Rao', result: '10% RT acceptable.', signedBy: 'Anjali Rao', signedAt: '2026-11-14' },
      { id: 'INSP-026-03', projectId: 'UA-DEMO-026', woId: 'WO-026-01', type: 'In-process', title: 'Tube expansion check — E-101', point: 'Hold', status: 'Scheduled', date: '2026-12-03', inspector: 'Anjali Rao' },
      { id: 'INSP-026-04', projectId: 'UA-DEMO-026', woId: 'WO-026-01', type: 'Final / hydrotest', title: 'Final inspection & hydrostatic test', point: 'Hold', status: 'Scheduled', date: '2026-12-11', inspector: 'Anjali Rao' },
      { id: 'INSP-019-01', projectId: 'UA-DEMO-019', woId: 'WO-019-01', type: 'In-process', title: 'Seam weld dye penetrant', point: 'Witness', status: 'Failed', date: '2026-11-20', inspector: 'Anjali Rao', result: 'Porosity on seam S3.', signedBy: 'Anjali Rao', signedAt: '2026-11-20' },
    ],
    ncrs: [{ id: 'NCR-DEMO-019', projectId: 'UA-DEMO-019', woId: 'WO-019-01', inspectionId: 'INSP-019-01', title: 'Porosity on effect-2 seam S3', severity: 'Minor', owner: 'Vikram Patil', due: '2026-11-27', status: 'Action In Progress', rootCause: 'Shielding gas flow inadequate (preliminary).', action: 'Grind and re-weld; verify gas flow at shift start.' }],
    calibrations: [{ id: 'CAL-PG-014', instrument: 'Pressure gauge 0–16 bar', location: 'Umbargaon Testing', last: '2026-06-10', due: '2026-12-10' }, { id: 'CAL-UT-003', instrument: 'Ultrasonic thickness gauge', location: 'Umbargaon QA', last: '2026-09-01', due: '2027-09-01' }, { id: 'CAL-PM-007', instrument: 'PMI analyser', location: 'Bhiwandi QA', last: '2026-02-15', due: '2027-02-15' }],
    shipments: [
      { id: 'SHP-DEMO-026', projectId: 'UA-DEMO-026', status: 'Planning', transporter: '', vehicle: '', freight: 385_000, tracking: [], packages: [{ id: 'PKG-1', description: 'Calandria E-101', weight: 6800, dims: '6.2 × 1.9 × 2.1 m', packed: false }, { id: 'PKG-2', description: 'Vapour separator VS-201', weight: 3100, dims: '3.8 × 2.2 × 2.4 m', packed: false }, { id: 'PKG-3', description: 'Pump skid P-201', weight: 1900, dims: '2.6 × 1.6 × 1.5 m', packed: false }, { id: 'PKG-4', description: 'Instruments & loose items', weight: 420, dims: '1.2 × 1.0 × 1.0 m', packed: false }],
        checklist: [['packlist', 'Packing list verified'], ['photos', 'Packing photographs attached'], ['invoice', 'Commercial invoice & e-way bill prepared'], ['transport', 'Transporter and vehicle confirmed']].map(([id, label]) => ({ id, label, done: false })) },
      { id: 'SHP-DEMO-019', projectId: 'UA-DEMO-019', status: 'Planning', transporter: '', vehicle: '', freight: 240_000, tracking: [], packages: [{ id: 'PKG-1', description: 'Effect bodies (3)', weight: 8200, dims: '5.0 × 2.4 × 2.6 m', packed: false }], checklist: [['packlist', 'Packing list verified'], ['photos', 'Packing photographs attached'], ['invoice', 'Commercial invoice & e-way bill prepared'], ['transport', 'Transporter and vehicle confirmed']].map(([id, label]) => ({ id, label, done: false })) },
      { id: 'SHP-DEMO-014', projectId: 'UA-DEMO-014', status: 'Delivered', transporter: 'Konark Heavy Haul (demo)', vehicle: 'MH-04-DM-4821', freight: 410_000, dispatched: '2026-10-06', delivered: '2026-10-08', receivedBy: 'Jignesh Modi', tracking: [{ date: '2026-10-06', by: 'Transporter', text: 'Departed Umbargaon' }, { date: '2026-10-08', by: 'Transporter', text: 'Delivered at Vapi site' }], release: { by: 'Anjali Rao', date: '2026-10-05' }, packages: [{ id: 'PKG-1', description: 'MVRE skid', weight: 9400, dims: '7.0 × 2.8 × 3.0 m', packed: true }], checklist: [{ id: 'packlist', label: 'Packing list verified', done: true }] },
    ],
    commissionings: [
      { id: 'COM-DEMO-026', projectId: 'UA-DEMO-026', status: 'Planned', team: ['Suresh Iyer'], readiness: [{ item: 'Civil foundation cured and level report', party: 'Customer', done: true, due: '2026-12-05' }, { item: 'Steam line to battery limit', party: 'Customer', done: false, due: '2026-12-18' }, { item: 'Cooling water and power availability', party: 'Customer', done: false, due: '2026-12-18' }, { item: 'Site mobilisation plan issued', party: 'Unitop', done: false, due: '2026-12-15' }],
        install: ['Position calandria & separator', 'Erect pump skid', 'Interconnecting piping', 'Electrical & instrument cabling'].map((name) => ({ name, done: false })), precom: ['Leak test', 'Motor direction check', 'Loop checks', 'Interlock verification'].map((name) => ({ name, done: false })), tests: [{ name: 'Evaporation capacity', target: '≥ 7.5 m³/h', result: '' }, { name: 'Condensate conductivity', target: '≤ 300 µS/cm', result: '' }], punch: [], reports: [], trainingDone: false },
      { id: 'COM-DEMO-019', projectId: 'UA-DEMO-019', status: 'Planned', team: [], readiness: [{ item: 'Foundation readiness', party: 'Customer', done: false, due: '2026-12-31' }], install: [{ name: 'Erect effect bodies', done: false }], precom: [{ name: 'Leak test', done: false }], tests: [{ name: 'Caustic concentration', target: '≥ 300 g/L', result: '' }], punch: [], reports: [], trainingDone: false },
      { id: 'COM-DEMO-014', projectId: 'UA-DEMO-014', status: 'Commissioning', team: ['Suresh Iyer', 'Ajay Kadam'], readiness: [{ item: 'Utilities available', party: 'Customer', done: true, due: '2026-10-09' }], install: ['MVRE skid positioning', 'Piping & cabling'].map((name) => ({ name, done: true })), precom: ['Leak test', 'Compressor lube check', 'Interlock verification'].map((name) => ({ name, done: true })), tests: [{ name: 'Evaporation capacity', target: '≥ 5.0 m³/h', result: '5.2 m³/h' }, { name: 'Specific power', target: '≤ 32 kWh/m³', result: '' }], punch: [{ id: 'PL-1', text: 'Insulation patch on vapour duct', status: 'Open' }, { id: 'PL-2', text: 'Tag plates for two valves', status: 'Open' }], trainingDone: false,
        reports: [{ date: '2026-11-27', by: 'Suresh Iyer', work: 'Capacity run for 8 hours', manpower: '2 engineers, 3 technicians', installed: '—', tests: 'Evaporation 5.2 m³/h', blockers: 'Power dip at 14:00', customer: 'Stable feed required for specific power test', safety: 'No incident', next: 'Specific power test' }] },
    ],
    equipment: [
      { id: 'EQ-DEMO-0081', tag: 'D-401', serial: 'UAC-ATFD-25-0081', category: 'ATFD', model: 'Agitated thin film dryer — 6 m² (demo)', customerId: 'CUS-005', site: 'Jeedimetla API Plant', projectId: 'UA-DEMO-008', mfgDate: '2025-07-10', dispatchDate: '2025-08-02', commDate: '2025-09-18', warrantyStart: '2025-09-18', warrantyEnd: '2026-09-17', docs: ['UA008-OM-001'],
        components: [{ name: 'Rotor assembly', supplier: 'In-house', serial: 'RT-0081' }, { name: 'Mechanical seal', supplier: 'Veloce Process Pumps', serial: 'MS-5521' }, { name: 'Gearbox & motor', supplier: 'Hydrex Rotodynamics', serial: 'GM-7730' }],
        maintenance: [{ task: 'Bottom bush & bearing inspection', interval: 90, next: '2026-12-12', last: '2026-09-13' }, { task: 'Mechanical seal check', interval: 180, next: '2027-03-12', last: '2026-09-13' }],
        history: [{ date: '2025-09-18', type: 'Commissioned', text: 'Performance accepted by customer.' }, { date: '2026-03-04', type: 'Service visit', text: 'Rotor vibration — scale removed, bush replaced.', ref: 'SR-DEMO-0311' }, { date: '2026-09-13', type: 'Preventive visit', text: 'AMC preventive maintenance completed.', ref: 'AMC-DEMO-012' }] },
      { id: 'EQ-DEMO-0077', tag: 'E-301', serial: 'UAC-ETP-25-0077', category: 'ETP', model: 'Clarifier & aeration upgrade package', customerId: 'CUS-005', site: 'Jeedimetla API Plant', projectId: 'UA-DEMO-008', mfgDate: '2025-06-28', dispatchDate: '2025-08-02', commDate: '2025-09-18', warrantyStart: '2025-09-18', warrantyEnd: '2027-01-17', docs: [], components: [{ name: 'Clarifier mechanism', supplier: 'In-house', serial: 'CL-0077' }], maintenance: [{ task: 'Drive gearbox oil change', interval: 180, next: '2027-01-10' }], history: [{ date: '2025-09-18', type: 'Commissioned', text: 'Accepted.' }] },
    ],
    tickets: [
      { id: 'SR-DEMO-0342', equipmentId: 'EQ-DEMO-0081', customerId: 'CUS-005', title: 'Rotor vibration and torque trips', description: 'Dryer tripped twice on high torque; vibration noticed at feed rates above 70%.', severity: 'High', status: 'Assigned', warranty: false, created: '2026-11-29', slaDue: '2026-11-30', owner: 'Kavita Menon', parts: [], updates: [{ date: '2026-11-29', by: 'Portal', text: 'Ticket raised by customer.' }] },
      { id: 'SR-DEMO-0311', equipmentId: 'EQ-DEMO-0081', customerId: 'CUS-005', title: 'Rotor vibration', description: 'Vibration during operation.', severity: 'Medium', status: 'Closed', warranty: true, created: '2026-03-02', slaDue: '2026-03-04', owner: 'Kavita Menon', parts: [{ partId: 'SP-DEMO-001', qty: 1 }], rootCause: 'Scale build-up and worn bottom bush.', resolution: 'Descaled wall, replaced bush.', signoff: 'Dr. Farah Ali', updates: [], rating: 4, firstResponse: '2026-03-02', resolvedOn: '2026-03-04' },
    ],
    amcs: [{ id: 'AMC-DEMO-012', customerId: 'CUS-005', equipmentIds: ['EQ-DEMO-0081', 'EQ-DEMO-0077'], start: '2026-01-01', end: '2026-12-31', value: 480_000, visitsIncluded: 4, exclusions: 'Spares, consumables and damage from off-spec feed', schedule: [{ date: '2026-03-15', done: true }, { date: '2026-06-15', done: true }, { date: '2026-09-13', done: true }, { date: '2026-12-12', done: false }] }],
    spares: [
      { id: 'SP-DEMO-001', partNo: 'UAC-ATFD-BB-06', name: 'ATFD bottom guide bush', spec: 'Filled PTFE', compatible: ['ATFD'], stock: 3, reorder: 4, price: 28_500, usage: [{ date: '2026-03-04', ref: 'SR-DEMO-0311', qty: 1 }] },
      { id: 'SP-DEMO-002', partNo: 'UAC-ATFD-BLD-12', name: 'Rotor blade set', spec: 'SS 316L hinged', compatible: ['ATFD'], stock: 6, reorder: 2, price: 112_000, usage: [] },
      { id: 'SP-DEMO-003', partNo: 'UAC-MS-45D', name: 'Mechanical seal 45 mm double', spec: 'SiC/SiC, Viton', compatible: ['ATFD', 'MEE', 'MVRE'], stock: 2, reorder: 3, price: 64_000, usage: [] },
      { id: 'SP-DEMO-004', partNo: 'UAC-GSK-E150', name: 'Effect gasket kit DN150', spec: 'PTFE envelope', compatible: ['MEE', 'CRP'], stock: 22, reorder: 10, price: 9_400, usage: [] },
      { id: 'SP-DEMO-005', partNo: 'UAC-MVR-BRG', name: 'MVR blower bearing kit', spec: 'Matched pair', compatible: ['MVRE'], stock: 4, reorder: 2, price: 148_000, usage: [] },
    ],
    spareOrders: [{ id: 'SO-DEMO-027', customerId: 'CUS-005', partId: 'SP-DEMO-003', qty: 1, status: 'Quoted', date: '2026-11-18', warranty: false }],
    costs: [
      ...([['Engineering', 1_620_000, 1_410_000], ['Material', 6_400_000, 4_180_000], ['Bought-out equipment', 5_150_000, 1_020_000], ['Fabrication & labour', 2_980_000, 1_560_000], ['Subcontracting', 820_000, 260_000], ['Rework', 0, 118_000], ['Freight', 520_000, 0], ['Site & commissioning', 1_110_000, 85_000]] as const)
        .filter(([, , a]) => a > 0).map(([category, , a], i) => ({ id: `CST-026-${i + 1}`, projectId: 'UA-DEMO-026', category, type: 'Actual' as const, amount: a, date: addDays('2026-08-15', i * 14), ref: i === 1 ? 'PO-DEMO-0398' : 'UA-DEMO-026', note: i === 1 ? 'Duplex plate at ₹520/kg vs ₹420/kg estimate' : 'Booked cost (illustrative)' })),
      { id: 'CST-026-C1', projectId: 'UA-DEMO-026', category: 'Bought-out equipment', type: 'Commitment', amount: 1_680_000, date: '2026-10-01', ref: 'PO-DEMO-0412', note: 'Recirculation pumps open order' },
      { id: 'CST-026-C2', projectId: 'UA-DEMO-026', category: 'Material', type: 'Commitment', amount: 2_900_000, date: '2026-10-20', ref: 'PO-DEMO-0399', note: 'Tube and balance material invoices pending' },
      { id: 'CST-026-C3', projectId: 'UA-DEMO-026', category: 'Bought-out equipment', type: 'Commitment', amount: 276_000, date: '2026-11-02', ref: 'PO-DEMO-0421', note: 'Transmitters' },
      { id: 'CST-019-1', projectId: 'UA-DEMO-019', category: 'Material', type: 'Actual', amount: 4_100_000, date: '2026-11-09', ref: 'PO-DEMO-0405', note: 'Plate' },
      { id: 'CST-019-2', projectId: 'UA-DEMO-019', category: 'Fabrication & labour', type: 'Actual', amount: 1_850_000, date: '2026-11-20', ref: 'WO-019-01', note: 'Labour booked' },
      { id: 'CST-014-1', projectId: 'UA-DEMO-014', category: 'Material', type: 'Actual', amount: 21_900_000, date: '2026-09-30', ref: 'UA-DEMO-014', note: 'Equipment cost booked' },
    ],
    billing: [
      { id: 'INV-026-1', projectId: 'UA-DEMO-026', milestone: 'Advance with order (20%)', amount: 4_800_000, status: 'Paid', due: '2026-07-22' },
      { id: 'INV-026-2', projectId: 'UA-DEMO-026', milestone: 'Drawing approval (10%)', amount: 2_400_000, status: 'Invoiced', due: '2026-10-05', activity: 'UA026-A03' },
      { id: 'INV-026-3', projectId: 'UA-DEMO-026', milestone: 'Before dispatch (55%)', amount: 13_200_000, status: 'Pending', due: '2026-12-20', activity: 'UA026-A14' },
      { id: 'INV-026-4', projectId: 'UA-DEMO-026', milestone: 'Commissioning (10%)', amount: 2_400_000, status: 'Pending', due: '2027-02-10', activity: 'UA026-A17' },
      { id: 'INV-026-5', projectId: 'UA-DEMO-026', milestone: 'Retention (5%)', amount: 1_200_000, status: 'Pending', due: '2027-08-10' },
      { id: 'INV-019-1', projectId: 'UA-DEMO-019', milestone: 'Advance (20%)', amount: 3_360_000, status: 'Paid', due: '2026-08-10' },
      { id: 'INV-019-2', projectId: 'UA-DEMO-019', milestone: 'Before dispatch (60%)', amount: 10_080_000, status: 'Pending', due: '2027-01-04', activity: 'UA019-A04' },
      { id: 'INV-014-1', projectId: 'UA-DEMO-014', milestone: 'Before dispatch', amount: 25_200_000, status: 'Paid', due: '2026-09-28' },
      { id: 'INV-014-2', projectId: 'UA-DEMO-014', milestone: 'Commissioning (15%)', amount: 4_725_000, status: 'Pending', due: '2026-12-10', activity: 'UA014-A05' },
    ],
    procedures: [
      { id: 'SOP-SVC-014', title: 'ATFD high torque and vibration — troubleshooting', category: 'Service procedure', revision: 'C', keywords: ['atfd', 'dryer', 'vibration', 'torque', 'trip', 'rotor'], sections: [{ title: '1 Safety precautions', text: 'Stop feed, isolate rotor drive with lock-out/tag-out, close and blank steam supply, cool the shell below 45 °C and follow the site permit-to-work before opening.' }, { title: '2 Checks', text: 'Verify feed continuity and solids; inspect heated wall for scale; measure bottom bush clearance; check bearing temperature and gearbox oil.' }, { title: '3 Escalation', text: 'If vibration persists after descaling and bush replacement, escalate to design engineering. Do not raise torque trip settings.' }] },
      { id: 'SOP-SVC-007', title: 'Evaporator fouling — cleaning in place', category: 'Service procedure', revision: 'B', keywords: ['mee', 'mvre', 'evaporator', 'fouling', 'scaling', 'cip', 'capacity', 'crp'], sections: [{ title: '1 Safety precautions', text: 'Wear chemical-resistant PPE. Confirm material compatibility before introducing any cleaning chemical.' }, { title: '2 Procedure', text: 'Record baseline ΔT and conductivity, drain, water flush, circulate approved cleaning solution per plant chemistry sheet, flush to neutral pH.' }, { title: '3 Escalation', text: 'If ΔT does not recover, raise a service ticket with trend data.' }] },
      { id: 'SOP-QA-021', title: 'Hydrostatic test of pressure parts', category: 'Quality procedure', revision: 'D', keywords: ['hydrotest', 'hydrostatic', 'pressure', 'test', 'certificate'], sections: [{ title: '1 Preconditions', text: 'Material certificates verified, welds visually accepted, NDT complete, two calibrated gauges fitted.' }, { title: '2 Acceptance', text: 'No leakage or permanent deformation over the specified hold time; record with witness signature.' }] },
      { id: 'SOP-PRC-003', title: 'Supplier substitution approval', category: 'Procurement procedure', revision: 'A', keywords: ['supplier', 'substitution', 'alternate', 'vendor'], sections: [{ title: '1 Rule', text: 'Any change of make or material needs engineering technical acceptance and commercial approval before a revised purchase order is issued.' }] },
    ],
  };

  const audit = (at: string, user: string, action: string, record: string, related: string[] = []) => db.audit.push({ id: 'AUD-' + (db.audit.length + 1), at, user, action, record, related });
  audit('2026-07-15 10:20', 'Rohit Sharma', 'Project created from accepted order', 'UA-DEMO-026', ['QT-DEMO-044', 'CUS-001']);
  audit('2026-09-12 16:05', 'Ravi Krishnan', 'Approved Calandria GA Rev B', 'UA026-GA-101', ['UA-DEMO-026']);
  audit('2026-11-04 11:40', 'Mahesh Pawar', 'Goods receipt posted', 'GRN-DEMO-388', ['PO-DEMO-0398', 'UA-DEMO-026', 'LOT-DEMO-2205-091']);
  audit('2026-11-17 18:10', 'Sameer Kulkarni', 'Submitted Rev C to customer', 'UA026-GA-201', ['UA-DEMO-026', 'TRN-026-007']);
  audit('2026-11-18 12:30', 'Neha Joshi', 'Material certificate received', 'MTC-DEMO-117', ['UA-DEMO-026', 'LOT-DEMO-2205-091']);
  audit('2026-11-25 15:50', 'Farhan Qureshi', 'Supplier reported casting rework', 'PO-DEMO-0412', ['UA-DEMO-026', 'SUP-001']);
  audit('2026-11-29 09:15', 'Customer portal', 'Service ticket raised', 'SR-DEMO-0342', ['EQ-DEMO-0081', 'CUS-005']);
  void TODAY; void ({} as ProductKey);
  return db;
}
