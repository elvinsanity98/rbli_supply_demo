// ============================================================================
// RBLI R&SIS — DEMO MODE (single-file mock server)
// In-memory data, no DB, no real auth. Resets every 30 minutes.
// Original system by ELVIN JHON. Demo shim by Claude.
// ============================================================================

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const RESET_INTERVAL_MS = 30 * 60 * 1000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ──────────────────────────────────────────────────────────────────────────
// In-memory database + seeding
// ──────────────────────────────────────────────────────────────────────────

let db = {};
let nextId = {};

const id = (table) => {
  nextId[table] = (nextId[table] || 0) + 1;
  return nextId[table];
};

function seedDatabase() {
  db = {
    departments: [], categories: [], units: [], suppliers: [], users: [],
    supplies: [], requisitions: [], requisitionItems: [], requisitionStatusHistory: [],
    releaseVerifications: [], stockMovements: [], notifications: [],
    auditLogs: [], barcodeLogs: [], settings: [],
  };
  nextId = {};

  // 1. Departments
  ['Administration', 'Finance', 'IT Department', 'Human Resources', 'Operations', 'Maintenance', 'Medical']
    .forEach((name) => db.departments.push({ id: id('dept'), name, description: `${name} department`, isActive: true }));
  const deptByName = Object.fromEntries(db.departments.map((d) => [d.name, d]));

  // 2. Categories
  ['Office Supplies', 'Cleaning Supplies', 'IT Equipment', 'Medical Supplies', 'Furniture', 'Electrical Supplies', 'Plumbing Supplies', 'Kitchen Supplies']
    .forEach((name) => db.categories.push({ id: id('cat'), name, description: `${name} category`, isActive: true }));
  const catByName = Object.fromEntries(db.categories.map((c) => [c.name, c]));

  // 3. Units
  [
    ['pieces', 'pcs'], ['box', 'box'], ['ream', 'ream'], ['pack', 'pack'],
    ['bottle', 'bot'], ['roll', 'roll'], ['set', 'set'], ['pair', 'pr'],
    ['gallon', 'gal'], ['meter', 'm'], ['kilogram', 'kg'],
  ].forEach(([name, abbr]) => db.units.push({ id: id('unit'), name, abbreviation: abbr, isActive: true }));
  const unitByName = Object.fromEntries(db.units.map((u) => [u.name, u]));

  // 4. Suppliers
  [
    { name: 'National Bookstore Supply Co.', contactPerson: 'Maria Lim', phone: '+63-2-8888-1234', email: 'supply@nationalbookstore.com', address: '123 Rizal Ave, Manila' },
    { name: 'Tech Solutions Trading', contactPerson: 'Robert Chen', phone: '+63-2-7777-5678', email: 'sales@techsolutions.ph', address: '456 Ayala Blvd, Makati' },
    { name: 'General Merchandise Inc.', contactPerson: 'Anna Cruz', phone: '+63-2-6666-9012', email: 'orders@genmerchandise.com', address: '789 España Blvd, Quezon City' },
  ].forEach((s) => db.suppliers.push({ id: id('sup'), ...s, isActive: true }));
  const supByName = Object.fromEntries(db.suppliers.map((s) => [s.name, s]));

  // 5. Users
  const usersData = [
    { firstName: 'ELVIN JHON', lastName: 'Administrator', email: 'admin@rbli.system', username: 'admin', password: 'admin123', role: 'ADMIN', department: 'Administration', position: 'System Administrator', pin: '1234' },
    { firstName: 'Maria', lastName: 'Santos', email: 'maria.santos@rbli.system', username: 'msantos', password: 'password123', role: 'APPROVER', department: 'IT Department', position: 'IT Department Head', pin: '5678' },
    { firstName: 'Pedro', lastName: 'Garcia', email: 'pedro.garcia@rbli.system', username: 'pgarcia', password: 'password123', role: 'SUPPLY_OFFICER', department: 'Administration', position: 'Supply Officer', pin: '4321' },
    { firstName: 'Juan', lastName: 'Dela Cruz', email: 'juan.delacruz@rbli.system', username: 'jdelacruz', password: 'password123', role: 'REQUESTER', department: 'IT Department', position: 'IT Staff', pin: null },
    { firstName: 'Ana', lastName: 'Reyes', email: 'ana.reyes@rbli.system', username: 'areyes', password: 'password123', role: 'REQUESTER', department: 'Finance', position: 'Finance Staff', pin: null },
    { firstName: 'Carlos', lastName: 'Mendoza', email: 'carlos.mendoza@rbli.system', username: 'cmendoza', password: 'password123', role: 'APPROVER', department: 'Finance', position: 'Finance Department Head', pin: '8765' },
  ];
  usersData.forEach((u) => {
    const dept = deptByName[u.department];
    db.users.push({
      id: id('user'),
      firstName: u.firstName, lastName: u.lastName, email: u.email, username: u.username,
      password: u.password, // plain-text for demo only
      role: u.role,
      departmentId: dept.id,
      department: { id: dept.id, name: dept.name },
      position: u.position,
      pin: u.pin,
      avatar: null,
      isActive: true,
      lastLogin: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });
  const userByUsername = Object.fromEntries(db.users.map((u) => [u.username, u]));

  // 6. Supplies
  const computeStatus = (qty, reorder) => qty === 0 ? 'OUT_OF_STOCK' : qty <= reorder ? 'LOW_STOCK' : 'AVAILABLE';
  const suppliesData = [
    { itemCode: 'SUP-0001', itemName: 'Bond Paper A4', description: '70gsm, 500 sheets per ream', category: 'Office Supplies', unit: 'ream', quantityInStock: 50, reorderLevel: 10, unitCost: 185.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 1', barcode: 'RBLI-00001', barcodeGenerated: true },
    { itemCode: 'SUP-0002', itemName: 'Ballpen Blue', description: 'Pilot ballpoint pen, blue ink', category: 'Office Supplies', unit: 'pieces', quantityInStock: 100, reorderLevel: 20, unitCost: 12.5, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 2', barcode: 'RBLI-00002', barcodeGenerated: true },
    { itemCode: 'SUP-0003', itemName: 'Ballpen Black', description: 'Pilot ballpoint pen, black ink', category: 'Office Supplies', unit: 'pieces', quantityInStock: 80, reorderLevel: 20, unitCost: 12.5, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 2', barcode: 'RBLI-00003', barcodeGenerated: true },
    { itemCode: 'SUP-0004', itemName: 'Folder Long', description: 'Brown kraft expanding folder, legal size', category: 'Office Supplies', unit: 'pieces', quantityInStock: 8, reorderLevel: 15, unitCost: 8.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 3', barcode: 'RBLI-00004', barcodeGenerated: true },
    { itemCode: 'SUP-0005', itemName: 'Folder Short', description: 'Brown kraft expanding folder, letter size', category: 'Office Supplies', unit: 'pieces', quantityInStock: 5, reorderLevel: 15, unitCost: 7.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 3', barcode: null, barcodeGenerated: false },
    { itemCode: 'SUP-0006', itemName: 'Stapler', description: 'Heavy-duty stapler, standard size', category: 'Office Supplies', unit: 'pieces', quantityInStock: 15, reorderLevel: 5, unitCost: 125.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 4', barcode: '4800011112223', barcodeGenerated: false },
    { itemCode: 'SUP-0007', itemName: 'Staple Wire', description: 'Standard staple wire No. 35, 5000pcs/box', category: 'Office Supplies', unit: 'box', quantityInStock: 30, reorderLevel: 10, unitCost: 35.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 4', barcode: 'RBLI-00007', barcodeGenerated: true },
    { itemCode: 'SUP-0008', itemName: 'Scissors', description: 'Stainless steel scissors 8 inch', category: 'Office Supplies', unit: 'pieces', quantityInStock: 12, reorderLevel: 5, unitCost: 65.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 4', barcode: null, barcodeGenerated: false },
    { itemCode: 'SUP-0009', itemName: 'Tape (Masking)', description: 'Masking tape 1 inch x 25 yards', category: 'Office Supplies', unit: 'roll', quantityInStock: 20, reorderLevel: 10, unitCost: 45.0, supplier: 'General Merchandise Inc.', location: 'Storage Room A - Shelf 5', barcode: 'RBLI-00009', barcodeGenerated: true },
    { itemCode: 'SUP-0010', itemName: 'Tape (Packaging)', description: 'Packaging tape 2 inch x 100 yards, clear', category: 'Office Supplies', unit: 'roll', quantityInStock: 0, reorderLevel: 10, unitCost: 55.0, supplier: 'General Merchandise Inc.', location: 'Storage Room A - Shelf 5', barcode: null, barcodeGenerated: false },
    { itemCode: 'SUP-0011', itemName: 'Envelope Long', description: 'White mailing envelope, legal size', category: 'Office Supplies', unit: 'pieces', quantityInStock: 200, reorderLevel: 50, unitCost: 3.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 6', barcode: 'RBLI-00011', barcodeGenerated: true },
    { itemCode: 'SUP-0012', itemName: 'Envelope Short', description: 'White mailing envelope, letter size', category: 'Office Supplies', unit: 'pieces', quantityInStock: 150, reorderLevel: 50, unitCost: 2.5, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 6', barcode: null, barcodeGenerated: false },
    { itemCode: 'SUP-0013', itemName: 'Whiteboard Marker', description: 'Pilot whiteboard marker, assorted colors', category: 'Office Supplies', unit: 'pieces', quantityInStock: 3, reorderLevel: 10, unitCost: 45.0, supplier: 'National Bookstore Supply Co.', location: 'Storage Room A - Shelf 7', barcode: 'RBLI-00013', barcodeGenerated: true },
    { itemCode: 'SUP-0014', itemName: 'Alcohol 70%', description: 'Isopropyl alcohol 70%, 500ml', category: 'Medical Supplies', unit: 'bottle', quantityInStock: 25, reorderLevel: 10, unitCost: 85.0, supplier: 'General Merchandise Inc.', location: 'Storage Room B - Shelf 1', barcode: '4800099988877', barcodeGenerated: false },
    { itemCode: 'SUP-0015', itemName: 'Trash Bag (Large)', description: 'Black trash bag, XXL, 10pcs per pack', category: 'Cleaning Supplies', unit: 'pack', quantityInStock: 18, reorderLevel: 10, unitCost: 65.0, supplier: 'General Merchandise Inc.', location: 'Storage Room B - Shelf 2', barcode: 'RBLI-00015', barcodeGenerated: true },
    { itemCode: 'SUP-0016', itemName: 'Broom', description: 'Heavy-duty soft broom (walis tambo)', category: 'Cleaning Supplies', unit: 'pieces', quantityInStock: 6, reorderLevel: 3, unitCost: 120.0, supplier: 'General Merchandise Inc.', location: 'Storage Room B - Shelf 3', barcode: null, barcodeGenerated: false },
    { itemCode: 'SUP-0017', itemName: 'Mop', description: 'Cotton twist mop with stick', category: 'Cleaning Supplies', unit: 'pieces', quantityInStock: 0, reorderLevel: 3, unitCost: 150.0, supplier: 'General Merchandise Inc.', location: 'Storage Room B - Shelf 3', barcode: 'RBLI-00017', barcodeGenerated: true },
    { itemCode: 'SUP-0018', itemName: 'USB Flash Drive 32GB', description: 'SanDisk Ultra USB 3.0 32GB', category: 'IT Equipment', unit: 'pieces', quantityInStock: 10, reorderLevel: 5, unitCost: 350.0, supplier: 'Tech Solutions Trading', location: 'Storage Room C - Cabinet 1', barcode: '0718837835560', barcodeGenerated: false },
    { itemCode: 'SUP-0019', itemName: 'Mouse (Wireless)', description: 'Logitech M331 Silent Plus wireless mouse', category: 'IT Equipment', unit: 'pieces', quantityInStock: 7, reorderLevel: 5, unitCost: 695.0, supplier: 'Tech Solutions Trading', location: 'Storage Room C - Cabinet 1', barcode: 'RBLI-00019', barcodeGenerated: true },
    { itemCode: 'SUP-0020', itemName: 'Keyboard (USB)', description: 'Logitech K120 USB wired keyboard', category: 'IT Equipment', unit: 'pieces', quantityInStock: 4, reorderLevel: 5, unitCost: 495.0, supplier: 'Tech Solutions Trading', location: 'Storage Room C - Cabinet 2', barcode: null, barcodeGenerated: false },
  ];
  suppliesData.forEach((s) => {
    const cat = catByName[s.category];
    const unit = unitByName[s.unit];
    const supplier = s.supplier ? supByName[s.supplier] : null;
    db.supplies.push({
      id: id('supply'),
      itemCode: s.itemCode, itemName: s.itemName, description: s.description,
      categoryId: cat.id, category: { id: cat.id, name: cat.name },
      unitId: unit.id, unit: { id: unit.id, name: unit.name, abbreviation: unit.abbreviation },
      quantityInStock: s.quantityInStock, reorderLevel: s.reorderLevel, unitCost: s.unitCost,
      supplierId: supplier ? supplier.id : null, supplier: supplier ? { id: supplier.id, name: supplier.name } : null,
      location: s.location, barcode: s.barcode, barcodeGenerated: s.barcodeGenerated,
      status: computeStatus(s.quantityInStock, s.reorderLevel),
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });
  const supplyByCode = Object.fromEntries(db.supplies.map((s) => [s.itemCode, s]));

  // 7. Settings
  [
    { key: 'organizationName', value: 'RBLI Organization (DEMO)', description: 'Organization / company name shown on forms and login' },
    { key: 'barcodePrefix', value: 'RBLI-', description: 'Prefix for auto-generated barcodes' },
    { key: 'barcodeFormat', value: 'CODE128', description: 'Default barcode format' },
    { key: 'autoGenerateBarcode', value: 'true', description: 'Auto-generate barcode for items without barcode' },
    { key: 'lowStockDefaultThreshold', value: '10', description: 'Default low stock threshold for new items' },
    { key: 'requisitionNumberFormat', value: 'REQ-{YYYY}-{MM}-{XXXXX}', description: 'Format for requisition numbers' },
    { key: 'requireBarcodeScanForRelease', value: 'true', description: 'Require barcode scan during release process' },
    { key: 'allowOverStockRequests', value: 'false', description: 'Allow requisitions requesting more than available stock' },
  ].forEach((s) => db.settings.push({ id: id('setting'), ...s, updatedAt: new Date().toISOString() }));

  // 8. Sample requisitions
  const admin = userByUsername['admin'];
  const maria = userByUsername['msantos'];
  const pedro = userByUsername['pgarcia'];
  const juan = userByUsername['jdelacruz'];
  const ana = userByUsername['areyes'];
  const carlos = userByUsername['cmendoza'];

  const now = new Date();
  const oneWeekLater = new Date(now.getTime() + 7 * 86400000);
  const twoDaysLater = new Date(now.getTime() + 2 * 86400000);
  const threeDaysAgo = new Date(now.getTime() - 3 * 86400000);
  const fiveDaysAgo = new Date(now.getTime() - 5 * 86400000);
  const tenDaysAgo = new Date(now.getTime() - 10 * 86400000);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  const buildReq = (data, items, history = [], extras = {}) => {
    const req = {
      id: id('req'),
      ...data,
      totalItems: items.length,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.requisitions.push(req);
    items.forEach((it) => {
      db.requisitionItems.push({
        id: id('reqItem'),
        requisitionId: req.id,
        supplyId: it.supplyId,
        quantityRequested: it.quantityRequested,
        quantityIssued: it.quantityIssued || 0,
        releaseStatus: it.releaseStatus || 'PENDING',
        verifiedAt: it.verifiedAt || null,
      });
    });
    history.forEach((h) => {
      db.requisitionStatusHistory.push({
        id: id('hist'),
        requisitionId: req.id,
        ...h,
        createdAt: new Date().toISOString(),
      });
    });
    return req;
  };

  // REQ 1: DRAFT
  buildReq(
    { requisitionNumber: `REQ-${year}-${month}-00001`, requesterId: juan.id, departmentId: deptByName['IT Department'].id, dateNeeded: oneWeekLater.toISOString(), purpose: 'Monthly office supplies replenishment for IT Department', priority: 'NORMAL', status: 'DRAFT', isDraft: true },
    [{ supplyId: supplyByCode['SUP-0001'].id, quantityRequested: 5 }, { supplyId: supplyByCode['SUP-0002'].id, quantityRequested: 20 }],
    [{ fromStatus: null, toStatus: 'DRAFT', changedById: juan.id, remarks: 'Requisition created as draft' }]
  );

  // REQ 2: PENDING
  const req2 = buildReq(
    { requisitionNumber: `REQ-${year}-${month}-00002`, requesterId: juan.id, departmentId: deptByName['IT Department'].id, dateNeeded: twoDaysLater.toISOString(), purpose: 'Urgent need for IT peripherals - new employee onboarding', priority: 'URGENT', status: 'PENDING', isDraft: false },
    [{ supplyId: supplyByCode['SUP-0019'].id, quantityRequested: 2 }, { supplyId: supplyByCode['SUP-0020'].id, quantityRequested: 2 }, { supplyId: supplyByCode['SUP-0018'].id, quantityRequested: 3 }],
    [
      { fromStatus: null, toStatus: 'DRAFT', changedById: juan.id, remarks: 'Requisition created' },
      { fromStatus: 'DRAFT', toStatus: 'SUBMITTED', changedById: juan.id, remarks: 'Submitted for approval' },
      { fromStatus: 'SUBMITTED', toStatus: 'PENDING', changedById: juan.id, remarks: 'Awaiting approver review' },
    ]
  );
  db.notifications.push({
    id: id('notif'), userId: maria.id, title: 'New Requisition Submitted',
    message: `Juan Dela Cruz submitted requisition ${req2.requisitionNumber}. Please review.`,
    type: 'REQUISITION_SUBMITTED', referenceType: 'REQUISITION', referenceId: req2.id,
    isRead: false, createdAt: new Date().toISOString(),
  });

  // REQ 3: APPROVED
  const req3 = buildReq(
    {
      requisitionNumber: `REQ-${year}-${month}-00003`, requesterId: ana.id, departmentId: deptByName['Finance'].id,
      dateNeeded: twoDaysLater.toISOString(), purpose: 'Quarterly office supply request for Finance Department',
      priority: 'NORMAL', status: 'APPROVED', isDraft: false,
      approvedById: carlos.id, approvedDate: threeDaysAgo.toISOString(),
      approverRemarks: 'Approved. Please process within the week.',
    },
    [
      { supplyId: supplyByCode['SUP-0001'].id, quantityRequested: 10 },
      { supplyId: supplyByCode['SUP-0003'].id, quantityRequested: 30 },
      { supplyId: supplyByCode['SUP-0004'].id, quantityRequested: 20 },
      { supplyId: supplyByCode['SUP-0009'].id, quantityRequested: 5 },
    ],
    [
      { fromStatus: null, toStatus: 'DRAFT', changedById: ana.id, remarks: 'Requisition created' },
      { fromStatus: 'DRAFT', toStatus: 'SUBMITTED', changedById: ana.id, remarks: 'Submitted for approval' },
      { fromStatus: 'SUBMITTED', toStatus: 'PENDING', changedById: ana.id, remarks: 'Awaiting approver review' },
      { fromStatus: 'PENDING', toStatus: 'APPROVED', changedById: carlos.id, remarks: 'Approved. Please process within the week.' },
    ]
  );
  db.notifications.push(
    { id: id('notif'), userId: ana.id, title: 'Requisition Approved', message: `Your requisition ${req3.requisitionNumber} has been approved by Carlos Mendoza.`, type: 'REQUISITION_APPROVED', referenceType: 'REQUISITION', referenceId: req3.id, isRead: false, createdAt: new Date().toISOString() },
    { id: id('notif'), userId: pedro.id, title: 'Requisition Ready for Release', message: `Requisition ${req3.requisitionNumber} has been approved and is ready for processing.`, type: 'REQUISITION_APPROVED', referenceType: 'REQUISITION', referenceId: req3.id, isRead: false, createdAt: new Date().toISOString() },
  );

  // REQ 4: COMPLETED
  const releaseDate4 = new Date(tenDaysAgo.getTime() + 2 * 86400000);
  const req4 = buildReq(
    {
      requisitionNumber: `REQ-${year}-${month}-00004`, requesterId: juan.id, departmentId: deptByName['IT Department'].id,
      dateNeeded: tenDaysAgo.toISOString(), purpose: 'Emergency request for cleaning supplies for IT area',
      priority: 'URGENT', status: 'COMPLETED', isDraft: false,
      approvedById: maria.id, approvedDate: new Date(tenDaysAgo.getTime() + 86400000).toISOString(),
      approverRemarks: 'Approved - urgent need acknowledged',
      releasedById: pedro.id, releasedDate: releaseDate4.toISOString(),
      receivedById: juan.id, receivedDate: releaseDate4.toISOString(),
      notedById: admin.id,
    },
    [
      { supplyId: supplyByCode['SUP-0015'].id, quantityRequested: 3, quantityIssued: 3, releaseStatus: 'VERIFIED', verifiedAt: releaseDate4.toISOString() },
      { supplyId: supplyByCode['SUP-0014'].id, quantityRequested: 5, quantityIssued: 5, releaseStatus: 'VERIFIED', verifiedAt: releaseDate4.toISOString() },
    ],
    [
      { fromStatus: null, toStatus: 'DRAFT', changedById: juan.id, remarks: 'Requisition created' },
      { fromStatus: 'DRAFT', toStatus: 'SUBMITTED', changedById: juan.id, remarks: 'Submitted for approval' },
      { fromStatus: 'SUBMITTED', toStatus: 'PENDING', changedById: juan.id },
      { fromStatus: 'PENDING', toStatus: 'APPROVED', changedById: maria.id, remarks: 'Approved - urgent need acknowledged' },
      { fromStatus: 'APPROVED', toStatus: 'PROCESSING', changedById: pedro.id, remarks: 'Preparing items for release' },
      { fromStatus: 'PROCESSING', toStatus: 'VERIFYING', changedById: pedro.id, remarks: 'Scanning and verifying items' },
      { fromStatus: 'VERIFYING', toStatus: 'RELEASED', changedById: pedro.id, remarks: 'All items verified and released' },
      { fromStatus: 'RELEASED', toStatus: 'RECEIVED', changedById: juan.id, remarks: 'Items received in good condition' },
      { fromStatus: 'RECEIVED', toStatus: 'COMPLETED', changedById: juan.id, remarks: 'Requisition completed' },
    ]
  );
  // Release verifications + stock movements for REQ 4
  const items4 = db.requisitionItems.filter((i) => i.requisitionId === req4.id);
  db.releaseVerifications.push(
    { id: id('rv'), requisitionId: req4.id, requisitionItemId: items4[0].id, supplyId: supplyByCode['SUP-0015'].id, barcodeScanned: 'RBLI-00015', scanMethod: 'CAMERA', quantityIssued: 3, previousStock: 21, newStock: 18, verifiedById: pedro.id, verifiedAt: releaseDate4.toISOString(), status: 'VERIFIED', createdAt: releaseDate4.toISOString() },
    { id: id('rv'), requisitionId: req4.id, requisitionItemId: items4[1].id, supplyId: supplyByCode['SUP-0014'].id, barcodeScanned: '4800099988877', scanMethod: 'CAMERA', quantityIssued: 5, previousStock: 30, newStock: 25, verifiedById: pedro.id, verifiedAt: releaseDate4.toISOString(), status: 'VERIFIED', createdAt: releaseDate4.toISOString() },
  );
  db.stockMovements.push(
    { id: id('sm'), supplyId: supplyByCode['SUP-0015'].id, movementType: 'OUT', quantity: 3, previousStock: 21, newStock: 18, reason: 'Requisition Release', referenceType: 'REQUISITION', referenceId: req4.id, performedById: pedro.id, createdAt: releaseDate4.toISOString() },
    { id: id('sm'), supplyId: supplyByCode['SUP-0014'].id, movementType: 'OUT', quantity: 5, previousStock: 30, newStock: 25, reason: 'Requisition Release', referenceType: 'REQUISITION', referenceId: req4.id, performedById: pedro.id, createdAt: releaseDate4.toISOString() },
  );

  // REQ 5: DENIED
  const req5 = buildReq(
    {
      requisitionNumber: `REQ-${year}-${month}-00005`, requesterId: ana.id, departmentId: deptByName['Finance'].id,
      dateNeeded: fiveDaysAgo.toISOString(), purpose: 'Request for new office furniture for Finance area',
      priority: 'NORMAL', status: 'DENIED', isDraft: false,
      approvedById: carlos.id, approvedDate: fiveDaysAgo.toISOString(),
      approverRemarks: 'Budget not available this quarter. Please re-submit next quarter.',
    },
    [{ supplyId: supplyByCode['SUP-0006'].id, quantityRequested: 5 }, { supplyId: supplyByCode['SUP-0007'].id, quantityRequested: 10 }],
    [
      { fromStatus: null, toStatus: 'DRAFT', changedById: ana.id, remarks: 'Requisition created' },
      { fromStatus: 'DRAFT', toStatus: 'SUBMITTED', changedById: ana.id, remarks: 'Submitted for approval' },
      { fromStatus: 'SUBMITTED', toStatus: 'PENDING', changedById: ana.id },
      { fromStatus: 'PENDING', toStatus: 'DENIED', changedById: carlos.id, remarks: 'Budget not available this quarter.' },
    ]
  );
  db.notifications.push({
    id: id('notif'), userId: ana.id, title: 'Requisition Denied',
    message: `Your requisition ${req5.requisitionNumber} has been denied. Reason: Budget not available this quarter.`,
    type: 'REQUISITION_DENIED', referenceType: 'REQUISITION', referenceId: req5.id,
    isRead: false, createdAt: new Date().toISOString(),
  });

  // 9. Audit logs
  db.auditLogs.push(
    { id: id('audit'), userId: admin.id, action: 'SEED_DATABASE', module: 'SYSTEM', details: JSON.stringify({ message: 'Database seeded with initial data' }), ipAddress: '127.0.0.1', createdAt: new Date().toISOString() },
    { id: id('audit'), userId: admin.id, action: 'CREATE_USER', module: 'USERS', details: JSON.stringify({ createdUsers: usersData.map((u) => u.username) }), ipAddress: '127.0.0.1', createdAt: new Date().toISOString() },
  );

  // 10. Barcode logs
  db.barcodeLogs.push(
    { id: id('bl'), barcode: 'RBLI-00015', action: 'VERIFIED', scanMode: 'RELEASE_VERIFY', supplyId: supplyByCode['SUP-0015'].id, userId: pedro.id, result: 'Match', createdAt: new Date().toISOString() },
    { id: id('bl'), barcode: '4800099988877', action: 'VERIFIED', scanMode: 'RELEASE_VERIFY', supplyId: supplyByCode['SUP-0014'].id, userId: pedro.id, result: 'Match', createdAt: new Date().toISOString() },
    { id: id('bl'), barcode: 'RBLI-00001', action: 'SCANNED', scanMode: 'LOOKUP', supplyId: supplyByCode['SUP-0001'].id, userId: pedro.id, result: 'Found - Bond Paper A4', createdAt: new Date().toISOString() },
  );

  console.log(`[demo] Database seeded: ${db.users.length} users, ${db.supplies.length} supplies, ${db.requisitions.length} requisitions`);
}

seedDatabase();
setInterval(() => {
  console.log('[demo] Auto-resetting database...');
  seedDatabase();
}, RESET_INTERVAL_MS);

// ──────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────
const ok = (res, data, extra = {}) => res.json({ success: true, data, ...extra });
const fail = (res, code, message) => res.status(code).json({ success: false, message });
const paginate = (q) => {
  const page = Math.max(1, parseInt(q.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit) || 10));
  return { page, limit, skip: (page - 1) * limit };
};
const meta = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return { total, page, limit, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 };
};
const safeUser = (u) => { if (!u) return null; const { password, pin, ...rest } = u; return rest; };
const userBrief = (u) => u ? { id: u.id, firstName: u.firstName, lastName: u.lastName, position: u.position } : null;
const findUser = (uid) => db.users.find((u) => u.id === uid);
const findSupply = (sid) => db.supplies.find((s) => s.id === sid);
const findDept = (did) => db.departments.find((d) => d.id === did);
const computeStatus = (qty, reorder) => qty === 0 ? 'OUT_OF_STOCK' : qty <= reorder ? 'LOW_STOCK' : 'AVAILABLE';
const enrichSupply = (s) => ({
  ...s,
  category: db.categories.find((c) => c.id === s.categoryId) || null,
  unit: db.units.find((u) => u.id === s.unitId) || null,
  supplier: s.supplierId ? db.suppliers.find((x) => x.id === s.supplierId) : null,
});
const enrichRequisition = (r, opts = {}) => {
  const requester = findUser(r.requesterId);
  const department = findDept(r.departmentId);
  const items = db.requisitionItems.filter((i) => i.requisitionId === r.id).map((it) => {
    const supply = findSupply(it.supplyId);
    return {
      ...it,
      supply: supply ? {
        id: supply.id, itemName: supply.itemName, itemCode: supply.itemCode, barcode: supply.barcode,
        ...(opts.fullSupply ? { quantityInStock: supply.quantityInStock, unit: supply.unit, category: supply.category } : {}),
      } : null,
    };
  });
  const result = {
    ...r,
    requester: requester ? { id: requester.id, firstName: requester.firstName, lastName: requester.lastName, position: requester.position, ...(opts.fullUser ? { email: requester.email } : {}) } : null,
    department: department ? { id: department.id, name: department.name } : null,
    approvedBy: r.approvedById ? userBrief(findUser(r.approvedById)) : null,
    releasedBy: r.releasedById ? userBrief(findUser(r.releasedById)) : null,
    items,
  };
  if (opts.includeReceived) result.receivedBy = r.receivedById ? userBrief(findUser(r.receivedById)) : null;
  if (opts.includeNoted) result.notedBy = r.notedById ? userBrief(findUser(r.notedById)) : null;
  if (opts.includeHistory) {
    result.statusHistory = db.requisitionStatusHistory.filter((h) => h.requisitionId === r.id).map((h) => {
      const cb = findUser(h.changedById);
      return { ...h, changedBy: cb ? { firstName: cb.firstName, lastName: cb.lastName } : null };
    });
  }
  return result;
};

// ──────────────────────────────────────────────────────────────────────────
// Demo "auth" — accepts any non-empty bearer token, decodes user from token
// Token format: base64(`demo:<userId>`)
// ──────────────────────────────────────────────────────────────────────────
const makeToken = (userId) => Buffer.from(`demo:${userId}`).toString('base64');
const parseToken = (token) => {
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    if (!decoded.startsWith('demo:')) return null;
    return parseInt(decoded.split(':')[1]);
  } catch { return null; }
};
const authenticate = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return fail(res, 401, 'Access denied. No token provided.');
  const userId = parseToken(auth.slice(7));
  const user = userId && findUser(userId);
  if (!user) return fail(res, 401, 'Invalid token.');
  req.user = user;
  next();
};
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return fail(res, 403, 'Insufficient permissions for this action.');
  next();
};

// ──────────────────────────────────────────────────────────────────────────
// AUTH routes
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return fail(res, 400, 'Username and password required.');
  const user = db.users.find((u) => u.username === username || u.email === username);
  if (!user) return fail(res, 401, 'Invalid credentials.');
  if (!user.isActive) return fail(res, 403, 'Account has been deactivated.');
  if (user.password !== password) return fail(res, 401, 'Invalid credentials.');
  user.lastLogin = new Date().toISOString();
  const token = makeToken(user.id);
  res.json({ success: true, message: 'Login successful', data: { user: safeUser(user), accessToken: token, refreshToken: token } });
});
app.post('/api/auth/logout', authenticate, (_req, res) => res.json({ success: true, message: 'Logged out successfully' }));
app.post('/api/auth/refresh-token', (req, res) => {
  const { refreshToken } = req.body || {};
  const userId = parseToken(refreshToken || '');
  const user = userId && findUser(userId);
  if (!user) return fail(res, 401, 'Invalid refresh token.');
  const token = makeToken(user.id);
  ok(res, { accessToken: token, refreshToken: token });
});
app.put('/api/auth/change-password', authenticate, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (req.user.password !== currentPassword) return fail(res, 400, 'Current password is incorrect.');
  req.user.password = newPassword;
  res.json({ success: true, message: 'Password changed successfully' });
});
app.post('/api/auth/verify-pin', authenticate, (req, res) => {
  const { userId, pin } = req.body || {};
  const user = findUser(userId);
  if (!user) return fail(res, 404, 'User not found.');
  if (!user.pin) return fail(res, 400, 'This user does not have a PIN set.');
  if (user.pin !== pin) return fail(res, 401, 'Invalid PIN.');
  res.json({ success: true, message: 'PIN verified successfully' });
});

// ──────────────────────────────────────────────────────────────────────────
// USER routes
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/users/profile/me', authenticate, (req, res) => ok(res, safeUser(req.user)));
app.put('/api/users/profile/me', authenticate, (req, res) => {
  const { firstName, lastName, email, position, avatar } = req.body || {};
  Object.assign(req.user, {
    ...(firstName !== undefined && { firstName }),
    ...(lastName !== undefined && { lastName }),
    ...(email !== undefined && { email }),
    ...(position !== undefined && { position }),
    ...(avatar !== undefined && { avatar }),
    updatedAt: new Date().toISOString(),
  });
  ok(res, safeUser(req.user));
});
app.get('/api/users', authenticate, authorize('ADMIN'), (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const { search, role, departmentId, isActive } = req.query;
  let list = db.users.slice();
  if (search) {
    const s = search.toLowerCase();
    list = list.filter((u) => u.firstName.toLowerCase().includes(s) || u.lastName.toLowerCase().includes(s) || u.username.toLowerCase().includes(s) || u.email.toLowerCase().includes(s));
  }
  if (role) list = list.filter((u) => u.role === role);
  if (departmentId) list = list.filter((u) => u.departmentId === parseInt(departmentId));
  if (isActive !== undefined) list = list.filter((u) => u.isActive === (isActive === 'true'));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map(safeUser);
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.post('/api/users', authenticate, authorize('ADMIN'), (req, res) => {
  const data = req.body || {};
  if (db.users.some((u) => u.username === data.username)) return fail(res, 409, 'Username already exists.');
  const dept = data.departmentId ? findDept(parseInt(data.departmentId)) : null;
  const user = {
    id: id('user'),
    firstName: data.firstName || '', lastName: data.lastName || '', email: data.email || '',
    username: data.username || '', password: data.password || 'password123',
    role: data.role || 'REQUESTER',
    departmentId: dept ? dept.id : null, department: dept ? { id: dept.id, name: dept.name } : null,
    position: data.position || '', pin: data.pin || null, avatar: null,
    isActive: data.isActive !== false, lastLogin: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.users.push(user);
  ok(res, safeUser(user));
});
app.get('/api/users/:id', authenticate, (req, res) => {
  const u = findUser(parseInt(req.params.id));
  if (!u) return fail(res, 404, 'User not found.');
  ok(res, safeUser(u));
});
app.put('/api/users/:id', authenticate, authorize('ADMIN'), (req, res) => {
  const u = findUser(parseInt(req.params.id));
  if (!u) return fail(res, 404, 'User not found.');
  const data = req.body || {};
  ['firstName', 'lastName', 'email', 'role', 'position', 'isActive'].forEach((k) => { if (data[k] !== undefined) u[k] = data[k]; });
  if (data.departmentId !== undefined) {
    const dept = findDept(parseInt(data.departmentId));
    u.departmentId = dept ? dept.id : null;
    u.department = dept ? { id: dept.id, name: dept.name } : null;
  }
  if (data.password) u.password = data.password;
  if (data.pin !== undefined) u.pin = data.pin;
  u.updatedAt = new Date().toISOString();
  ok(res, safeUser(u));
});
app.delete('/api/users/:id', authenticate, authorize('ADMIN'), (req, res) => {
  const idx = db.users.findIndex((u) => u.id === parseInt(req.params.id));
  if (idx === -1) return fail(res, 404, 'User not found.');
  db.users.splice(idx, 1);
  res.json({ success: true, message: 'User deleted successfully' });
});

// ──────────────────────────────────────────────────────────────────────────
// SUPPLY routes
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/supplies', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const { search, categoryId, status, supplierId, sortBy, sortOrder } = req.query;
  let list = db.supplies.filter((s) => !s.isArchived);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter((s) => s.itemName.toLowerCase().includes(q) || s.itemCode.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q) || (s.barcode || '').toLowerCase().includes(q));
  }
  if (categoryId) list = list.filter((s) => s.categoryId === parseInt(categoryId));
  if (status) list = list.filter((s) => s.status === status);
  if (supplierId) list = list.filter((s) => s.supplierId === parseInt(supplierId));
  const sb = sortBy || 'createdAt';
  const dir = (sortOrder || 'desc') === 'asc' ? 1 : -1;
  list.sort((a, b) => (a[sb] > b[sb] ? 1 : a[sb] < b[sb] ? -1 : 0) * dir);
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map(enrichSupply);
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.get('/api/supplies/low-stock', authenticate, (_req, res) => {
  ok(res, db.supplies.filter((s) => !s.isArchived && s.status === 'LOW_STOCK').map(enrichSupply));
});
app.get('/api/supplies/out-of-stock', authenticate, (_req, res) => {
  ok(res, db.supplies.filter((s) => !s.isArchived && s.status === 'OUT_OF_STOCK').map(enrichSupply));
});
app.get('/api/supplies/export', authenticate, (_req, res) => {
  const csv = ['Item Code,Item Name,Category,Quantity,Status'].concat(
    db.supplies.filter((s) => !s.isArchived).map((s) => `${s.itemCode},${s.itemName},${s.category?.name || ''},${s.quantityInStock},${s.status}`)
  ).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="supplies.csv"');
  res.send(csv);
});
app.get('/api/supplies/barcode/:barcode', authenticate, (req, res) => {
  const s = db.supplies.find((x) => x.barcode === req.params.barcode);
  if (!s) return fail(res, 404, 'Supply not found for that barcode');
  ok(res, enrichSupply(s));
});
app.get('/api/supplies/:id', authenticate, (req, res) => {
  const s = findSupply(parseInt(req.params.id));
  if (!s) return fail(res, 404, 'Supply item not found');
  const movements = db.stockMovements.filter((m) => m.supplyId === s.id).slice(-20).reverse().map((m) => {
    const u = findUser(m.performedById);
    return { ...m, performedBy: u ? { firstName: u.firstName, lastName: u.lastName } : null };
  });
  ok(res, { ...enrichSupply(s), stockMovements: movements });
});
app.get('/api/supplies/:id/movements', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const movements = db.stockMovements.filter((m) => m.supplyId === parseInt(req.params.id));
  const total = movements.length;
  const paged = movements.slice(skip, skip + limit).map((m) => {
    const u = findUser(m.performedById);
    return { ...m, performedBy: u ? { firstName: u.firstName, lastName: u.lastName } : null };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.post('/api/supplies', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const data = req.body || {};
  const itemCode = data.itemCode || `SUP-${String(db.supplies.length + 1).padStart(4, '0')}`;
  if (db.supplies.some((s) => s.itemCode === itemCode)) return fail(res, 409, 'Item code already exists.');
  const supply = {
    id: id('supply'),
    itemCode, itemName: data.itemName, description: data.description || '',
    categoryId: parseInt(data.categoryId), unitId: parseInt(data.unitId),
    quantityInStock: parseInt(data.quantityInStock) || 0,
    reorderLevel: parseInt(data.reorderLevel) || 10,
    unitCost: parseFloat(data.unitCost) || 0,
    supplierId: data.supplierId ? parseInt(data.supplierId) : null,
    location: data.location || '',
    barcode: data.barcode || `RBLI-${String(db.supplies.length + 1).padStart(5, '0')}`,
    barcodeGenerated: !data.barcode,
    status: computeStatus(parseInt(data.quantityInStock) || 0, parseInt(data.reorderLevel) || 10),
    isArchived: false,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.supplies.push(supply);
  ok(res, enrichSupply(supply));
});
app.put('/api/supplies/:id', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const s = findSupply(parseInt(req.params.id));
  if (!s) return fail(res, 404, 'Supply item not found');
  const data = req.body || {};
  ['itemName', 'description', 'location', 'barcode'].forEach((k) => { if (data[k] !== undefined) s[k] = data[k]; });
  if (data.categoryId !== undefined) s.categoryId = parseInt(data.categoryId);
  if (data.unitId !== undefined) s.unitId = parseInt(data.unitId);
  if (data.supplierId !== undefined) s.supplierId = data.supplierId ? parseInt(data.supplierId) : null;
  if (data.quantityInStock !== undefined) s.quantityInStock = parseInt(data.quantityInStock);
  if (data.reorderLevel !== undefined) s.reorderLevel = parseInt(data.reorderLevel);
  if (data.unitCost !== undefined) s.unitCost = parseFloat(data.unitCost);
  s.status = computeStatus(s.quantityInStock, s.reorderLevel);
  s.updatedAt = new Date().toISOString();
  ok(res, enrichSupply(s));
});
app.delete('/api/supplies/:id', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const s = findSupply(parseInt(req.params.id));
  if (!s) return fail(res, 404, 'Supply item not found');
  s.isArchived = true;
  res.json({ success: true, message: 'Supply archived successfully' });
});
app.post('/api/supplies/stock-adjustment', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const { supplyId, adjustmentType, quantity, reason } = req.body || {};
  const s = findSupply(parseInt(supplyId));
  if (!s) return fail(res, 404, 'Supply not found');
  const prev = s.quantityInStock;
  const qty = parseInt(quantity);
  if (adjustmentType === 'IN') s.quantityInStock += qty;
  else if (adjustmentType === 'OUT') s.quantityInStock = Math.max(0, s.quantityInStock - qty);
  else s.quantityInStock = qty;
  s.status = computeStatus(s.quantityInStock, s.reorderLevel);
  db.stockMovements.push({
    id: id('sm'), supplyId: s.id, movementType: adjustmentType || 'ADJUSTMENT',
    quantity: qty, previousStock: prev, newStock: s.quantityInStock,
    reason: reason || 'Manual adjustment', referenceType: 'ADJUSTMENT', referenceId: null,
    performedById: req.user.id, createdAt: new Date().toISOString(),
  });
  ok(res, enrichSupply(s));
});

// ──────────────────────────────────────────────────────────────────────────
// REQUISITION routes
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/requisitions', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const { search, status, priority, departmentId } = req.query;
  let list = db.requisitions.slice();
  if (req.user.role === 'REQUESTER') list = list.filter((r) => r.requesterId === req.user.id);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter((r) => r.requisitionNumber.toLowerCase().includes(q) || (r.purpose || '').toLowerCase().includes(q));
  }
  if (status) list = list.filter((r) => r.status === status);
  if (priority) list = list.filter((r) => r.priority === priority);
  if (departmentId) list = list.filter((r) => r.departmentId === parseInt(departmentId));
  list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((r) => enrichRequisition(r));
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.post('/api/requisitions', authenticate, (req, res) => {
  const data = req.body || {};
  const items = data.items || [];
  const yr = new Date().getFullYear();
  const mo = String(new Date().getMonth() + 1).padStart(2, '0');
  const seq = String(db.requisitions.length + 1).padStart(5, '0');
  const requester = req.user;
  const req_ = {
    id: id('req'),
    requisitionNumber: `REQ-${yr}-${mo}-${seq}`,
    requesterId: requester.id,
    departmentId: data.departmentId ? parseInt(data.departmentId) : requester.departmentId,
    dateNeeded: data.dateNeeded || new Date().toISOString(),
    purpose: data.purpose || '',
    priority: data.priority || 'NORMAL',
    status: 'DRAFT', isDraft: true,
    totalItems: items.length,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.requisitions.push(req_);
  items.forEach((it) => db.requisitionItems.push({
    id: id('reqItem'), requisitionId: req_.id,
    supplyId: parseInt(it.supplyId), quantityRequested: parseInt(it.quantityRequested),
    quantityIssued: 0, releaseStatus: 'PENDING', verifiedAt: null,
  }));
  db.requisitionStatusHistory.push({
    id: id('hist'), requisitionId: req_.id, fromStatus: null, toStatus: 'DRAFT',
    changedById: requester.id, remarks: 'Requisition created', createdAt: new Date().toISOString(),
  });
  ok(res, enrichRequisition(req_));
});
app.get('/api/requisitions/:id', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  ok(res, enrichRequisition(r, { fullSupply: true, fullUser: true, includeReceived: true, includeNoted: true, includeHistory: true }));
});
app.put('/api/requisitions/:id', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  const data = req.body || {};
  ['purpose', 'priority', 'dateNeeded'].forEach((k) => { if (data[k] !== undefined) r[k] = data[k]; });
  if (data.items) {
    db.requisitionItems = db.requisitionItems.filter((i) => i.requisitionId !== r.id);
    data.items.forEach((it) => db.requisitionItems.push({
      id: id('reqItem'), requisitionId: r.id, supplyId: parseInt(it.supplyId),
      quantityRequested: parseInt(it.quantityRequested),
      quantityIssued: 0, releaseStatus: 'PENDING', verifiedAt: null,
    }));
    r.totalItems = data.items.length;
  }
  r.updatedAt = new Date().toISOString();
  ok(res, enrichRequisition(r));
});
const transitionReq = (r, fromStatus, toStatus, userId, remarks) => {
  r.status = toStatus;
  r.updatedAt = new Date().toISOString();
  db.requisitionStatusHistory.push({
    id: id('hist'), requisitionId: r.id, fromStatus, toStatus,
    changedById: userId, remarks, createdAt: new Date().toISOString(),
  });
};
app.put('/api/requisitions/:id/submit', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  const prev = r.status;
  r.isDraft = false;
  transitionReq(r, prev, 'PENDING', req.user.id, 'Submitted for approval');
  ok(res, enrichRequisition(r));
});
app.put('/api/requisitions/:id/approve', authenticate, authorize('ADMIN', 'APPROVER'), (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  r.approvedById = req.user.id;
  r.approvedDate = new Date().toISOString();
  r.approverRemarks = req.body?.remarks || 'Approved';
  transitionReq(r, r.status, 'APPROVED', req.user.id, r.approverRemarks);
  ok(res, enrichRequisition(r));
});
app.put('/api/requisitions/:id/deny', authenticate, authorize('ADMIN', 'APPROVER'), (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  r.approvedById = req.user.id;
  r.approvedDate = new Date().toISOString();
  r.approverRemarks = req.body?.remarks || 'Denied';
  transitionReq(r, r.status, 'DENIED', req.user.id, r.approverRemarks);
  ok(res, enrichRequisition(r));
});
app.put('/api/requisitions/:id/cancel', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  transitionReq(r, r.status, 'CANCELLED', req.user.id, 'Cancelled by user');
  ok(res, enrichRequisition(r));
});
app.post('/api/requisitions/:id/clone', authenticate, (req, res) => {
  const orig = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!orig) return fail(res, 404, 'Requisition not found');
  const yr = new Date().getFullYear();
  const mo = String(new Date().getMonth() + 1).padStart(2, '0');
  const seq = String(db.requisitions.length + 1).padStart(5, '0');
  const clone = {
    ...orig, id: id('req'),
    requisitionNumber: `REQ-${yr}-${mo}-${seq}`,
    status: 'DRAFT', isDraft: true,
    approvedById: null, approvedDate: null, approverRemarks: null,
    releasedById: null, releasedDate: null, receivedById: null, receivedDate: null, notedById: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  db.requisitions.push(clone);
  db.requisitionItems.filter((i) => i.requisitionId === orig.id).forEach((it) => {
    db.requisitionItems.push({
      id: id('reqItem'), requisitionId: clone.id, supplyId: it.supplyId,
      quantityRequested: it.quantityRequested, quantityIssued: 0, releaseStatus: 'PENDING', verifiedAt: null,
    });
  });
  ok(res, enrichRequisition(clone));
});
app.get('/api/requisitions/:id/print', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  ok(res, enrichRequisition(r, { fullSupply: true, fullUser: true, includeReceived: true, includeNoted: true, includeHistory: true }));
});
app.get('/api/requisitions/:id/history', authenticate, (req, res) => {
  const list = db.requisitionStatusHistory.filter((h) => h.requisitionId === parseInt(req.params.id))
    .map((h) => {
      const u = findUser(h.changedById);
      return { ...h, changedBy: u ? { firstName: u.firstName, lastName: u.lastName } : null };
    });
  ok(res, list);
});
app.put('/api/requisitions/:id/confirm-receipt', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  r.receivedById = req.user.id;
  r.receivedDate = new Date().toISOString();
  transitionReq(r, r.status, 'RECEIVED', req.user.id, 'Items received');
  ok(res, enrichRequisition(r));
});

// ──────────────────────────────────────────────────────────────────────────
// RELEASE routes
// Match original semantics: client sends barcode (not supplyId), status uses
// VERIFYING state, response.data contains { item: <itemName>, warning, ... }
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/releases/:id/start-release', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  const allowed = ['APPROVED', 'PARTIALLY_RELEASED', 'PROCESSING', 'VERIFYING'];
  if (!allowed.includes(r.status)) return fail(res, 400, `Cannot start release for status: ${r.status}`);
  const isResuming = r.status === 'VERIFYING' || r.status === 'PROCESSING';
  if (!isResuming) transitionReq(r, r.status, 'VERIFYING', req.user.id, 'Release verification started');
  res.json({ success: true, message: isResuming ? 'Release verification resumed' : 'Release verification started' });
});

app.post('/api/releases/:id/verify-item', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const requisitionId = parseInt(req.params.id);
  const r = db.requisitions.find((x) => x.id === requisitionId);
  if (!r) return fail(res, 404, 'Requisition not found');
  if (r.status !== 'VERIFYING' && r.status !== 'PROCESSING') {
    return fail(res, 400, `Cannot verify items for status: ${r.status}`);
  }
  const { barcode, quantityToIssue, scanMethod } = req.body || {};
  if (!barcode) return fail(res, 400, 'Barcode is required');

  const supply = db.supplies.find((s) => s.barcode === barcode);
  db.barcodeLogs.push({
    id: id('bl'), barcode, action: supply ? 'VERIFIED' : 'FAILED',
    scanMode: 'RELEASE_VERIFY',
    supplyId: supply ? supply.id : null,
    requisitionId, userId: req.user.id,
    result: supply ? 'Scanned' : 'Not found in inventory',
    createdAt: new Date().toISOString(),
  });
  if (!supply) return fail(res, 404, `Barcode "${barcode}" not found in inventory.`);

  const reqItem = db.requisitionItems.find((i) => i.requisitionId === r.id && i.supplyId === supply.id);
  if (!reqItem) return fail(res, 400, `This item (${supply.itemName}) is NOT part of this requisition.`);

  if (reqItem.releaseStatus === 'VERIFIED' || reqItem.releaseStatus === 'OVERRIDDEN') {
    return fail(res, 400, `This item (${supply.itemName}) has already been verified.`);
  }

  const currentStock = supply.quantityInStock;
  const previouslyIssued = reqItem.quantityIssued || 0;
  const remainingNeeded = reqItem.quantityRequested - previouslyIssued;

  if (remainingNeeded <= 0) {
    return fail(res, 400, `This item (${supply.itemName}) has already been fully issued (${previouslyIssued}/${reqItem.quantityRequested}).`);
  }

  // OUT OF STOCK path
  if (currentStock === 0) {
    const outStatus = previouslyIssued > 0 ? 'PARTIALLY_ISSUED' : 'NOT_RELEASED';
    reqItem.releaseStatus = outStatus;
    reqItem.verifiedAt = new Date().toISOString();
    reqItem.remarks = `OUT OF STOCK: 0 available, ${remainingNeeded} still needed`;
    db.releaseVerifications.push({
      id: id('rv'), requisitionId, requisitionItemId: reqItem.id, supplyId: supply.id,
      barcodeScanned: barcode, scanMethod: scanMethod || 'MANUAL_ENTRY',
      quantityIssued: 0, previousStock: 0, newStock: 0,
      verifiedById: req.user.id, verifiedAt: new Date().toISOString(),
      status: 'VERIFIED', createdAt: new Date().toISOString(),
    });
    return res.json({
      success: true,
      message: `"${supply.itemName}" is OUT OF STOCK. ${remainingNeeded} still needed.`,
      data: {
        item: supply.itemName,
        quantityIssued: 0,
        quantityRequested: reqItem.quantityRequested,
        alreadyIssued: previouslyIssued,
        remainingNeeded,
        availableStock: 0,
        status: outStatus,
        warning: true,
        outOfStock: true,
      },
    });
  }

  let issueQty = quantityToIssue || remainingNeeded;
  if (issueQty > remainingNeeded) issueQty = remainingNeeded;
  if (issueQty > currentStock) issueQty = currentStock;

  const newTotalIssued = previouslyIssued + issueQty;
  const isFullyIssued = newTotalIssued >= reqItem.quantityRequested;
  const newReleaseStatus = isFullyIssued ? 'VERIFIED' : 'PARTIALLY_ISSUED';

  reqItem.quantityIssued = newTotalIssued;
  reqItem.releaseStatus = newReleaseStatus;
  reqItem.verifiedAt = new Date().toISOString();
  reqItem.remarks = isFullyIssued
    ? (previouslyIssued > 0 ? `Completed from partial: ${newTotalIssued}/${reqItem.quantityRequested}` : null)
    : `Partial: ${newTotalIssued} of ${reqItem.quantityRequested} issued so far`;

  // Stock is deducted at release-completion time in original; we record the verification only
  db.releaseVerifications.push({
    id: id('rv'), requisitionId, requisitionItemId: reqItem.id, supplyId: supply.id,
    barcodeScanned: barcode, scanMethod: scanMethod || 'MANUAL_ENTRY',
    quantityIssued: issueQty, previousStock: currentStock, newStock: currentStock,
    verifiedById: req.user.id, verifiedAt: new Date().toISOString(),
    status: 'VERIFIED', createdAt: new Date().toISOString(),
  });

  if (!isFullyIssued) {
    return res.json({
      success: true,
      message: `Issued ${issueQty} units. Total: ${newTotalIssued}/${reqItem.quantityRequested} for "${supply.itemName}".`,
      data: {
        item: supply.itemName, quantityIssued: issueQty, newTotalIssued,
        quantityRequested: reqItem.quantityRequested, previouslyIssued,
        availableStock: currentStock, status: 'PARTIALLY_ISSUED', warning: true,
      },
    });
  }
  res.json({
    success: true,
    message: `Item verified: ${supply.itemName} (${newTotalIssued}/${reqItem.quantityRequested} units)`,
    data: {
      item: supply.itemName, barcode, quantityIssued: issueQty, newTotalIssued,
      quantityRequested: reqItem.quantityRequested, previouslyIssued,
      availableStock: currentStock, status: 'VERIFIED',
    },
  });
});

app.post('/api/releases/:id/manual-override', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const requisitionId = parseInt(req.params.id);
  const { requisitionItemId, quantityToIssue, reason, adminUserId, adminPin } = req.body || {};
  if (!reason || !adminPin) return fail(res, 400, 'PIN and reason are required.');
  const admin = findUser(parseInt(adminUserId));
  if (!admin || !admin.pin) return fail(res, 400, 'Admin user not found or PIN not set.');
  if (admin.pin !== adminPin) return fail(res, 401, 'Invalid admin PIN.');

  const reqItem = db.requisitionItems.find((i) => i.id === parseInt(requisitionItemId));
  if (!reqItem) return fail(res, 404, 'Requisition item not found');
  if (reqItem.releaseStatus === 'VERIFIED' || reqItem.releaseStatus === 'OVERRIDDEN') {
    return fail(res, 400, 'This item has already been verified.');
  }
  const supply = findSupply(reqItem.supplyId);
  if (!supply) return fail(res, 404, 'Supply not found');

  let finalQty = parseInt(quantityToIssue) || reqItem.quantityRequested;
  if (finalQty > supply.quantityInStock) finalQty = supply.quantityInStock;
  const previouslyIssued = reqItem.quantityIssued || 0;
  const newTotalIssued = previouslyIssued + finalQty;

  reqItem.quantityIssued = newTotalIssued;
  reqItem.releaseStatus = 'OVERRIDDEN';
  reqItem.verifiedAt = new Date().toISOString();
  reqItem.remarks = `Manual override: ${reason}`;

  db.releaseVerifications.push({
    id: id('rv'), requisitionId, requisitionItemId: reqItem.id, supplyId: supply.id,
    barcodeScanned: supply.barcode || 'MANUAL_OVERRIDE', scanMethod: 'OVERRIDE',
    quantityIssued: finalQty, previousStock: supply.quantityInStock, newStock: supply.quantityInStock,
    verifiedById: req.user.id, verifiedAt: new Date().toISOString(),
    overrideReason: reason, overrideApprovedById: admin.id,
    status: 'OVERRIDDEN', createdAt: new Date().toISOString(),
  });
  db.barcodeLogs.push({
    id: id('bl'), barcode: supply.barcode || 'MANUAL_OVERRIDE', action: 'OVERRIDE',
    scanMode: 'RELEASE_VERIFY', supplyId: supply.id, requisitionId,
    userId: req.user.id, result: `Manual override: ${reason}`, createdAt: new Date().toISOString(),
  });
  res.json({ success: true, message: 'Manual override applied successfully' });
});

// Shared helper: actually performs the release — deducts stock, logs movements, updates status
const performRelease = (r, userId) => {
  const items = db.requisitionItems.filter((i) => i.requisitionId === r.id);
  const verified = items.filter((i) => ['VERIFIED', 'OVERRIDDEN', 'PARTIALLY_ISSUED'].includes(i.releaseStatus));
  if (verified.length === 0) throw new Error('No items have been verified yet.');

  // Already-deducted tracker (in case of multi-step)
  const deducted = {};
  db.stockMovements.filter((m) => m.referenceType === 'REQUISITION' && m.referenceId === r.id && m.movementType === 'OUT')
    .forEach((m) => { deducted[m.supplyId] = (deducted[m.supplyId] || 0) + m.quantity; });

  for (const item of verified) {
    if (!item.quantityIssued || item.quantityIssued <= 0) continue;
    const supply = findSupply(item.supplyId);
    if (!supply) continue;
    const already = deducted[supply.id] || 0;
    const remainingToDeduct = item.quantityIssued - already;
    if (remainingToDeduct <= 0) continue;
    const prev = supply.quantityInStock;
    supply.quantityInStock = Math.max(0, supply.quantityInStock - remainingToDeduct);
    supply.status = computeStatus(supply.quantityInStock, supply.reorderLevel);
    db.stockMovements.push({
      id: id('sm'), supplyId: supply.id, movementType: 'OUT', quantity: remainingToDeduct,
      previousStock: prev, newStock: supply.quantityInStock, reason: 'Requisition Release',
      referenceType: 'REQUISITION', referenceId: r.id, performedById: userId,
      createdAt: new Date().toISOString(),
    });
  }

  const allFullyIssued = items.every((i) =>
    (i.releaseStatus === 'VERIFIED' || i.releaseStatus === 'OVERRIDDEN') &&
    i.quantityIssued === i.quantityRequested
  );
  const newStatus = allFullyIssued ? 'RELEASED' : 'PARTIALLY_RELEASED';
  r.releasedById = userId;
  r.releasedDate = new Date().toISOString();
  transitionReq(r, r.status, newStatus, userId, allFullyIssued ? 'All items released' : 'Partial release');
  return { status: newStatus, requisition: r };
};

app.post('/api/releases/:id/complete-release', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  if (r.status !== 'VERIFYING' && r.status !== 'PROCESSING') {
    return fail(res, 400, `Cannot release requisition with status: ${r.status}`);
  }
  try {
    const result = performRelease(r, req.user.id);
    res.json({
      success: true,
      message: result.status === 'RELEASED' ? 'Release completed' : 'Release partially completed',
      data: result,
    });
  } catch (err) {
    fail(res, 400, err.message);
  }
});

app.post('/api/releases/:id/partial-release', authenticate, authorize('ADMIN', 'SUPPLY_OFFICER'), (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  if (r.status !== 'VERIFYING' && r.status !== 'PROCESSING') {
    return fail(res, 400, `Cannot release requisition with status: ${r.status}`);
  }
  try {
    const result = performRelease(r, req.user.id);
    r.partialReleaseReason = req.body?.reason || 'Partial release';
    res.json({ success: true, message: 'Partial release completed', data: result });
  } catch (err) {
    fail(res, 400, err.message);
  }
});

app.get('/api/releases/:id/release-status', authenticate, (req, res) => {
  const rid = parseInt(req.params.id);
  const r = db.requisitions.find((x) => x.id === rid);
  if (!r) return fail(res, 404, 'Requisition not found');
  const enriched = enrichRequisition(r, { fullSupply: true, fullUser: true });
  const totalItems = enriched.items.length;
  let scannedCount = 0, releasableCount = 0;
  enriched.items.forEach((item) => {
    const s = item.releaseStatus;
    if (['VERIFIED', 'OVERRIDDEN', 'PARTIALLY_ISSUED', 'NOT_RELEASED'].includes(s)) scannedCount++;
    if (['VERIFIED', 'OVERRIDDEN', 'PARTIALLY_ISSUED'].includes(s) && item.quantityIssued > 0) releasableCount++;
  });
  ok(res, {
    requisition: enriched,
    totalItems,
    verifiedCount: scannedCount,
    remainingCount: totalItems - scannedCount,
    progress: totalItems > 0 ? Math.round((scannedCount / totalItems) * 100) : 0,
    canComplete: releasableCount > 0,
    allVerified: scannedCount === totalItems,
  });
});

app.get('/api/releases/:id/release-summary', authenticate, (req, res) => {
  const r = db.requisitions.find((x) => x.id === parseInt(req.params.id));
  if (!r) return fail(res, 404, 'Requisition not found');
  const enriched = enrichRequisition(r, { fullSupply: true, fullUser: true, includeReceived: true });
  const verifications = db.releaseVerifications.filter((v) => v.requisitionId === r.id).map((v) => {
    const vu = findUser(v.verifiedById);
    const ou = v.overrideApprovedById ? findUser(v.overrideApprovedById) : null;
    return {
      ...v,
      verifiedBy: vu ? { firstName: vu.firstName, lastName: vu.lastName } : null,
      overrideApprovedBy: ou ? { firstName: ou.firstName, lastName: ou.lastName } : null,
    };
  });
  enriched.releaseVerifications = verifications;
  const discrepancies = enriched.items.filter((i) => i.quantityIssued !== null && i.quantityIssued !== i.quantityRequested);
  const overrides = verifications.filter((v) => v.status === 'OVERRIDDEN');
  const totalRequested = enriched.items.reduce((s, i) => s + i.quantityRequested, 0);
  const totalIssued = enriched.items.reduce((s, i) => s + (i.quantityIssued || 0), 0);
  ok(res, {
    requisition: enriched,
    discrepancies, overrides,
    totalItemsRequested: totalRequested,
    totalItemsIssued: totalIssued,
  });
});

// ──────────────────────────────────────────────────────────────────────────
// BARCODE routes
// ──────────────────────────────────────────────────────────────────────────
app.post('/api/barcodes/generate', authenticate, (req, res) => {
  const supply = findSupply(parseInt(req.body?.supplyId));
  if (!supply) return fail(res, 404, 'Supply not found');
  if (!supply.barcode) {
    supply.barcode = `RBLI-${String(supply.id).padStart(5, '0')}`;
    supply.barcodeGenerated = true;
  }
  ok(res, { barcode: supply.barcode });
});
app.post('/api/barcodes/generate-bulk', authenticate, (_req, res) => {
  let count = 0;
  db.supplies.filter((s) => !s.barcode).forEach((s) => {
    s.barcode = `RBLI-${String(s.id).padStart(5, '0')}`;
    s.barcodeGenerated = true;
    count++;
  });
  ok(res, { generated: count });
});
app.post('/api/barcodes/validate', authenticate, (req, res) => {
  const { barcode } = req.body || {};
  const supply = db.supplies.find((s) => s.barcode === barcode);
  ok(res, { valid: !!supply, supply: supply ? enrichSupply(supply) : null });
});
app.post('/api/barcodes/lookup', authenticate, (req, res) => {
  const { barcode } = req.body || {};
  const supply = db.supplies.find((s) => s.barcode === barcode);
  if (!supply) return fail(res, 404, 'No supply matched that barcode');
  db.barcodeLogs.push({
    id: id('bl'), barcode, action: 'SCANNED', scanMode: 'LOOKUP',
    supplyId: supply.id, userId: req.user.id, result: `Found - ${supply.itemName}`,
    createdAt: new Date().toISOString(),
  });
  ok(res, enrichSupply(supply));
});
app.post('/api/barcodes/scan-log', authenticate, (req, res) => {
  const { barcode, action, scanMode, supplyId, result } = req.body || {};
  const log = {
    id: id('bl'), barcode: barcode || '', action: action || 'SCANNED',
    scanMode: scanMode || 'LOOKUP', supplyId: supplyId ? parseInt(supplyId) : null,
    userId: req.user.id, result: result || '', createdAt: new Date().toISOString(),
  };
  db.barcodeLogs.push(log);
  ok(res, log);
});
app.get('/api/barcodes/label/:supplyId', authenticate, (req, res) => {
  const supply = findSupply(parseInt(req.params.supplyId));
  if (!supply) return fail(res, 404, 'Supply not found');
  ok(res, { itemCode: supply.itemCode, itemName: supply.itemName, barcode: supply.barcode, location: supply.location });
});
app.get('/api/barcodes/labels/batch', authenticate, (req, res) => {
  const ids = (req.query.ids || '').split(',').filter(Boolean).map((x) => parseInt(x));
  const labels = db.supplies.filter((s) => ids.includes(s.id) || ids.length === 0).map((s) => ({
    itemCode: s.itemCode, itemName: s.itemName, barcode: s.barcode, location: s.location,
  }));
  ok(res, labels);
});
app.get('/api/barcodes/scan-history', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const list = db.barcodeLogs.slice().reverse();
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((log) => {
    const u = findUser(log.userId);
    const s = findSupply(log.supplyId);
    return {
      ...log,
      user: u ? { firstName: u.firstName, lastName: u.lastName } : null,
      supply: s ? { itemName: s.itemName } : null,
    };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});

// ──────────────────────────────────────────────────────────────────────────
// REPORT routes
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/reports/inventory-summary', authenticate, (req, res) => {
  const { categoryId, status } = req.query;
  let supplies = db.supplies.filter((s) => !s.isArchived);
  if (categoryId) supplies = supplies.filter((s) => s.categoryId === parseInt(categoryId));
  if (status) supplies = supplies.filter((s) => s.status === status);
  supplies = supplies.map(enrichSupply).sort((a, b) => a.itemName.localeCompare(b.itemName));
  const totalValue = supplies.reduce((sum, s) => sum + (Number(s.unitCost || 0) * s.quantityInStock), 0);
  ok(res, {
    totalItems: supplies.length,
    totalValue,
    lowStockCount: supplies.filter((s) => s.status === 'LOW_STOCK').length,
    outOfStockCount: supplies.filter((s) => s.status === 'OUT_OF_STOCK').length,
    availableCount: supplies.filter((s) => s.status === 'AVAILABLE').length,
    supplies,
  });
});
app.get('/api/reports/stock-movements', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const { supplyId, movementType } = req.query;
  let list = db.stockMovements.slice();
  if (supplyId) list = list.filter((m) => m.supplyId === parseInt(supplyId));
  if (movementType) list = list.filter((m) => m.movementType === movementType);
  list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((m) => {
    const s = findSupply(m.supplyId);
    const u = findUser(m.performedById);
    return {
      ...m,
      supply: s ? { itemName: s.itemName, itemCode: s.itemCode } : null,
      performedBy: u ? { firstName: u.firstName, lastName: u.lastName } : null,
    };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.get('/api/reports/low-stock', authenticate, (_req, res) => {
  ok(res, db.supplies.filter((s) => !s.isArchived && (s.status === 'LOW_STOCK' || s.status === 'OUT_OF_STOCK'))
    .map(enrichSupply).sort((a, b) => a.quantityInStock - b.quantityInStock));
});
app.get('/api/reports/requisition-summary', authenticate, (req, res) => {
  let list = db.requisitions.slice();
  if (req.query.status) list = list.filter((r) => r.status === req.query.status);
  if (req.query.departmentId) list = list.filter((r) => r.departmentId === parseInt(req.query.departmentId));
  if (req.query.priority) list = list.filter((r) => r.priority === req.query.priority);
  const byStatus = {};
  list.forEach((r) => { byStatus[r.status] = (byStatus[r.status] || 0) + 1; });
  ok(res, { total: list.length, byStatus, requisitions: list.map((r) => enrichRequisition(r)) });
});
app.get('/api/reports/requisitions-by-department', authenticate, (_req, res) => {
  ok(res, db.departments.map((d) => ({
    department: d.name, departmentId: d.id,
    count: db.requisitions.filter((r) => r.departmentId === d.id).length,
  })));
});
app.get('/api/reports/most-requested-items', authenticate, (req, res) => {
  const limit = parseInt(req.query.limit) || 10;
  const counts = {};
  db.requisitionItems.forEach((it) => {
    if (!counts[it.supplyId]) counts[it.supplyId] = { totalRequested: 0, requestCount: 0 };
    counts[it.supplyId].totalRequested += it.quantityRequested;
    counts[it.supplyId].requestCount += 1;
  });
  const data = Object.entries(counts)
    .map(([sid, c]) => ({ supply: enrichSupply(findSupply(parseInt(sid))), totalRequested: c.totalRequested, requestCount: c.requestCount }))
    .filter((x) => x.supply)
    .sort((a, b) => b.totalRequested - a.totalRequested)
    .slice(0, limit);
  ok(res, data);
});
app.get('/api/reports/monthly-trends', authenticate, (req, res) => {
  const targetYear = parseInt(req.query.year) || new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    label: new Date(targetYear, i, 1).toLocaleString('default', { month: 'short' }),
    total: 0, approved: 0, denied: 0,
  }));
  db.requisitions.forEach((r) => {
    const d = new Date(r.createdAt);
    if (d.getFullYear() !== targetYear) return;
    const m = d.getMonth();
    months[m].total += 1;
    if (['APPROVED', 'RELEASED', 'COMPLETED', 'RECEIVED'].includes(r.status)) months[m].approved += 1;
    if (r.status === 'DENIED') months[m].denied += 1;
  });
  ok(res, months);
});
app.get('/api/reports/release-verification-log', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const list = db.releaseVerifications.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((v) => {
    const r = db.requisitions.find((x) => x.id === v.requisitionId);
    const s = findSupply(v.supplyId);
    const u = findUser(v.verifiedById);
    return {
      ...v,
      requisition: r ? { requisitionNumber: r.requisitionNumber } : null,
      supply: s ? { itemName: s.itemName, itemCode: s.itemCode } : null,
      verifiedBy: u ? { firstName: u.firstName, lastName: u.lastName } : null,
    };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.get('/api/reports/barcode-scan-activity', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const list = db.barcodeLogs.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((log) => {
    const u = findUser(log.userId);
    const s = findSupply(log.supplyId);
    return {
      ...log,
      user: u ? { firstName: u.firstName, lastName: u.lastName } : null,
      supply: s ? { itemName: s.itemName } : null,
    };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.get('/api/reports/manual-overrides', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const list = db.releaseVerifications.filter((v) => v.status === 'OVERRIDDEN');
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((v) => {
    const r = db.requisitions.find((x) => x.id === v.requisitionId);
    const s = findSupply(v.supplyId);
    const u = findUser(v.verifiedById);
    return {
      ...v,
      requisition: r ? { requisitionNumber: r.requisitionNumber } : null,
      supply: s ? { itemName: s.itemName } : null,
      verifiedBy: u ? { firstName: u.firstName, lastName: u.lastName } : null,
    };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});
app.get('/api/reports/user-activity', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  let list = db.auditLogs.slice();
  if (req.query.userId) list = list.filter((l) => l.userId === parseInt(req.query.userId));
  if (req.query.action) list = list.filter((l) => l.action === req.query.action);
  if (req.query.module) list = list.filter((l) => l.module === req.query.module);
  list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((l) => {
    const u = findUser(l.userId);
    return { ...l, user: u ? { firstName: u.firstName, lastName: u.lastName, username: u.username } : null };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
});

// ──────────────────────────────────────────────────────────────────────────
// NOTIFICATION routes
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/notifications', authenticate, (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const list = db.notifications.filter((n) => n.userId === req.user.id)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  res.json({ success: true, data: list.slice(skip, skip + limit), pagination: meta(total, page, limit) });
});
app.get('/api/notifications/unread-count', authenticate, (req, res) => {
  ok(res, { count: db.notifications.filter((n) => n.userId === req.user.id && !n.isRead).length });
});
app.put('/api/notifications/read-all', authenticate, (req, res) => {
  db.notifications.filter((n) => n.userId === req.user.id).forEach((n) => { n.isRead = true; });
  res.json({ success: true, message: 'All notifications marked as read' });
});
app.put('/api/notifications/:id/read', authenticate, (req, res) => {
  const n = db.notifications.find((x) => x.id === parseInt(req.params.id) && x.userId === req.user.id);
  if (!n) return fail(res, 404, 'Notification not found');
  n.isRead = true;
  ok(res, n);
});
app.delete('/api/notifications/:id', authenticate, (req, res) => {
  const idx = db.notifications.findIndex((x) => x.id === parseInt(req.params.id) && x.userId === req.user.id);
  if (idx === -1) return fail(res, 404, 'Notification not found');
  db.notifications.splice(idx, 1);
  res.json({ success: true, message: 'Notification deleted' });
});

// ──────────────────────────────────────────────────────────────────────────
// SETTINGS / lookup routes (mounted at multiple base paths in original app)
// ──────────────────────────────────────────────────────────────────────────
const buildCrud = (table, basePath, opts = {}) => {
  app.get(basePath, authenticate, (_req, res) => ok(res, db[table].filter((x) => opts.activeOnly ? x.isActive !== false : true)));
  app.post(basePath, authenticate, authorize(...(opts.writeRoles || ['ADMIN'])), (req, res) => {
    const item = { id: id(table), ...req.body, isActive: true, createdAt: new Date().toISOString() };
    db[table].push(item);
    ok(res, item);
  });
  app.put(`${basePath}/:id`, authenticate, authorize(...(opts.writeRoles || ['ADMIN'])), (req, res) => {
    const item = db[table].find((x) => x.id === parseInt(req.params.id));
    if (!item) return fail(res, 404, 'Not found');
    Object.assign(item, req.body, { updatedAt: new Date().toISOString() });
    ok(res, item);
  });
  app.delete(`${basePath}/:id`, authenticate, authorize(...(opts.deleteRoles || opts.writeRoles || ['ADMIN'])), (req, res) => {
    const idx = db[table].findIndex((x) => x.id === parseInt(req.params.id));
    if (idx === -1) return fail(res, 404, 'Not found');
    db[table].splice(idx, 1);
    res.json({ success: true, message: 'Deleted' });
  });
};

// Settings (key/value) — client expects { data: { settings: {key:val,...}, raw: [...] } }
const settingsHandler = (_req, res) => {
  const mapped = {};
  db.settings.forEach((s) => { mapped[s.key] = s.value; });
  ok(res, { settings: mapped, raw: db.settings });
};
app.get('/api/settings', authenticate, settingsHandler);
app.get('/api/settings/settings', authenticate, settingsHandler);
const updateSettings = (req, res) => {
  const updates = req.body || {};
  Object.entries(updates).forEach(([key, value]) => {
    const s = db.settings.find((x) => x.key === key);
    if (s) { s.value = String(value); s.updatedAt = new Date().toISOString(); }
    else db.settings.push({ id: id('setting'), key, value: String(value), description: '', updatedAt: new Date().toISOString() });
  });
  res.json({ success: true, message: 'Settings updated successfully' });
};
app.put('/api/settings', authenticate, authorize('ADMIN'), updateSettings);
app.put('/api/settings/settings', authenticate, authorize('ADMIN'), updateSettings);

// Categories — both /api/categories and /api/settings/categories
['/api/categories', '/api/settings/categories'].forEach((p) => buildCrud('categories', p));
['/api/departments', '/api/settings/departments'].forEach((p) => buildCrud('departments', p));
['/api/units', '/api/settings/units'].forEach((p) => buildCrud('units', p));
['/api/suppliers', '/api/settings/suppliers'].forEach((p) => buildCrud('suppliers', p, { writeRoles: ['ADMIN', 'SUPPLY_OFFICER'], deleteRoles: ['ADMIN'] }));

// Audit logs
const auditLogsHandler = (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  let list = db.auditLogs.slice();
  if (req.query.userId) list = list.filter((l) => l.userId === parseInt(req.query.userId));
  if (req.query.action) list = list.filter((l) => l.action === req.query.action);
  if (req.query.module) list = list.filter((l) => l.module === req.query.module);
  list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const total = list.length;
  const paged = list.slice(skip, skip + limit).map((l) => {
    const u = findUser(l.userId);
    return { ...l, user: u ? { firstName: u.firstName, lastName: u.lastName, username: u.username } : null };
  });
  res.json({ success: true, data: paged, pagination: meta(total, page, limit) });
};
app.get('/api/audit-logs', authenticate, authorize('ADMIN'), auditLogsHandler);
app.get('/api/settings/audit-logs', authenticate, authorize('ADMIN'), auditLogsHandler);

// ──────────────────────────────────────────────────────────────────────────
// HEALTH + DEMO meta
// ──────────────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ success: true, message: 'RBLI R&SIS DEMO API is running', mode: 'demo', developer: 'ELVIN JHON' }));
app.get('/api/demo/info', (_req, res) => res.json({
  success: true,
  data: {
    mode: 'DEMO',
    note: 'In-memory data. Auto-resets every 30 minutes. Do not use real credentials.',
    credentials: [
      { username: 'admin', password: 'admin123', role: 'ADMIN' },
      { username: 'msantos', password: 'password123', role: 'APPROVER' },
      { username: 'pgarcia', password: 'password123', role: 'SUPPLY_OFFICER' },
      { username: 'jdelacruz', password: 'password123', role: 'REQUESTER' },
    ],
  },
}));
app.post('/api/demo/reset', (_req, res) => {
  seedDatabase();
  res.json({ success: true, message: 'Demo database reset to initial seed data' });
});

// ──────────────────────────────────────────────────────────────────────────
// Static files + SPA fallback
// ──────────────────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'))); // empty in demo

// 404 for unknown API
app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'Endpoint not found' }));

// SPA fallback — anything else returns index.html
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[demo] Error:', err);
  res.status(500).json({ success: false, message: 'Internal server error', error: err.message });
});

// ──────────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  RBLI R&SIS — DEMO MODE');
  console.log('  Original system by ELVIN JHON');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`  Listening on port ${PORT}`);
  console.log(`  Demo data resets every ${RESET_INTERVAL_MS / 60000} minutes`);
  console.log('  Credentials:  admin / admin123');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
});
