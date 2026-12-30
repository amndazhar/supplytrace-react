/* ============================= PROCUREMENT MASTER DATA ============================= */
import { CONFIG } from './settings.js';
function money(n){ return 'RM' + n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function lineTotal(it){ return it.qty * it.unitCost; }
function sumItems(items){ return items.reduce((s, it) => s + lineTotal(it), 0); }

const BUDGETS = {
  'Facilities':    { allocated: 9000,  committed: 2180,  actualSpend: 3600 },
  'Warehouse Ops': { allocated: 15000, committed: 11780, actualSpend: 1500 },
  'IT':            { allocated: 6000,  committed: 0,     actualSpend: 2100 },
  'Procurement':   { allocated: 40000, committed: 18420, actualSpend: 12300 },
};
function budgetAvailable(dept){
  const b = BUDGETS[dept];
  if (!b) return null;
  return { ...b, available: b.allocated - b.committed - b.actualSpend };
}

const PRS = [
  {
    ref: 'PR-2026-00256', requester: 'Tunde Bello', dept: 'Facilities',
    justification: 'Replacement safety gloves for warehouse floor staff — current stock below configured minimum.',
    requiredBy: 'Nov 10, 2026', supplier: null,
    items: [{ desc: 'Safety Gloves (Size L)', qty: 40, unit: 'pair', unitCost: 54.50 }],
    status: 'Pending Approval', submittedAt: 'Nov 5, 2026, 9:12 AM',
    approvals: [],
    attachments: [{ name: 'gloves_quote_meridian.pdf' }],
    activity: [
      { t: 'Nov 5, 2026, 9:10 AM', e: 'PR-2026-00256 created by Tunde Bello' },
      { t: 'Nov 5, 2026, 9:12 AM', e: 'Submitted for approval — routed to Manager / Supervisor, Facilities' },
    ],
  },
  {
    ref: 'PR-2026-00261', requester: 'Amaka Obi', dept: 'Warehouse Ops',
    justification: 'Replacement pallet wrap dispensers — 2 existing units non-functional.',
    requiredBy: 'Nov 9, 2026', supplier: null,
    items: [{ desc: 'Pallet Wrap Dispenser', qty: 6, unit: 'unit', unitCost: 156.67 }],
    status: 'Pending Approval', submittedAt: 'Nov 5, 2026, 1:30 PM',
    approvals: [],
    attachments: [],
    activity: [
      { t: 'Nov 5, 2026, 1:28 PM', e: 'PR-2026-00261 created by Amaka Obi' },
      { t: 'Nov 5, 2026, 1:30 PM', e: 'Submitted for approval — routed to Manager / Supervisor, Warehouse Ops' },
    ],
  },
  {
    ref: 'PR-2026-00248', requester: 'Priya Shah', dept: 'Procurement',
    justification: 'Replenishment of structural fasteners for the Q4 production schedule, per the Alpine framework agreement.',
    requiredBy: 'Nov 3, 2026', supplier: 'Alpine Industrial Co.',
    items: [{ desc: 'Structural fastener assortment per quotation ALP-Q-2291', qty: 1, unit: 'lot', unitCost: 18420 }],
    status: 'Approved', submittedAt: 'Oct 28, 2026, 10:00 AM', convertedToPO: 'PO-2026-00482',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Procurement', decision: 'Approved', decisionAt: 'Nov 3, 2026, 3:40 PM', comments: 'Approved against Q4 procurement allocation.' }],
    attachments: [{ name: 'ALP-Q-2291_quotation.pdf' }],
    activity: [
      { t: 'Oct 28, 2026, 9:55 AM', e: 'PR-2026-00248 created by Priya Shah' },
      { t: 'Oct 28, 2026, 10:00 AM', e: 'Submitted for approval' },
      { t: 'Nov 3, 2026, 3:40 PM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Nov 3, 2026, 4:10 PM', e: 'Converted to PO-2026-00482' },
    ],
  },
  {
    ref: 'PR-2026-00240', requester: 'Jide Okafor', dept: 'Warehouse Ops',
    justification: 'Scheduled replenishment of hardware consumables (bolts, wire, gloves, dispensers) under the Meridian framework order.',
    requiredBy: 'Oct 30, 2026', supplier: 'Meridian Hardware Supply',
    items: [{ desc: 'Hardware consumables per quotation schedule MH-Q-1140', qty: 1, unit: 'lot', unitCost: 10840 }],
    status: 'Approved', submittedAt: 'Oct 24, 2026, 9:00 AM', convertedToPO: 'PO-2026-00415',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Warehouse Ops', decision: 'Approved', decisionAt: 'Oct 30, 2026, 11:00 AM', comments: 'Within quarterly allocation.' }],
    attachments: [{ name: 'MH-Q-1140_quotation.pdf' }],
    activity: [
      { t: 'Oct 24, 2026, 9:00 AM', e: 'PR-2026-00240 created by Jide Okafor' },
      { t: 'Oct 24, 2026, 9:05 AM', e: 'Submitted for approval' },
      { t: 'Oct 30, 2026, 11:00 AM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Oct 31, 2026, 8:30 AM', e: 'Converted to PO-2026-00415' },
    ],
  },
  {
    ref: 'PR-2026-00233', requester: 'Sam Tetteh', dept: 'IT',
    justification: 'Replacement networking cable and connectors for the warehouse WiFi expansion.',
    requiredBy: 'Nov 12, 2026', supplier: null,
    items: [
      { desc: 'Cat6 Cable Spool 305m', qty: 4, unit: 'spool', unitCost: 210 },
      { desc: 'RJ45 Connectors (100-pack)', qty: 10, unit: 'pack', unitCost: 18.50 },
    ],
    status: 'Returned for Revision', submittedAt: 'Nov 6, 2026, 9:00 AM',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — IT', decision: 'Returned', decisionAt: 'Nov 6, 2026, 2:15 PM', comments: 'Please confirm whether this is covered under the existing network upgrade capital project before resubmitting — risk of duplicate budget use.' }],
    attachments: [],
    activity: [
      { t: 'Nov 6, 2026, 9:00 AM', e: 'PR-2026-00233 created by Sam Tetteh' },
      { t: 'Nov 6, 2026, 9:05 AM', e: 'Submitted for approval' },
      { t: 'Nov 6, 2026, 2:15 PM', e: 'Returned for revision by David Kim' },
    ],
  },
  {
    ref: 'PR-2026-00210', requester: 'Tunde Bello', dept: 'Facilities',
    justification: 'Office furniture replacement — non-essential.',
    requiredBy: 'Nov 1, 2026', supplier: null,
    items: [{ desc: 'Office Chair (ergonomic)', qty: 6, unit: 'unit', unitCost: 300 }],
    status: 'Rejected', submittedAt: 'Oct 27, 2026, 10:00 AM',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Facilities', decision: 'Rejected', decisionAt: 'Oct 29, 2026, 10:00 AM', comments: 'Non-essential spend deferred to next fiscal year per cost-reduction directive.' }],
    attachments: [],
    activity: [
      { t: 'Oct 27, 2026, 10:00 AM', e: 'PR-2026-00210 created by Tunde Bello' },
      { t: 'Oct 27, 2026, 10:05 AM', e: 'Submitted for approval' },
      { t: 'Oct 29, 2026, 10:00 AM', e: 'Rejected by David Kim' },
    ],
  },
  {
    ref: 'PR-2026-00198', requester: 'Amaka Obi', dept: 'Warehouse Ops',
    justification: 'Draft — additional shrink wrap for Q1 packaging needs, not yet finalized.',
    requiredBy: 'Jan 15, 2027', supplier: null,
    items: [{ desc: 'Industrial Shrink Wrap 500mm', qty: 120, unit: 'roll', unitCost: 6.50 }],
    status: 'Draft', submittedAt: null,
    approvals: [],
    attachments: [],
    activity: [{ t: 'Nov 6, 2026, 4:00 PM', e: 'PR-2026-00198 saved as draft by Amaka Obi' }],
  },
  {
    ref: 'PR-2026-00265', requester: 'Jide Okafor', dept: 'Warehouse Ops',
    justification: 'Scheduled replenishment of packaging consumables under the Meridian framework order.',
    requiredBy: 'Oct 20, 2026', supplier: 'Meridian Hardware Supply',
    items: [{ desc: 'Heavy-Duty Shelving Brackets', qty: 40, unit: 'unit', unitCost: 22.50 }],
    status: 'Approved', submittedAt: 'Oct 10, 2026, 9:00 AM', convertedToPO: 'PO-2026-00490',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Warehouse Ops', decision: 'Approved', decisionAt: 'Oct 14, 2026, 11:00 AM', comments: 'Within quarterly allocation.' }],
    attachments: [],
    activity: [
      { t: 'Oct 10, 2026, 9:00 AM', e: 'PR-2026-00265 created by Jide Okafor' },
      { t: 'Oct 10, 2026, 9:05 AM', e: 'Submitted for approval' },
      { t: 'Oct 14, 2026, 11:00 AM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Oct 15, 2026, 8:00 AM', e: 'Converted to PO-2026-00490' },
    ],
  },
  {
    ref: 'PR-2026-00270', requester: 'Priya Shah', dept: 'Procurement',
    justification: 'Replenishment of packaging consumables ahead of Q1 shipping volume increase.',
    requiredBy: 'Nov 20, 2026', supplier: 'Coastal Packaging Ltd.',
    items: [{ desc: 'Stretch Film Rolls', qty: 400, unit: 'roll', unitCost: 4.20 }],
    status: 'Approved', submittedAt: 'Nov 6, 2026, 2:00 PM', convertedToPO: 'PO-2026-00495',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Procurement', decision: 'Approved', decisionAt: 'Nov 7, 2026, 9:00 AM', comments: 'Approved against Q4 procurement allocation.' }],
    attachments: [],
    activity: [
      { t: 'Nov 6, 2026, 2:00 PM', e: 'PR-2026-00270 created by Priya Shah' },
      { t: 'Nov 6, 2026, 2:05 PM', e: 'Submitted for approval' },
      { t: 'Nov 7, 2026, 9:00 AM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Nov 7, 2026, 9:05 AM', e: 'Converted to PO-2026-00495' },
    ],
  },
  {
    ref: 'PR-2026-00275', requester: 'Priya Shah', dept: 'Procurement',
    justification: 'Replenishment fastener assortment per the Alpine framework agreement, Q4 schedule.',
    requiredBy: 'Oct 5, 2026', supplier: 'Alpine Industrial Co.',
    items: [{ desc: 'Structural fastener assortment per quotation ALP-Q-2150', qty: 1, unit: 'lot', unitCost: 9200 }],
    status: 'Approved', submittedAt: 'Sep 28, 2026, 10:00 AM', convertedToPO: 'PO-2026-00505',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Procurement', decision: 'Approved', decisionAt: 'Oct 2, 2026, 3:00 PM', comments: 'Approved against Q4 procurement allocation.' }],
    attachments: [{ name: 'ALP-Q-2150_quotation.pdf' }],
    activity: [
      { t: 'Sep 28, 2026, 10:00 AM', e: 'PR-2026-00275 created by Priya Shah' },
      { t: 'Sep 28, 2026, 10:05 AM', e: 'Submitted for approval' },
      { t: 'Oct 2, 2026, 3:00 PM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Oct 3, 2026, 8:00 AM', e: 'Converted to PO-2026-00505' },
    ],
  },
  // Source requests for POs that previously had no traceable approved budget request.
  {
    ref: 'PR-2026-00140', requester: 'Jide Okafor', dept: 'Warehouse Ops',
    justification: 'Assorted fasteners kits for racking maintenance under the Meridian framework order.',
    requiredBy: 'Oct 24, 2026', supplier: 'Meridian Hardware Supply',
    items: [{ desc: 'Assorted Fasteners Kit', qty: 1200, unit: 'kit', unitCost: 1.85 }],
    status: 'Approved', submittedAt: 'Oct 9, 2026, 9:30 AM', convertedToPO: 'PO-2026-00290',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Warehouse Ops', decision: 'Approved', decisionAt: 'Oct 14, 2026, 4:00 PM', comments: 'Within quarterly allocation.' }],
    attachments: [],
    activity: [
      { t: 'Oct 9, 2026, 9:25 AM', e: 'PR-2026-00140 created by Jide Okafor' },
      { t: 'Oct 9, 2026, 9:30 AM', e: 'Submitted for approval' },
      { t: 'Oct 14, 2026, 4:00 PM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Oct 15, 2026, 9:00 AM', e: 'Converted to PO-2026-00290' },
    ],
  },
  {
    ref: 'PR-2026-00188', requester: 'Jide Okafor', dept: 'Warehouse Ops',
    justification: 'Shrink wrap and packaging tape for outbound packing — delivered in two shipments.',
    requiredBy: 'Nov 4, 2026', supplier: 'Coastal Packaging Ltd.',
    items: [
      { desc: 'Shrink Wrap Rolls', qty: 800, unit: 'roll', unitCost: 3.80 },
      { desc: 'Packaging Tape (Clear)', qty: 300, unit: 'roll', unitCost: 2.10 },
    ],
    status: 'Approved', submittedAt: 'Oct 23, 2026, 2:00 PM', convertedToPO: 'PO-2026-00371',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Warehouse Ops', decision: 'Approved', decisionAt: 'Oct 28, 2026, 10:30 AM', comments: 'Approved — split delivery accepted.' }],
    attachments: [{ name: 'CP-Q-0771_quotation.pdf' }],
    activity: [
      { t: 'Oct 23, 2026, 1:55 PM', e: 'PR-2026-00188 created by Jide Okafor' },
      { t: 'Oct 23, 2026, 2:00 PM', e: 'Submitted for approval' },
      { t: 'Oct 28, 2026, 10:30 AM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Oct 29, 2026, 10:00 AM', e: 'Converted to PO-2026-00371' },
    ],
  },
  {
    ref: 'PR-2026-00244', requester: 'Tunde Bello', dept: 'Facilities',
    justification: 'LED high-bay fixtures to replace failing lighting in aisles C–D.',
    requiredBy: 'Nov 7, 2026', supplier: 'Brightline Electrical Supply',
    items: [{ desc: 'LED High-Bay Fixtures', qty: 20, unit: 'unit', unitCost: 64.00 }],
    status: 'Approved', submittedAt: 'Oct 27, 2026, 11:00 AM', convertedToPO: 'PO-2026-00500',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Facilities', decision: 'Approved', decisionAt: 'Nov 2, 2026, 3:30 PM', comments: 'Safety-related — approved.' }],
    attachments: [{ name: 'BR-Q-3302_quotation.pdf' }],
    activity: [
      { t: 'Oct 27, 2026, 10:55 AM', e: 'PR-2026-00244 created by Tunde Bello' },
      { t: 'Oct 27, 2026, 11:00 AM', e: 'Submitted for approval' },
      { t: 'Nov 2, 2026, 3:30 PM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Nov 3, 2026, 9:00 AM', e: 'Converted to PO-2026-00500' },
    ],
  },
  {
    ref: 'PR-2026-00252', requester: 'Priya Shah', dept: 'Procurement',
    justification: 'Hex nut and spring washer assortments for the Q4 assembly line restock.',
    requiredBy: 'Nov 11, 2026', supplier: 'Vantage Fasteners Inc.',
    items: [
      { desc: 'Hex Nuts Assortment', qty: 1500, unit: 'box', unitCost: 1.10 },
      { desc: 'Spring Washers Assortment', qty: 900, unit: 'box', unitCost: 0.95 },
    ],
    status: 'Approved', submittedAt: 'Nov 2, 2026, 9:00 AM', convertedToPO: 'PO-2026-00398',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Procurement', decision: 'Approved', decisionAt: 'Nov 5, 2026, 5:00 PM', comments: 'Approved against Q4 procurement allocation.' }],
    attachments: [],
    activity: [
      { t: 'Nov 2, 2026, 8:55 AM', e: 'PR-2026-00252 created by Priya Shah' },
      { t: 'Nov 2, 2026, 9:00 AM', e: 'Submitted for approval' },
      { t: 'Nov 5, 2026, 5:00 PM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Nov 6, 2026, 9:40 AM', e: 'Converted to PO-2026-00398' },
    ],
  },
  {
    ref: 'PR-2026-00258', requester: 'Priya Shah', dept: 'Procurement',
    justification: 'Carriage bolt assortment replenishment — below reorder point.',
    requiredBy: 'Nov 12, 2026', supplier: 'Vantage Fasteners Inc.',
    items: [{ desc: 'Carriage Bolts Assortment', qty: 1200, unit: 'box', unitCost: 1.35 }],
    status: 'Approved', submittedAt: 'Nov 3, 2026, 10:00 AM', convertedToPO: 'PO-2026-00510',
    approvals: [{ approver: 'David Kim', role: 'Manager / Supervisor — Procurement', decision: 'Approved', decisionAt: 'Nov 4, 2026, 4:30 PM', comments: 'Approved against Q4 procurement allocation.' }],
    attachments: [],
    activity: [
      { t: 'Nov 3, 2026, 9:55 AM', e: 'PR-2026-00258 created by Priya Shah' },
      { t: 'Nov 3, 2026, 10:00 AM', e: 'Submitted for approval' },
      { t: 'Nov 4, 2026, 4:30 PM', e: 'Approved by David Kim — budget reserved' },
      { t: 'Nov 5, 2026, 10:00 AM', e: 'Converted to PO-2026-00510' },
    ],
  },
];

const POS = [
  {
    ref: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', originType: 'internal', sourcePR: 'PR-2026-00240',
    status: 'Open / Partially Received', currency: 'MYR',
    orderDate: 'Oct 31, 2026', expectedDelivery: 'Nov 7, 2026',
    items: [
      { desc: 'M8 Hex Bolts (100-pack)', qty: 500, unit: 'pack', unitCost: 8.40 },
      { desc: 'Industrial Shrink Wrap 500mm', qty: 300, unit: 'roll', unitCost: 6.50 },
      { desc: '18AWG Hookup Wire — Black', qty: 1000, unit: 'm', unitCost: 0.95 },
      { desc: 'Safety Gloves (Size L)', qty: 200, unit: 'pair', unitCost: 5.25 },
      { desc: 'Pallet Wrap Dispenser', qty: 50, unit: 'unit', unitCost: 38.00 },
      { desc: 'Cable Ties 300mm (200-pack)', qty: 120, unit: 'pack', unitCost: 6.17 },
    ],
    shipping: 50, taxRate: 0,
    linked: { shipment: 'SHP-2026-0398', do: 'DO-2026-01201', grn: 'GRN-2026-00412' },
    activity: [
      { t: 'Oct 31, 2026, 8:30 AM', e: 'Created from PR-2026-00240' },
      { t: 'Oct 31, 2026, 9:00 AM', e: 'Submitted for approval' },
      { t: 'Oct 31, 2026, 10:15 AM', e: 'Approved and issued by Priya Shah' },
      { t: 'Nov 7, 2026, 11:40 AM', e: 'GRN-2026-00412 posted against this PO' },
    ],
  },
  {
    ref: 'PO-2026-00482', supplier: 'Alpine Industrial Co.', originType: 'internal', sourcePR: 'PR-2026-00248',
    status: 'Open', currency: 'MYR',
    orderDate: 'Nov 3, 2026', expectedDelivery: 'Nov 6, 2026',
    // The PR approved the quotation as one lot; the PO itemises it so the supplier's DO can be checked line by line.
    items: [
      { desc: 'Steel Anchor Bolts 10mm', qty: 400, unit: 'box', unitCost: 4.50 },
      { desc: 'Washers Zinc 10mm', qty: 2000, unit: 'box', unitCost: 0.60 },
      { desc: 'Hex Nuts M10', qty: 1500, unit: 'box', unitCost: 0.80 },
      { desc: 'Grade 5 Bolts 12mm', qty: 300, unit: 'box', unitCost: 6.00 },
      { desc: 'Flat Washers 12mm', qty: 600, unit: 'box', unitCost: 1.00 },
      { desc: 'Threaded Rod 10mm x 1m', qty: 150, unit: 'unit', unitCost: 9.00 },
      { desc: 'Threaded Rod 12mm x 1m', qty: 100, unit: 'unit', unitCost: 12.00 },
      { desc: 'Threaded Rod 8mm x 1m', qty: 80, unit: 'unit', unitCost: 7.50 },
      { desc: 'Cable Clamps 1in', qty: 250, unit: 'box', unitCost: 2.40 },
      { desc: 'Other fasteners per quotation ALP-Q-2291 (9 lines)', qty: 1, unit: 'lot', unitCost: 8070 },
    ],
    shipping: 0, taxRate: 0,
    linked: { shipment: 'SHP-2026-0401', do: 'DO-2026-01193' },
    activity: [
      { t: 'Nov 3, 2026, 4:10 PM', e: 'Created from PR-2026-00248' },
      { t: 'Nov 3, 2026, 4:12 PM', e: 'Submitted for approval — exceeds single-approver threshold' },
      { t: 'Nov 3, 2026, 4:35 PM', e: 'Approved by David Kim' },
      { t: 'Nov 3, 2026, 4:40 PM', e: 'Issued to Alpine Industrial Co.' },
      { t: 'Nov 4, 2026, 9:00 AM', e: 'Shipped — SHP-2026-0401' },
      { t: 'Nov 6, 2026, 10:02 AM', e: 'DO-2026-01193 arrived at the dock with the goods — 4 lines need checking' },
    ],
  },
  {
    ref: 'PO-2026-00410', supplier: 'Brightline Electrical Supply', originType: 'internal', sourcePR: null,
    // The one permitted direct PO (PRD: emergency purchases need a reason + exception approval).
    directPurchase: 'Emergency',
    directPurchaseReason: 'Emergency replacement — WiFi access-point power supply failure risking warehouse scanner downtime.',
    exceptionApproval: { approver: 'David Kim', role: 'Manager / Supervisor', decisionAt: 'Nov 5, 2026, 8:15 AM' },
    status: 'Open', currency: 'MYR',
    orderDate: 'Nov 5, 2026', expectedDelivery: 'Nov 8, 2026',
    items: [
      { desc: 'PoE Injector 48V', qty: 10, unit: 'unit', unitCost: 42.00 },
      { desc: 'Cat6 Cable Spool 305m', qty: 4, unit: 'spool', unitCost: 210.00 },
    ],
    shipping: 40, taxRate: 0,
    linked: { shipment: 'SHP-2026-0405', do: 'DO-2026-01180' },
    activity: [
      { t: 'Nov 5, 2026, 8:00 AM', e: 'Created under direct-purchase (emergency) policy by Priya Shah — reason recorded' },
      { t: 'Nov 5, 2026, 8:15 AM', e: 'Exception approval granted by David Kim (Manager / Supervisor)' },
      { t: 'Nov 5, 2026, 8:20 AM', e: 'Approved and issued' },
    ],
  },
  {
    ref: 'PO-2026-00371', supplier: 'Coastal Packaging Ltd.', originType: 'internal', sourcePR: 'PR-2026-00188',
    status: 'Partially Received', currency: 'MYR',
    orderDate: 'Oct 29, 2026', expectedDelivery: 'Nov 4, 2026',
    items: [
      { desc: 'Shrink Wrap Rolls', qty: 800, unit: 'roll', unitCost: 3.80 },
      { desc: 'Packaging Tape (Clear)', qty: 300, unit: 'roll', unitCost: 2.10 },
    ],
    shipping: 30, taxRate: 0,
    linked: { shipment: 'SHP-2026-0388', do: 'DO-2026-01187', grn: 'GRN-2026-00411' },
    activity: [
      { t: 'Oct 29, 2026, 10:00 AM', e: 'Created from PR-2026-00188' },
      { t: 'Oct 29, 2026, 11:30 AM', e: 'Approved and issued' },
      { t: 'Nov 4, 2026, 2:15 PM', e: 'GRN-2026-00411 posted — 1st of 2 shipments' },
    ],
  },
  {
    ref: 'PO-2026-00398', supplier: 'Vantage Fasteners Inc.', originType: 'internal', sourcePR: 'PR-2026-00252',
    status: 'Open', currency: 'MYR',
    orderDate: 'Nov 6, 2026', expectedDelivery: 'Nov 11, 2026',
    items: [
      { desc: 'Hex Nuts Assortment', qty: 1500, unit: 'box', unitCost: 1.10 },
      { desc: 'Spring Washers Assortment', qty: 900, unit: 'box', unitCost: 0.95 },
    ],
    shipping: 25, taxRate: 0,
    linked: { shipment: 'SHP-2026-0410' },
    activity: [
      { t: 'Nov 6, 2026, 9:40 AM', e: 'Created from PR-2026-00252' },
      { t: 'Nov 6, 2026, 10:00 AM', e: 'Approved and issued' },
    ],
  },
  {
    ref: 'PO-2026-00290', supplier: 'Meridian Hardware Supply', originType: 'internal', sourcePR: 'PR-2026-00140',
    status: 'Closed', currency: 'MYR',
    orderDate: 'Oct 15, 2026', expectedDelivery: 'Oct 24, 2026',
    items: [{ desc: 'Assorted Fasteners Kit', qty: 1200, unit: 'kit', unitCost: 1.85 }],
    shipping: 20, taxRate: 0,
    linked: { shipment: 'SHP-2026-0375', do: 'DO-2026-01165', grn: 'GRN-2026-00405' },
    activity: [
      { t: 'Oct 15, 2026, 9:00 AM', e: 'Created from PR-2026-00140' },
      { t: 'Oct 24, 2026, 10:20 AM', e: 'GRN-2026-00405 posted — fully received' },
      { t: 'Oct 24, 2026, 10:25 AM', e: 'Closed' },
    ],
  },
  {
    ref: 'PO-2026-00455', supplier: 'Titan Logistics Supplies', originType: 'document_import', sourcePR: null,
    status: 'Pending Review', currency: 'MYR',
    orderDate: 'Nov 6, 2026', expectedDelivery: 'Nov 13, 2026',
    sourceDocument: 'Titan_PO_signed_scan.pdf',
    items: [{ desc: 'Heavy-Duty Shelving Unit', qty: 8, unit: 'unit', unitCost: 245.00 }],
    shipping: 0, taxRate: 0,
    linked: {},
    activity: [
      { t: 'Nov 6, 2026, 3:00 PM', e: 'PO document uploaded by Priya Shah' },
      { t: 'Nov 6, 2026, 3:02 PM', e: 'Classified as Purchase Order (confidence 97%)' },
      { t: 'Nov 6, 2026, 3:03 PM', e: 'Header and 1 line item extracted — awaiting review' },
    ],
  },
  {
    ref: 'PO-2026-00490', supplier: 'Meridian Hardware Supply', originType: 'internal', sourcePR: 'PR-2026-00265',
    status: 'Closed', currency: 'MYR',
    orderDate: 'Oct 15, 2026', expectedDelivery: 'Oct 22, 2026',
    items: [{ desc: 'Heavy-Duty Shelving Brackets', qty: 40, unit: 'unit', unitCost: 22.50 }],
    shipping: 15, taxRate: 0,
    linked: { shipment: 'SHP-2026-0415', do: 'DO-2026-01210', grn: 'GRN-2026-00420' },
    activity: [
      { t: 'Oct 15, 2026, 8:00 AM', e: 'Created from PR-2026-00265' },
      { t: 'Oct 15, 2026, 8:20 AM', e: 'Approved and issued' },
      { t: 'Oct 22, 2026, 10:15 AM', e: 'GRN-2026-00420 posted against this PO' },
      { t: 'Oct 22, 2026, 10:16 AM', e: 'Closed' },
    ],
  },
  {
    ref: 'PO-2026-00495', supplier: 'Coastal Packaging Ltd.', originType: 'internal', sourcePR: 'PR-2026-00270',
    status: 'Open', currency: 'MYR',
    orderDate: 'Nov 7, 2026', expectedDelivery: 'Nov 14, 2026',
    items: [{ desc: 'Stretch Film Rolls', qty: 400, unit: 'roll', unitCost: 4.20 }],
    shipping: 35, taxRate: 0,
    linked: {},
    activity: [
      { t: 'Nov 7, 2026, 9:05 AM', e: 'Created from PR-2026-00270' },
      { t: 'Nov 7, 2026, 9:10 AM', e: 'Approved and issued' },
    ],
  },
  {
    ref: 'PO-2026-00500', supplier: 'Brightline Electrical Supply', originType: 'internal', sourcePR: 'PR-2026-00244',
    status: 'Open', currency: 'MYR',
    orderDate: 'Nov 3, 2026', expectedDelivery: 'Nov 7, 2026',
    items: [{ desc: 'LED High-Bay Fixtures', qty: 20, unit: 'unit', unitCost: 64.00 }],
    shipping: 30, taxRate: 0,
    linked: { shipment: 'SHP-2026-0420', do: 'DO-2026-01215' },
    activity: [
      { t: 'Nov 3, 2026, 9:00 AM', e: 'Created from PR-2026-00244' },
      { t: 'Nov 3, 2026, 9:20 AM', e: 'Approved and issued' },
      { t: 'Nov 7, 2026, 2:00 PM', e: 'Delivery order DO-2026-01215 verified' },
    ],
  },
  {
    ref: 'PO-2026-00505', supplier: 'Alpine Industrial Co.', originType: 'internal', sourcePR: 'PR-2026-00275',
    status: 'Closed', currency: 'MYR',
    orderDate: 'Oct 3, 2026', expectedDelivery: 'Oct 10, 2026',
    items: [{ desc: 'Structural fastener assortment per quotation ALP-Q-2150', qty: 1, unit: 'lot', unitCost: 9200 }],
    shipping: 0, taxRate: 0,
    linked: { shipment: 'SHP-2026-0425', do: 'DO-2026-01220', grn: 'GRN-2026-00425' },
    activity: [
      { t: 'Oct 3, 2026, 8:00 AM', e: 'Created from PR-2026-00275' },
      { t: 'Oct 3, 2026, 8:20 AM', e: 'Approved and issued' },
      { t: 'Oct 10, 2026, 10:00 AM', e: 'GRN-2026-00425 posted against this PO' },
      { t: 'Oct 10, 2026, 10:01 AM', e: 'Closed' },
    ],
  },
  {
    ref: 'PO-2026-00510', supplier: 'Vantage Fasteners Inc.', originType: 'internal', sourcePR: 'PR-2026-00258',
    status: 'Open', currency: 'MYR',
    orderDate: 'Nov 5, 2026', expectedDelivery: 'Nov 12, 2026',
    items: [{ desc: 'Carriage Bolts Assortment', qty: 1200, unit: 'box', unitCost: 1.35 }],
    shipping: 20, taxRate: 0,
    linked: { shipment: 'SHP-2026-0430' },
    activity: [
      { t: 'Nov 5, 2026, 10:00 AM', e: 'Created from PR-2026-00258' },
      { t: 'Nov 5, 2026, 10:20 AM', e: 'Approved and issued' },
    ],
  },
];

function findPR(ref){ return PRS.find(p => p.ref === ref); }
function findPO(ref){ return POS.find(p => p.ref === ref); }
// Where a PO came from, for traceability (PRD: retain origin; direct POs need a reason + exception approval).
//   kind: 'approved_pr' | 'import' | 'direct' | 'unapproved_pr' | 'missing'
function poSource(po){
  if (po.originType === 'document_import' || po.originType === 'external_integration') {
    return { kind: 'import', label: 'Supplier document import', detail: po.sourceDocument || null, tone: 'info' };
  }
  if (po.sourcePR) {
    const pr = findPR(po.sourcePR);
    if (pr && pr.status === 'Approved') return { kind: 'approved_pr', label: pr.ref, detail: 'Approved budget request', tone: 'good', pr };
    return { kind: pr ? 'unapproved_pr' : 'missing', label: po.sourcePR, detail: pr ? `Request is ${pr.status}` : 'Request not found', tone: 'bad', pr: pr || null };
  }
  if (po.directPurchaseReason && po.exceptionApproval) {
    return { kind: 'direct', label: `Direct PO — ${po.directPurchase || 'exception'}`, detail: po.directPurchaseReason, tone: 'warn' };
  }
  return { kind: 'missing', label: 'No approved request', detail: 'No budget request or exception approval recorded', tone: 'bad' };
}
function poTotals(po){
  const subtotal = sumItems(po.items);
  const tax = subtotal * (po.taxRate || 0);
  const grand = subtotal + tax + (po.shipping || 0);
  return { subtotal, tax, shipping: po.shipping || 0, grand };
}
function prTotal(pr){ return sumItems(pr.items); }

/* ============================= DELIVERY MODULE MASTER DATA ============================= */
// Centralized here (not per-page) so every page — list, detail, verification, and the
// pipeline aggregates below — reads the same shipment/DO/GRN records instead of each
// maintaining its own, potentially inconsistent, copy.
const SHIPMENTS = [
  { ref: 'SHP-2026-0398', po: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', doRef: 'DO-2026-01201',
    status: 'Delivered', tone: 'good', date: 'Delivered today, 9:12 AM', tracking: 'MH-TRK-88213',
    note: 'Delivered in full against DO-2026-01201. Ready for the receiving workspace.',
    milestones: [
      { label: 'Dispatched', time: 'Nov 5, 8:02 AM', state: 'done' },
      { label: 'In Transit', time: 'Nov 5 – Nov 7', state: 'done' },
      { label: 'Delivered', time: 'Nov 7, 9:12 AM', state: 'done' },
      { label: 'Receiving', time: 'Not yet started', state: 'current' },
    ] },
  { ref: 'SHP-2026-0401', po: 'PO-2026-00482', supplier: 'Alpine Industrial Co.', doRef: 'DO-2026-01193',
    // Arrived late after a customs hold; the DO came with the goods and is being checked at the dock.
    status: 'Delivered', tone: 'warn', date: 'Delivered Nov 6, 10:00 AM — 4 h late', tracking: 'AL-TRK-40221',
    note: 'Arrived 4 hours late after a customs hold. 4 of 18 DO lines need checking at the dock before receiving can begin.',
    milestones: [
      { label: 'Dispatched', time: 'Nov 4, 2:40 PM', state: 'done' },
      { label: 'In Transit', time: 'Nov 4 – Nov 6 (customs hold)', state: 'done' },
      { label: 'Delivered', time: 'Nov 6, 10:00 AM — 4 h late', state: 'done' },
      { label: 'Receiving', time: 'Waiting — DO check at the dock', state: 'current' },
    ] },
  { ref: 'SHP-2026-0405', po: 'PO-2026-00410', supplier: 'Brightline Electrical Supply', doRef: 'DO-2026-01180',
    status: 'In Transit', tone: 'info', date: 'Expected tomorrow', tracking: 'BR-TRK-55102',
    note: 'On schedule for delivery tomorrow.',
    milestones: [
      { label: 'Dispatched', time: 'Nov 6, 7:30 AM', state: 'done' },
      { label: 'In Transit', time: 'Nov 6 – Nov 8 (expected)', state: 'current' },
      { label: 'Delivered', time: 'Expected tomorrow', state: 'pending' },
      { label: 'Receiving', time: 'Not yet started', state: 'pending' },
    ] },
  { ref: 'SHP-2026-0388', po: 'PO-2026-00371', supplier: 'Coastal Packaging Ltd.', doRef: 'DO-2026-01187',
    status: 'Partially Delivered', tone: 'warn', date: '1st received 3 days ago', tracking: 'CP-TRK-71290',
    note: 'First shipment received and posted to GRN-2026-00411. Second of two shipments still in transit.',
    milestones: [
      { label: 'Dispatched', time: 'Nov 3, 9:10 AM', state: 'done' },
      { label: 'In Transit', time: 'Nov 3 – Nov 6 (expected)', state: 'current' },
      { label: 'Delivered', time: 'Expected in 2 days', state: 'pending' },
      { label: 'Receiving', time: 'Not yet started', state: 'pending' },
    ] },
  { ref: 'SHP-2026-0410', po: 'PO-2026-00398', supplier: 'Vantage Fasteners Inc.', doRef: '—',
    status: 'Expected', tone: 'neutral', date: 'Expected in 4 days', tracking: null,
    note: 'Not yet dispatched by the supplier.',
    milestones: [
      { label: 'Dispatched', time: 'Not yet dispatched', state: 'pending' },
      { label: 'In Transit', time: 'Pending', state: 'pending' },
      { label: 'Delivered', time: 'Expected in 4 days', state: 'pending' },
      { label: 'Receiving', time: 'Not yet started', state: 'pending' },
    ] },
  { ref: 'SHP-2026-0375', po: 'PO-2026-00290', supplier: 'Meridian Hardware Supply', doRef: 'DO-2026-01165',
    status: 'Closed', tone: 'neutral', date: 'Delivered 2 weeks ago', tracking: 'MH-TRK-77120',
    note: 'Fully received, PO closed.',
    milestones: [
      { label: 'Dispatched', time: 'Oct 23, 2026', state: 'done' },
      { label: 'In Transit', time: 'Oct 23 – Oct 24', state: 'done' },
      { label: 'Delivered', time: 'Oct 24, 2026', state: 'done' },
      { label: 'Receiving', time: 'Oct 24, 2026, 10:20 AM', state: 'done' },
    ] },
  { ref: 'SHP-2026-0415', po: 'PO-2026-00490', supplier: 'Meridian Hardware Supply', doRef: 'DO-2026-01210',
    status: 'Closed', tone: 'neutral', date: 'Delivered Oct 22, 2026', tracking: 'MH-TRK-80410',
    note: 'Fully received, PO closed.',
    milestones: [
      { label: 'Dispatched', time: 'Oct 16, 2026', state: 'done' },
      { label: 'In Transit', time: 'Oct 16 – Oct 22', state: 'done' },
      { label: 'Delivered', time: 'Oct 22, 2026', state: 'done' },
      { label: 'Receiving', time: 'Oct 22, 2026, 10:15 AM', state: 'done' },
    ] },
  { ref: 'SHP-2026-0420', po: 'PO-2026-00500', supplier: 'Brightline Electrical Supply', doRef: 'DO-2026-01215',
    status: 'Delivered', tone: 'good', date: 'Delivered Nov 7, 2026', tracking: 'BR-TRK-60210',
    note: 'Arrived in full — awaiting a receiving session.',
    milestones: [
      { label: 'Dispatched', time: 'Nov 4, 2026', state: 'done' },
      { label: 'In Transit', time: 'Nov 4 – Nov 7', state: 'done' },
      { label: 'Delivered', time: 'Nov 7, 2026', state: 'done' },
      { label: 'Receiving', time: 'Not yet started', state: 'current' },
    ] },
  { ref: 'SHP-2026-0425', po: 'PO-2026-00505', supplier: 'Alpine Industrial Co.', doRef: 'DO-2026-01220',
    status: 'Closed', tone: 'neutral', date: 'Delivered Oct 10, 2026', tracking: 'AL-TRK-39880',
    note: 'Fully received, PO closed.',
    milestones: [
      { label: 'Dispatched', time: 'Oct 4, 2026', state: 'done' },
      { label: 'In Transit', time: 'Oct 4 – Oct 10', state: 'done' },
      { label: 'Delivered', time: 'Oct 10, 2026', state: 'done' },
      { label: 'Receiving', time: 'Oct 10, 2026, 10:00 AM', state: 'done' },
    ] },
  { ref: 'SHP-2026-0430', po: 'PO-2026-00510', supplier: 'Vantage Fasteners Inc.', doRef: '—',
    status: 'In Transit', tone: 'info', date: 'Expected Nov 12, 2026', tracking: 'VF-TRK-91002',
    note: 'On schedule.',
    milestones: [
      { label: 'Dispatched', time: 'Nov 5, 2026', state: 'done' },
      { label: 'In Transit', time: 'Nov 5 – Nov 12 (expected)', state: 'current' },
      { label: 'Delivered', time: 'Expected Nov 12, 2026', state: 'pending' },
      { label: 'Receiving', time: 'Not yet started', state: 'pending' },
    ] },
];

const DELIVERY_ORDERS = [
  { ref: 'DO-2026-01201', po: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', shipment: 'SHP-2026-0398',
    date: 'Nov 7, 2026', extraction: 'Completed', reviewer: 'Priya Shah', verification: 'Verified', tone: 'good',
    summary: { total: 6, matched: 6, ambiguous: 0, conflict: 0 }, hiddenMatched: 0,
    doc: { name: 'Meridian_DO-01201.pdf', pages: 1, confidence: 'High (98%) across all fields' },
    lines: [
      { supplierSku: 'MH-8821-BX', desc: 'M8 Hex Bolts (100-pack)', uom: 'pack', match: 'IN-00231 · M8 Hex Bolts (100-pack)', ordered: 500, doQty: 500, status: 'matched', rationale: 'Exact barcode match.' },
      { supplierSku: 'MH-SW500', desc: 'Industrial Shrink Wrap 500mm', uom: 'roll', match: 'IN-00114 · Industrial Shrink Wrap 500mm', ordered: 300, doQty: 200, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
      { supplierSku: 'MH-HW18B', desc: '18AWG Hookup Wire — Black', uom: 'm', match: 'IN-00077 · 18AWG Hookup Wire — Black', ordered: 1000, doQty: 1000, status: 'matched', rationale: 'Exact internal SKU match.' },
      { supplierSku: 'MH-SG-L', desc: 'Safety Gloves (Size L)', uom: 'pair', match: 'IN-00302 · Safety Gloves (Size L)', ordered: 200, doQty: 200, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
      { supplierSku: 'MH-PWD-02', desc: 'Pallet Wrap Dispenser', uom: 'unit', match: 'IN-00410 · Pallet Wrap Dispenser', ordered: 50, doQty: 60, status: 'matched', rationale: 'Exact supplier SKU mapping. Quantity exceeds remaining order — flagged at receiving.' },
      { supplierSku: 'MH-CT300', desc: 'Cable Ties 300mm (200-pack)', uom: 'pack', match: 'IN-00512 · Cable Ties 300mm (200-pack)', ordered: 120, doQty: 120, status: 'matched', rationale: 'Exact barcode match.' },
    ],
    activity: [
      { t: 'Nov 7, 8:40 AM', e: 'Document uploaded by Priya Shah' },
      { t: 'Nov 7, 8:41 AM', e: 'Classified as Delivery Order (confidence 99%)' },
      { t: 'Nov 7, 8:41 AM', e: '6 line items extracted' },
      { t: 'Nov 7, 8:52 AM', e: 'All lines matched to PO-2026-00415 — verified' },
    ] },
  { ref: 'DO-2026-01193', po: 'PO-2026-00482', supplier: 'Alpine Industrial Co.', shipment: 'SHP-2026-0401',
    date: 'Nov 6, 2026', extraction: 'Completed', reviewer: '—', verification: 'Review Required', tone: 'bad',
    summary: { total: 18, matched: 14, ambiguous: 3, conflict: 1 }, hiddenMatched: 9,
    doc: { name: 'Alpine_DO-01193_scan.pdf', pages: 3, confidence: 'High (96%) on header fields · Medium (71%) on 3 line SKUs' },
    lines: [
      { supplierSku: 'AL-1001', desc: 'Steel Anchor Bolts 10mm', uom: 'box', match: 'IN-00516 · Steel Anchor Bolts 10mm', ordered: 400, doQty: 400, status: 'matched', rationale: 'Exact barcode/GTIN match.' },
      { supplierSku: 'AL-1002', desc: 'Washers Zinc 10mm', uom: 'box', match: 'IN-00513 · Washers, Zinc 10mm', ordered: 2000, doQty: 2000, status: 'matched', rationale: 'Exact supplier SKU mapping, confirmed on 3 prior documents.' },
      { supplierSku: 'AL-1003', desc: 'Hex Nuts M10', uom: 'box', match: 'IN-00514 · Hex Nuts M10', ordered: 1500, doQty: 1500, status: 'matched', rationale: 'Exact internal SKU match.' },
      { supplierSku: 'AL-1500', desc: 'Grade 8 Bolts 12mm', uom: 'box', match: 'IN-00600 · Grade 5 Bolts 12mm (ordered)', ordered: 300, doQty: 300, status: 'conflict', rationale: 'Supplier SKU AL-1500 maps to Grade 8 Bolts in the catalogue, but PO-2026-00482 ordered Grade 5 Bolts 12mm. Description similarity alone does not resolve a conflicting SKU.' },
      { supplierSku: 'AL-1810', desc: 'Flat Washers 12mm', uom: 'box', match: 'IN-00620 · Flat Washers 12mm', ordered: 600, doQty: 600, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
      { supplierSku: 'AL-2210', desc: 'Threaded Rod 10mm x 1m', uom: 'unit', match: null, ordered: 150, doQty: 150, status: 'ambiguous', rationale: 'No confirmed supplier SKU mapping. Closest catalogue match by description is 62% confidence — below the auto-confirm threshold.' },
      { supplierSku: 'AL-2211', desc: 'Threaded Rod 12mm x 1m', uom: 'unit', match: null, ordered: 100, doQty: 100, status: 'ambiguous', rationale: 'No confirmed supplier SKU mapping. Closest catalogue match by description is 58% confidence.' },
      { supplierSku: 'AL-2212', desc: 'Threaded Rod 8mm x 1m', uom: 'unit', match: null, ordered: 80, doQty: 80, status: 'ambiguous', rationale: 'No confirmed supplier SKU mapping. Closest catalogue match by description is 65% confidence.' },
      { supplierSku: 'AL-1920', desc: 'Cable Clamps 1in', uom: 'box', match: 'IN-00701 · Cable Clamps 1in', ordered: 250, doQty: 250, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
    ],
    activity: [
      { t: 'Nov 6, 10:02 AM', e: 'Document uploaded by Priya Shah' },
      { t: 'Nov 6, 10:03 AM', e: 'Classified as Delivery Order (confidence 99%)' },
      { t: 'Nov 6, 10:04 AM', e: '18 line items extracted' },
      { t: 'Nov 6, 10:05 AM', e: '3 lines flagged — no confirmed supplier SKU mapping' },
      { t: 'Nov 6, 10:05 AM', e: '1 line flagged — possible substitution (conflicting SKU)' },
    ] },
  { ref: 'DO-2026-01180', po: 'PO-2026-00410', supplier: 'Brightline Electrical Supply', shipment: 'SHP-2026-0405',
    date: 'Nov 7, 2026', extraction: 'Processing', reviewer: '—', verification: 'Pending', tone: 'neutral',
    summary: { total: 4, matched: 0, ambiguous: 0, conflict: 0 }, hiddenMatched: 0,
    doc: { name: 'Brightline_DO-01180_scan.pdf', pages: 1, confidence: 'Processing — OCR in progress' },
    lines: [],
    processingNote: 'Extraction still in progress — line verification is unavailable until it completes.',
    activity: [
      { t: 'Nov 7, 2026, 7:40 AM', e: 'Document uploaded by Priya Shah' },
      { t: 'Nov 7, 2026, 7:41 AM', e: 'Classification in progress' },
    ] },
  { ref: 'DO-2026-01187', po: 'PO-2026-00371', supplier: 'Coastal Packaging Ltd.', shipment: 'SHP-2026-0388',
    date: 'Nov 4, 2026', extraction: 'Completed', reviewer: 'Jide Okafor', verification: 'Verified', tone: 'good',
    summary: { total: 9, matched: 9, ambiguous: 0, conflict: 0 }, hiddenMatched: 7,
    doc: { name: 'Coastal_DO-01187.pdf', pages: 1, confidence: 'High (97%) across all fields' },
    lines: [
      { supplierSku: 'CP-SW-ROLL', desc: 'Shrink Wrap Rolls', uom: 'roll', match: 'IN-00118 · Shrink Wrap Rolls', ordered: 800, doQty: 500, status: 'matched', rationale: 'Exact supplier SKU mapping — first of two shipments.' },
      { supplierSku: 'CP-PKG-TAPE', desc: 'Packaging Tape (Clear)', uom: 'roll', match: 'IN-00142 · Packaging Tape (Clear)', ordered: 300, doQty: 300, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
    ],
    activity: [
      { t: 'Nov 4, 2026, 9:00 AM', e: 'Document uploaded by Jide Okafor' },
      { t: 'Nov 4, 2026, 9:01 AM', e: 'Classified as Delivery Order (confidence 98%)' },
      { t: 'Nov 4, 2026, 9:02 AM', e: '9 line items extracted' },
      { t: 'Nov 4, 2026, 9:10 AM', e: 'All lines matched to PO-2026-00371 — verified' },
    ] },
  { ref: 'DO-2026-01165', po: 'PO-2026-00290', supplier: 'Meridian Hardware Supply', shipment: 'SHP-2026-0375',
    date: 'Oct 24, 2026', extraction: 'Completed', reviewer: 'Amaka Obi', verification: 'Verified', tone: 'good',
    summary: { total: 5, matched: 5, ambiguous: 0, conflict: 0 }, hiddenMatched: 4,
    doc: { name: 'Meridian_DO-01165.pdf', pages: 1, confidence: 'High (97%) across all fields' },
    lines: [
      { supplierSku: 'MH-AFK-01', desc: 'Assorted Fasteners Kit', uom: 'kit', match: 'IN-00050 · Assorted Fasteners Kit', ordered: 1200, doQty: 1200, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
    ],
    activity: [
      { t: 'Oct 24, 2026, 9:40 AM', e: 'Document uploaded by Amaka Obi' },
      { t: 'Oct 24, 2026, 9:41 AM', e: 'Classified as Delivery Order (confidence 98%)' },
      { t: 'Oct 24, 2026, 9:42 AM', e: '5 line items extracted' },
      { t: 'Oct 24, 2026, 9:50 AM', e: 'All lines matched to PO-2026-00290 — verified' },
    ] },
  { ref: 'DO-2026-01210', po: 'PO-2026-00490', supplier: 'Meridian Hardware Supply', shipment: 'SHP-2026-0415',
    date: 'Oct 22, 2026', extraction: 'Completed', reviewer: 'Priya Shah', verification: 'Verified', tone: 'good',
    summary: { total: 1, matched: 1, ambiguous: 0, conflict: 0 }, hiddenMatched: 0,
    doc: { name: 'Meridian_DO-01210.pdf', pages: 1, confidence: 'High (98%) across all fields' },
    lines: [
      { supplierSku: 'MH-SHLF-BRK', desc: 'Heavy-Duty Shelving Brackets', uom: 'unit', match: 'Heavy-Duty Shelving Brackets (not catalogued)', ordered: 40, doQty: 40, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
    ],
    activity: [
      { t: 'Oct 22, 2026, 8:00 AM', e: 'Document uploaded by Priya Shah' },
      { t: 'Oct 22, 2026, 8:01 AM', e: 'Classified as Delivery Order (confidence 98%)' },
      { t: 'Oct 22, 2026, 8:10 AM', e: 'All lines matched to PO-2026-00490 — verified' },
    ] },
  { ref: 'DO-2026-01215', po: 'PO-2026-00500', supplier: 'Brightline Electrical Supply', shipment: 'SHP-2026-0420',
    date: 'Nov 7, 2026', extraction: 'Completed', reviewer: 'Priya Shah', verification: 'Verified', tone: 'good',
    summary: { total: 1, matched: 1, ambiguous: 0, conflict: 0 }, hiddenMatched: 0,
    doc: { name: 'Brightline_DO-01215.pdf', pages: 1, confidence: 'High (97%) across all fields' },
    lines: [
      { supplierSku: 'BR-LED-HB20', desc: 'LED High-Bay Fixtures', uom: 'unit', match: 'LED High-Bay Fixtures (not catalogued)', ordered: 20, doQty: 20, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
    ],
    activity: [
      { t: 'Nov 7, 2026, 2:00 PM', e: 'Document uploaded by Priya Shah' },
      { t: 'Nov 7, 2026, 2:01 PM', e: 'Classified as Delivery Order (confidence 97%)' },
      { t: 'Nov 7, 2026, 2:05 PM', e: 'All lines matched to PO-2026-00500 — verified' },
    ] },
  { ref: 'DO-2026-01220', po: 'PO-2026-00505', supplier: 'Alpine Industrial Co.', shipment: 'SHP-2026-0425',
    date: 'Oct 10, 2026', extraction: 'Completed', reviewer: 'Priya Shah', verification: 'Verified', tone: 'good',
    summary: { total: 1, matched: 1, ambiguous: 0, conflict: 0 }, hiddenMatched: 0,
    doc: { name: 'Alpine_DO-01220.pdf', pages: 1, confidence: 'High (96%) across all fields' },
    lines: [
      { supplierSku: 'AL-LOT-2150', desc: 'Structural fastener assortment', uom: 'lot', match: 'Structural fastener assortment (not catalogued)', ordered: 1, doQty: 1, status: 'matched', rationale: 'Exact supplier SKU mapping.' },
    ],
    activity: [
      { t: 'Oct 10, 2026, 9:00 AM', e: 'Document uploaded by Priya Shah' },
      { t: 'Oct 10, 2026, 9:01 AM', e: 'Classified as Delivery Order (confidence 96%)' },
      { t: 'Oct 10, 2026, 9:10 AM', e: 'All lines matched to PO-2026-00505 — verified' },
    ] },
];

const GRNS = [
  { ref: 'GRN-2026-00412', po: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', status: 'Posted', tone: 'good',
    date: 'Nov 7, 2026, 11:40 AM', operator: 'Jide Okafor', note: '1 line routed to exception review',
    totals: { accepted: 1913, damaged: 12, rejected: 0, missing: 50, excess: 10, unresolved: 1 },
    exceptionRef: 'EXC-2026-0081',
    lines: [
      { name: 'M8 Hex Bolts (100-pack)', sku: 'IN-00231', unit: 'pack', expected: 500, accepted: 500, damaged: 0, rejected: 0, status: 'Matched', note: '' },
      { name: 'Industrial Shrink Wrap 500mm', sku: 'IN-00114', unit: 'roll', expected: 200, accepted: 200, damaged: 0, rejected: 0, status: 'Matched', note: 'Cumulative with prior receipt — PO now fully received.' },
      { name: '18AWG Hookup Wire — Black', sku: 'IN-00077', unit: 'm', expected: 1000, accepted: 950, damaged: 0, rejected: 0, status: 'Short by 50 m', note: 'Packing slip undercount confirmed on physical count.' },
      { name: 'Safety Gloves (Size L)', sku: 'IN-00302', unit: 'pair', expected: 200, accepted: 188, damaged: 12, rejected: 0, status: 'Accepted with issues', note: '2 boxes arrived with crushed corners.', photo: true },
      { name: 'Pallet Wrap Dispenser', sku: 'IN-00410', unit: 'unit', expected: 60, accepted: 60, damaged: 0, rejected: 0, status: 'Excess by 10 units', note: 'Shipment exceeded remaining order — pending supplier follow-up.' },
      { name: 'Pallet Wrap Dispenser (Alt. 3-pack)', sku: 'IN-00410-B', unit: 'unit', expected: 15, accepted: 15, damaged: 0, rejected: 0, status: 'Not on PO', note: 'Unrecognized at receiving — mapped after review, routed to exception.' },
    ],
    evidence: [
      { caption: 'Crushed box corners — Safety Gloves (Size L), 2 of 10 boxes' },
      { caption: 'Receiving note: "Pallet Wrap Dispenser count higher than ordered — confirmed with supplier"' },
    ],
    movements: [
      { product: 'M8 Hex Bolts (100-pack)', qty: '500 pack', from: 'Receiving Dock', to: 'WH1-A-03', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 7, 11:52 AM' },
      { product: 'Industrial Shrink Wrap 500mm', qty: '200 roll', from: 'Receiving Dock', to: 'WH1-B-02', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 7, 11:54 AM' },
      { product: '18AWG Hookup Wire — Black', qty: '950 m', from: 'Receiving Dock', to: 'WH1-C-01', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 7, 11:55 AM' },
      { product: 'Safety Gloves (Size L)', qty: '188 pair', from: 'Receiving Dock', to: 'WH1-D-04', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 7, 11:57 AM' },
      { product: 'Safety Gloves (Size L)', qty: '12 pair', from: 'Receiving Dock', to: 'WH1-QUAR-01', type: 'Quarantine', actor: 'Jide Okafor', time: 'Nov 7, 11:57 AM' },
      { product: 'Pallet Wrap Dispenser', qty: '60 unit', from: 'Receiving Dock', to: 'WH1-E-01', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 7, 11:58 AM' },
      { product: 'Pallet Wrap Dispenser (Alt. 3-pack)', qty: '15 unit', from: 'Receiving Dock', to: 'Receiving Quarantine — Pending ID Review', type: 'Held (unposted)', actor: 'System', time: 'Nov 7, 11:58 AM' },
    ],
    activity: [
      { t: 'Nov 7, 11:40 AM', e: 'GRN-2026-00412 created from submitted receiving session' },
      { t: 'Nov 7, 11:52–11:58 AM', e: '6 putaway movements posted to the stock ledger' },
      { t: 'Nov 7, 11:58 AM', e: 'Exception EXC-2026-0081 auto-created — item not on PO-2026-00415' },
      { t: 'Nov 7, 11:59 AM', e: '1 line (12 pair) routed to quarantine — damaged on arrival' },
    ] },
  { ref: 'GRN-2026-00411', po: 'PO-2026-00371', supplier: 'Coastal Packaging Ltd.', status: 'Posted', tone: 'good',
    date: 'Nov 4, 2026, 2:15 PM', operator: 'Jide Okafor', note: '',
    totals: { accepted: 800, damaged: 0, rejected: 0, missing: 0, excess: 0, unresolved: 0 },
    exceptionRef: null,
    lines: [
      { name: 'Shrink Wrap Rolls', sku: 'IN-00118', unit: 'roll', expected: 500, accepted: 500, damaged: 0, rejected: 0, status: 'Matched', note: '' },
      { name: 'Packaging Tape (Clear)', sku: 'IN-00142', unit: 'roll', expected: 300, accepted: 300, damaged: 0, rejected: 0, status: 'Matched', note: '' },
    ],
    evidence: [],
    movements: [
      { product: 'Shrink Wrap Rolls', qty: '500 roll', from: 'Receiving Dock', to: 'WH1-B-05', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 4, 2:30 PM' },
      { product: 'Packaging Tape (Clear)', qty: '300 roll', from: 'Receiving Dock', to: 'WH1-B-06', type: 'Putaway', actor: 'Jide Okafor', time: 'Nov 4, 2:32 PM' },
    ],
    activity: [
      { t: 'Nov 4, 2:15 PM', e: 'GRN-2026-00411 created from submitted receiving session' },
      { t: 'Nov 4, 2:30–2:32 PM', e: '2 putaway movements posted to the stock ledger' },
    ] },
  { ref: 'GRN-2026-00405', po: 'PO-2026-00290', supplier: 'Meridian Hardware Supply', status: 'Posted', tone: 'good',
    date: 'Oct 24, 2026, 10:05 AM', operator: 'Amaka Obi', note: '',
    totals: { accepted: 1200, damaged: 0, rejected: 0, missing: 0, excess: 0, unresolved: 0 },
    exceptionRef: null,
    lines: [
      { name: 'Assorted Fasteners Kit', sku: 'IN-00050', unit: 'kit', expected: 1200, accepted: 1200, damaged: 0, rejected: 0, status: 'Matched', note: '' },
    ],
    evidence: [],
    movements: [
      { product: 'Assorted Fasteners Kit', qty: '1200 kit', from: 'Receiving Dock', to: 'WH1-A-10', type: 'Putaway', actor: 'Amaka Obi', time: 'Oct 24, 10:20 AM' },
    ],
    activity: [
      { t: 'Oct 24, 10:05 AM', e: 'GRN-2026-00405 created from submitted receiving session' },
      { t: 'Oct 24, 10:20 AM', e: '1 putaway movement posted to the stock ledger' },
    ] },
  { ref: 'GRN-2026-00420', po: 'PO-2026-00490', supplier: 'Meridian Hardware Supply', status: 'Posted', tone: 'good',
    date: 'Oct 22, 2026, 10:15 AM', operator: 'Jide Okafor', note: '',
    totals: { accepted: 40, damaged: 0, rejected: 0, missing: 0, excess: 0, unresolved: 0 },
    exceptionRef: null,
    lines: [
      { name: 'Heavy-Duty Shelving Brackets', sku: null, unit: 'unit', expected: 40, accepted: 40, damaged: 0, rejected: 0, status: 'Matched', note: 'Not a catalogued SKU — no warehouse location tracked yet.' },
    ],
    evidence: [],
    movements: [],
    activity: [
      { t: 'Oct 22, 2026, 10:15 AM', e: 'GRN-2026-00420 created from submitted receiving session' },
      { t: 'Oct 22, 2026, 10:16 AM', e: 'Closed — fully received, not yet assigned a catalogued warehouse location' },
    ] },
  { ref: 'GRN-2026-00425', po: 'PO-2026-00505', supplier: 'Alpine Industrial Co.', status: 'Posted', tone: 'good',
    date: 'Oct 10, 2026, 10:00 AM', operator: 'Jide Okafor', note: '',
    totals: { accepted: 1, damaged: 0, rejected: 0, missing: 0, excess: 0, unresolved: 0 },
    exceptionRef: null,
    lines: [
      { name: 'Structural fastener assortment', sku: null, unit: 'lot', expected: 1, accepted: 1, damaged: 0, rejected: 0, status: 'Matched', note: 'Not a catalogued SKU — no warehouse location tracked yet.' },
    ],
    evidence: [],
    movements: [],
    activity: [
      { t: 'Oct 10, 2026, 10:00 AM', e: 'GRN-2026-00425 created from submitted receiving session' },
      { t: 'Oct 10, 2026, 10:01 AM', e: 'Closed — fully received, not yet assigned a catalogued warehouse location' },
    ] },
];

function findShipment(ref){ return SHIPMENTS.find(s => s.ref === ref); }
function findDO(ref){ return DELIVERY_ORDERS.find(d => d.ref === ref); }
function findGRN(ref){ return GRNS.find(g => g.ref === ref); }
function supplierShipments(name){ return SHIPMENTS.filter(s => s.supplier === name); }
function supplierDOs(name){ return DELIVERY_ORDERS.filter(d => d.supplier === name); }
function supplierGRNs(name){ return GRNS.filter(g => g.supplier === name); }

// Computed view, not a stored record type — reused by receiving-queue.html and
// pipelineOverview()/supplierPipeline() below, so there is exactly one definition of
// "what's waiting to be received."
function receivingQueue(){
  return POS
    .filter(po => po.linked && po.linked.shipment && !po.linked.grn)
    .map(po => {
      const shp = findShipment(po.linked.shipment);
      const d = po.linked.do ? findDO(po.linked.do) : null;
      const doRef = po.linked.do || '—';
      const eta = shp ? (shp.status === 'Delivered' || shp.status === 'Closed' ? 'Arrived' : shp.date) : 'Unknown';
      if (!d) {
        return { po: po.ref, doRef, supplier: po.supplier, eta, verification: 'Not yet created', vtone: 'neutral', receivable: false,
          blockedNote: 'No delivery order has been created for this shipment yet.', reviewHref: `shipment-detail.html?ref=${shp ? shp.ref : ''}` };
      }
      if (d.extraction !== 'Completed') {
        return { po: po.ref, doRef, supplier: po.supplier, eta, verification: d.verification, vtone: d.tone, receivable: false,
          blockedNote: 'DO extraction is still processing — verification not yet available.', reviewHref: `do-detail.html?ref=${d.ref}` };
      }
      if (d.verification !== 'Verified') {
        const unresolved = d.summary.ambiguous + d.summary.conflict;
        return { po: po.ref, doRef, supplier: po.supplier, eta, verification: d.verification, vtone: d.tone, receivable: false,
          blockedNote: `Resolve ${unresolved} ambiguous/conflicting line${unresolved === 1 ? '' : 's'} in DO verification before receiving.`, reviewHref: `do-verification.html?ref=${d.ref}` };
      }
      // A verified DO isn't enough on its own — the goods must actually be at the dock (a DO can be emailed ahead).
      if (!shp || shp.status !== 'Delivered') {
        return { po: po.ref, doRef, supplier: po.supplier, eta, verification: d.verification, vtone: 'info', receivable: false,
          blockedNote: 'Still on the way — receive once it arrives at the dock.', reviewHref: `shipment-detail.html?ref=${shp ? shp.ref : ''}` };
      }
      return { po: po.ref, doRef, supplier: po.supplier, eta, verification: d.verification, vtone: d.tone, receivable: true, href: 'receiving-workspace.html' };
    });
}

// Another computed view, same reasoning as receivingQueue() — accepted GRN lines that
// don't yet have a 'Putaway' movement recorded against them. Quarantined lines are a
// different disposition, not a putaway task, so they're excluded rather than listed here.
/* Post a GRN from a submitted receiving session (Warehouse Operator).
   lines: [{ name, sku, unit, expected, counted, damaged, note, notOnPO? }]
   The GRN records what was physically accepted — shortages, damage and extras become exceptions. */
function nowStamp(){
  return new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function postGRN({ doRef, operator, lines }){
  const d = findDO(doRef);
  const po = findPO(d.po);
  const num = Math.max(...GRNS.map(g => parseInt(g.ref.split('-')[2], 10))) + 1;
  const ref = `GRN-2026-${String(num).padStart(5, '0')}`;
  const at = nowStamp();
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const unitCost = name => { const it = (po.items || []).find(i => norm(i.desc) === norm(name)); return it ? it.unitCost : 0; };

  const grnLines = lines.map(l => {
    const damaged = Math.min(l.damaged || 0, l.counted);
    const accepted = l.notOnPO ? 0 : Math.min(l.counted - damaged, l.expected);
    const short = l.notOnPO ? 0 : Math.max(0, l.expected - l.counted);
    const excess = l.notOnPO ? 0 : Math.max(0, l.counted - l.expected);
    const status = l.notOnPO ? 'Not on PO'
      : short ? `Short by ${short} ${l.unit}` : excess ? `Excess by ${excess} ${l.unit}` : damaged ? `${damaged} ${l.unit} damaged` : 'Matched';
    return { name: l.name, sku: l.sku || null, unit: l.unit, expected: l.notOnPO ? 0 : l.expected, accepted,
      damaged, rejected: l.notOnPO ? l.counted : 0, status, note: l.note || '', _short: short, _excess: excess };
  });

  // One exception per kind of problem, valued at the PO unit price.
  const newEx = [];
  const exNum = () => Math.max(...EXCEPTIONS.map(e => parseInt(e.ref.split('-')[2], 10))) + 1 + newEx.length;
  const raise = (category, severity, expectedValue, actualValue, impact, text) => {
    const ex = { ref: `EXC-2026-${String(exNum()).padStart(4, '0')}`, category, severity, status: 'Open', po: po.ref, supplier: po.supplier, grn: ref,
      expectedValue, actualValue, financialImpact: Math.round(impact * 100) / 100, financialLabel: 'Potential credit owed', assignedTo: null,
      openedAt: at, resolvedAt: null, notes: [{ author: 'System', time: at, text: `Auto-created from receiving session by ${operator} — ${text}` }],
      disputeRef: null, disputeStatus: null, supplierResponses: [], resolution: null };
    newEx.push(ex);
  };
  const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  const shorts = grnLines.filter(l => l._short), dmg = grnLines.filter(l => l.damaged), extra = grnLines.filter(l => l.status === 'Not on PO'), over = grnLines.filter(l => l._excess);
  if (shorts.length) raise('Quantity Mismatch (Short)', 'Medium', shorts.map(l => `${l.expected} ${l.unit} ${l.name}`).join('; '), shorts.map(l => `${l.expected - l._short} ${l.unit} counted`).join('; '), sum(shorts, l => l._short * unitCost(l.name)), `${shorts.length} line${shorts.length === 1 ? '' : 's'} short against the delivery order.`);
  if (dmg.length) raise('Damaged on Arrival', 'Medium', 'Goods in good condition', dmg.map(l => `${l.damaged} ${l.unit} ${l.name} damaged`).join('; '), sum(dmg, l => l.damaged * unitCost(l.name)), 'damaged goods moved to quarantine.');
  if (over.length) raise('Quantity Mismatch (Excess)', 'Low', over.map(l => `${l.expected} ${l.unit} ${l.name}`).join('; '), over.map(l => `${l.expected + l._excess} ${l.unit} counted`).join('; '), 0, 'more delivered than ordered — excess held for a supplier decision.');
  if (extra.length) raise('Item Not on PO', 'High', 'Only PO items', extra.map(l => `${l.rejected} × ${l.name}`).join('; '), 0, 'unrecognised items set aside for review.');
  EXCEPTIONS.push(...newEx);

  const totals = {
    accepted: sum(grnLines, l => l.accepted), damaged: sum(grnLines, l => l.damaged), rejected: sum(grnLines, l => l.rejected),
    missing: sum(grnLines, l => l._short), excess: sum(grnLines, l => l._excess), unresolved: newEx.length,
  };
  grnLines.forEach(l => { delete l._short; delete l._excess; });
  const g = {
    ref, po: po.ref, supplier: po.supplier, status: newEx.length ? 'Posted with discrepancies' : 'Posted', tone: newEx.length ? 'warn' : 'good',
    date: at, operator, note: '', totals, exceptionRef: newEx[0] ? newEx[0].ref : null, lines: grnLines, evidence: [],
    movements: grnLines.filter(l => l.damaged).map(l => ({ product: l.name, qty: `${l.damaged} ${l.unit}`, from: 'Receiving Dock', to: 'WH1-QUAR-01', type: 'Quarantine', actor: operator, time: at })),
    activity: [
      { t: at, e: `${ref} created from receiving session submitted by ${operator}` },
      ...newEx.map(e => ({ t: at, e: `Exception ${e.ref} auto-created — ${e.category}` })),
    ],
  };
  GRNS.unshift(g);
  po.linked = { ...po.linked, grn: ref };
  if (po.status === 'Open') po.status = 'Partially Received';
  (po.activity = po.activity || []).push({ t: at, e: `${ref} posted by ${operator}${newEx.length ? ` — ${newEx.length} exception${newEx.length === 1 ? '' : 's'} raised` : ''}` });
  d.activity = [...d.activity, { t: at, e: `Goods received on ${ref} by ${operator}` }];
  return g;
}

/* ============================= WORKFLOW ACTIONS =============================
   Every decision a role can take in the UI goes through one of these. Each one checks the
   role and the record's state (the UI hides what you can't do, but the rule lives here),
   updates the record and its activity log, and returns { ok, error?, next } where `next`
   says in one line what happens now and who acts next. */
const MANAGER = 'Manager / Supervisor', PROCUREMENT = 'Procurement Staff', WAREHOUSE = 'Warehouse Operator';
// AR-03 / AR-04 come from Settings › Approval rules (shared/settings.js CONFIG).
const poLimit = () => CONFIG.approvals.poSelfApproveLimit;
/** Does a PO of this value need a Manager? (AR-03 off → every PO does.) */
function poNeedsManager(total){ return !CONFIG.approvals.procurementSelfApprove || total > poLimit(); }
/** "over RM15,000" / "for every purchase order" — for messages and labels. */
function poApprovalText(){ return CONFIG.approvals.procurementSelfApprove ? `over ${money(poLimit()).replace(/\.00$/, '')}` : 'of any amount'; }
const fail = error => ({ ok: false, error });
const log = (rec, e) => { (rec.activity = rec.activity || []).push({ t: nowStamp(), e }); };

// Budget is held from submission (committed), kept on approval and released on return/reject —
// the seed BUDGETS already include the requests that are pending today.
function reserveBudget(pr, sign){
  const b = BUDGETS[pr.dept];
  if (b) b.committed = Math.round((b.committed + sign * prTotal(pr)) * 100) / 100;
}
function prRules(pr){
  const total = prTotal(pr);
  return APPROVAL_RULES.filter(r => r.active && r.workflow === 'Requisition' &&
    (r.scope === 'All departments' || (r.scope === 'Procurement department' && pr.dept === 'Procurement' && total > CONFIG.approvals.secondApprovalOver)));
}
/** How many different Managers must approve this request (AR-02 adds a second). */
function prApprovalsNeeded(pr){ return prRules(pr).some(r => r.id === 'AR-02') ? 2 : 1; }
/** Approvals given since the request was last submitted. */
function prApprovalsSoFar(pr){
  if (pr.status !== 'Pending Approval') return [];
  return pr.approvals.filter(a => a.decision === 'Approved' && (a.round || 0) === (pr.round || 0));
}
/** Budget check shown to the approver. Pending requests are already inside `committed`, so add them back. */
function prBudgetCheck(pr){
  const b = budgetAvailable(pr.dept);
  if (!b) return { configured: false, available: null, over: 0 };
  const held = pr.status === 'Pending Approval' ? prTotal(pr) : 0;
  const available = b.available + held;
  return { configured: true, available, over: Math.max(0, prTotal(pr) - available) };
}
function nextPRRef(){
  const num = Math.max(...PRS.map(p => parseInt(p.ref.split('-')[2], 10)).filter(n => n < 10000)) + 1;
  return `PR-2026-${String(num).padStart(5, '0')}`;
}

/** New budget request, submitted straight away (or saved as draft). */
function createPR(user, { dept, justification, requiredBy, supplier, items, fromReplenishment, draft }){
  if (!user) return fail('Sign in first.');
  if (!justification || !justification.trim()) return fail('Add a justification.');
  if (!items.length || items.some(it => !(it.qty > 0) || !(it.unitCost >= 0))) return fail('Every item needs a quantity and cost.');
  const ref = nextPRRef(), at = nowStamp();
  const pr = { ref, requester: user.name, dept: dept || user.dept, justification: justification.trim(), requiredBy: requiredBy || 'TBD',
    supplier: supplier || null, items, status: draft ? 'Draft' : 'Pending Approval', submittedAt: draft ? null : at,
    approvals: [], attachments: [], activity: [{ t: at, e: `${ref} created by ${user.name}` }] };
  if (fromReplenishment) pr.fromReplenishment = fromReplenishment;
  PRS.push(pr);
  if (!draft) { reserveBudget(pr, 1); log(pr, `Submitted for approval — routed to ${MANAGER}, ${pr.dept}`); }
  return { ok: true, pr, next: draft ? `${ref} saved as a draft.` : `${ref} sent to a Manager / Supervisor for approval.` };
}

/** Manager decision on a pending request: Approved | Returned | Rejected. */
function decidePR(pr, user, { decision, comment = '', overrideReason = '' }){
  if (!user || user.role !== MANAGER) return fail('Only a Manager / Supervisor can decide budget requests.');
  if (pr.status !== 'Pending Approval') return fail(`${pr.ref} is ${pr.status}, not pending approval.`);
  if (user.name === pr.requester) return fail('You raised this request — another Manager must approve it.');
  if (!['Approved', 'Returned', 'Rejected'].includes(decision)) return fail('Unknown decision.');
  if (decision !== 'Approved' && !comment.trim()) return fail(`Add a reason — the requester needs to know why it was ${decision.toLowerCase()}.`);
  const check = prBudgetCheck(pr);
  if (decision === 'Approved' && check.over > 0 && CONFIG.budgets.overBudget === 'block') return fail(`Over budget by ${money(check.over)} — the budget policy blocks over-budget approvals. Return it, or ask an Administrator to raise the ${pr.dept} allocation.`);
  if (decision === 'Approved' && check.over > 0 && !overrideReason.trim()) return fail(`Over budget by ${money(check.over)} — give an override reason to approve.`);
  const prior = prApprovalsSoFar(pr);
  if (decision === 'Approved' && prior.some(a => a.approver === user.name)) return fail('You already approved this request — a second, different Manager must approve it (AR-02).');
  const at = nowStamp();
  pr.approvals.push({ approver: user.name, role: `${MANAGER} — ${pr.dept}`, decision, decisionAt: at, round: pr.round || 0,
    comments: comment.trim() || (decision === 'Approved' ? 'Approved.' : ''), rule: prRules(pr).map(r => r.id).join(' + '),
    amountAtDecision: prTotal(pr), override: decision === 'Approved' && check.over > 0 ? overrideReason.trim() : undefined });
  if (decision === 'Approved' && prior.length + 1 < prApprovalsNeeded(pr)) {
    log(pr, `First approval by ${user.name} — over ${money(CONFIG.approvals.secondApprovalOver)}, a second Manager must approve (AR-02)`);
    return { ok: true, next: `${pr.ref} has your approval — a second Manager approves it next (AR-02).` };
  }
  if (decision === 'Approved') {
    pr.status = 'Approved';
    log(pr, `Approved by ${user.name} — budget reserved${check.over > 0 ? ` (over-budget override: ${overrideReason.trim()})` : ''}`);
    return { ok: true, next: `${pr.ref} approved — ${money(prTotal(pr))} reserved. Procurement raises the purchase order next.` };
  }
  reserveBudget(pr, -1);
  if (decision === 'Returned') {
    pr.status = 'Returned for Revision';
    log(pr, `Returned for revision by ${user.name} — budget hold released`);
    return { ok: true, next: `${pr.ref} returned to ${pr.requester} to revise and resubmit.` };
  }
  pr.status = 'Rejected';
  log(pr, `Rejected by ${user.name} — budget hold released`);
  return { ok: true, next: `${pr.ref} rejected. ${pr.requester} is told why; a new request is needed to proceed.` };
}

/** Requester submits a draft, or revises and resubmits a returned request. */
function submitPR(pr, user, edits = {}){
  if (!user || user.name !== pr.requester) return fail(`Only ${pr.requester} (the requester) can submit this request.`);
  if (pr.status !== 'Draft' && pr.status !== 'Returned for Revision') return fail(`${pr.ref} is ${pr.status}.`);
  const resubmit = pr.status === 'Returned for Revision';
  if (edits.justification != null) pr.justification = edits.justification.trim() || pr.justification;
  if (edits.items) {
    if (edits.items.some(it => !(it.qty > 0) || !(it.unitCost >= 0))) return fail('Every item needs a quantity and cost.');
    pr.items = edits.items;
  }
  if (resubmit && !(edits.note || '').trim()) return fail('Say what you changed, so the approver can see it.');
  pr.status = 'Pending Approval';
  pr.submittedAt = nowStamp();
  if (resubmit) pr.round = (pr.round || 0) + 1; // approvals from the previous round no longer count
  reserveBudget(pr, 1);
  log(pr, resubmit ? `Revised and resubmitted by ${user.name} — “${edits.note.trim()}”` : `Submitted for approval by ${user.name}`);
  return { ok: true, next: `${pr.ref} sent to a Manager / Supervisor for approval.` };
}

/** Procurement turns an approved request into a purchase order (one PR → one PO). */
function raisePOFromPR(pr, user, { supplier, expectedDelivery }){
  if (!user || user.role !== PROCUREMENT) return fail('Only Procurement Staff raise purchase orders.');
  if (pr.status !== 'Approved') return fail('Only an approved request can become a purchase order.');
  if (pr.convertedToPO) return fail(`${pr.ref} already became ${pr.convertedToPO}.`);
  if (!supplier) return fail('Choose a supplier.');
  if (!expectedDelivery) return fail('Set an expected delivery date.');
  const num = Math.max(...POS.map(p => parseInt(p.ref.split('-')[2], 10))) + 1;
  const ref = `PO-2026-${String(num).padStart(5, '0')}`;
  const at = nowStamp();
  const items = pr.items.map(it => ({ ...it }));
  const total = sumItems(items);
  const needsManager = poNeedsManager(total);
  const why = poApprovalText();
  const po = { ref, supplier, originType: 'internal', sourcePR: pr.ref, status: needsManager ? 'Pending Approval' : 'Open', currency: 'MYR',
    orderDate: at.split(',').slice(0, 2).join(','), expectedDelivery, items, shipping: 0, taxRate: 0, linked: {},
    createdBy: user.name, approval: needsManager ? null : { approver: user.name, decision: 'Approved', decisionAt: at, rule: 'AR-03', comments: `Self-approved — within ${money(poLimit()).replace(/\.00$/, '')}.` },
    activity: [{ t: at, e: `${ref} raised from ${pr.ref} by ${user.name}` }] };
  log(po, needsManager ? `PO ${why} — routed to ${MANAGER} for approval (AR-04)` : `Self-approved under AR-03 and issued to ${supplier}`);
  POS.push(po);
  pr.convertedToPO = ref;
  log(pr, `Converted to ${ref}`);
  return { ok: true, po, next: needsManager ? `${ref} created — POs ${why} need a Manager's approval before they go to ${supplier}.` : `${ref} issued to ${supplier}. Warehouse receives the goods when they arrive.` };
}

/** Manager approval of a purchase order over the self-approval limit. */
function decidePO(po, user, { decision, comment = '' }){
  if (!user || user.role !== MANAGER) return fail(`Only a Manager / Supervisor approves purchase orders ${poApprovalText()}.`);
  if (po.status !== 'Pending Approval') return fail(`${po.ref} is ${po.status}.`);
  if (po.createdBy === user.name) return fail('You raised this PO — another Manager must approve it.');
  if (decision !== 'Approved' && !comment.trim()) return fail('Add a reason for Procurement.');
  const at = nowStamp();
  po.approval = { approver: user.name, decision, decisionAt: at, rule: 'AR-04', comments: comment.trim() || 'Approved.' };
  if (decision === 'Approved') {
    po.status = 'Open';
    log(po, `Approved by ${user.name} (AR-04) and issued to ${po.supplier}`);
    return { ok: true, next: `${po.ref} approved and issued to ${po.supplier}.` };
  }
  po.status = 'Rejected';
  log(po, `Rejected by ${user.name} — “${comment.trim()}”`);
  return { ok: true, next: `${po.ref} rejected — returned to Procurement with your reason.` };
}

/** Procurement cancels a rejected PO; its budget request can then be raised as a new PO. */
function cancelPO(po, user, reason = ''){
  if (!user || user.role !== PROCUREMENT) return fail('Only Procurement Staff cancel purchase orders.');
  if (po.status !== 'Rejected') return fail('Only a rejected PO can be cancelled here.');
  po.status = 'Cancelled';
  log(po, `Cancelled by ${user.name}${reason.trim() ? ' — ' + reason.trim() : ''}`);
  const pr = po.sourcePR ? findPR(po.sourcePR) : null;
  if (pr && pr.convertedToPO === po.ref) { pr.convertedToPO = null; log(pr, `${po.ref} cancelled — the approved budget can be raised as a new PO`); }
  return { ok: true, next: pr ? `${po.ref} cancelled — raise a new PO from ${pr.ref} with the changes.` : `${po.ref} cancelled.` };
}

/** Procurement confirms the header and lines extracted from an imported supplier PO. */
function confirmImportedPO(po, user){
  if (!user || user.role !== PROCUREMENT) return fail('Only Procurement Staff confirm imported POs.');
  if (po.status !== 'Pending Review') return fail(`${po.ref} is ${po.status}.`);
  po.status = 'Open';
  log(po, `Extracted header and ${po.items.length} line${po.items.length === 1 ? '' : 's'} confirmed by ${user.name} — PO is now open`);
  return { ok: true, next: `${po.ref} confirmed — now tracked like any open PO. Warehouse receives it on arrival.` };
}

/* --- Exceptions: Open → Under Investigation → (Pending Authorization) → Resolved --- */
// Severities that need Manager sign-off come from Settings › Exception policy.
const EXCEPTION_NEEDS_SIGNOFF = e => CONFIG.exceptions.signoff.includes(e.severity);
function exNote(e, author, text){ e.notes.push({ author, time: nowStamp(), text }); }

function assignException(e, user, assignee){
  const self = assignee === user?.name;
  if (!user || !(user.role === MANAGER || (user.role === PROCUREMENT && self))) return fail('Only a Manager assigns exceptions; Procurement can take one themselves.');
  if (e.status === 'Resolved') return fail(`${e.ref} is already resolved.`);
  if (!USERS.some(u => u.name === assignee && u.status === 'Active')) return fail('Choose someone to own it.');
  e.assignedTo = assignee;
  if (e.status === 'Open') e.status = 'Under Investigation';
  exNote(e, user.name, self ? `Took ownership.` : `Assigned to ${assignee}.`);
  return { ok: true, next: `${e.ref} is now owned by ${self ? 'you' : assignee}.` };
}

function addExceptionNote(e, user, text){
  if (!user || (user.role !== MANAGER && user.role !== PROCUREMENT)) return fail('Only Procurement or a Manager can add notes.');
  if (!text || !text.trim()) return fail('Write a note first.');
  exNote(e, user.name, text.trim());
  return { ok: true, next: 'Note added.' };
}

// Settle a resolved exception's effect on its GRN: fewer unresolved items, and held goods released.
function settleGRN(e){
  const g = e.grn ? findGRN(e.grn) : null;
  if (!g) return;
  const open = EXCEPTIONS.filter(x => x.grn === g.ref && x.status !== 'Resolved').length;
  g.totals.unresolved = Math.min(g.totals.unresolved, open);
  if (g.totals.unresolved === 0 || g.exceptionRef === e.ref) {
    const returned = /return|reject/i.test(e.resolution.decision);
    g.movements.forEach(m => {
      if (m.type !== 'Held (unposted)') return;
      m.type = returned ? 'Returned to supplier' : 'Released';
      m.to = returned ? 'Returned to supplier' : 'Receiving Dock — ready for putaway';
    });
  }
  if (g.totals.unresolved === 0 && g.status === 'Posted with discrepancies') { g.status = 'Posted'; g.tone = 'good'; }
  g.activity.push({ t: nowStamp(), e: `${e.ref} resolved — ${e.resolution.decision}` });
}
function closeException(e, decision, reason, authorizedBy){
  e.status = 'Resolved';
  e.resolvedAt = nowStamp();
  e.resolution = { decision, reason, authorizedBy, time: e.resolvedAt, proposedBy: e.proposal?.by };
  e.proposal = null;
  settleGRN(e);
}

/** Owner resolves. High/Critical exceptions resolved by Procurement wait for a Manager's sign-off. */
function resolveException(e, user, { decision, reason }){
  if (!user || (user.role !== MANAGER && user.role !== PROCUREMENT)) return fail('Only Procurement or a Manager resolves exceptions.');
  if (e.status === 'Resolved' || e.status === 'Pending Authorization') return fail(`${e.ref} is ${e.status}.`);
  if (user.role === PROCUREMENT && e.assignedTo !== user.name) return fail('Take ownership of this exception first.');
  if (!decision) return fail('Choose a resolution.');
  if (!reason || !reason.trim()) return fail('Explain the resolution.');
  if (user.role === PROCUREMENT && EXCEPTION_NEEDS_SIGNOFF(e)) {
    e.status = 'Pending Authorization';
    e.proposal = { decision, reason: reason.trim(), by: user.name, time: nowStamp() };
    exNote(e, user.name, `Proposed resolution: ${decision} — ${reason.trim()}`);
    return { ok: true, next: `${e.severity} exception — sent to a Manager / Supervisor to authorize.` };
  }
  exNote(e, user.name, `Resolved: ${decision} — ${reason.trim()}`);
  closeException(e, decision, reason.trim(), user.name);
  return { ok: true, next: `${e.ref} resolved.${e.grn ? ` ${e.grn} updated.` : ''}` };
}

/** Manager signs off (or sends back) a proposed resolution. */
function authorizeException(e, user, { approve, reason = '' }){
  if (!user || user.role !== MANAGER) return fail('Only a Manager / Supervisor authorizes resolutions.');
  if (e.status !== 'Pending Authorization' || !e.proposal) return fail(`${e.ref} has no resolution waiting for sign-off.`);
  if (!approve && !reason.trim()) return fail('Say what still needs investigating.');
  if (approve) {
    const p = e.proposal;
    exNote(e, user.name, `Authorized resolution: ${p.decision}${reason.trim() ? ' — ' + reason.trim() : ''}`);
    closeException(e, p.decision, p.reason, user.name);
    return { ok: true, next: `${e.ref} resolved — authorized by you.` };
  }
  exNote(e, user.name, `Sent back for more investigation — ${reason.trim()}`);
  e.status = 'Under Investigation';
  e.proposal = null;
  return { ok: true, next: `${e.ref} sent back to ${e.assignedTo || 'the owner'}.` };
}

/** Warehouse moves an accepted GRN line from the dock into a bin. */
function putawayLine(grnRef, productName, bin, user){
  if (!user || user.role !== WAREHOUSE) return fail('Only a Warehouse Operator puts stock away.');
  const g = findGRN(grnRef);
  const line = g && g.lines.find(l => l.name === productName);
  if (!line) return fail('That GRN line no longer exists.');
  if (!bin) return fail('Choose a bin.');
  const moves = g.movements.filter(m => m.product === productName);
  if (moves.some(m => m.type === 'Putaway')) return fail('Already put away.');
  if (moves.some(m => m.type === 'Held (unposted)')) return fail('Held for exception review — resolve it first.');
  const at = nowStamp();
  g.movements.push({ product: productName, qty: `${line.accepted} ${line.unit}`, from: 'Receiving Dock', to: bin, type: 'Putaway', actor: user.name, time: at });
  g.activity.push({ t: at, e: `${line.accepted} ${line.unit} ${productName} put away to ${bin} by ${user.name}` });
  const p = line.sku ? findProduct(line.sku) : null;
  if (p) {
    const loc = p.locations.find(l => l.loc === bin && !l.quarantined);
    if (loc) loc.qty += line.accepted; else p.locations.push({ loc: bin, qty: line.accepted });
    p.movements.unshift({ type: 'Putaway', qty: line.accepted, from: 'Receiving Dock', to: bin, ref: g.ref, actor: user.name, time: at });
  }
  return { ok: true, next: `${productName} put away to ${bin}.` };
}

function putawayQueue(){
  const items = [];
  GRNS.forEach(g => {
    g.lines.forEach(l => {
      if (!l.accepted || l.accepted <= 0) return;
      // Damaged units of a line can go to quarantine while its good units still wait for a bin —
      // so only a Putaway movement (or a hold) settles the line.
      const moves = g.movements.filter(m => m.product === l.name);
      if (moves.some(m => m.type === 'Putaway' || m.type === 'Returned to supplier')) return;
      const movement = moves.find(m => m.type === 'Held (unposted)');
      items.push({
        grn: g.ref, po: g.po, supplier: g.supplier, product: l.name, sku: l.sku || null, unit: l.unit,
        qty: l.accepted,
        blocked: !!(movement && movement.type === 'Held (unposted)'),
        blockedNote: (movement && movement.type === 'Held (unposted)')
          ? `Held pending ${g.exceptionRef || 'exception'} review.`
          : (l.sku ? null : 'Not a catalogued SKU — confirm product identity before assigning a location.'),
      });
    });
  });
  return items;
}

/* ============================= INVENTORY MASTER DATA ============================= */
const PRODUCTS = [
  {
    sku: 'IN-00231', name: 'M8 Hex Bolts (100-pack)', category: 'Fasteners', unit: 'pack', status: 'Active',
    barcode: '8809-MH-8821', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-8821-BX' }],
    reserved: 0, inbound: 0, reorderPoint: 150, safetyStock: 50, avgDailyDemand: 8, leadTimeDays: 10,
    locations: [{ loc: 'WH1-A-03', qty: 500 }],
    movements: [{ type: 'Putaway', qty: 500, from: 'Receiving Dock', to: 'WH1-A-03', ref: 'GRN-2026-00412', refHref: 'grn-detail.html?ref=GRN-2026-00412', actor: 'Jide Okafor', time: 'Nov 7, 2026, 11:52 AM' }],
    issues: [],
    relatedPOs: ['PO-2026-00415'], relatedPRs: [],
  },
  {
    sku: 'IN-00114', name: 'Industrial Shrink Wrap 500mm', category: 'Packaging', unit: 'roll', status: 'Active',
    barcode: '8809-MH-SW500', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-SW500' }],
    reserved: 20, inbound: 0, reorderPoint: 100, safetyStock: 40, avgDailyDemand: 6, leadTimeDays: 12,
    locations: [{ loc: 'WH1-B-02', qty: 300 }],
    movements: [
      { type: 'Putaway', qty: 100, from: 'Receiving Dock', to: 'WH1-B-02', ref: 'GRN-2026-00388', refHref: null, actor: 'Jide Okafor', time: 'Oct 20, 2026, 10:10 AM' },
      { type: 'Putaway', qty: 200, from: 'Receiving Dock', to: 'WH1-B-02', ref: 'GRN-2026-00412', refHref: 'grn-detail.html?ref=GRN-2026-00412', actor: 'Jide Okafor', time: 'Nov 7, 2026, 11:54 AM' },
    ],
    issues: [],
    relatedPOs: ['PO-2026-00415'], relatedPRs: [],
  },
  {
    sku: 'IN-00077', name: '18AWG Hookup Wire — Black', category: 'Electrical', unit: 'm', status: 'Active',
    barcode: '8809-MH-HW18B', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-HW18B' }],
    // reorderPoint = avgDailyDemand × leadTimeDays + safetyStock = 130 × 7 + 290 = 1,200
    reserved: 300, inbound: 0, reorderPoint: 1200, safetyStock: 290, avgDailyDemand: 130, leadTimeDays: 7,
    locations: [{ loc: 'WH1-C-01', qty: 950 }],
    movements: [
      { type: 'Putaway', qty: 950, from: 'Receiving Dock', to: 'WH1-C-01', ref: 'GRN-2026-00412', refHref: 'grn-detail.html?ref=GRN-2026-00412', actor: 'Jide Okafor', time: 'Nov 7, 2026, 11:55 AM' },
      { type: 'Issue', qty: 300, from: 'WH1-C-01', to: 'Production Line 2', ref: 'ISS-2026-00103', refHref: 'stock-issues.html?ref=ISS-2026-00103', actor: 'Amaka Obi', time: 'Nov 7, 2026, 2:00 PM' },
    ],
    issues: [{ ref: 'ISS-2026-00103', recipient: 'Production Line 2', recipientType: 'Project', qty: 300, unit: 'm', status: 'Acknowledged', date: 'Nov 7, 2026', purpose: 'Panel wiring run for Line 2 retrofit.', mode: 'consumable' }],
    relatedPOs: ['PO-2026-00415'], relatedPRs: [],
  },
  {
    sku: 'IN-00302', name: 'Safety Gloves (Size L)', category: 'Safety', unit: 'pair', status: 'Active',
    barcode: '8809-MH-SGL', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-SG-L' }],
    reserved: 0, inbound: 0, reorderPoint: 60, safetyStock: 30, avgDailyDemand: 5, leadTimeDays: 7,
    locations: [{ loc: 'WH1-D-04', qty: 164 }, { loc: 'WH1-QUAR-01', qty: 12, quarantined: true }],
    movements: [
      { type: 'Putaway', qty: 188, from: 'Receiving Dock', to: 'WH1-D-04', ref: 'GRN-2026-00412', refHref: 'grn-detail.html?ref=GRN-2026-00412', actor: 'Jide Okafor', time: 'Nov 7, 2026, 11:57 AM' },
      { type: 'Quarantine', qty: 12, from: 'Receiving Dock', to: 'WH1-QUAR-01', ref: 'GRN-2026-00412', refHref: 'grn-detail.html?ref=GRN-2026-00412', actor: 'Jide Okafor', time: 'Nov 7, 2026, 11:57 AM' },
      { type: 'Issue', qty: 24, from: 'WH1-D-04', to: 'Warehouse Team B', ref: 'ISS-2026-00119', refHref: 'stock-issues.html?ref=ISS-2026-00119', actor: 'Jide Okafor', time: 'Nov 4, 2026, 3:30 PM' },
    ],
    issues: [{ ref: 'ISS-2026-00119', recipient: 'Warehouse Team B', recipientType: 'Department', qty: 24, unit: 'pair', status: 'Awaiting acknowledgement', date: 'Nov 4, 2026', purpose: 'PPE restock for floor staff.', mode: 'consumable' }],
    relatedPOs: ['PO-2026-00415'], relatedPRs: ['PR-2026-00256'],
  },
  {
    sku: 'IN-00410', name: 'Pallet Wrap Dispenser', category: 'Equipment', unit: 'unit', status: 'Active',
    barcode: '8809-MH-PWD02', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-PWD-02' }],
    reserved: 0, inbound: 0, reorderPoint: 20, safetyStock: 10, avgDailyDemand: 1.2, leadTimeDays: 15,
    locations: [{ loc: 'WH1-E-01', qty: 58 }, { loc: 'Warehouse Ops — Dispenser Station 3', qty: 2, assigned: true }],
    movements: [
      { type: 'Putaway', qty: 60, from: 'Receiving Dock', to: 'WH1-E-01', ref: 'GRN-2026-00412', refHref: 'grn-detail.html?ref=GRN-2026-00412', actor: 'Jide Okafor', time: 'Nov 7, 2026, 11:58 AM' },
      { type: 'Issue', qty: 2, from: 'WH1-E-01', to: 'Warehouse Ops — Dispenser Station 3', ref: 'ISS-2026-00088', refHref: 'stock-issues.html?ref=ISS-2026-00088', actor: 'Amaka Obi', time: 'Oct 10, 2026, 9:00 AM' },
    ],
    issues: [{ ref: 'ISS-2026-00088', recipient: 'Warehouse Ops — Dispenser Station 3', recipientType: 'Department', qty: 2, unit: 'unit', status: 'Assigned — reported non-functional', date: 'Oct 10, 2026', purpose: 'Line-side pallet wrapping station.', mode: 'reusable' }],
    relatedPOs: ['PO-2026-00415'], relatedPRs: ['PR-2026-00261'],
  },
  {
    sku: 'IN-00512', name: 'Cable Ties 300mm (200-pack)', category: 'Fasteners', unit: 'pack', status: 'Active',
    barcode: '8809-MH-CT300', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-CT300' }],
    reserved: 0, inbound: 120, reorderPoint: 40, safetyStock: 20, avgDailyDemand: 3, leadTimeDays: 10,
    locations: [],
    movements: [],
    issues: [],
    relatedPOs: ['PO-2026-00415'], relatedPRs: [],
  },
  // Stored from earlier, fully received orders (GRN-00411, GRN-00405). Reorder point = demand × supplier lead time + safety stock.
  {
    sku: 'IN-00118', name: 'Shrink Wrap Rolls', category: 'Packaging', unit: 'roll', status: 'Active',
    barcode: '8809-CP-SWROLL', mappings: [{ supplier: 'Coastal Packaging Ltd.', supplierSku: 'CP-SW-ROLL' }],
    reserved: 0, inbound: 0, reorderPoint: 150, safetyStock: 40, avgDailyDemand: 10, leadTimeDays: 11,
    locations: [{ loc: 'WH1-B-05', qty: 500 }],
    movements: [{ type: 'Putaway', qty: 500, from: 'Receiving Dock', to: 'WH1-B-05', ref: 'GRN-2026-00411', refHref: 'grn-detail.html?ref=GRN-2026-00411', actor: 'Jide Okafor', time: 'Nov 4, 2026, 2:30 PM' }],
    issues: [],
    relatedPOs: ['PO-2026-00371'], relatedPRs: ['PR-2026-00188'],
  },
  {
    sku: 'IN-00142', name: 'Packaging Tape (Clear)', category: 'Packaging', unit: 'roll', status: 'Active',
    barcode: '8809-CP-TAPE', mappings: [{ supplier: 'Coastal Packaging Ltd.', supplierSku: 'CP-PKG-TAPE' }],
    reserved: 0, inbound: 0, reorderPoint: 120, safetyStock: 32, avgDailyDemand: 8, leadTimeDays: 11,
    locations: [{ loc: 'WH1-B-06', qty: 300 }],
    movements: [{ type: 'Putaway', qty: 300, from: 'Receiving Dock', to: 'WH1-B-06', ref: 'GRN-2026-00411', refHref: 'grn-detail.html?ref=GRN-2026-00411', actor: 'Jide Okafor', time: 'Nov 4, 2026, 2:32 PM' }],
    issues: [],
    relatedPOs: ['PO-2026-00371'], relatedPRs: ['PR-2026-00188'],
  },
  {
    sku: 'IN-00050', name: 'Assorted Fasteners Kit', category: 'Fasteners', unit: 'kit', status: 'Active',
    barcode: '8809-MH-AFK01', mappings: [{ supplier: 'Meridian Hardware Supply', supplierSku: 'MH-AFK-01' }],
    reserved: 0, inbound: 0, reorderPoint: 300, safetyStock: 90, avgDailyDemand: 30, leadTimeDays: 7,
    locations: [{ loc: 'WH1-A-10', qty: 1200 }],
    movements: [{ type: 'Putaway', qty: 1200, from: 'Receiving Dock', to: 'WH1-A-10', ref: 'GRN-2026-00405', refHref: 'grn-detail.html?ref=GRN-2026-00405', actor: 'Amaka Obi', time: 'Oct 24, 2026, 10:20 AM' }],
    issues: [],
    relatedPOs: ['PO-2026-00290'], relatedPRs: ['PR-2026-00140'],
  },
];
function findProduct(sku){ return PRODUCTS.find(p => p.sku === sku); }
function productOnHand(p){ return p.locations.filter(l => !l.quarantined).reduce((s, l) => s + l.qty, 0); }
function productQuarantined(p){ return p.locations.filter(l => l.quarantined).reduce((s, l) => s + l.qty, 0); }
function productAvailable(p){ return productOnHand(p) - p.reserved; }

/* ============================= ADMINISTRATION MASTER DATA ============================= */
const ROLES = [
  { name: 'Procurement Staff', permissions: ['Create purchase requisitions', 'Create and issue purchase orders', 'Manage suppliers and products', 'Review reconciliation and exceptions'] },
  { name: 'Warehouse Operator', permissions: ['Create purchase requisitions', 'Submit receiving records', 'Putaway, transfer and issue stock'] },
  { name: 'Manager / Supervisor', permissions: ['Create purchase requisitions', 'Approve, reject or return requisitions', 'Approve high-value purchase orders', 'Authorize budget overrides', 'Assign and resolve exceptions', 'View all operational and financial reports'] },
  { name: 'Administrator', permissions: ['Manage users, roles and permissions', 'Configure approval rules, budgets and warehouse setup', 'Manage integrations'] },
];
const USERS = [
  { name: 'Priya Shah', email: 'priya.shah@supplytrace.example', role: 'Procurement Staff', dept: 'Procurement', status: 'Active', lastActive: 'Just now' },
  { name: 'David Kim', email: 'david.kim@supplytrace.example', role: 'Manager / Supervisor', dept: 'Finance', status: 'Active', lastActive: 'Nov 7, 2026, 2:15 PM' },
  { name: 'Jide Okafor', email: 'jide.okafor@supplytrace.example', role: 'Warehouse Operator', dept: 'Warehouse Ops', status: 'Active', lastActive: 'Nov 7, 2026, 11:58 AM' },
  { name: 'Amaka Obi', email: 'amaka.obi@supplytrace.example', role: 'Warehouse Operator', dept: 'Warehouse Ops', status: 'Active', lastActive: 'Nov 5, 2026, 1:30 PM' },
  { name: 'Tunde Bello', email: 'tunde.bello@supplytrace.example', role: 'Manager / Supervisor', dept: 'Facilities', status: 'Active', lastActive: 'Nov 5, 2026, 9:12 AM' },
  { name: 'Sam Tetteh', email: 'sam.tetteh@supplytrace.example', role: 'Manager / Supervisor', dept: 'IT', status: 'Active', lastActive: 'Oct 24, 2026, 10:20 AM' },
  { name: 'Dana Whitfield', email: 'dana.whitfield@supplytrace.example', role: 'Manager / Supervisor', dept: 'Operations', status: 'Active', lastActive: 'Nov 6, 2026, 4:45 PM' },
  { name: 'Chidi Nwosu', email: 'chidi.nwosu@supplytrace.example', role: 'Administrator', dept: 'IT', status: 'Active', lastActive: 'Nov 7, 2026, 8:00 AM' },
  { name: 'Grace Milton', email: 'g.milton2@supplytrace.example', role: 'Warehouse Operator', dept: 'Warehouse Ops', status: 'Invited', lastActive: '—' },
];

const APPROVAL_RULES = [
  { id: 'AR-01', workflow: 'Requisition', scope: 'All departments', amountRange: 'Any amount', approverRole: 'Manager / Supervisor', sequence: 1, active: true },
  { id: 'AR-02', workflow: 'Requisition', scope: 'Procurement department', amountRange: 'Over RM25,000', approverRole: 'Manager / Supervisor', sequence: 2, active: true },
  { id: 'AR-03', workflow: 'Purchase Order', scope: 'All suppliers', amountRange: 'Up to RM15,000', approverRole: 'Procurement Staff (self-approve)', sequence: 1, active: true },
  { id: 'AR-04', workflow: 'Purchase Order', scope: 'All suppliers', amountRange: 'Over RM15,000', approverRole: 'Manager / Supervisor', sequence: 1, active: true },
  { id: 'AR-05', workflow: 'Purchase Order', scope: 'Emergency / direct-purchase categories only', amountRange: 'Any amount — reason required', approverRole: 'Procurement Staff', sequence: 1, active: true },
];

/* ============================= MANAGEMENT MASTER DATA ============================= */
const SUPPLIERS = [
  { code: 'SUP-001', name: 'Alpine Industrial Co.', contact: { name: 'Marcus Webb', email: 'm.webb@alpineind.example', phone: '+1 555-0142' }, address: '4410 Industrial Pkwy, Columbus, OH', leadTimeDays: 9, deliveryTerms: 'FOB destination, Net 30', status: 'Active',
    metrics: { onTime: 88, avgDelay: 2.4, fulfillment: 91, qtyAcc: 95, invoiceAcc: 92, damagedRate: 1.8, disputes: 2, avgResolutionDays: 4.5 } },
  { code: 'SUP-002', name: 'Meridian Hardware Supply', contact: { name: 'Lena Ortiz', email: 'l.ortiz@meridianhw.example', phone: '+1 555-0188' }, address: '118 Foundry Rd, Pittsburgh, PA', leadTimeDays: 7, deliveryTerms: 'FOB origin, Net 30', status: 'Active',
    metrics: { onTime: 94, avgDelay: 1.1, fulfillment: 97, qtyAcc: 98, invoiceAcc: 97, damagedRate: 0.6, disputes: 0, avgResolutionDays: 2.0 } },
  { code: 'SUP-003', name: 'Coastal Packaging Ltd.', contact: { name: 'Priya Nair', email: 'p.nair@coastalpkg.example', phone: '+1 555-0121' }, address: '77 Harbor View Dr, Savannah, GA', leadTimeDays: 11, deliveryTerms: 'FOB destination, Net 45', status: 'Active',
    metrics: { onTime: 79, avgDelay: 3.2, fulfillment: 88, qtyAcc: 90, invoiceAcc: 84, damagedRate: 2.4, disputes: 3, avgResolutionDays: 6.5 } },
  { code: 'SUP-004', name: 'Vantage Fasteners Inc.', contact: { name: 'Owen Park', email: 'o.park@vantagefast.example', phone: '+1 555-0199' }, address: '900 Industrial Loop, Dayton, OH', leadTimeDays: 6, deliveryTerms: 'FOB origin, Net 30', status: 'Active',
    metrics: { onTime: 96, avgDelay: 0.8, fulfillment: 98, qtyAcc: 99, invoiceAcc: 99, damagedRate: 0.3, disputes: 0, avgResolutionDays: 1.5 } },
  { code: 'SUP-005', name: 'Brightline Electrical Supply', contact: { name: 'Grace Milton', email: 'g.milton@brightlineelec.example', phone: '+1 555-0177' }, address: '22 Circuit Ave, Charlotte, NC', leadTimeDays: 5, deliveryTerms: 'FOB destination, Net 30', status: 'Active',
    metrics: { onTime: 85, avgDelay: 2.0, fulfillment: 92, qtyAcc: 93, invoiceAcc: 89, damagedRate: 1.2, disputes: 1, avgResolutionDays: 3.0 } },
  { code: 'SUP-006', name: 'Titan Logistics Supplies', contact: { name: '—', email: '—', phone: '—' }, address: 'Not yet on file', leadTimeDays: null, deliveryTerms: null, status: 'Pending Verification',
    metrics: null },
];
function findSupplier(name){ return SUPPLIERS.find(s => s.name === name); }
function supplierPOs(name){ return POS.filter(po => po.supplier === name); }
function supplierProducts(name){ return PRODUCTS.filter(p => p.mappings.some(m => m.supplier === name)); }
function supplierExceptions(name){ return EXCEPTIONS.filter(e => e.supplier === name); }

/* ============================= CONTROL MODULE DATA ============================= */
const EXCEPTIONS = [
  {
    ref: 'EXC-2026-0069', category: 'Duplicate Invoice', severity: 'High', status: 'Under Investigation',
    po: 'PO-2026-00482', supplier: 'Alpine Industrial Co.',
    expectedValue: '1 invoice on file', actualValue: 'INV-88213 submitted twice (Nov 3 and Nov 5)',
    financialImpact: 18420, financialLabel: 'Potential duplicate payment exposure',
    assignedTo: 'Priya Shah', openedAt: 'Nov 5, 2026, 3:10 PM', resolvedAt: null,
    notes: [{ author: 'Priya Shah', time: 'Nov 5, 2026, 3:10 PM', text: 'Flagged by reconciliation — same invoice number, date and amount submitted twice within 2 days.' }],
    disputeRef: 'DSP-2026-0031', disputeStatus: 'Response Received',
    supplierResponses: [{ from: 'Alpine Industrial Co. (Finance)', time: 'Nov 6, 2026, 10:00 AM', text: 'Confirmed INV-88213 was submitted twice in error due to a billing system retry. We will void the duplicate and reissue a corrected statement.' }],
    resolution: null,
  },
  {
    ref: 'EXC-2026-0071', category: 'Invoice Overbilling (Pricing/Tax Error)', severity: 'Critical', status: 'Under Investigation',
    po: 'PO-2026-00371', supplier: 'Coastal Packaging Ltd.', grn: 'GRN-2026-00411',
    expectedValue: 'RM3,700.00 per approved PO terms', actualValue: 'RM4,940.00 invoiced',
    financialImpact: 1240, financialLabel: 'Potential overbilling exposure',
    assignedTo: 'Priya Shah', openedAt: 'Nov 4, 2026, 3:00 PM', resolvedAt: null,
    notes: [{ author: 'Priya Shah', time: 'Nov 4, 2026, 3:00 PM', text: 'Invoice total is RM1,240 higher than the approved PO value — tax and shipping appear to have been applied both at line level and again at document level. Received quantities (GRN-2026-00411) match the PO; this is a billing calculation issue, not a delivery shortage.' }],
    disputeRef: null, disputeStatus: null, supplierResponses: [],
    resolution: null,
  },
  {
    ref: 'EXC-2026-0081', category: 'Unidentified Item / Not on PO', severity: 'Medium', status: 'Open',
    po: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', grn: 'GRN-2026-00412',
    expectedValue: 'Not ordered', actualValue: '15 units received — Pallet Wrap Dispenser (Alt. 3-pack)',
    financialImpact: 570, financialLabel: 'Unconfirmed value — not yet approved for payment',
    assignedTo: null, openedAt: 'Nov 7, 2026, 11:58 AM', resolvedAt: null,
    notes: [{ author: 'System', time: 'Nov 7, 2026, 11:58 AM', text: 'Auto-created from receiving session — item scanned did not match any PO-2026-00415 line even after catalogue mapping.' }],
    disputeRef: null, disputeStatus: null, supplierResponses: [],
    resolution: null,
  },
  {
    ref: 'EXC-2026-0082', category: 'Quantity Mismatch (Short)', severity: 'Medium', status: 'Open',
    po: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', grn: 'GRN-2026-00412',
    expectedValue: '1,000 m ordered (this shipment)', actualValue: '950 m accepted',
    financialImpact: 47.50, financialLabel: 'Potential credit owed',
    assignedTo: null, openedAt: 'Nov 7, 2026, 11:55 AM', resolvedAt: null,
    notes: [{ author: 'System', time: 'Nov 7, 2026, 11:55 AM', text: 'Auto-created from receiving session — 50 m short against the delivery order quantity.' }],
    disputeRef: null, disputeStatus: null, supplierResponses: [],
    resolution: null,
  },
  {
    ref: 'EXC-2026-0070', category: 'Price Mismatch', severity: 'Medium', status: 'Resolved',
    po: 'PO-2026-00290', supplier: 'Meridian Hardware Supply', grn: 'GRN-2026-00405',
    expectedValue: 'RM1.90 / kit per PO', actualValue: 'RM1.85 / kit invoiced',
    financialImpact: 0, financialLabel: 'Corrected — no residual exposure',
    assignedTo: 'Priya Shah', openedAt: 'Oct 24, 2026, 11:00 AM', resolvedAt: 'Nov 6, 2026, 9:00 AM',
    notes: [{ author: 'Priya Shah', time: 'Oct 24, 2026, 11:00 AM', text: 'Invoice unit price differs from the PO agreed price by RM0.05 per kit.' }],
    disputeRef: null, disputeStatus: null, supplierResponses: [],
    resolution: { decision: 'Invoice corrected', reason: 'Supplier confirmed a pricing error and reissued a corrected invoice matching the PO unit price.', authorizedBy: 'Priya Shah', time: 'Nov 6, 2026, 9:00 AM' },
  },
];
function findException(ref){ return EXCEPTIONS.find(e => e.ref === ref); }

const RECONCILIATION_RUNS = [
  {
    ref: 'RUN-2026-00552', po: 'PO-2026-00415', supplier: 'Meridian Hardware Supply', date: 'Nov 7, 2026',
    status: 'Discrepancies Found', exceptions: ['EXC-2026-0081', 'EXC-2026-0082'],
    lines: [
      { desc: 'M8 Hex Bolts (100-pack)', poQty: 500, doQty: 500, grnQty: 500, result: 'Matched', tone: 'good' },
      { desc: 'Industrial Shrink Wrap 500mm', poQty: 300, doQty: 200, grnQty: 200, result: 'Matched — fully received (cumulative 300)', tone: 'good' },
      { desc: '18AWG Hookup Wire — Black', poQty: 1000, doQty: 1000, grnQty: 950, result: 'Short by 50 m — EXC-2026-0082', tone: 'bad' },
      { desc: 'Safety Gloves (Size L)', poQty: 200, doQty: 200, grnQty: 200, result: 'Received with damage noted (12 quarantined)', tone: 'warn' },
      { desc: 'Pallet Wrap Dispenser', poQty: 50, doQty: 60, grnQty: 60, result: 'Excess by 10 units — pending supplier credit decision', tone: 'warn' },
      { desc: 'Cable Ties 300mm (200-pack)', poQty: 120, doQty: 120, grnQty: 0, result: 'Outstanding — not a shortage while shipment is still open', tone: 'neutral' },
      { desc: 'Pallet Wrap Dispenser (Alt. 3-pack)', poQty: 0, doQty: 0, grnQty: 15, result: 'Not on PO — EXC-2026-0081', tone: 'bad' },
    ],
    totalsNote: null,
  },
  {
    ref: 'RUN-2026-00551', po: 'PO-2026-00410', supplier: 'Brightline Electrical Supply', date: 'Nov 7, 2026',
    status: 'Discrepancies Found', exceptions: [],
    lines: [
      { desc: 'PoE Injector 48V', poQty: 10, poPrice: 42.00, invoiceQty: 10, invoicePrice: 48.00, result: 'Price mismatch (+RM6.00/unit)', tone: 'bad', priceOnly: true },
      { desc: 'Cat6 Cable Spool 305m', poQty: 4, poPrice: 210.00, invoiceQty: 4, invoicePrice: 280.00, result: 'Price mismatch (+RM70.00/unit)', tone: 'bad', priceOnly: true },
    ],
    totalsNote: 'Delivery has not yet occurred (shipment SHP-2026-0405 still in transit) — this run compares the early invoice against agreed PO pricing only. Quantity and receipt reconciliation will run once goods are received.',
  },
  {
    ref: 'RUN-2026-00553', po: 'PO-2026-00371', supplier: 'Coastal Packaging Ltd.', date: 'Nov 4, 2026',
    status: 'Discrepancies Found', exceptions: ['EXC-2026-0071'],
    lines: [
      { desc: 'Shrink Wrap Rolls', poQty: 800, doQty: 800, grnQty: 800, result: 'Matched', tone: 'good' },
      { desc: 'Packaging Tape (Clear)', poQty: 300, doQty: 300, grnQty: 300, result: 'Matched', tone: 'good' },
    ],
    totalsNote: 'All received quantities match the PO. Invoice total is RM1,240 higher than the approved PO value — see EXC-2026-0071 for the billing-level discrepancy.',
  },
  {
    ref: 'RUN-2026-00550', po: 'PO-2026-00290', supplier: 'Meridian Hardware Supply', date: 'Oct 24, 2026',
    status: 'Clear', exceptions: [],
    lines: [
      { desc: 'Assorted Fasteners Kit', poQty: 1200, doQty: 1200, grnQty: 1200, result: 'Matched', tone: 'good' },
    ],
    totalsNote: 'A RM0.05/kit price mismatch was identified and resolved — see EXC-2026-0070 (closed).',
  },
  {
    ref: 'RUN-2026-00554', po: 'PO-2026-00482', supplier: 'Alpine Industrial Co.', date: null,
    status: 'Awaiting Receipt', exceptions: [],
    lines: [],
    totalsNote: 'Goods arrived with DO-2026-01193; the invoice match runs once receiving posts the GRN. The open order is not a discrepancy.',
  },
  {
    ref: 'RUN-2026-00560', po: 'PO-2026-00490', supplier: 'Meridian Hardware Supply', date: 'Oct 22, 2026',
    status: 'Clear', exceptions: [],
    lines: [
      { desc: 'Heavy-Duty Shelving Brackets', poQty: 40, doQty: 40, grnQty: 40, result: 'Matched', tone: 'good' },
    ],
    totalsNote: null,
  },
  {
    ref: 'RUN-2026-00561', po: 'PO-2026-00505', supplier: 'Alpine Industrial Co.', date: 'Oct 10, 2026',
    status: 'Clear', exceptions: [],
    lines: [
      { desc: 'Structural fastener assortment', poQty: 1, doQty: 1, grnQty: 1, result: 'Matched', tone: 'good' },
    ],
    totalsNote: null,
  },
];
function findRun(ref){ return RECONCILIATION_RUNS.find(r => r.ref === ref); }
function findRunByPO(ref){ return RECONCILIATION_RUNS.find(r => r.po === ref); }
// A run that hasn't happened yet (goods or GRN still to come) — not a discrepancy.
function runPending(run){ return !run || /^Awaiting/.test(run.status); }
function runExceptionCount(run){ return run.exceptions.length; }
function runFinancialExposure(run){
  const fromExceptions = run.exceptions.reduce((s, ref) => { const e = findException(ref); return s + (e ? e.financialImpact : 0); }, 0);
  const unescalated = run.ref === 'RUN-2026-00551' ? 340 : 0; // price variance flagged by the run itself, not yet an exception case
  return fromExceptions + unescalated;
}

const REPLENISHMENT = [
  {
    sku: 'IN-00077', status: 'Recommendation Ready',
    demandWindow: 'Last 30 days', projectedStockout: 'Nov 12, 2026 (5 days)',
    suggestedQty: 1400, suggestedDate: 'Nov 7, 2026', estimatedUnitCost: 0.95,
    confidence: 'High — based on 30 days of consistent consumption.',
    explanation: 'Available stock (650 m) is below the reorder point (1,200 m = 130 m/day average demand × 7-day supplier lead time + 290 m safety stock). At current usage it runs out in about 5 days — before a new order could arrive — so order today.',
  },
];
function findReplenishment(sku){ return REPLENISHMENT.find(r => r.sku === sku); }

/* ============================= ROLE-BASED TASK DERIVATION ============================= */
// Shared by Dashboard (preview) and My Tasks (full worklist). Each role's queue is computed
// from the same real records every other page writes to — not a separate fictional task list.
function tasksForRole(code, userName){
  if (code === 'REQ') {
    const mine = PRS.filter(pr => pr.requester === userName);
    const rankStatus = s => ({ 'Returned for Revision': 0, 'Pending Approval': 1, 'Draft': 2, 'Approved': 3, 'Rejected': 4 }[s] ?? 5);
    const sorted = [...mine].sort((a, b) => rankStatus(a.status) - rankStatus(b.status));
    return {
      listTitle: 'My Requisitions',
      kpis: [
        { label: 'Pending approval', value: mine.filter(p => p.status === 'Pending Approval').length, tone: 'warn' },
        { label: 'Returned for revision', value: mine.filter(p => p.status === 'Returned for Revision').length, tone: 'bad' },
        { label: 'Approved', value: mine.filter(p => p.status === 'Approved').length, tone: 'good' },
      ],
      items: sorted.map(p => ({ type: 'My Requisition', label: `${p.ref} — ${money(prTotal(p))}`, sub: p.justification, href: `pr-detail.html?ref=${p.ref}`, badge: { text: p.status, tone: p.status === 'Approved' ? 'good' : p.status === 'Rejected' ? 'bad' : 'warn' } })),
      emptyText: 'No requisitions submitted yet.',
    };
  }
  if (code === 'APP') {
    const pending = PRS.filter(p => p.status === 'Pending Approval');
    const overBudget = Object.keys(BUDGETS).filter(d => budgetAvailable(d).available < 0);
    return {
      listTitle: 'Pending Your Approval',
      kpis: [
        { label: 'Requisitions awaiting decision', value: pending.length, tone: pending.length > 0 ? 'warn' : 'good' },
        { label: 'Total value pending', value: money(pending.reduce((s, p) => s + prTotal(p), 0)), tone: 'neutral' },
        { label: 'Cost centres over budget', value: overBudget.length, tone: overBudget.length > 0 ? 'bad' : 'good' },
      ],
      items: pending.map(p => ({ type: 'PR Approval', label: `${p.ref} — ${p.requester}, ${p.dept}`, sub: `${money(prTotal(p))} · ${p.justification}`, href: `pr-detail.html?ref=${p.ref}`, badge: { text: 'Pending Approval', tone: 'warn' } })),
      emptyText: 'Nothing waiting on your decision.',
    };
  }
  if (code === 'PROC') {
    const toConvert = PRS.filter(p => p.status === 'Approved' && !p.convertedToPO);
    const posPending = POS.filter(p => p.status === 'Pending Approval' || p.status === 'Pending Review');
    const openEx = EXCEPTIONS.filter(e => e.status !== 'Resolved' && e.status !== 'Closed');
    const openPOValue = POS.filter(p => p.status !== 'Closed').reduce((s, p) => s + poTotals(p).grand, 0);
    const items = [
      ...toConvert.map(p => ({ type: 'Convert to PO', label: `${p.ref} — convert to PO`, sub: `Approved, ${money(prTotal(p))}`, href: `po-create.html?prFrom=${p.ref}`, badge: { text: 'Convert to PO', tone: 'info' } })),
      ...posPending.map(p => ({ type: 'PO Review', label: `${p.ref} — ${p.supplier}`, sub: `${p.status} · ${money(poTotals(p).grand)}`, href: `po-detail.html?ref=${p.ref}`, badge: { text: p.status, tone: 'warn' } })),
      ...openEx.map(e => ({ type: 'Exception', label: `${e.ref} — ${e.category}`, sub: e.supplier, href: `exception-detail.html?ref=${e.ref}`, badge: { text: e.severity, tone: e.severity === 'Critical' ? 'bad' : 'warn' } })),
    ];
    return {
      listTitle: 'Needs Your Attention',
      kpis: [
        { label: 'Open PO value', value: money(openPOValue), tone: 'neutral' },
        { label: 'POs awaiting approval/review', value: posPending.length, tone: posPending.length > 0 ? 'warn' : 'good' },
        { label: 'Open exceptions', value: openEx.length, tone: openEx.length > 0 ? 'bad' : 'good' },
      ],
      items, emptyText: 'Procurement queue is clear.',
    };
  }
  if (code === 'WH') {
    const readyToReceive = POS.filter(p => p.linked && p.linked.shipment && !p.linked.grn);
    const pendingAck = PRODUCTS.flatMap(p => p.issues.filter(i => i.status.includes('Awaiting')).map(i => ({ ...i, product: p.name })));
    return {
      listTitle: 'Receiving & Stock Tasks',
      kpis: [
        { label: 'Ready to receive', value: readyToReceive.length, tone: readyToReceive.length > 0 ? 'warn' : 'good' },
        { label: 'Stock issues pending ack', value: pendingAck.length, tone: pendingAck.length > 0 ? 'warn' : 'good' },
        { label: 'Products needing reorder', value: REPLENISHMENT.length, tone: REPLENISHMENT.length > 0 ? 'bad' : 'good' },
      ],
      items: [
        ...readyToReceive.map(p => ({ type: 'Receiving', label: `${p.ref} — ${p.supplier}`, sub: 'Shipment arrived, awaiting receiving session', href: 'receiving-queue.html', badge: { text: 'Receive', tone: 'warn' } })),
        ...pendingAck.map(i => ({ type: 'Stock Issue', label: `${i.ref} — ${i.product}`, sub: `${i.qty} ${i.unit} to ${i.recipient}`, href: `stock-issues.html?ref=${i.ref}`, badge: { text: 'Awaiting ack', tone: 'warn' } })),
        ...REPLENISHMENT.map(r => ({ type: 'Replenishment', label: `${findProduct(r.sku).name} — reorder recommended`, sub: r.projectedStockout, href: `product-detail.html?sku=${r.sku}`, badge: { text: 'Low stock', tone: 'bad' } })),
      ],
      emptyText: 'No receiving or stock tasks right now.',
    };
  }
  if (code === 'MGR') {
    const highEx = EXCEPTIONS.filter(e => (e.severity === 'Critical' || e.severity === 'High') && e.status !== 'Resolved' && e.status !== 'Closed');
    const posPendingHigh = POS.filter(p => p.status === 'Pending Approval');
    const exposure = EXCEPTIONS.filter(e => e.status !== 'Resolved' && e.status !== 'Closed').reduce((s, e) => s + e.financialImpact, 0);
    return {
      listTitle: 'Escalations',
      kpis: [
        { label: 'High-severity exceptions', value: highEx.length, tone: highEx.length > 0 ? 'bad' : 'good' },
        { label: 'Total open exposure', value: money(exposure), tone: exposure > 0 ? 'bad' : 'good' },
        { label: 'High-value POs awaiting approval', value: posPendingHigh.length, tone: posPendingHigh.length > 0 ? 'warn' : 'good' },
      ],
      items: [
        ...highEx.map(e => ({ type: 'Exception', label: `${e.ref} — ${e.category}`, sub: `${e.supplier} · ${e.financialImpact > 0 ? money(e.financialImpact) : 'no direct exposure'}`, href: `exception-detail.html?ref=${e.ref}`, badge: { text: e.severity, tone: 'bad' } })),
        ...posPendingHigh.map(p => ({ type: 'PO Approval', label: `${p.ref} — ${p.supplier}`, sub: money(poTotals(p).grand), href: `po-detail.html?ref=${p.ref}`, badge: { text: 'Approve', tone: 'warn' } })),
      ],
      emptyText: 'No escalations right now.',
    };
  }
  // ADM
  const invited = USERS.filter(u => u.status === 'Invited');
  return {
    listTitle: 'System Health',
    kpis: [
      { label: 'Active users', value: USERS.filter(u => u.status === 'Active').length, tone: 'neutral' },
      { label: 'Pending invites', value: invited.length, tone: invited.length > 0 ? 'warn' : 'good' },
      { label: 'Active approval rules', value: APPROVAL_RULES.filter(r => r.active).length, tone: 'neutral' },
    ],
    items: invited.map(u => ({ type: 'User Invite', label: `${u.name} — invite pending`, sub: u.email, href: 'users-roles.html', badge: { text: 'Invited', tone: 'warn' } })),
    emptyText: 'No pending administrative actions.',
  };
}

/* ============================= OPERATIONAL PIPELINE AGGREGATION ============================= */
// Classifies one PO's current position among the 8 pipeline stages, from its own real
// linked records — never a separate, independently-maintained status field.
function poStage(po){
  // A closed PO has finished its journey — never count it as still being received.
  if (po.status === 'Closed') return { key: 'storage', tone: 'good', sub: 'Completed — PO closed' };
  if (!po.linked || !po.linked.shipment) {
    return { key: 'purchase_order', tone: po.status === 'Rejected' ? 'bad' : po.status.includes('Pending') ? 'warn' : 'good' };
  }
  if (!po.linked.do) {
    const shp = findShipment(po.linked.shipment);
    return { key: 'shipping', tone: (shp && shp.tone === 'bad') ? 'bad' : 'info' };
  }
  const d = findDO(po.linked.do);
  if (!d || d.extraction !== 'Completed' || d.verification !== 'Verified') {
    return { key: 'delivery_order', tone: (d && d.tone === 'bad') ? 'bad' : 'warn' };
  }
  if (!po.linked.grn) {
    return { key: 'receiving', tone: 'warn', sub: 'Verified — awaiting a receiving session' };
  }
  const g = findGRN(po.linked.grn);
  if (!g) return { key: 'receiving', tone: 'warn' };
  if (g.totals.unresolved > 0) {
    return { key: 'receiving', tone: 'bad', sub: `${g.totals.unresolved} item${g.totals.unresolved === 1 ? '' : 's'} routed to exception review` };
  }
  // Check the GRN's own movements, not just PRODUCTS[].movements — several received SKUs
  // (e.g. Coastal's shrink wrap/tape) aren't in the product catalogue at all, but their GRN
  // still records a real putaway movement. Catalogue-only checking would wrongly leave a
  // fully-stored PO stuck in "receiving" forever.
  const putAway = g.movements.some(m => m.type === 'Putaway');
  return putAway
    ? { key: 'storage', tone: 'good' }
    : { key: 'receiving', tone: 'good', sub: 'Received — not yet assigned a catalogued warehouse location' };
}

// Approval outcomes: only approved requests go on to a purchase order; rejected or returned ones must be resubmitted.
function prDecisions(list){
  return {
    approved: list.filter(p => p.status === 'Approved').length,
    rejected: list.filter(p => p.status === 'Rejected').length,
    returned: list.filter(p => p.status === 'Returned for Revision').length,
  };
}

// How many open POs entered the pipeline by each route (drives the illustration's entry labels).
function poSourceCounts(pos){
  const open = pos.filter(p => !['Closed', 'Cancelled', 'Rejected'].includes(p.status));
  const by = k => open.filter(p => poSource(p).kind === k).length;
  return { fromPR: by('approved_pr'), imported: by('import'), direct: by('direct'), untraced: by('missing') + by('unapproved_pr') };
}

const PIPELINE_STAGE_LABELS = {
  budget_request: 'Budget Request', budget_approval: 'Budget Approval', purchase_order: 'Purchase Order',
  shipping: 'Shipping & Delivery', delivery_order: 'Delivery Order', receiving: 'Receiving', storage: 'Storage', replenishment: 'Replenishment',
};

// Shipping and the DO are one real-world event: the supplier's DO travels with the goods.
// One pipeline stage, two counts — on the way, and arrived at the dock with a DO to check.
// Goods are at the dock only once the shipment is delivered — a DO can be emailed ahead of the lorry.
function shipmentArrived(po){
  const shp = po.linked && po.linked.shipment ? findShipment(po.linked.shipment) : null;
  return !!shp && shp.status === 'Delivered';
}
function shippingDeliveryStage(b){
  const pos = [...b.shipping, ...b.delivery_order];
  const atDock = pos.filter(x => shipmentArrived(x.po)).length;
  const tone = pos.some(x => x.tone === 'bad') ? 'bad' : atDock ? 'warn' : 'info';
  return { key: 'shipping', label: PIPELINE_STAGE_LABELS.shipping, count: pos.length, tone, pos, onTheWay: pos.length - atDock, atDock };
}

function bucketPOsByStage(pos){
  const buckets = { purchase_order: [], shipping: [], delivery_order: [], receiving: [], storage: [] };
  pos.filter(po => po.status !== 'Cancelled').forEach(po => { const s = poStage(po); buckets[s.key].push({ po, tone: s.tone, sub: s.sub }); });
  return buckets;
}

function pipelineOverview(){
  const budgetApproval = PRS.filter(p => p.status === 'Pending Approval');
  const decided = prDecisions(PRS);
  const b = bucketPOsByStage(POS);
  const sources = poSourceCounts(POS);
  const stages = [
    { key: 'budget_request', label: PIPELINE_STAGE_LABELS.budget_request, count: PRS.length, tone: 'neutral', pos: [] },
    { key: 'budget_approval', label: PIPELINE_STAGE_LABELS.budget_approval, count: budgetApproval.length, tone: budgetApproval.length > 0 ? 'warn' : 'good', pos: [], ...decided },
    { key: 'purchase_order', label: PIPELINE_STAGE_LABELS.purchase_order, count: b.purchase_order.length, tone: b.purchase_order.some(x => x.tone === 'warn') ? 'warn' : 'good', pos: b.purchase_order },
    shippingDeliveryStage(b),
    { key: 'receiving', label: PIPELINE_STAGE_LABELS.receiving, count: b.receiving.length, tone: b.receiving.some(x => x.tone === 'bad') ? 'bad' : (b.receiving.length > 0 ? 'warn' : 'good'), pos: b.receiving },
    { key: 'storage', label: PIPELINE_STAGE_LABELS.storage, count: b.storage.length, tone: 'good', pos: b.storage },
    { key: 'replenishment', label: PIPELINE_STAGE_LABELS.replenishment, count: REPLENISHMENT.length, tone: REPLENISHMENT.length > 0 ? 'warn' : 'good', pos: [] },
  ];

  const attention = [];
  EXCEPTIONS.filter(e => e.status !== 'Resolved').forEach(e => attention.push({ type: 'Exception', label: `${e.ref} — ${e.category}`, sub: e.supplier, severity: e.severity, href: `exception-detail.html?ref=${e.ref}`, tone: e.severity === 'Critical' ? 'bad' : 'warn' }));
  DELIVERY_ORDERS.filter(d => d.verification !== 'Verified').forEach(d => attention.push({ type: 'DO Verification', label: `${d.ref} — ${d.supplier}`, sub: d.verification, href: `do-verification.html?ref=${d.ref}`, tone: d.tone }));
  GRNS.filter(g => g.totals.unresolved > 0).forEach(g => attention.push({ type: 'GRN Exception', label: `${g.ref} — ${g.supplier}`, sub: `${g.totals.unresolved} unresolved`, href: `grn-detail.html?ref=${g.ref}`, tone: 'bad' }));
  REPLENISHMENT.forEach(r => attention.push({ type: 'Replenishment', label: `${findProduct(r.sku).name} — reorder recommended`, sub: r.projectedStockout, href: `product-detail.html?sku=${r.sku}`, tone: 'bad' }));

  return { stages, sources, attention, totalPOValue: POS.filter(p => !['Closed', 'Cancelled', 'Rejected'].includes(p.status)).reduce((s, p) => s + poTotals(p).grand, 0) };
}

function supplierPipeline(name){
  const pos = supplierPOs(name);
  const prs = PRS.filter(p => p.supplier === name);
  const budgetApproval = prs.filter(p => p.status === 'Pending Approval');
  const decided = prDecisions(prs);
  const b = bucketPOsByStage(pos);
  const stages = [
    { key: 'budget_request', label: PIPELINE_STAGE_LABELS.budget_request, count: prs.length, tone: 'neutral', pos: [] },
    { key: 'budget_approval', label: PIPELINE_STAGE_LABELS.budget_approval, count: budgetApproval.length, tone: budgetApproval.length > 0 ? 'warn' : 'good', pos: [], ...decided },
    { key: 'purchase_order', label: PIPELINE_STAGE_LABELS.purchase_order, count: b.purchase_order.length, tone: b.purchase_order.some(x => x.tone === 'warn') ? 'warn' : 'good', pos: b.purchase_order },
    shippingDeliveryStage(b),
    { key: 'receiving', label: PIPELINE_STAGE_LABELS.receiving, count: b.receiving.length, tone: b.receiving.some(x => x.tone === 'bad') ? 'bad' : (b.receiving.length > 0 ? 'warn' : 'good'), pos: b.receiving },
    { key: 'storage', label: PIPELINE_STAGE_LABELS.storage, count: b.storage.length, tone: 'good', pos: b.storage },
    { key: 'replenishment', label: PIPELINE_STAGE_LABELS.replenishment, count: REPLENISHMENT.filter(r => { const p = findProduct(r.sku); return p && p.mappings.some(m => m.supplier === name); }).length, tone: 'warn', pos: [] },
  ];
  return { stages, sources: poSourceCounts(pos), totalValue: pos.reduce((s, po) => s + poTotals(po).grand, 0), poCount: pos.length };
}


/* ===== ES module exports (added for the React port; data above is unchanged from prototypes/shared/data.js) ===== */
/* ============================= SETTINGS-DRIVEN MASTER DATA =============================
   Users and the product catalogue are edited in Settings. Same { ok, error } style as the workflow
   actions; the caller (frontend/src/lib/settingsStore.js) checks who may edit and persists the change. */

/** Push the live CONFIG into the records that mirror it (budget allocations, the approval-rule list). */
function syncFromConfig(){
  Object.entries(CONFIG.budgets.allocations).forEach(([d, n]) => {
    if (!BUDGETS[d]) BUDGETS[d] = { allocated: 0, committed: 0, actualSpend: 0 };
    BUDGETS[d].allocated = n;
  });
  const a = CONFIG.approvals, lim = money(a.poSelfApproveLimit).replace(/\.00$/, '');
  const rule = id => APPROVAL_RULES.find(r => r.id === id);
  Object.assign(rule('AR-02'), { amountRange: `Over ${money(a.secondApprovalOver).replace(/\.00$/, '')}`, active: a.secondApprovalActive, approverRole: 'Second Manager / Supervisor' });
  Object.assign(rule('AR-03'), { amountRange: `Up to ${lim}`, active: a.procurementSelfApprove });
  Object.assign(rule('AR-04'), { amountRange: a.procurementSelfApprove ? `Over ${lim}` : 'Any amount' });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLE_NAMES = () => ROLES.map(r => r.name);
const activeWithRole = role => USERS.filter(u => u.role === role && u.status === 'Active');

function inviteUser({ name, email, role, dept }){
  name = (name || '').trim(); email = (email || '').trim().toLowerCase(); dept = (dept || '').trim();
  if (name.length < 2) return fail('Enter the person’s full name.');
  if (USERS.some(u => u.name.toLowerCase() === name.toLowerCase())) return fail(`${name} already has an account.`);
  if (!EMAIL_RE.test(email)) return fail('Enter a valid email address.');
  if (USERS.some(u => u.email.toLowerCase() === email)) return fail(`${email} already has an account.`);
  if (!ROLE_NAMES().includes(role)) return fail('Choose a role.');
  if (!dept) return fail('Choose a department.');
  const u = { name, email, role, dept, status: 'Invited', lastActive: '—', invitedAt: nowStamp() };
  USERS.push(u);
  return { ok: true, user: u, next: `Invitation sent to ${email}. ${name} can sign in once it’s accepted.` };
}

function updateUser(actor, email, { role, dept }){
  const u = USERS.find(x => x.email === email);
  if (!u) return fail('User not found.');
  if (role && !ROLE_NAMES().includes(role)) return fail('Choose a role.');
  if (role && role !== u.role) {
    if (actor && actor.email === u.email) return fail('You can’t change your own role — ask another Administrator.');
    if (u.status === 'Active' && activeWithRole(u.role).length === 1 && ['Administrator', MANAGER].includes(u.role))
      return fail(`${u.name} is the only active ${u.role} — add another before changing this role.`);
  }
  if (dept != null && !dept.trim()) return fail('Choose a department.');
  const before = { role: u.role, dept: u.dept };
  if (role) u.role = role;
  if (dept != null) u.dept = dept.trim();
  return { ok: true, before, next: `${u.name} updated — ${u.role}, ${u.dept}.` };
}

/** status: 'Active' | 'Deactivated' (accepting an invite = 'Active'). */
function setUserStatus(actor, email, status){
  const u = USERS.find(x => x.email === email);
  if (!u) return fail('User not found.');
  if (!['Active', 'Deactivated'].includes(status)) return fail('Unknown status.');
  if (status === 'Deactivated') {
    if (actor && actor.email === u.email) return fail('You can’t deactivate your own account.');
    if (u.status === 'Active' && activeWithRole(u.role).length === 1 && ['Administrator', MANAGER].includes(u.role))
      return fail(`${u.name} is the only active ${u.role} — approvals would stop. Add another first.`);
  }
  const was = u.status;
  u.status = status;
  if (status === 'Active' && was === 'Invited') u.lastActive = '—';
  const verb = status === 'Deactivated' ? 'deactivated — they can no longer sign in' : was === 'Invited' ? 'activated — they can sign in now' : 'reactivated';
  return { ok: true, before: { status: was }, next: `${u.name} ${verb}.` };
}

function nextSku(){
  const n = Math.max(...PRODUCTS.map(p => parseInt(p.sku.replace(/\D/g, ''), 10) || 0)) + 1;
  return `IN-${String(n).padStart(5, '0')}`;
}

function checkReplenishment({ reorderPoint, safetyStock, leadTimeDays }){
  if (!Number.isInteger(reorderPoint) || reorderPoint < 0) return 'Reorder point must be a whole number of 0 or more.';
  if (!Number.isInteger(safetyStock) || safetyStock < 0) return 'Safety stock must be a whole number of 0 or more.';
  if (safetyStock > reorderPoint) return 'Safety stock can’t be higher than the reorder point.';
  if (!Number.isInteger(leadTimeDays) || leadTimeDays < 1 || leadTimeDays > 365) return 'Lead time must be 1–365 days.';
  return null;
}

function updateProduct(sku, patch){
  const p = findProduct(sku);
  if (!p) return fail('Product not found.');
  const next = { reorderPoint: p.reorderPoint, safetyStock: p.safetyStock, leadTimeDays: p.leadTimeDays, status: p.status, ...patch };
  const err = checkReplenishment(next);
  if (err) return fail(err);
  if (!['Active', 'Inactive'].includes(next.status)) return fail('Unknown status.');
  const before = { reorderPoint: p.reorderPoint, safetyStock: p.safetyStock, leadTimeDays: p.leadTimeDays, status: p.status };
  Object.assign(p, next);
  return { ok: true, before, next: `${p.name} updated.` };
}

function addProduct({ name, category, unit, supplier, supplierSku, reorderPoint, safetyStock, leadTimeDays, barcode }){
  name = (name || '').trim();
  if (name.length < 2) return fail('Enter the product name.');
  if (PRODUCTS.some(p => p.name.toLowerCase() === name.toLowerCase())) return fail(`${name} is already in the catalogue.`);
  if (!(category || '').trim()) return fail('Choose a category.');
  if (!(unit || '').trim()) return fail('Enter the unit (e.g. box, unit, roll).');
  const err = checkReplenishment({ reorderPoint, safetyStock, leadTimeDays });
  if (err) return fail(err);
  const sku = nextSku();
  const p = { sku, name, category: category.trim(), unit: unit.trim(), status: 'Active', barcode: (barcode || '').trim() || null,
    mappings: supplier && supplierSku ? [{ supplier, supplierSku: supplierSku.trim() }] : [],
    reserved: 0, inbound: 0, reorderPoint, safetyStock, avgDailyDemand: 0, leadTimeDays,
    locations: [], movements: [], issues: [], relatedPOs: [], relatedPRs: [], addedAt: nowStamp() };
  PRODUCTS.push(p);
  return { ok: true, product: p, next: `${name} added to the catalogue as ${sku}.` };
}

function mapSupplierSku(sku, supplier, supplierSku){
  const p = findProduct(sku);
  if (!p) return fail('Choose the catalogue product it matches.');
  supplierSku = (supplierSku || '').trim();
  if (!supplier || !supplierSku) return fail('Supplier and supplier SKU are required.');
  const taken = PRODUCTS.find(x => (x.mappings || []).some(m => m.supplier === supplier && m.supplierSku === supplierSku));
  if (taken) return fail(`${supplierSku} is already mapped to ${taken.name}.`);
  (p.mappings = p.mappings || []).push({ supplier, supplierSku });
  return { ok: true, next: `${supplierSku} (${supplier}) now maps to ${p.name} — future deliveries match automatically.` };
}

export {
  money, lineTotal, sumItems,
  BUDGETS, budgetAvailable, PRS, POS, findPR, findPO, poTotals, prTotal,
  SHIPMENTS, DELIVERY_ORDERS, GRNS, findShipment, findDO, findGRN,
  supplierShipments, supplierDOs, supplierGRNs, receivingQueue, putawayQueue, postGRN,
  createPR, decidePR, submitPR, raisePOFromPR, decidePO, cancelPO, confirmImportedPO, prBudgetCheck, prRules, prApprovalsNeeded, prApprovalsSoFar,
  poNeedsManager, poApprovalText, syncFromConfig,
  inviteUser, updateUser, setUserStatus, updateProduct, addProduct, mapSupplierSku, nextSku,
  assignException, addExceptionNote, resolveException, authorizeException, EXCEPTION_NEEDS_SIGNOFF, putawayLine,
  PRODUCTS, findProduct, productOnHand, productQuarantined, productAvailable,
  ROLES, USERS, APPROVAL_RULES, SUPPLIERS, findSupplier, supplierPOs, supplierProducts, supplierExceptions,
  EXCEPTIONS, findException, RECONCILIATION_RUNS, findRun, findRunByPO, runPending, runExceptionCount, runFinancialExposure,
  REPLENISHMENT, findReplenishment, tasksForRole,
  poStage, PIPELINE_STAGE_LABELS, bucketPOsByStage, pipelineOverview, supplierPipeline, poSource, poSourceCounts,
};
