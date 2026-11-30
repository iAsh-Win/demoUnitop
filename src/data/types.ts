// Core data model. Every record shares IDs across modules.

export type RoleKey =
  | 'exec' | 'sales' | 'process' | 'design' | 'pm' | 'procurement' | 'stores' | 'production'
  | 'quality' | 'dispatch' | 'site' | 'service' | 'finance' | 'customer' | 'supplier' | 'admin';

export interface User { id: string; name: string; role: RoleKey; title: string; email: string; active: boolean; approvalLimit?: number; orgId?: string }

export interface Contact { name: string; role: string; email: string; phone: string; pref: string }
export interface Customer {
  id: string; name: string; industry: string; type: string; city: string; country: string; region: string; territory: string;
  gstin: string; website: string; owner: string; address: string; profile: string;
  contacts: Contact[]; plants: { id: string; name: string; location: string }[]; duplicateFlag?: string;
}

export interface Note { date: string; by: string; text: string }

export interface Lead {
  id: string; company: string; customerId?: string; contact: string; source: string; product: ProductKey; application: string;
  value: number; decisionDate: string; status: 'New' | 'Contacted' | 'Qualified' | 'Converted' | 'Lost'; owner: string;
  nextAction: string; nextDue: string; requirements: string; lostReason?: string; created: string; enquiryId?: string;
  interactions: Note[]; duplicateOf?: string;
}

export type ProductKey = 'CRP' | 'ETP' | 'ZLD' | 'MEE' | 'MVRE' | 'ATFD' | 'CRYS' | 'STRIP' | 'UAC24';

export type Basis = 'Measured' | 'Customer estimate' | 'Engineering assumption';
export interface Param {
  value: string; unit: string; source: string; received: string; basis: Basis;
  verified: boolean; reviewer?: string; note?: string; history: Note[];
}
export interface Attachment { id: string; name: string; kind: string; date: string; content?: string; extracted?: boolean }

export type EnquiryStatus = 'Clarification' | 'Ready for Review' | 'Technical Review' | 'Feasibility Approved' | 'Not Feasible' | 'Proposal' | 'Won' | 'Lost';
export interface Enquiry {
  id: string; leadId?: string; customerId: string; site: string; contact: string; designation: string; email: string; phone: string;
  country: string; industry: string; application: string; product: ProductKey; outcome: string; capacity: string; process: string;
  timeline: string; salesOwner: string; techOwner: string; priority: 'High' | 'Medium' | 'Low'; status: EnquiryStatus; created: string;
  params: Record<string, Param>; attachments: Attachment[];
  clarifications: { id: string; date: string; text: string; status: 'Draft' | 'Sent' | 'Answered'; response?: string }[];
  version: number;
}

export interface Review {
  id: string; enquiryId: string; assignee: string; discipline: string; queue: string;
  status: 'Queued' | 'In review' | 'Approved' | 'Rejected';
  assumptions: string[]; scope: string[]; utilities: string[]; risks: { text: string; level: 'High' | 'Medium' | 'Low' }[];
  comments: Note[]; decision?: { by: string; date: string; outcome: string; note: string };
}

export interface Revision {
  rev: string; date: string; by: string; techSummary: string;
  scope: string[]; optional: string[]; exclusions: string[]; customerResp: string[]; assumptions: string[];
  costs: Record<string, number>; marginPct: number; taxPct: number; currency: string;
  payment: { milestone: string; pct: number }[]; deliveryWeeks: number; warrantyMonths: number; validity: string; note: string;
}
export interface PoClause { clause: string; offer: string; po: string; severity: 'High' | 'Medium' | 'Low' | 'Match'; decision?: string; by?: string }
export interface Quote {
  id: string; enquiryId: string; customerId: string; title: string; product: ProductKey;
  status: 'Draft' | 'In Approval' | 'Approved' | 'Submitted' | 'Won' | 'Lost';
  revisions: Revision[]; approval?: { by: string; date: string }; submitted?: string; negotiation: Note[];
  po?: { no: string; date: string; file: string; clauses: PoClause[] }; projectId?: string; lostReason?: string;
  handover?: { item: string; done: boolean; by?: string; date?: string }[];
}

export interface WorkPackage { name: string; weight: number; planned: number; base: number; gates: { activity: string; bonus: number }[]; opsDriven?: boolean }
export interface Project {
  id: string; customerId: string; plant: string; name: string; type: string; product: ProductKey; value: number; budget: number;
  pm: string; engLead: string; procLead: string; prodLead: string; qaLead: string; siteLead: string;
  contractDate: string; plannedDispatch: string; plannedCommissioning: string; factory: string; quoteId?: string; enquiryId?: string;
  stage: string; packages: WorkPackage[]; notes: { kind: 'Decision' | 'Action' | 'Meeting'; date: string; by: string; text: string }[];
  closure: { item: string; done: boolean }[]; qualityRelease?: { by: string; date: string }; closed?: boolean;
}

export type ActivityKind = 'task' | 'drawing' | 'cert' | 'po' | 'workorder' | 'inspection' | 'release' | 'dispatch' | 'install' | 'commission';
export interface Activity {
  id: string; projectId: string; name: string; dept: string; owner: string; kind: ActivityKind; ref?: string;
  start: string; end: string; days: number; deps: string[]; done?: string; milestone?: boolean;
}

export interface Task {
  id: string; projectId?: string; title: string; owner: string; due: string; status: 'Open' | 'Done'; priority: 'High' | 'Medium' | 'Low';
  link?: string; source: 'Manual' | 'Automation' | 'AI'; created: string; note?: string; doneAt?: string;
}
export interface Risk { id: string; projectId: string; title: string; probability: 'High' | 'Medium' | 'Low'; impact: 'High' | 'Medium' | 'Low'; owner: string; mitigation: string; status: 'Open' | 'Closed' }
export interface ChangeRequest {
  id: string; projectId: string; title: string; description: string; cost: number; days: number;
  status: 'Impact Assessment' | 'Awaiting Approval' | 'Approved' | 'Rejected'; raised: string; impact?: string; approval?: { by: string; date: string };
}

export type DocStatus = 'Draft' | 'Internal Review' | 'Submitted to Customer' | 'Approved' | 'Approved for Manufacture' | 'Rejected' | 'Superseded';
export interface DocRevision { rev: string; date: string; by: string; status: DocStatus; changes: string; submitted?: string; expected?: string; approvedBy?: string; approvedAt?: string }
export interface Doc {
  id: string; projectId: string; title: string; type: string; tag: string; discipline: string; mfgGate: boolean; customerVisible: boolean;
  dossier: boolean; revisions: DocRevision[]; comments: Note[]; sections: { title: string; text: string }[];
}
export interface Transmittal { id: string; projectId: string; docs: string[]; date: string; to: string; by: string }

export interface BomItem {
  id: string; projectId: string; equipment: string; description: string; spec: string; category: string; qty: number; uom: string;
  requiredBy: string; stockQty: number; reserved: number; poId?: string; woIds: string[]; critical: boolean; unitCost: number;
}

export interface Supplier {
  id: string; name: string; category: string; city: string; contact: string; email: string; phone: string; gstin: string; pan: string;
  certs: string[]; status: 'Approved' | 'Pending Verification' | 'Conditional' | 'Rejected'; bank: string; onTime: number; rejection: number;
  approvedFor: string[]; documents: { name: string; status: 'Verified' | 'Pending' | 'Missing' | 'Rejected'; reason?: string }[]; history: Note[];
}
export interface Requisition { id: string; projectId: string; bomIds: string[]; status: 'Draft' | 'Pending Approval' | 'Approved' | 'Ordered' | 'Rejected'; by: string; date: string; approval?: { by: string; date: string } }
export interface SupplierQuote {
  id: string; supplierId: string; date: string; item: string; spec: string; qty: number; unitPrice: number; taxPct: number;
  deliveryWeeks: number; payment: string; warranty: string; exceptions: string[];
}
export interface Rfq { id: string; projectId: string; title: string; bomIds: string[]; supplierIds: string[]; deadline: string; status: 'Open' | 'Comparing' | 'Awarded'; quotes: SupplierQuote[]; awardedTo?: string }

export interface PoLine { bomId: string; description: string; qty: number; price: number; received: number }
export interface PurchaseOrder {
  id: string; projectId: string; supplierId: string; rfqId?: string; date: string; promised: string; revised?: string;
  status: 'Pending Approval' | 'Issued' | 'Acknowledged' | 'Partially Received' | 'Received';
  revision: number; critical: boolean; lines: PoLine[]; history: Note[]; approval?: { by: string; date: string };
  supplierNote?: string;
}

export interface Batch { id: string; item: string; bomId: string; heatNo: string; grnId: string; poId: string; supplierId: string; qty: number; uom: string; issued: number; status: 'Quarantine' | 'Released' | 'Rejected'; certId?: string; location: string; projectId: string }
export interface Receipt { id: string; poId: string; supplierId: string; date: string; lines: { bomId: string; qty: number }[]; by: string; inspectionId?: string; location: string }
export interface Certificate {
  id: string; batchId: string; projectId: string; type: string; heatNo: string; supplierId: string;
  status: 'Pending Verification' | 'Verified' | 'Rejected'; received: string; verifiedBy?: string; verifiedAt?: string;
  values: { element: string; required: string; reported: string }[];
}
export interface StockItem { id: string; description: string; category: string; location: string; onHand: number; reserved: number; uom: string; min: number }
export interface Movement { id: string; date: string; type: 'Receipt' | 'Issue' | 'Return' | 'Transfer' | 'Adjustment' | 'Reservation'; item: string; batchId?: string; qty: number; woId?: string; by: string; note: string }

export interface Operation {
  id: string; name: string; workCenter: string; status: 'Pending' | 'In Progress' | 'Done' | 'Rework';
  docGate?: string; materialGate?: string[]; plannedHours: number; actualHours: number; completed?: string; by?: string;
}
export interface WorkOrder {
  id: string; projectId: string; equipment: string; tag: string; factory: string; start: string; end: string; actualEnd?: string;
  status: 'Planned' | 'Released' | 'In Progress' | 'On Hold' | 'Complete'; owner: string; operations: Operation[];
  logs: Note[]; scrapKg: number;
}

export interface Inspection {
  id: string; projectId: string; woId?: string; batchId?: string; type: string; title: string; point: 'Hold' | 'Witness' | 'Review';
  status: 'Scheduled' | 'Passed' | 'Failed'; date: string; inspector: string; result?: string; signedBy?: string; signedAt?: string;
}
export interface Ncr {
  id: string; projectId: string; woId?: string; inspectionId?: string; title: string; severity: 'Major' | 'Minor'; owner: string; due: string;
  status: 'Open' | 'Action In Progress' | 'Reinspection' | 'Closed'; rootCause: string; action: string; closedBy?: string; closedAt?: string;
}
export interface Calibration { id: string; instrument: string; location: string; last: string; due: string }

export interface Shipment {
  id: string; projectId: string; status: 'Planning' | 'Released' | 'In Transit' | 'Delivered';
  packages: { id: string; description: string; weight: number; dims: string; packed: boolean }[];
  transporter: string; vehicle: string; freight: number; checklist: { id: string; label: string; done: boolean; by?: string; date?: string }[];
  release?: { by: string; date: string }; dispatched?: string; tracking: Note[]; delivered?: string; receivedBy?: string; damage?: string;
}

export interface SiteReport { date: string; by: string; work: string; manpower: string; installed: string; tests: string; blockers: string; customer: string; safety: string; next: string }
export interface Commissioning {
  id: string; projectId: string; status: 'Planned' | 'Mobilised' | 'Installation' | 'Commissioning' | 'Accepted';
  readiness: { item: string; party: 'Customer' | 'Unitop'; done: boolean; due: string }[];
  team: string[]; install: { name: string; done: boolean }[]; precom: { name: string; done: boolean }[]; tests: { name: string; target: string; result: string }[];
  punch: { id: string; text: string; status: 'Open' | 'Closed'; closedBy?: string }[]; reports: SiteReport[]; trainingDone: boolean;
  acceptance?: { by: string; date: string; customerSignatory: string };
}

export interface Equipment {
  id: string; tag: string; serial: string; category: string; model: string; customerId: string; site: string; projectId: string; woId?: string;
  mfgDate: string; dispatchDate: string; commDate: string; warrantyStart: string; warrantyEnd: string;
  components: { name: string; batchId?: string; supplier: string; serial: string }[]; docs: string[];
  maintenance: { task: string; interval: number; next: string; last?: string }[]; history: { date: string; type: string; text: string; ref?: string }[];
}

export interface Ticket {
  id: string; equipmentId: string; customerId: string; title: string; description: string; severity: 'Critical' | 'High' | 'Medium' | 'Low';
  status: 'Assigned' | 'In Progress' | 'Visit Scheduled' | 'Resolved' | 'Closed'; warranty: boolean; created: string; slaDue: string;
  owner: string; visit?: string; parts: { partId: string; qty: number }[]; rootCause?: string; resolution?: string; signoff?: string;
  updates: Note[]; rating?: number; firstResponse?: string; resolvedOn?: string;
}
export interface Amc { id: string; customerId: string; equipmentIds: string[]; start: string; end: string; value: number; visitsIncluded: number; schedule: { date: string; done: boolean }[]; exclusions: string; renewalProposed?: boolean }
export interface Spare { id: string; partNo: string; name: string; spec: string; compatible: string[]; stock: number; reorder: number; price: number; usage: { date: string; ref: string; qty: number }[] }
export interface SpareOrder { id: string; customerId: string; partId: string; qty: number; status: 'Quoted' | 'Confirmed' | 'Dispatched'; date: string; ticketId?: string; warranty: boolean }

export interface CostEntry { id: string; projectId: string; category: string; type: 'Actual' | 'Commitment'; amount: number; date: string; ref: string; note: string }
export interface Billing { id: string; projectId: string; milestone: string; amount: number; status: 'Pending' | 'Invoiced' | 'Paid'; due: string; activity?: string }

export interface Procedure { id: string; title: string; category: string; revision: string; sections: { title: string; text: string }[]; keywords: string[] }

export interface Notification { id: string; at: string; title: string; body: string; link: string; read: boolean; roles?: RoleKey[]; severity: 'High' | 'Medium' | 'Low' | 'Info' }
export interface Audit { id: string; at: string; user: string; action: string; record: string; related: string[]; before?: string; after?: string }
export interface AlertMeta { key: string; acknowledged?: { by: string; at: string }; owner?: string; resolved?: { by: string; at: string; note: string }; snapshot?: { title: string; severity: string; projectId?: string; ref: string } }

export type TriggerKey =
  | 'po_overdue' | 'drawing_sla' | 'cert_pending' | 'material_shortage' | 'dispatch_slip' | 'quote_expiry' | 'lead_followup'
  | 'ncr_overdue' | 'ticket_escalate' | 'warranty_expiry' | 'amc_renewal' | 'enquiry_incomplete' | 'low_spare' | 'maintenance_due' | 'receivable' | 'cost_variance'
  | 'event_enquiry' | 'event_won' | 'event_inspection_fail' | 'event_dispatch' | 'event_commission' | 'event_feasibility';

export interface Rule {
  id: string; category: string; name: string; trigger: TriggerKey; conditions: string; action: string; owner: string;
  channel: string; escalationDays: number; approval: string; failure: string; enabled: boolean; fired: string[];
}
export interface RuleLog { id: string; at: string; ruleId: string; records: string[]; result: 'Success' | 'No match' | 'Skipped'; detail: string }

export interface DB {
  users: User[]; customers: Customer[]; leads: Lead[]; enquiries: Enquiry[]; reviews: Review[]; quotes: Quote[];
  projects: Project[]; activities: Activity[]; tasks: Task[]; risks: Risk[]; changes: ChangeRequest[];
  docs: Doc[]; transmittals: Transmittal[]; bom: BomItem[]; suppliers: Supplier[]; requisitions: Requisition[]; rfqs: Rfq[];
  pos: PurchaseOrder[]; receipts: Receipt[]; batches: Batch[]; certs: Certificate[]; stock: StockItem[]; movements: Movement[];
  workOrders: WorkOrder[]; inspections: Inspection[]; ncrs: Ncr[]; calibrations: Calibration[];
  shipments: Shipment[]; commissionings: Commissioning[]; equipment: Equipment[]; tickets: Ticket[]; amcs: Amc[];
  spares: Spare[]; spareOrders: SpareOrder[]; costs: CostEntry[]; billing: Billing[]; procedures: Procedure[];
  notifications: Notification[]; audit: Audit[]; alerts: AlertMeta[]; rules: Rule[]; ruleLog: RuleLog[];
  alarmAcks: Record<string, { by: string; at: string }>;
  settings: { slaDrawingDays: number; slaCertDays: number; costVarianceThreshold: number; quoteApprovalLimit: number; leadSlaDays: number; company: string };
  master: Record<string, string[]>;
  seq: number;
}
