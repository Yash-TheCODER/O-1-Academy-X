// Double-entry rules, shared by the payments platform and the course marketplace, on the
// server and in the browser. Pure functions: storing the entries is the caller's job.

// Assets grow with debits. Everything else (what we owe, what we earned) grows with credits.
const ASSETS = ["gateway", "bank", "processor"];
export const isAsset = (account) => ASSETS.includes(account.split(":")[0]);

export const debit = (account, amount) => ({ account, side: "debit", amount });
export const credit = (account, amount) => ({ account, side: "credit", amount });
export const reverse = ({ account, side, amount }) => ({ account, side: side === "debit" ? "credit" : "debit", amount });

const total = (entries, side) => entries.reduce((sum, entry) => (entry.side === side ? sum + entry.amount : sum), 0);
export const isBalanced = (entries) =>
  entries.length >= 2 && entries.every(({ amount }) => Number.isInteger(amount) && amount > 0) && total(entries, "debit") === total(entries, "credit");

// Adds up balances from the entries. Balances are never stored, so they cannot drift.
export const accountTotals = (transactions) => {
  const rows = new Map();
  for (const { entries } of transactions) {
    for (const { account, side, amount } of entries) {
      const row = rows.get(account) ?? { account, debits: 0, credits: 0 };
      row[side === "debit" ? "debits" : "credits"] += amount;
      rows.set(account, row);
    }
  }
  return withBalances([...rows.values()]);
};

export const withBalances = (rows) =>
  rows
    .map((row) => ({ ...row, balance: isAsset(row.account) ? row.debits - row.credits : row.credits - row.debits }))
    .sort((a, b) => a.account.localeCompare(b.account));

export const trialBalance = (accounts) => {
  const debits = accounts.reduce((sum, row) => sum + row.debits, 0);
  const credits = accounts.reduce((sum, row) => sum + row.credits, 0);
  return { accounts, debits, credits, balanced: debits === credits };
};

// ---------- the payments platform ----------

const processor = (id) => `processor:${id}`;
export const MERCHANT = "merchant_payable";
const ON_HOLD = "disputes_on_hold";

const drop0 = (entries) => entries.filter(({ amount }) => amount > 0);

// Which journal entry an event causes, if any. The reference is unique per event,
// so recording the same event twice is impossible.
export const journalFor = (event, payment) => {
  const { data } = event;
  if (event.type === "captured") {
    return {
      type: "payment", reference: `capture:${payment.id}`, paymentId: payment.id, memo: payment.description,
      entries: drop0([debit(processor(data.processor), payment.amount), credit(MERCHANT, data.net), credit("fee_income", data.fee), credit("gst_payable", data.tax)]),
    };
  }
  if (event.type === "refunded") {
    // The fee is not returned: the processor did its work. This is also how Indian gateways bill it.
    return {
      type: "refund", reference: `refund:${data.refundId}`, paymentId: payment.id, memo: payment.description,
      entries: [debit(MERCHANT, data.amount), credit(processor(payment.processor), data.amount)],
    };
  }
  if (event.type === "disputed") {
    return {
      type: "dispute_hold", reference: `dispute:${data.disputeId}:opened`, paymentId: payment.id, memo: payment.description,
      entries: [debit(MERCHANT, data.amount), credit(ON_HOLD, data.amount)],
    };
  }
  if (event.type === "dispute_closed") {
    const { amount, fee = 0, tax = 0 } = data;
    const won = data.outcome === "won";
    return {
      type: won ? "dispute_won" : "dispute_lost", reference: `dispute:${payment.dispute.disputeId}:closed`, paymentId: payment.id, memo: payment.description,
      entries: drop0([
        debit(ON_HOLD, amount), credit(won ? MERCHANT : processor(payment.processor), amount),
        debit(MERCHANT, fee + tax), credit("fee_income", fee), credit("gst_payable", tax),
      ]),
    };
  }
  return null;
};

// A settlement is two movements: processors pay us, then we pay the merchant.
export const settlementJournals = (settlementId, accounts) => {
  const receivable = accounts.filter(({ account, balance }) => account.startsWith("processor:") && balance !== 0);
  const payable = accounts.find(({ account }) => account === MERCHANT)?.balance ?? 0;
  const received = receivable.reduce((sum, { balance }) => sum + balance, 0);
  const sided = (account, amount) => (amount > 0 ? credit(account, amount) : debit(account, -amount));

  const journals = [];
  if (receivable.length) {
    journals.push({
      type: "processor_payout", reference: `settlement:${settlementId}:received`, memo: "Received from processors",
      entries: drop0([received >= 0 ? debit("bank", received) : credit("bank", -received), ...receivable.map(({ account, balance }) => sided(account, balance))]),
    });
  }
  if (payable > 0) {
    journals.push({
      type: "settlement", reference: `settlement:${settlementId}:paid`, memo: "Paid to merchant",
      entries: [debit(MERCHANT, payable), credit("bank", payable)],
    });
  }
  return { journals, payable: Math.max(payable, 0), received };
};
