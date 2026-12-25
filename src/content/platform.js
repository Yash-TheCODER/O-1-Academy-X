// Names and explanations the console shows. The engine only knows the short codes.
export const BANKS = { banyan: "Banyan Bank", teak: "Teak Pay", neem: "Neem Switch" };
export const METHODS = { upi: "UPI", card: "Card", netbanking: "Net banking" };

export const ACCOUNTS = {
  bank: ["Our bank account", "Money that has arrived"],
  "processor:banyan": ["Due from Banyan Bank", "Captured, not yet paid to us"],
  "processor:teak": ["Due from Teak Pay", "Captured, not yet paid to us"],
  "processor:neem": ["Due from Neem Switch", "Captured, not yet paid to us"],
  merchant_payable: ["Owed to the merchant", "Paid out in the next settlement"],
  disputes_on_hold: ["Disputes on hold", "Belongs to nobody until the bank decides"],
  fee_income: ["Fees earned", "What the platform keeps"],
  gst_payable: ["GST to pay", "Collected on fees for the government"],
};
export const accountName = (account) => ACCOUNTS[account]?.[0] ?? account;

export const JOURNAL = {
  payment: "Payment", refund: "Refund", dispute_hold: "Dispute opened", dispute_won: "Dispute won", dispute_lost: "Dispute lost",
  processor_payout: "Banks paid us", settlement: "Paid to merchant",
};

const OUTCOMES = {
  approved: (bank) => [`${bank} approved it`, "The customer is charged."],
  declined: (bank) => [`${bank} declined it`, "Not charged. Trying another bank would not help."],
  unavailable: (bank) => [`${bank} could not be reached`, "It never received the payment, so another bank is safe."],
  timeout: (bank) => [`${bank} did not answer`, "It may have charged the customer. We must not try another bank."],
};

// Puts one stored event into words: [title, explanation, tone].
export const describeEvent = ({ type, data }) => {
  switch (type) {
    case "created":
      return ["Payment created", "Saved before anything is sent, so it cannot get lost.", "quiet"];
    case "risk_checked":
      return data.decision === "allow"
        ? ["Risk check passed", `Score ${data.score} of 100.`, "good"]
        : [data.decision === "block" ? "Blocked by risk rules" : "Flagged for review", `Score ${data.score} of 100. ${data.reasons.map(({ message }) => message).join(". ")}.`, data.decision === "block" ? "bad" : "warn"];
    case "sent":
      return [`Sent to ${BANKS[data.processor]}`, "Written down before the call, in case we crash during it.", "quiet"];
    case "answered": {
      const [title, detail] = OUTCOMES[data.outcome]("The bank");
      return [title, detail, { approved: "good", declined: "bad", unavailable: "warn", timeout: "warn" }[data.outcome]];
    }
    case "captured":
      return [data.late ? "Found by reconciliation" : "Captured", data.late ? "The bank had charged the customer after all." : "Recorded in the ledger, with the fee and GST split out.", "good"];
    case "failed":
      return ["Failed", `${data.message}.`, "bad"];
    case "refunded":
      return ["Refunded", data.reason || "Sent back the way it came.", "info"];
    case "disputed":
      return ["Disputed by the customer's bank", "The money moved out of your balance, onto hold.", "warn"];
    case "dispute_answered":
      return ["Evidence sent", "The bank is reading it.", "info"];
    case "dispute_closed":
      return data.outcome === "won" ? ["Dispute won", `${data.note}. The money is back in your balance.`, "good"] : ["Dispute lost", `${data.note}. The customer keeps the money.`, "bad"];
    case "settled":
      return ["Paid out", `Part of settlement ${data.settlementId}.`, "good"];
    default:
      return [type, "", "quiet"];
  }
};
