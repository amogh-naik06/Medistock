require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool, withTransaction } = require('../config/db');
const fefoService = require('../services/fefoService');
const expiryService = require('../services/expiryService');
const stockMovementModel = require('../models/stockMovementModel');
const notificationModel = require('../models/notificationModel');
const activityLogModel = require('../models/activityLogModel');

function daysOffsetDate(daysDelta, hour = 10, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysDelta);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

function toSqlDate(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

function toSqlDateTime(dateObj) {
  return dateObj.toISOString().slice(0, 19).replace('T', ' ');
}

const CATEGORIES_TO_ENSURE = [
  { name: 'Dermatology', description: 'Topical antifungals, antiseptics, and skin care formulations' },
  { name: 'Cold', description: 'Nasal decongestants, cold relief, and throat lozenges' },
  { name: 'Analgesics & Antipyretics', description: 'Pain relief, anti-inflammatory, and fever management' },
  { name: 'Antibiotics', description: 'Broad-spectrum and macrolide antibacterial therapies' },
  { name: 'Cardiovascular', description: 'Antihypertensives, statins, and cardiac care' },
  { name: 'Antidiabetics', description: 'Oral hypoglycemics and glycemic control medicines' },
  { name: 'Gastrointestinal', description: 'PPIs, antacids, antiemetics, and digestive care' },
  { name: 'Respiratory', description: 'Bronchodilators, inhalers, and anti-allergic therapies' },
  { name: 'Vitamins & Supplements', description: 'Calcium, vitamin D3, B-complex, and mineral supplements' },
  { name: 'Ophthalmic & ENT', description: 'Sterile eye drops, lubricants, and ear care solutions' },
];

const FICTIONAL_SUPPLIERS = [
  { name: 'Arogya Crest Pharma Logistics', contact: 'Raghav Menon', phone: '+91-90000-10001', email: 'orders.arogya@example.test', address: 'Plot 11, Sample Industrial Park, Pune' },
  { name: 'Nirman MedSupply Distributors', contact: 'Kavita Deshpande', phone: '+91-90000-10002', email: 'supply.nirman@example.test', address: '28 Synthetic Pharma Hub, Hyderabad' },
  { name: 'Prana Care Wholesale Co.', contact: 'Siddharth Rao', phone: '+91-90000-10003', email: 'dispatch.prana@example.test', address: '44 Demo Trade Centre, Bengaluru' },
  { name: 'Kaveri Lifecare Agencies', contact: 'Meenakshi Sundaram', phone: '+91-90000-10004', email: 'billing.kaveri@example.test', address: '9 Mock Logistics Plaza, Chennai' },
  { name: 'Indus Medline Traders', contact: 'Harish Verma', phone: '+91-90000-10005', email: 'desk.indus@example.test', address: '17 Sample Warehousing Zone, Ahmedabad' },
  { name: 'Sankalp Pharma Depot', contact: 'Ananya Chatterjee', phone: '+91-90000-10006', email: 'orders.sankalp@example.test', address: '63 Fictional Sector 5, Kolkata' },
  { name: 'Sahyadri Health Supply', contact: 'Nikhil Joshi', phone: '+91-90000-10007', email: 'supply.sahyadri@example.test', address: '102 Example Logistics Corridor, Mumbai' },
  { name: 'Navjeevan Generic Wholesale', contact: 'Deepak Malhotra', phone: '+91-90000-10008', email: 'sales.navjeevan@example.test', address: '31 Test Market Yard, Jaipur' },
  { name: 'Vayu Pharma Distribution', contact: 'Pooja Kapoor', phone: '+91-90000-10009', email: 'support.vayu@example.test', address: '55 Synthetic Ring Road, Lucknow' },
  { name: 'Deccan BioMed Agencies', contact: 'Pranav Kulkarni', phone: '+91-90000-10010', email: 'orders.deccan@example.test', address: '8 Example Estate, Kochi' },
];

const MEDICINES_DATA = [
  // Dermatology (cat: Dermatology)
  { name: 'Betadine 5% Ointment', generic: 'Povidone Iodine', brand: 'Win-Medicare', cat: 'Dermatology', form: 'Cream', strength: '5% w/w', unit: 'Tube', min: 20, rx: 0, cost: 72, sell: 118 },
  { name: 'Candid-B Cream', generic: 'Clotrimazole + Beclometasone', brand: 'Glenmark', cat: 'Dermatology', form: 'Cream', strength: '15g', unit: 'Tube', min: 25, rx: 1, cost: 88, sell: 142 },
  { name: 'T-Bact 2% Ointment', generic: 'Mupirocin', brand: 'GSK', cat: 'Dermatology', form: 'Cream', strength: '5g', unit: 'Tube', min: 15, rx: 1, cost: 92, sell: 145 },
  { name: 'Soframycin Skin Cream', generic: 'Framycetin', brand: 'Sanofi', cat: 'Dermatology', form: 'Cream', strength: '30g', unit: 'Tube', min: 20, rx: 0, cost: 42, sell: 68 },

  // Cold
  { name: 'Otrivin Oxy Nasal Spray', generic: 'Oxymetazoline', brand: 'Haleon', cat: 'Cold', form: 'Drops', strength: '10ml', unit: 'Bottle', min: 20, rx: 0, cost: 65, sell: 105 },
  { name: 'Sinarest New Tablet', generic: 'Paracetamol + Phenylephrine + CPM', brand: 'Centaur', cat: 'Cold', form: 'Tablet', strength: '10s', unit: 'Strip', min: 30, rx: 0, cost: 44, sell: 72 },
  { name: 'Cheston Cold Tablet', generic: 'Cetirizine + Phenylephrine + PCM', brand: 'Cipla', cat: 'Cold', form: 'Tablet', strength: '10s', unit: 'Strip', min: 25, rx: 0, cost: 35, sell: 58 },
  { name: 'Vicks Action 500 Extra', generic: 'Paracetamol + Phenylephrine + Caffeine', brand: 'P&G Health', cat: 'Cold', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 25, rx: 0, cost: 32, sell: 54 },

  // Analgesics & Antipyretics
  { name: 'Dolo 650', generic: 'Paracetamol', brand: 'Micro Labs', cat: 'Analgesics & Antipyretics', form: 'Tablet', strength: '650mg', unit: 'Strip', min: 40, rx: 0, cost: 19, sell: 34 },
  { name: 'Crocin Advance', generic: 'Paracetamol', brand: 'Haleon', cat: 'Analgesics & Antipyretics', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 35, rx: 0, cost: 16, sell: 28 },
  { name: 'Combiflam', generic: 'Ibuprofen + Paracetamol', brand: 'Sanofi', cat: 'Analgesics & Antipyretics', form: 'Tablet', strength: '400mg/325mg', unit: 'Strip', min: 30, rx: 0, cost: 28, sell: 46 },
  { name: 'Zerodol-SP', generic: 'Aceclofenac + Paracetamol + Serratiopeptidase', brand: 'Ipca', cat: 'Analgesics & Antipyretics', form: 'Tablet', strength: '100mg', unit: 'Strip', min: 25, rx: 1, cost: 78, sell: 124 },
  { name: 'Voveran SR 100', generic: 'Diclofenac Sodium', brand: 'Novartis', cat: 'Analgesics & Antipyretics', form: 'Tablet', strength: '100mg', unit: 'Strip', min: 20, rx: 1, cost: 62, sell: 98 },

  // Antibiotics
  { name: 'Augmentin 625 Duo', generic: 'Amoxicillin + Clavulanic Acid', brand: 'GSK', cat: 'Antibiotics', form: 'Tablet', strength: '625mg', unit: 'Strip', min: 30, rx: 1, cost: 145, sell: 210 },
  { name: 'Azithral 500', generic: 'Azithromycin', brand: 'Alembic', cat: 'Antibiotics', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 30, rx: 1, cost: 74, sell: 122 },
  { name: 'Taxim-O 200', generic: 'Cefixime', brand: 'Alkem', cat: 'Antibiotics', form: 'Tablet', strength: '200mg', unit: 'Strip', min: 25, rx: 1, cost: 70, sell: 112 },
  { name: 'Ciplox 500', generic: 'Ciprofloxacin', brand: 'Cipla', cat: 'Antibiotics', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 25, rx: 1, cost: 34, sell: 55 },
  { name: 'Moxikind-CV 625', generic: 'Amoxicillin + Clavulanate', brand: 'Mankind', cat: 'Antibiotics', form: 'Tablet', strength: '625mg', unit: 'Strip', min: 25, rx: 1, cost: 118, sell: 185 },

  // Cardiovascular
  { name: 'Telma 40', generic: 'Telmisartan', brand: 'Glenmark', cat: 'Cardiovascular', form: 'Tablet', strength: '40mg', unit: 'Strip', min: 35, rx: 1, cost: 86, sell: 135 },
  { name: 'Atorva 10', generic: 'Atorvastatin', brand: 'Zydus', cat: 'Cardiovascular', form: 'Tablet', strength: '10mg', unit: 'Strip', min: 30, rx: 1, cost: 52, sell: 84 },
  { name: 'Amlokind-AT', generic: 'Amlodipine + Atenolol', brand: 'Mankind', cat: 'Cardiovascular', form: 'Tablet', strength: '5mg/50mg', unit: 'Strip', min: 25, rx: 1, cost: 32, sell: 52 },
  { name: 'Ecosprin 75', generic: 'Aspirin', brand: 'USV', cat: 'Cardiovascular', form: 'Tablet', strength: '75mg', unit: 'Strip', min: 40, rx: 1, cost: 4, sell: 7 },

  // Antidiabetics
  { name: 'Glycomet 500 SR', generic: 'Metformin Hydrochloride', brand: 'USV', cat: 'Antidiabetics', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 40, rx: 1, cost: 28, sell: 48 },
  { name: 'Glycomet-GP 1', generic: 'Glimepiride + Metformin', brand: 'USV', cat: 'Antidiabetics', form: 'Tablet', strength: '1mg/500mg', unit: 'Strip', min: 25, rx: 1, cost: 72, sell: 115 },
  { name: 'Janumet 50/500', generic: 'Sitagliptin + Metformin', brand: 'MSD', cat: 'Antidiabetics', form: 'Tablet', strength: '50mg/500mg', unit: 'Strip', min: 15, rx: 1, cost: 245, sell: 340 },
  { name: 'Galvus Met 50/500', generic: 'Vildagliptin + Metformin', brand: 'Novartis', cat: 'Antidiabetics', form: 'Tablet', strength: '50mg/500mg', unit: 'Strip', min: 20, rx: 1, cost: 210, sell: 295 },

  // Gastrointestinal
  { name: 'Pan-D', generic: 'Pantoprazole + Domperidone', brand: 'Alkem', cat: 'Gastrointestinal', form: 'Capsule', strength: '40mg/30mg', unit: 'Strip', min: 35, rx: 0, cost: 112, sell: 185 },
  { name: 'Omez 20', generic: 'Omeprazole', brand: 'Dr. Reddy\'s', cat: 'Gastrointestinal', form: 'Capsule', strength: '20mg', unit: 'Strip', min: 30, rx: 0, cost: 36, sell: 60 },
  { name: 'Digene Gel Mint', generic: 'Magnesium Hydroxide + Simethicone', brand: 'Abbott', cat: 'Gastrointestinal', form: 'Syrup', strength: '200ml', unit: 'Bottle', min: 15, rx: 0, cost: 98, sell: 152 },
  { name: 'Ondem-MD 4', generic: 'Ondansetron', brand: 'Alkem', cat: 'Gastrointestinal', form: 'Tablet', strength: '4mg', unit: 'Strip', min: 25, rx: 1, cost: 32, sell: 52 },

  // Respiratory
  { name: 'Asthalin Inhaler', generic: 'Salbutamol', brand: 'Cipla', cat: 'Respiratory', form: 'Inhaler', strength: '100mcg', unit: 'Canister', min: 20, rx: 1, cost: 105, sell: 158 },
  { name: 'Montair LC', generic: 'Montelukast + Levocetirizine', brand: 'Cipla', cat: 'Respiratory', form: 'Tablet', strength: '10mg/5mg', unit: 'Strip', min: 30, rx: 1, cost: 135, sell: 212 },
  { name: 'Allegra 120', generic: 'Fexofenadine', brand: 'Sanofi', cat: 'Respiratory', form: 'Tablet', strength: '120mg', unit: 'Strip', min: 25, rx: 0, cost: 142, sell: 218 },
  { name: 'Ascoril LS Syrup', generic: 'Levosalbutamol + Ambroxol + Guaifenesin', brand: 'Glenmark', cat: 'Respiratory', form: 'Syrup', strength: '100ml', unit: 'Bottle', min: 20, rx: 1, cost: 78, sell: 122 },

  // Vitamins & Supplements
  { name: 'Shelcal 500', generic: 'Calcium + Vitamin D3', brand: 'Torrent', cat: 'Vitamins & Supplements', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 30, rx: 0, cost: 72, sell: 118 },
  { name: 'Neurobion Forte', generic: 'Vitamin B-Complex + B12', brand: 'P&G Health', cat: 'Vitamins & Supplements', form: 'Tablet', strength: '30s', unit: 'Strip', min: 35, rx: 0, cost: 26, sell: 42 },
  { name: 'Limcee 500', generic: 'Ascorbic Acid (Vitamin C)', brand: 'Abbott', cat: 'Vitamins & Supplements', form: 'Tablet', strength: '500mg', unit: 'Strip', min: 30, rx: 0, cost: 16, sell: 26 },
  { name: 'Becosules Capsule', generic: 'B-Complex + Vitamin C', brand: 'Pfizer', cat: 'Vitamins & Supplements', form: 'Capsule', strength: '20s', unit: 'Strip', min: 30, rx: 0, cost: 34, sell: 55 },

  // Ophthalmic & ENT
  { name: 'Refresh Tears Eye Drops', generic: 'Carboxymethylcellulose', brand: 'AbbVie', cat: 'Ophthalmic & ENT', form: 'Drops', strength: '10ml', unit: 'Bottle', min: 20, rx: 0, cost: 92, sell: 145 },
  { name: 'Ciplox Eye/Ear Drops', generic: 'Ciprofloxacin', brand: 'Cipla', cat: 'Ophthalmic & ENT', form: 'Drops', strength: '0.3% 10ml', unit: 'Bottle', min: 15, rx: 1, cost: 15, sell: 25 },
];

const FICTIONAL_CUSTOMER_NAMES = [
  'Walk-in Customer',
  'Aarav Kulkarni', 'Neha Deshmukh', 'Rohan Verma', 'Sneha Iyer', 'Vikram Mehta',
  'Priya Nair', 'Aditya Chatterjee', 'Kavya Reddy', 'Manish Joshi', 'Ritika Sharma',
  'Suresh Pillai', 'Divya Agarwal', 'Karan Malhotra', 'Anjali Kulkarni', 'Varun Kapoor',
  'Shruti Sengupta', 'Rajiv Bansal', 'Nandini Rao', 'Abhishek Tiwari', 'Meera Krishnan',
  'Gaurav Saxena', 'Tanvi Gokhale', 'Prateek Mishra', 'Swati Deshpande', 'Nitin Choudhary',
  'Ishita Roy', 'Rahul Bhatia', 'Simran Kaur', 'Vivek Trivedi',
];

async function exportPreSeedBackup(backupFilePath) {
  const [users] = await pool.query(
    'SELECT id, name, email, role, status, phone, is_active, last_login, created_at, updated_at FROM users ORDER BY id ASC'
  );
  const [categories] = await pool.query('SELECT * FROM categories ORDER BY id ASC');
  const [activityLogs] = await pool.query('SELECT * FROM activity_logs ORDER BY id ASC');

  const backup = {
    exportedAt: new Date().toISOString(),
    database: 'medistock_db',
    note: 'Pre-seed backup excluding password_hash',
    counts: {
      users: users.length,
      categories: categories.length,
      activity_logs: activityLogs.length,
    },
    users,
    categories,
    activity_logs: activityLogs,
  };

  fs.mkdirSync(path.dirname(backupFilePath), { recursive: true });
  fs.writeFileSync(backupFilePath, JSON.stringify(backup, null, 2), 'utf8');
  return backup.counts;
}

async function seedSampleData() {
  // 1. Guard against duplicate execution
  const [[medCount]] = await pool.query('SELECT COUNT(*) AS cnt FROM medicines');
  const [[poCount]] = await pool.query('SELECT COUNT(*) AS cnt FROM purchases');
  const [[saleCount]] = await pool.query('SELECT COUNT(*) AS cnt FROM sales');
  if (medCount.cnt > 0 || poCount.cnt > 0 || saleCount.cnt > 0) {
    console.log(
      `[Seed] Aborting: existing inventory/transaction records detected (medicines=${medCount.cnt}, purchases=${poCount.cnt}, sales=${saleCount.cnt}). No duplicate records inserted.`
    );
    return { skipped: true };
  }

  // Locate existing active admin user (without modifying any users)
  const [[adminUser]] = await pool.query(
    "SELECT id, name, email FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id ASC LIMIT 1"
  );
  if (!adminUser) {
    throw new Error('No active administrator account found in users table. Complete Initial Admin Setup first.');
  }

  // 2. Export backup of existing records (excluding password_hash)
  const backupPath = path.join(
    'C:',
    'Users',
    'amogh',
    '.gemini',
    'antigravity',
    'brain',
    'd5102ef3-1063-40a6-b7de-cea436577720',
    'scratch',
    'tidb_pre_seed_backup.json'
  );
  const backupCounts = await exportPreSeedBackup(backupPath);
  console.log('[Backup] Saved pre-seed backup (no password hashes):', backupCounts);

  // 3. Insert categories, suppliers, medicines, customers
  const categoryMap = new Map();
  const supplierIds = [];
  const medicineIds = [];
  const customerIds = [];

  await withTransaction(async (conn) => {
    for (const cat of CATEGORIES_TO_ENSURE) {
      await conn.query('INSERT IGNORE INTO categories (name, description) VALUES (?, ?)', [
        cat.name,
        cat.description,
      ]);
      const [[row]] = await conn.query('SELECT id FROM categories WHERE name = ? LIMIT 1', [cat.name]);
      categoryMap.set(cat.name, row.id);
    }

    for (const sup of FICTIONAL_SUPPLIERS) {
      const [res] = await conn.query(
        'INSERT INTO suppliers (name, contact_person, phone, email, address, is_active) VALUES (?, ?, ?, ?, ?, 1)',
        [sup.name, sup.contact, sup.phone, sup.email, sup.address]
      );
      supplierIds.push(res.insertId);
    }

    for (const med of MEDICINES_DATA) {
      const catId = categoryMap.get(med.cat);
      const [res] = await conn.query(
        `INSERT INTO medicines
          (name, generic_name, brand, category_id, description, dosage_form, strength, unit, min_stock_level, requires_prescription, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          med.name,
          med.generic,
          med.brand,
          catId,
          `${med.generic} (${med.strength}) by ${med.brand}.`,
          med.form,
          med.strength,
          med.unit,
          med.min,
          med.rx,
        ]
      );
      medicineIds.push({ id: res.insertId, ...med });
    }

    for (let i = 0; i < FICTIONAL_CUSTOMER_NAMES.length; i += 1) {
      const cname = FICTIONAL_CUSTOMER_NAMES[i];
      const phone = i === 0 ? '+91-90000-00000' : `+91-90000-${String(20000 + i)}`;
      const email =
        i === 0 ? null : `${cname.toLowerCase().replace(/[^a-z]+/g, '.')}@example.test`;
      const address = i === 0 ? 'Counter Sale' : `${10 + i} Sample Residency, Sector ${(i % 9) + 1}`;
      const [res] = await conn.query(
        'INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)',
        [cname, phone, email, address]
      );
      customerIds.push(res.insertId);
    }
  });

  // Track batch receipt timestamps in memory to guarantee every sale is strictly AFTER receiptDate
  const batchReceiptByMed = new Map(); // medId -> array of { batchId, expiryDelta, receiptDate, qty }

  // 4A. Create 20 Opening-Stock (INITIAL) batches at -75 days (chronologically BEFORE all sales)
  // 8 batches in expiry tiers (2 expired, 2 critical 1-7d, 2 warning 8-15d, 2 notice 16-30d) + 12 healthy opening batches = 20
  const openingPlan = [
    // 2 expired batches (never sold)
    { medIdx: 2, expiryDelta: -25, qty: 12, note: 'Expired stock awaiting write-off' },
    { medIdx: 14, expiryDelta: -12, qty: 15, note: 'Expired antibiotic batch' },
    // 2 critical (1..7 days)
    { medIdx: 18, expiryDelta: 4, qty: 18, note: 'Critical expiry <=7 days' },
    { medIdx: 4, expiryDelta: 6, qty: 14, note: 'Critical expiry <=7 days' },
    // 2 warning (8..15 days)
    { medIdx: 13, expiryDelta: 11, qty: 28, note: 'Near expiry <=15 days' },
    { medIdx: 8, expiryDelta: 13, qty: 40, note: 'Near expiry <=15 days' },
    // 2 notice (16..30 days)
    { medIdx: 22, expiryDelta: 22, qty: 24, note: 'Upcoming expiry <=30 days' },
    { medIdx: 10, expiryDelta: 26, qty: 30, note: 'Upcoming expiry <=30 days' },
    // 12 healthy opening batches (for multi-batch FEFO and low-stock demos)
    { medIdx: 30, expiryDelta: 210, qty: 12, note: 'Low-stock inhaler opening batch' },
    { medIdx: 38, expiryDelta: 240, qty: 10, note: 'Low-stock ophthalmic opening batch' },
    { medIdx: 0, expiryDelta: 120, qty: 30, note: 'Opening FEFO batch' },
    { medIdx: 5, expiryDelta: 135, qty: 35, note: 'Opening FEFO batch' },
    { medIdx: 9, expiryDelta: 145, qty: 40, note: 'Opening FEFO batch' },
    { medIdx: 11, expiryDelta: 150, qty: 30, note: 'Opening FEFO batch' },
    { medIdx: 15, expiryDelta: 165, qty: 32, note: 'Opening FEFO batch' },
    { medIdx: 19, expiryDelta: 170, qty: 35, note: 'Opening FEFO batch' },
    { medIdx: 26, expiryDelta: 190, qty: 40, note: 'Opening FEFO batch' },
    { medIdx: 27, expiryDelta: 205, qty: 36, note: 'Opening FEFO batch' },
    { medIdx: 34, expiryDelta: 220, qty: 38, note: 'Opening FEFO batch' },
    { medIdx: 35, expiryDelta: 250, qty: 42, note: 'Opening FEFO batch' },
  ];

  const openingReceiptDate = daysOffsetDate(-75, 9, 30);

  await withTransaction(async (conn) => {
    for (let idx = 0; idx < openingPlan.length; idx += 1) {
      const item = openingPlan[idx];
      const med = medicineIds[item.medIdx];
      const supId = supplierIds[idx % supplierIds.length];
      const mfgDate = toSqlDate(daysOffsetDate(item.expiryDelta - 365));
      const expDate = toSqlDate(daysOffsetDate(item.expiryDelta));
      const batchNo = `OPN-${String(med.id).padStart(2, '0')}-${String(idx + 1).padStart(2, '0')}`;

      const [bRes] = await conn.query(
        `INSERT INTO batches
          (medicine_id, supplier_id, batch_number, manufacturing_date, expiry_date, purchase_price, selling_price, initial_quantity, available_quantity, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          med.id,
          supId,
          batchNo,
          mfgDate,
          expDate,
          med.cost,
          med.sell,
          item.qty,
          item.qty,
          item.note,
          toSqlDateTime(openingReceiptDate),
        ]
      );

      await stockMovementModel.record(
        {
          medicineId: med.id,
          batchId: bRes.insertId,
          userId: adminUser.id,
          movementType: 'INITIAL',
          quantityChange: item.qty,
          previousQuantity: 0,
          newQuantity: item.qty,
          referenceType: 'batch',
          referenceId: bRes.insertId,
          reason: `Opening inventory (${batchNo})`,
        },
        conn
      );

      await conn.query('UPDATE stock_movements SET created_at = ? WHERE batch_id = ? AND movement_type = ?', [
        toSqlDateTime(openingReceiptDate),
        bRes.insertId,
        'INITIAL',
      ]);

      if (!batchReceiptByMed.has(med.id)) batchReceiptByMed.set(med.id, []);
      batchReceiptByMed.get(med.id).push({
        batchId: bRes.insertId,
        expiryDelta: item.expiryDelta,
        receiptDate: openingReceiptDate,
      });
    }
  });

  // 4B. Create 15 chronological Purchase Orders (from -60 days to -20 days) -> 40 purchase_items -> 40 healthy batches (total 60 batches)
  // Intentionally leave medIdx 2, 4, 14, 18, 22, 30, 38 without new PO replenishment so they show low/expired stock!
  const lowStockMedIndices = new Set([2, 4, 14, 18, 22, 30, 38]);
  const purchaseIds = [];
  const poItemAssignments = [];
  let poCursor = 0;

  // Assign every non-low-stock medicine at least 1 healthy batch (33 meds) + 7 extra replenishment batches = 40 purchase lines
  const healthyMedIndices = [];
  for (let i = 0; i < medicineIds.length; i += 1) {
    if (!lowStockMedIndices.has(i)) healthyMedIndices.push(i);
  }
  // Add 7 multi-batch healthy entries on popular meds (0..6 from healthyMedIndices)
  const allPurchaseMedIndices = [...healthyMedIndices, ...healthyMedIndices.slice(0, 7)];
  // Make sure total is 40
  while (allPurchaseMedIndices.length < 40) {
    allPurchaseMedIndices.push(healthyMedIndices[allPurchaseMedIndices.length % healthyMedIndices.length]);
  }

  // Group 40 items across 15 POs (10 POs of 3 items + 5 POs of 2 items = 40 items!)
  for (let poIdx = 0; poIdx < 15; poIdx += 1) {
    const lineCount = poIdx < 10 ? 3 : 2;
    const lines = allPurchaseMedIndices.slice(poCursor, poCursor + lineCount);
    poCursor += lineCount;
    poItemAssignments.push(lines);
  }

  for (let poIdx = 0; poIdx < 15; poIdx += 1) {
    const poDayDelta = -60 + Math.floor((poIdx * 40) / 14); // spans -60 to -20 days chronologically
    const poDate = daysOffsetDate(poDayDelta, 11, 15 + poIdx);
    const poDateStr = toSqlDateTime(poDate);
    const supId = supplierIds[poIdx % supplierIds.length];
    const poNum = `PO-${toSqlDate(poDate).replace(/-/g, '')}-${String(poIdx + 1).padStart(4, '0')}`;
    const medIndices = poItemAssignments[poIdx];

    await withTransaction(async (conn) => {
      let subtotal = 0;
      const prepared = [];

      for (let li = 0; li < medIndices.length; li += 1) {
        const med = medicineIds[medIndices[li]];
        const qty = 60 + ((poIdx * 7 + li * 11) % 65);
        const unitCost = Number((med.cost * (li === 0 ? 1 : 1.02)).toFixed(2));
        const sellingPrice = med.sell;
        const lineCost = Number((qty * unitCost).toFixed(2));
        subtotal += lineCost;

        // Second batch for same medicine gets longer expiry for clear FEFO ordering
        const existingCount = (batchReceiptByMed.get(med.id) || []).length;
        const expDelta = 180 + existingCount * 150 + ((poIdx * 17 + li * 23) % 120);
        const mfgDate = toSqlDate(daysOffsetDate(poDayDelta - 35));
        const expDate = toSqlDate(daysOffsetDate(expDelta));
        const batchNo = `PCH-${String(med.id).padStart(2, '0')}-${String(poIdx + 1).padStart(2, '0')}${li + 1}`;

        prepared.push({
          med,
          qty,
          unitCost,
          sellingPrice,
          lineCost,
          mfgDate,
          expDate,
          expDelta,
          batchNo,
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      const taxAmount = Number((subtotal * 0.05).toFixed(2));
      const discountAmount = poIdx % 4 === 0 ? 150.0 : 0.0;
      const totalAmount = Number((subtotal + taxAmount - discountAmount).toFixed(2));

      const [poRes] = await conn.query(
        `INSERT INTO purchases
          (purchase_number, supplier_id, user_id, purchase_date, subtotal, tax_amount, discount_amount, total_amount, status, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RECEIVED', ?, ?)`,
        [
          poNum,
          supId,
          adminUser.id,
          poDateStr,
          subtotal,
          taxAmount,
          discountAmount,
          totalAmount,
          'Scheduled supplier stock replenishment',
          poDateStr,
        ]
      );
      const purchaseId = poRes.insertId;
      purchaseIds.push(purchaseId);

      for (const pItem of prepared) {
        const [bRes] = await conn.query(
          `INSERT INTO batches
            (medicine_id, supplier_id, batch_number, manufacturing_date, expiry_date, purchase_price, selling_price, initial_quantity, available_quantity, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            pItem.med.id,
            supId,
            pItem.batchNo,
            pItem.mfgDate,
            pItem.expDate,
            pItem.unitCost,
            pItem.sellingPrice,
            pItem.qty,
            pItem.qty,
            `Received via ${poNum}`,
            poDateStr,
          ]
        );

        await conn.query(
          `INSERT INTO purchase_items (purchase_id, medicine_id, batch_id, quantity, unit_cost, total_cost)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [purchaseId, pItem.med.id, bRes.insertId, pItem.qty, pItem.unitCost, pItem.lineCost]
        );

        const moveId = await stockMovementModel.record(
          {
            medicineId: pItem.med.id,
            batchId: bRes.insertId,
            userId: adminUser.id,
            movementType: 'PURCHASE',
            quantityChange: pItem.qty,
            previousQuantity: 0,
            newQuantity: pItem.qty,
            referenceType: 'purchase',
            referenceId: purchaseId,
            reason: `Purchase ${poNum}`,
          },
          conn
        );

        await conn.query('UPDATE stock_movements SET created_at = ? WHERE id = ?', [poDateStr, moveId]);

        if (!batchReceiptByMed.has(pItem.med.id)) batchReceiptByMed.set(pItem.med.id, []);
        batchReceiptByMed.get(pItem.med.id).push({
          batchId: bRes.insertId,
          expiryDelta: pItem.expDelta,
          receiptDate: poDate,
        });
      }

      if (poIdx >= 13) {
        await notificationModel.createUnique(
          {
            type: 'PURCHASE',
            title: `Purchase Recorded: ${poNum}`,
            message: `Received ${prepared.length} medicine batch(es) totaling INR ${totalAmount.toFixed(2)}.`,
          },
          conn
        );
      }
    });
  }

  // 5. Generate 50 chronological Sales (-18 days up to today) using fefoService.allocateAndDeductInTransaction
  // Every saleDate is >= -18 days, strictly AFTER all batch receiptDates (<= -20 days).
  const paymentMethods = ['CASH', 'UPI', 'CARD', 'INSURANCE'];
  const saleSellableTargets = medicineIds.filter((_, idx) => !lowStockMedIndices.has(idx));
  const saleIds = [];
  let totalSaleItemsInserted = 0;

  for (let sIdx = 0; sIdx < 50; sIdx += 1) {
    // Spread 45 sales across -18..-1 days and 5 sales today (day 0)
    const dayDelta = sIdx >= 45 ? 0 : -18 + Math.floor((sIdx * 18) / 45);
    const saleDate = daysOffsetDate(dayDelta, 10 + (sIdx % 9), (sIdx * 7) % 60);
    const saleDateStr = toSqlDateTime(saleDate);
    const customerId = sIdx % 5 === 0 ? customerIds[0] : customerIds[1 + (sIdx % (customerIds.length - 1))];
    const paymentMethod = paymentMethods[sIdx % paymentMethods.length];
    const discPct = sIdx % 4 === 0 ? 5 : 0;
    const taxPct = 5;
    const invNum = `INV-${toSqlDate(saleDate).replace(/-/g, '')}-${String(sIdx + 1).padStart(4, '0')}`;

    await withTransaction(async (conn) => {
      // Pick 1 or 2 medicines (30 sales with 2 items + 20 sales with 1 item = ~80+ items; some split across FEFO batches)
      const desiredLineCount = sIdx < 30 ? 2 : 1;
      const chosenItems = [];

      for (let k = 0; k < desiredLineCount; k += 1) {
        const med = saleSellableTargets[(sIdx * 3 + k * 7) % saleSellableTargets.length];
        if (chosenItems.some((c) => c.medicine_id === med.id)) continue;

        // Verify live non-expired sellable quantity and confirm all eligible batches were received <= saleDate
        const [[availRow]] = await conn.query(
          `SELECT COALESCE(SUM(available_quantity), 0) AS sellable_qty
           FROM batches
           WHERE medicine_id = ? AND available_quantity > 0 AND expiry_date > CURDATE() AND created_at <= ?`,
          [med.id, saleDateStr]
        );
        const avail = Number(availRow.sellable_qty || 0);
        if (avail <= 5) continue;

        // Keep qty small enough to maintain healthy inventory across 50 sales, and trigger multi-batch FEFO on selected items
        const wantQty = Math.min(avail - 2, 4 + ((sIdx + k) % 9));
        if (wantQty >= 1) {
          chosenItems.push({ medicine_id: med.id, quantity: wantQty });
        }
      }

      if (chosenItems.length === 0) {
        throw new Error(`No eligible sellable stock found for sale #${sIdx + 1}`);
      }

      const [saleRes] = await conn.query(
        `INSERT INTO sales
          (invoice_number, customer_id, user_id, sale_date, subtotal, discount_percent, discount_amount, tax_percent, tax_amount, total_amount, payment_method, notes, created_at)
         VALUES (?, ?, ?, ?, 0, ?, 0, ?, 0, 0, ?, ?, ?)`,
        [
          invNum,
          customerId,
          adminUser.id,
          saleDateStr,
          discPct,
          taxPct,
          paymentMethod,
          sIdx % 3 === 0 ? 'Counter pharmacy billing' : 'Prescription dispensed via FEFO',
          saleDateStr,
        ]
      );
      const saleId = saleRes.insertId;
      saleIds.push(saleId);

      // Authoritative FEFO allocation & deduction via existing fefoService
      const allocatedLines = await fefoService.allocateAndDeductInTransaction(
        conn,
        chosenItems,
        saleId,
        invNum,
        adminUser.id
      );

      totalSaleItemsInserted += allocatedLines.length;

      // Align stock_movements timestamps for this sale with chronological saleDateStr
      await conn.query(
        "UPDATE stock_movements SET created_at = ? WHERE reference_type = 'sale' AND reference_id = ?",
        [saleDateStr, saleId]
      );

      const subtotal = Number(
        allocatedLines.reduce((sum, l) => sum + Number(l.total_price), 0).toFixed(2)
      );
      const discountAmount = Number(((subtotal * discPct) / 100).toFixed(2));
      const taxableBase = Math.max(0, subtotal - discountAmount);
      const taxAmount = Number(((taxableBase * taxPct) / 100).toFixed(2));
      const totalAmount = Number((taxableBase + taxAmount).toFixed(2));

      await conn.query(
        `UPDATE sales
         SET subtotal = ?, discount_amount = ?, tax_amount = ?, total_amount = ?
         WHERE id = ?`,
        [subtotal, discountAmount, taxAmount, totalAmount, saleId]
      );
    });
  }

  // 6. Run expiry & low-stock monitor to generate deduplicated alerts (EXPIRY_30, EXPIRY_15, EXPIRY_7, EXPIRED, LOW_STOCK)
  const expirySummary = await expiryService.runExpiryCheck();

  // 7. Insert 20 activity_logs entries attributed to existing adminUser (preserving existing 13 logs)
  const actionsToLog = [
    ['CREATE_CATEGORY', 'category', categoryMap.get('Antibiotics'), 'Added therapeutic categories'],
    ['CREATE_SUPPLIER', 'supplier', supplierIds[0], 'Onboarded wholesale supplier'],
    ['CREATE_SUPPLIER', 'supplier', supplierIds[1], 'Onboarded wholesale supplier'],
    ['CREATE_MEDICINE', 'medicine', medicineIds[0].id, `Cataloged ${medicineIds[0].name}`],
    ['CREATE_MEDICINE', 'medicine', medicineIds[8].id, `Cataloged ${medicineIds[8].name}`],
    ['CREATE_MEDICINE', 'medicine', medicineIds[13].id, `Cataloged ${medicineIds[13].name}`],
    ['CREATE_MEDICINE', 'medicine', medicineIds[18].id, `Cataloged ${medicineIds[18].name}`],
    ['CREATE_MEDICINE', 'medicine', medicineIds[22].id, `Cataloged ${medicineIds[22].name}`],
    ['CREATE_PURCHASE', 'purchase', purchaseIds[0], 'Recorded initial supplier purchase order'],
    ['CREATE_PURCHASE', 'purchase', purchaseIds[4], 'Recorded antibiotic & analgesic replenishment'],
    ['CREATE_PURCHASE', 'purchase', purchaseIds[9], 'Recorded cardiovascular stock receipt'],
    ['CREATE_PURCHASE', 'purchase', purchaseIds[14], 'Recorded vitamin & supplement stock receipt'],
    ['CREATE_CUSTOMER', 'customer', customerIds[1], 'Registered patient billing profile'],
    ['CREATE_CUSTOMER', 'customer', customerIds[2], 'Registered patient billing profile'],
    ['CREATE_SALE', 'sale', saleIds[0], 'Completed FEFO POS invoice'],
    ['CREATE_SALE', 'sale', saleIds[14], 'Completed FEFO POS invoice'],
    ['CREATE_SALE', 'sale', saleIds[29], 'Completed FEFO POS invoice'],
    ['CREATE_SALE', 'sale', saleIds[44], 'Completed FEFO POS invoice'],
    ['CREATE_SALE', 'sale', saleIds[49], 'Completed today FEFO POS invoice'],
    ['MANUAL_EXPIRY_CHECK', 'system', null, 'Completed expiry & low-stock alert scan'],
  ];

  for (const [action, entityType, entityId, details] of actionsToLog) {
    await activityLogModel.log({
      userId: adminUser.id,
      action,
      entityType,
      entityId,
      details,
      ipAddress: '127.0.0.1',
    });
  }

  return {
    skipped: false,
    backupPath,
    totalSaleItemsInserted,
    expirySummary,
  };
}

seedSampleData()
  .then(async (res) => {
    console.log('[Seed] Done:', JSON.stringify(res));
    await pool.end();
  })
  .catch(async (err) => {
    console.error('[Seed] Failed:', err);
    try {
      await pool.end();
    } catch {}
    process.exit(1);
  });
