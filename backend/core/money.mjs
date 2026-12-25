// Every amount in the platform is a whole number of paise. Rupees with decimals cannot
// represent values like 0.10 exactly, and in a ledger small errors become real ones.

export const FEE_PERCENT = { upi: 0, card: 2, netbanking: 1.8 };
export const GST_PERCENT = 18; // charged on the fee, not on the payment

const percentOf = (amount, percent) => Math.round((amount * percent) / 100);

export const feesFor = (method, amount) => {
  const fee = percentOf(amount, FEE_PERCENT[method]);
  const tax = percentOf(fee, GST_PERCENT);
  return { fee, tax, net: amount - fee - tax };
};
