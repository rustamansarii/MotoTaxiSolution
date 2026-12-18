import { CURRENCY_SYMBOL } from '../config/currencyConfig.js';

export const formatCurrency = (amount, currency = CURRENCY_SYMBOL) => {
  let symbol = !currency || currency === '$' || currency === 'USD' ? CURRENCY_SYMBOL : currency;
  if (symbol === 'INR') symbol = '₹';
  const needsSpace = symbol.length > 1 && !symbol.endsWith(' ');
  const prefix = needsSpace ? `${symbol} ` : symbol;
  return `${prefix}${Number(amount || 0).toFixed(2)}`;
};

export const formatDistance = (miles) => {
  return `${Number(miles || 0).toFixed(1)} mi`;
};

export const formatDuration = (minutes) => {
  if (minutes < 60) {
    return `${Math.round(minutes)} mins`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hrs}h ${mins}m`;
};

export const maskPhoneNumber = (phone) => {
  if (!phone) return '';
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1-***-$2');
};

export const formatTimeAgo = (timestamp) => {
  return timestamp || 'Just now';
};
