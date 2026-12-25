// Stops the engine at one exact moment, then lets the recovery run. Used on the architecture
// page to show, not claim, that a crash never loses or doubles money.
const M = "crash";
const SECOND = 1000;
const ORDER = { amount: 149900, instrument: { test: "ok" }, customer: { name: "Priya", email: "priya@example.com" }, description: "Annual plan" };
const KEY = "order-1001";
const stop = async () => {
  throw new Error("server stopped");
};

export const STEPS = [
  { id: "key", step: "Claim the idempotency key", saved: "The key, and the id this payment will have", recovery: "The customer's app tries again with the same key. After 30 seconds the retry may take over the unfinished claim." },
  { id: "sent", step: "Save created, risk checked, sent", saved: "Three events in one write, before any bank is called", recovery: "Reconciliation asks the bank. It has no record, so the payment is closed as failed. Nobody was charged." },
  { id: "charged", step: "Call the bank", saved: "The bank's own record. We do not have the answer yet", recovery: "Reconciliation asks the bank. It did charge, so the payment is recorded as paid, a little late." },
  { id: "captured", step: "Save answered and captured", saved: "The events. The ledger and the webhook come next", recovery: "The repair worker sees events that are newer than the saved view, and writes what is missing." },
];

export const crashAt = async (id) => {
  const { createMemoryStore, createPlatform } = await import("../../backend/core/index.mjs");
  const clock = { now: Date.now() };
  const store = createMemoryStore();
  const platform = createPlatform({ store, now: () => clock.now, random: () => 0.5 });
  const { appendEvents, postJournal } = store;
  const saveCharge = store.records.save;
  const pay = () => platform.createPayment(M, ORDER, KEY);

  if (id === "key") store.appendEvents = stop;
  if (id === "sent") store.records.save = stop;
  if (id === "charged") store.records.save = async (charge) => { await saveCharge(charge); await stop(); };
  if (id === "captured") store.postJournal = stop;
  await pay().catch(() => {});

  Object.assign(store, { appendEvents, postJournal });
  store.records.save = saveCharge;
  clock.now += 180 * SECOND;
  if (id === "key") await pay();
  else if (id === "captured") await platform.repair();
  else await platform.reconcile(M);

  const { payments } = await platform.listPayments(M);
  const charges = (await Promise.all(["banyan", "teak", "neem"].map((bank) => store.records.find(bank, payments[0].id)))).filter(Boolean).length;
  const { balanced } = await platform.ledger(M);
  return { status: payments[0].status, payments: payments.length, charges, balanced };
};
