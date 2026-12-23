const crypto = require('crypto');

function formatDatePart(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function randomSuffix() {
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function generateInvoiceNumber(sequenceHint = null) {
  const datePart = formatDatePart();
  const seqPart = sequenceHint
    ? String(sequenceHint).padStart(4, '0')
    : String(Math.floor(1000 + Math.random() * 9000));
  return `INV-${datePart}-${seqPart}-${randomSuffix()}`;
}

function generatePurchaseNumber(sequenceHint = null) {
  const datePart = formatDatePart();
  const seqPart = sequenceHint
    ? String(sequenceHint).padStart(4, '0')
    : String(Math.floor(1000 + Math.random() * 9000));
  return `PO-${datePart}-${seqPart}-${randomSuffix()}`;
}

module.exports = {
  generateInvoiceNumber,
  generatePurchaseNumber,
};
