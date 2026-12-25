// All money in orders, refunds, payouts and the ledger is a whole number of paise.
// Floating point rupees cannot represent amounts like 0.1 exactly, and small errors add up.
const PLATFORM_FEE_PERCENT = 20;

const toPaise = (rupees) => Math.round(rupees * 100);

// The platform takes whatever the rounding leaves, so the two parts always add up to the total.
const splitPayment = (amount) => {
  const instructor = Math.floor((amount * (100 - PLATFORM_FEE_PERCENT)) / 100);
  return { instructor, platform: amount - instructor };
};

module.exports = { PLATFORM_FEE_PERCENT, toPaise, splitPayment };
