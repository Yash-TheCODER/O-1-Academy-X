// Telling the merchant's server what happened. Their server may be down, so each event is
// stored first and delivered from there, with a longer pause after every failure.

export const PUBLIC_EVENTS = {
  captured: "payment.captured",
  failed: "payment.failed",
  refunded: "payment.refunded",
  disputed: "dispute.opened",
  dispute_closed: "dispute.closed",
};

const SECOND = 1000;
export const BACKOFF = [5 * SECOND, 15 * SECOND, 45 * SECOND, 2 * 60 * SECOND];

export const nextDelivery = (delivery, delivered, now) => {
  const attempts = [...delivery.attempts, { at: new Date(now).toISOString(), status: delivered ? 200 : 503 }];
  if (delivered) return { ...delivery, attempts, status: "delivered", nextAt: null };
  const pause = BACKOFF[attempts.length - 1];
  return pause ? { ...delivery, attempts, status: "retrying", nextAt: now + pause } : { ...delivery, attempts, status: "gave_up", nextAt: null };
};

const encoder = new TextEncoder();
const toHex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

// The timestamp is part of what is signed, so an old request cannot be captured and sent again.
export const sign = async (secret, timestamp, body) => {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`)));
};
