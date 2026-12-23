-- MediStock Optional Sample Data (Categories, Suppliers, Medicines, Batches, Sample Transactions)
-- Run ONLY after importing database/schema.sql in non-production or demo environments.
-- Note: Zero default users or passwords are inserted here; register the Administrator via Initial Admin Setup.

USE medistock_db;

INSERT IGNORE INTO categories (id, name, description) VALUES
  (1, 'Analgesics & Antipyretics', 'Pain relief and fever management medications'),
  (2, 'Antibiotics', 'Bacterial infection treatment formulations'),
  (3, 'Cardiovascular', 'Hypertension, cholesterol, and cardiac care'),
  (4, 'Antidiabetics', 'Blood glucose regulation therapies'),
  (5, 'Gastrointestinal', 'Antacids, PPIs, and digestive care'),
  (6, 'Respiratory', 'Bronchodilators, antihistamines, and cough syrups'),
  (7, 'Vitamins & Supplements', 'Nutritional and mineral supplements');

INSERT IGNORE INTO suppliers (id, name, contact_person, phone, email, address) VALUES
  (1, 'Apex Pharma Distributors', 'Rajesh Kulkarni', '+91-9820011223', 'orders@apexpharma.example', 'Plot 14, MIDC Industrial Estate, Mumbai'),
  (2, 'MedLife Wholesale Supply', 'Sneha Iyer', '+91-9845099887', 'supply@medlifewholesale.example', '42 Pharma Park, Bengaluru'),
  (3, 'CarePlus Healthcare Agencies', 'Vikram Mehta', '+91-9811044556', 'dispatch@careplus.example', '18 Ring Road, New Delhi');

INSERT IGNORE INTO medicines (id, name, generic_name, brand, category_id, description, dosage_form, strength, unit, min_stock_level, requires_prescription) VALUES
  (1, 'Dolo 650', 'Paracetamol', 'Micro Labs', 1, 'Effective antipyretic and mild-to-moderate analgesic.', 'Tablet', '650mg', 'Strip', 40, 0),
  (2, 'Augmentin 625 Duo', 'Amoxicillin + Clavulanic Acid', 'GSK', 2, 'Broad-spectrum penicillin antibiotic combination.', 'Tablet', '625mg', 'Strip', 30, 1),
  (3, 'Azithral 500', 'Azithromycin', 'Alembic', 2, 'Macrolide antibiotic for respiratory and soft tissue infections.', 'Tablet', '500mg', 'Strip', 25, 1),
  (4, 'Telma 40', 'Telmisartan', 'Glenmark', 3, 'Angiotensin II receptor blocker for hypertension.', 'Tablet', '40mg', 'Strip', 35, 1),
  (5, 'Glycomet 500 SR', 'Metformin Hydrochloride', 'USV', 4, 'Sustained release first-line therapy for Type 2 diabetes.', 'Tablet', '500mg', 'Strip', 40, 1),
  (6, 'Pan-D', 'Pantoprazole + Domperidone', 'Alkem', 5, 'Acid reflux and GERD relief capsule.', 'Capsule', '40mg/30mg', 'Strip', 30, 0),
  (7, 'Asthalin Inhaler', 'Salbutamol', 'Cipla', 6, 'Metered-dose bronchodilator inhaler for acute bronchospasm.', 'Inhaler', '100mcg', 'Canister', 15, 1),
  (8, 'Shelcal 500', 'Calcium + Vitamin D3', 'Torrent', 7, 'Bone health calcium and cholecalciferol supplement.', 'Tablet', '500mg', 'Strip', 25, 0);

INSERT IGNORE INTO batches (id, medicine_id, supplier_id, batch_number, manufacturing_date, expiry_date, purchase_price, selling_price, initial_quantity, available_quantity, notes) VALUES
  (1, 1, 1, 'DL-2025-A1', DATE_SUB(CURDATE(), INTERVAL 300 DAY), DATE_ADD(CURDATE(), INTERVAL 180 DAY), 18.00, 32.00, 120, 95, 'Standard stock'),
  (2, 1, 2, 'DL-2026-B4', DATE_SUB(CURDATE(), INTERVAL 90 DAY), DATE_ADD(CURDATE(), INTERVAL 420 DAY), 18.50, 32.00, 150, 150, 'Fresh replenishment'),
  (3, 2, 1, 'AUG-2025-09', DATE_SUB(CURDATE(), INTERVAL 350 DAY), DATE_ADD(CURDATE(), INTERVAL 12 DAY), 145.00, 205.00, 60, 24, 'Near expiry - 15 day window'),
  (4, 2, 1, 'AUG-2026-14', DATE_SUB(CURDATE(), INTERVAL 60 DAY), DATE_ADD(CURDATE(), INTERVAL 365 DAY), 148.00, 205.00, 80, 80, 'Primary shelf stock'),
  (5, 3, 2, 'AZI-2024-X2', DATE_SUB(CURDATE(), INTERVAL 540 DAY), DATE_SUB(CURDATE(), INTERVAL 10 DAY), 72.00, 118.00, 40, 12, 'Expired batch awaiting write-off'),
  (6, 3, 2, 'AZI-2026-K1', DATE_SUB(CURDATE(), INTERVAL 45 DAY), DATE_ADD(CURDATE(), INTERVAL 260 DAY), 74.00, 118.00, 50, 45, 'Active sellable batch'),
  (7, 4, 3, 'TLM-2025-88', DATE_SUB(CURDATE(), INTERVAL 330 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), 85.00, 128.00, 50, 18, 'Critical expiry within 7 days'),
  (8, 5, 1, 'GLY-2025-44', DATE_SUB(CURDATE(), INTERVAL 280 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), 28.00, 48.00, 100, 22, 'Expiring within 30 days & low stock'),
  (9, 6, 3, 'PND-2026-11', DATE_SUB(CURDATE(), INTERVAL 120 DAY), DATE_ADD(CURDATE(), INTERVAL 300 DAY), 110.00, 175.00, 90, 72, 'Healthy stock'),
  (10, 7, 2, 'AST-2026-03', DATE_SUB(CURDATE(), INTERVAL 100 DAY), DATE_ADD(CURDATE(), INTERVAL 290 DAY), 105.00, 155.00, 20, 8, 'Low stock - reorder needed'),
  (11, 8, 3, 'SHL-2026-07', DATE_SUB(CURDATE(), INTERVAL 75 DAY), DATE_ADD(CURDATE(), INTERVAL 390 DAY), 68.00, 115.00, 75, 64, 'Healthy stock');

INSERT IGNORE INTO customers (id, name, phone, email, address) VALUES
  (1, 'Walk-in Customer', '0000000000', NULL, 'Counter Sale'),
  (2, 'Rohan Verma', '+91-9898981122', 'rohan.verma@example.com', '12 Green Park, Sector 4'),
  (3, 'Meera Deshmukh', '+91-9765432109', 'meera.d@example.com', '84 Lakeview Apartments');

INSERT IGNORE INTO purchases (id, purchase_number, supplier_id, user_id, purchase_date, subtotal, tax_amount, discount_amount, total_amount, status, notes) VALUES
  (1, 'PO-20261201-0001', 1, NULL, DATE_SUB(NOW(), INTERVAL 14 DAY), 14000.00, 700.00, 0.00, 14700.00, 'RECEIVED', 'Monthly replenishment order'),
  (2, 'PO-20261210-0002', 2, NULL, DATE_SUB(NOW(), INTERVAL 5 DAY), 8575.00, 428.75, 100.00, 8903.75, 'RECEIVED', 'Antibiotics and inhaler stock');

INSERT IGNORE INTO purchase_items (id, purchase_id, medicine_id, batch_id, quantity, unit_cost, total_cost) VALUES
  (1, 1, 1, 2, 150, 18.50, 2775.00),
  (2, 1, 2, 4, 80, 148.00, 11840.00),
  (3, 2, 3, 6, 50, 74.00, 3700.00),
  (4, 2, 7, 10, 20, 105.00, 2100.00);

INSERT IGNORE INTO sales (id, invoice_number, customer_id, user_id, sale_date, subtotal, discount_percent, discount_amount, tax_percent, tax_amount, total_amount, payment_method, notes) VALUES
  (1, 'INV-20261215-0001', 2, NULL, DATE_SUB(NOW(), INTERVAL 3 DAY), 1430.00, 5.00, 71.50, 5.00, 67.93, 1426.43, 'UPI', 'Prescription verified'),
  (2, 'INV-20261217-0002', 3, NULL, DATE_SUB(NOW(), INTERVAL 1 DAY), 1595.00, 0.00, 0.00, 5.00, 79.75, 1674.75, 'CARD', NULL),
  (3, 'INV-20261219-0003', 1, NULL, NOW(), 834.00, 0.00, 0.00, 5.00, 41.70, 875.70, 'CASH', 'Counter billing');

INSERT IGNORE INTO sale_items (id, sale_id, medicine_id, batch_id, quantity, unit_price, cost_price, total_price) VALUES
  (1, 1, 1, 1, 15, 32.00, 18.00, 480.00),
  (2, 1, 6, 9, 5, 175.00, 110.00, 875.00),
  (3, 2, 2, 3, 5, 205.00, 145.00, 1025.00),
  (4, 2, 8, 11, 5, 115.00, 68.00, 575.00),
  (5, 3, 1, 1, 10, 32.00, 18.00, 320.00),
  (6, 3, 3, 6, 4, 118.00, 74.00, 472.00);

INSERT IGNORE INTO stock_movements (id, medicine_id, batch_id, user_id, movement_type, quantity_change, previous_quantity, new_quantity, reference_type, reference_id, reason) VALUES
  (1, 1, 2, NULL, 'PURCHASE', 150, 0, 150, 'purchase', 1, 'Purchase PO-20261201-0001'),
  (2, 2, 4, NULL, 'PURCHASE', 80, 0, 80, 'purchase', 1, 'Purchase PO-20261201-0001'),
  (3, 1, 1, NULL, 'SALE', -15, 120, 105, 'sale', 1, 'Sale INV-20261215-0001'),
  (4, 1, 1, NULL, 'SALE', -10, 105, 95, 'sale', 3, 'Sale INV-20261219-0003'),
  (5, 3, 6, NULL, 'SALE', -4, 49, 45, 'sale', 3, 'Sale INV-20261219-0003');
