/**
 * Free zero-config 1-tap WhatsApp deep link helpers (wa.me).
 * Works on both web and Capacitor Android APK without Meta Business Verification.
 */
export const normalizeWaPhone = (rawPhone) => {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
};

export const buildWaLink = (rawPhone, message = '') => {
  const to = normalizeWaPhone(rawPhone);
  if (!to) return '';
  const text = encodeURIComponent(String(message || ''));
  return `https://wa.me/${to}${text ? `?text=${text}` : ''}`;
};

export const buildVendorToCustomerWaLink = (order) => {
  const phone = order?.deliveryAddress?.phone || order?.customerId?.phone || '';
  if (!phone) return '';
  const items = (order?.items || []).map((i) => `${i.name} x${i.quantity}`).join(', ');
  const status = String(order?.orderStatus || 'placed').replace(/_/g, ' ').toUpperCase();
  const total = Math.round(Number(order?.totalAmount || 0));
  const msg = [
    `*TheQuickBites Order Update*`,
    `Order: #${order?.orderNumber}`,
    `Status: ${status}`,
    items ? `Items: ${items}` : '',
    `Total: ₹${total} (${order?.paymentMethod || 'COD'})`
  ]
    .filter(Boolean)
    .join('\n');
  return buildWaLink(phone, msg);
};

export const buildCustomerToVendorWaLink = (order) => {
  const phone = order?.restaurantId?.phone || '';
  if (!phone) return '';
  const items = (order?.items || []).map((i) => `${i.name} x${i.quantity}`).join(', ');
  const total = Math.round(Number(order?.totalAmount || 0));
  const msg = [
    `Hi ${order?.restaurantId?.name || 'Partner'},`,
    `Regarding my TheQuickBites order *#${order?.orderNumber}*:`,
    items ? `Items: ${items}` : '',
    `Total: ₹${total} (${order?.paymentMethod || 'COD'})`
  ]
    .filter(Boolean)
    .join('\n');
  return buildWaLink(phone, msg);
};
