// Every rule about money, in one place. The server uses it for the real books. Guest mode and
// the home page use it in the browser, so the two cannot disagree.
//
// Amounts are a whole number of paise. Floating point rupees cannot represent amounts like 0.1
// exactly, and small errors add up.

const DAY = 24 * 60 * 60 * 1000;
const PLATFORM_FEE_PERCENT = 20;
const REFUND_WINDOW_DAYS = 30;
const REFUND_PROGRESS_LIMIT = 0.5;
const DISPUTE_WINDOW_DAYS = 120; // as long as most banks allow
const MIN_PAYOUT = 100 * 100;

export const toPaise = (rupees) => Math.round(rupees * 100);

// The platform takes whatever the rounding leaves, so the two parts always add up to the total.
export const splitPayment = (amount) => {
  const instructor = Math.floor((amount * (100 - PLATFORM_FEE_PERCENT)) / 100);
  return { instructor, platform: amount - instructor };
};

// ---------- what is allowed: each answers with the reason for a no, or null ----------

const olderThan = (date, days) => Date.now() - new Date(date) > days * DAY;

// Purchases after this moment can still be refunded, so their earnings are on hold.
export const refundCutoff = () => new Date(Date.now() - REFUND_WINDOW_DAYS * DAY);

export const whyNoRefund = ({ paidAt, lessonsDone, lessonsTotal }) => {
  if (olderThan(paidAt, REFUND_WINDOW_DAYS)) return `Refunds are available for ${REFUND_WINDOW_DAYS} days after purchase`;
  if (lessonsTotal && lessonsDone / lessonsTotal >= REFUND_PROGRESS_LIMIT) return "Refunds are available until half of the course is done";
  return null;
};
export const whyNoDispute = ({ paidAt }) =>
  olderThan(paidAt, DISPUTE_WINDOW_DAYS) ? `Problems can be reported for ${DISPUTE_WINDOW_DAYS} days after purchase` : null;
export const whyNoPayout = (available) =>
  available < MIN_PAYOUT ? `You need at least ₹${MIN_PAYOUT / 100} available to withdraw` : null;

// ---------- the books: which accounts each event moves money between ----------

// Assets and costs grow with debits. Everything else grows with credits.
export const ACCOUNTS = {
  gateway: "gateway", // asset: money Razorpay has collected for us
  platformFees: "platform_fees", // income: our share of each sale
  payoutsPending: "payouts_pending", // liability: requested by instructors, not sent yet
  gatewayFees: "gateway_fees", // cost: what Razorpay charges for each payment
  gstOnFees: "gst_on_fees", // asset: tax on those fees, claimed back later
  onHold: "disputes_on_hold", // liability: disputed money that belongs to nobody yet
  instructor: (id) => `instructor:${id}`, // liability: what we owe one instructor
};
const GROW_WITH_DEBITS = [ACCOUNTS.gateway, ACCOUNTS.gatewayFees, ACCOUNTS.gstOnFees];
export const balanceOf = ({ account, debits, credits }) => (GROW_WITH_DEBITS.includes(account) ? debits - credits : credits - debits);

const debit = (account, amount) => ({ account, side: "debit", amount });
const credit = (account, amount) => ({ account, side: "credit", amount });
const reverse = ({ account, side, amount }) => ({ account, side: side === "debit" ? "credit" : "debit", amount });

export const purchaseEntries = ({ price, instructor }) => {
  const share = splitPayment(price);
  return [debit(ACCOUNTS.gateway, price), credit(ACCOUNTS.instructor(instructor), share.instructor), credit(ACCOUNTS.platformFees, share.platform)];
};
export const refundEntries = (item) => purchaseEntries(item).map(reverse);

// Razorpay keeps its fee and the GST on it. The platform pays for this, not the instructor.
export const chargeEntries = ({ fee, tax }) => [debit(ACCOUNTS.gatewayFees, fee), debit(ACCOUNTS.gstOnFees, tax), credit(ACCOUNTS.gateway, fee + tax)];

// A dispute takes the sale back out of both shares and puts it on hold. Refunding sends it to
// the student, rejecting gives it back to the two shares.
const DISPUTE_STEPS = {
  opened: (shares, amount) => [...shares.map(reverse), credit(ACCOUNTS.onHold, amount)],
  refunded: (_shares, amount) => [debit(ACCOUNTS.onHold, amount), credit(ACCOUNTS.gateway, amount)],
  rejected: (shares, amount) => [debit(ACCOUNTS.onHold, amount), ...shares],
};
export const disputeEntries = (step, { amount, instructor }) => DISPUTE_STEPS[step](purchaseEntries({ price: amount, instructor }).slice(1), amount);

const PAYOUT_STEPS = {
  requested: (account, amount) => [debit(account, amount), credit(ACCOUNTS.payoutsPending, amount)],
  paid: (_account, amount) => [debit(ACCOUNTS.payoutsPending, amount), credit(ACCOUNTS.gateway, amount)],
  rejected: (account, amount) => [debit(ACCOUNTS.payoutsPending, amount), credit(account, amount)],
};
export const payoutEntries = (step, { amount, instructor }) => PAYOUT_STEPS[step](ACCOUNTS.instructor(instructor), amount);
