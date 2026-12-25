// Realistic shoppers for the sandbox: used to fill it with a day of history and by the
// live traffic button. Everything goes through the real engine, so all numbers add up.

const PEOPLE = [
  ["Aanya Gupta", "aanya.gupta@example.com"], ["Rohan Das", "rohan.das@example.com"], ["Ishita Menon", "ishita.menon@example.com"],
  ["Vikram Singh", "vikram.singh@example.com"], ["Neha Kulkarni", "neha.k@example.com"], ["Farhan Ali", "farhan.ali@example.com"],
  ["Divya Nair", "divya.nair@example.com"], ["Karthik Reddy", "karthik.r@example.com"], ["Pooja Bhat", "pooja.bhat@example.com"],
  ["Manav Shah", "manav.shah@example.com"], ["Tara Joseph", "tara.joseph@example.com"], ["Aditya Rao", "aditya.rao@example.com"],
];
const ORDERS = [["Annual plan", 11999], ["Team seats", 4500], ["Monthly plan", 999], ["Workshop ticket", 2499], ["Starter plan", 499], ["Support add-on", 1499], ["Invoice", 18750]];
const METHODS = ["upi", "upi", "upi", "upi", "card", "card", "netbanking"];

export const randomOrder = (random) => {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const [name, email] = pick(PEOPLE);
  const [description, rupees] = pick(ORDERS);
  const method = pick(METHODS);
  const label = { upi: `${email.split("@")[0].replace(".", "")}@upi`, card: `•••• ${1000 + Math.floor(random() * 9000)}`, netbanking: "Net banking" }[method];
  return { amount: rupees * 100, method, instrument: { label }, customer: { name, email }, description };
};

// The same numbers every time for the same seed, so the sandbox opens in a known state.
export const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const HOUR = 60 * 60 * 1000;

// Plays the last day and a half on a fast clock: normal traffic, an outage, a settlement,
// a few refunds and disputes, and two payments whose replies were lost.
export async function playHistory({ createPlatform, store, merchantId, end }) {
  const random = seededRandom(20);
  let clock = end - 36 * HOUR;
  const platform = createPlatform({ store, now: () => clock, random });
  const setBanyan = (up) => platform.updateSettings(merchantId, { processor: { id: "banyan", up } });
  const captured = [];
  let step = 0;

  const busy = (hour) => [0.15, 0.1, 0.05, 0.05, 0.05, 0.1, 0.3, 0.5, 0.8, 1, 1.2, 1.3, 1.2, 1.1, 1, 1, 1.1, 1.3, 1.5, 1.7, 1.6, 1.2, 0.7, 0.3][hour];
  for (; clock < end - 0.1 * HOUR; step++) {
    const hoursLeft = (end - clock) / HOUR;
    if (step && hoursLeft < 24.2 && !(await platform.listSettlements(merchantId)).length) await platform.settle(merchantId);
    const down = hoursLeft < 7 && hoursLeft > 5.6;
    if (down !== (await platform.settings(merchantId)).processors[0].up === false) await setBanyan(!down);

    const { payment } = await platform.createPayment(merchantId, randomOrder(random));
    if (payment.capturedAt) captured.push(payment);
    const localHour = new Date(clock + 5.5 * HOUR).getUTCHours();
    clock += ((0.35 + random() * 0.5) / Math.max(busy(localHour), 0.12)) * 0.42 * HOUR;
  }
  await setBanyan(true);

  const at = (fraction) => captured[Math.floor(captured.length * fraction)];
  await platform.refund(merchantId, at(0.3).id, { reason: "Bought twice by mistake" });
  await platform.refund(merchantId, at(0.55).id, { amount: Math.round(at(0.55).amount / 2), reason: "Partial service" });

  clock = end - 5 * HOUR;
  const won = at(0.1).id;
  await platform.openDispute(merchantId, won, "not_received");
  await platform.answerDispute(merchantId, won, { items: ["receipt", "access_log"], summary: "The customer signed in and used the service on the day of purchase." });
  clock = end - 3 * HOUR;
  await platform.decideDispute(merchantId, won);
  const lost = at(0.2).id;
  await platform.openDispute(merchantId, lost, "not_as_described");
  await platform.answerDispute(merchantId, lost, { items: ["receipt"], summary: "" });
  await platform.decideDispute(merchantId, lost);
  // Left open for the visitor. A card, because its OTP is evidence that can win this one.
  const open = captured.slice(Math.floor(captured.length * 0.35), Math.floor(captured.length * 0.55)).find(({ method }) => method === "card") ?? at(0.4);
  await platform.openDispute(merchantId, open.id, "not_recognised");

  clock = end - 0.3 * HOUR;
  for (const [name, email, rupees] of [["Nikhil Jain", "nikhil.jain@example.com", 2499], ["Sneha Pillai", "sneha.pillai@example.com", 11999]]) {
    await platform.createPayment(merchantId, { amount: rupees * 100, method: "upi", instrument: { test: "lost_reply" }, customer: { name, email }, description: rupees === 2499 ? "Workshop ticket" : "Annual plan" });
    clock += 0.05 * HOUR;
  }
}
