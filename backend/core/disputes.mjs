// A dispute (chargeback) starts at the customer's bank. The money is put on hold, the merchant
// has a few days to answer with evidence, and the bank decides.

export const RESPOND_WITHIN = 7 * 24 * 60 * 60 * 1000;
const FEE = 500_00;

// Charged only when a dispute is lost.
export const disputeCharge = () => {
  const tax = Math.round(FEE * 0.18);
  return { fee: FEE, tax };
};

export const EVIDENCE = {
  receipt: "Receipt with date, amount and masked instrument",
  access_log: "Log showing the customer used what they bought",
  authentication: "Proof that the payment was confirmed with an OTP or UPI PIN",
  policy: "Refund policy the customer accepted at checkout",
  messages: "Messages with the customer",
};

// For use inside a sentence. Only the first letter changes, so OTP stays OTP.
export const listEvidence = (items) => items.map((item) => EVIDENCE[item].charAt(0).toLowerCase() + EVIDENCE[item].slice(1)).join("; ");

// What a bank looks for depends on what the customer claims.
export const REASONS = {
  not_received: { name: "Did not receive it", claim: "I paid but never got what I bought.", needs: ["access_log", "receipt"] },
  not_recognised: { name: "Does not recognise the payment", claim: "I did not make this payment.", needs: ["authentication", "receipt"] },
  duplicate: { name: "Charged twice", claim: "I was charged two times for one purchase.", needs: ["receipt", "messages"] },
  not_as_described: { name: "Not as described", claim: "It was not what the page promised.", needs: ["policy", "messages"] },
};

export const judge = ({ reason, evidence }) => {
  const missing = REASONS[reason].needs.filter((item) => !evidence?.items.includes(item));
  return missing.length
    ? { outcome: "lost", note: `The bank still wanted: ${listEvidence(missing)}` }
    : { outcome: "won", note: "The evidence answered the customer's claim" };
};

