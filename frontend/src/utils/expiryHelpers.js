export function getExpiryBadgeMeta(expiryStatus, daysToExpiry) {
  const days = Number(daysToExpiry);

  if (expiryStatus === 'EXPIRED' || days <= 0) {
    return {
      label: days < 0 ? `Expired (${Math.abs(days)}d ago)` : 'Expired Today',
      shortLabel: 'Expired',
      className: 'bg-red-50 text-red-700 border-red-200',
      dotClass: 'bg-red-600',
    };
  }
  if (expiryStatus === 'CRITICAL_7' || days <= 7) {
    return {
      label: `Critical (${days}d left)`,
      shortLabel: `${days}d left`,
      className: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-600',
    };
  }
  if (expiryStatus === 'WARNING_15' || days <= 15) {
    return {
      label: `Near Expiry (${days}d left)`,
      shortLabel: `${days}d left`,
      className: 'bg-amber-50 text-amber-800 border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  if (expiryStatus === 'NOTICE_30' || days <= 30) {
    return {
      label: `Expiring (${days}d left)`,
      shortLabel: `${days}d left`,
      className: 'bg-yellow-50 text-yellow-800 border-yellow-200',
      dotClass: 'bg-yellow-500',
    };
  }
  return {
    label: `Safe (${days}d)`,
    shortLabel: 'Safe',
    className: 'bg-teal-50 text-teal-700 border-teal-200',
    dotClass: 'bg-teal-600',
  };
}

export function getStockStatusMeta(sellableStock, minLevel) {
  const stock = Number(sellableStock || 0);
  const min = Number(minLevel || 0);

  if (stock === 0) {
    return {
      label: 'Out of Stock',
      className: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (stock <= min) {
    return {
      label: 'Low Stock',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'In Stock',
    className: 'bg-teal-50 text-teal-700 border-teal-200',
  };
}
