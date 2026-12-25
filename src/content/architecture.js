// Text and numbers of the architecture page. Measured values are from backend/scripts/bench.js,
// one Node process and MongoDB sharing four cores, 50 payments at a time.
export const MEASURED = { perProcess: 220, twoProcesses: 431, bytesPerPayment: 3200, p50: 210, p99: 460 };
const HEADROOM = 0.5; // plan to run servers at half of what they can do
const DAY = 86_400;

export const estimate = (perSecond) => ({
  processes: Math.max(2, Math.ceil(perSecond / (MEASURED.perProcess * HEADROOM))), // never one: it has to survive a restart
  perDay: perSecond * DAY,
  gigabytes: (perSecond * DAY * MEASURED.bytesPerPayment) / 1e9,
});

export const SCALES = [
  {
    id: "10", label: "10 a second", title: "What runs today",
    limit: "Nothing yet. One process does this at 5% of what it can take.",
    changes: ["A second process, so that a restart is not an outage", "A replica set, so that losing one database server loses no payments"],
  },
  {
    id: "1000", label: "1,000 a second", title: "More servers, same design",
    limit: "The API keeps no state between requests, so servers can be added. Three things assume there is only one server, or little data.",
    changes: [
      "Rate limits and the course cache live in one server's memory. They move to Redis",
      "The worker asks the database for due webhooks every five seconds. A queue such as SQS hands them out instead",
      "A balance is added up from every entry. A nightly total per account means only today has to be added",
    ],
  },
  {
    id: "10000", label: "10,000 a second", title: "Split the data",
    limit: "This is about what all of UPI handles. One database cannot take the writes any more.",
    changes: [
      "Payments are split by merchant, because almost every question is about one merchant",
      "A very large merchant's ledger account is split into parts that are added up when read",
      "Events go to a log such as Kafka. Views, ledger and webhooks read from it at their own pace",
      "Each merchant has one home region, so no two regions ever decide about the same payment",
      "Old events move to cheap storage after the months when refunds and disputes can still happen",
    ],
  },
];

export const PATTERNS = [
  ["Event sourcing", "Store what happened. Work out the current state from it.", "Every change to a payment can be explained years later.", "backend/core/payment.mjs"],
  ["Read views (CQRS)", "Lists read a saved copy, made from the events.", "Fast pages, and a wrong copy can simply be built again.", "backend/platform/mongoStore.js"],
  ["State machine", "Each status allows only certain next steps.", "Refunding a failed payment is impossible, not just unlikely.", "backend/core/payment.mjs"],
  ["Idempotency key", "A repeated request gets the first answer back.", "Two taps, one charge.", "backend/core/platform.mjs"],
  ["Optimistic concurrency", "Each event has a version, and the database accepts each version once.", "Two refunds at the same moment: one wins, one is told to look again.", "backend/platform/models.js"],
  ["Double-entry ledger", "Every movement has two equal sides, in whole paise.", "A mistake shows up as a difference, not as a complaint.", "backend/core/ledger.mjs"],
  ["Strategy and circuit breaker", "The way to choose a bank can be swapped. A failing one is skipped.", "An outage at one bank does not become ours.", "backend/core/router.mjs"],
  ["Outbox with backoff", "Messages are stored first and sent by a worker.", "A shop that is offline still hears about every payment.", "backend/core/webhooks.mjs"],
  ["Ports and adapters", "The rules do not know which database they use.", "The same engine runs on the server, in your browser and in the tests.", "backend/core/memoryStore.mjs"],
];

export const DECISIONS = [
  ["One application, not microservices", "The parts of a payment change together, and one team works on them. Splitting would add network calls between steps that must agree.", "A bug in one part can stop the others. The first piece to split off would be webhooks."],
  ["MongoDB, not PostgreSQL", "The project already ran on it, and a unique index is all that these races need.", "No cheap transaction across collections, so every write has to be safe to repeat. For a new ledger, PostgreSQL would be the safer first choice."],
  ["Waiting, not retrying, when a bank is silent", "A second bank could charge the customer twice.", "Some customers wait a few minutes for an answer. That is easier to forgive than a double charge."],
  ["Webhooks at least once, not exactly once", "If the answer to a message gets lost, nobody can know whether it arrived. So it is sent again.", "Receivers must ignore a message they have already seen. Its id makes that easy."],
  ["Rules for fraud, not a trained model", "There is no history to train on, and every blocked payment needs a reason that a person can read.", "Rules miss new tricks. With real history, a model would add one more score next to them."],
  ["Saving the view last", "Its version then proves that the ledger and the webhook are saved too, so a crash can be found and repaired.", "One more trip to the database: 272 payments a second became 220."],
];

export const DATA = [
  ["Events", "Payment and version, unique", "The source of truth. Only ever added to."],
  ["Payment views", "Merchant, status and date", "Lists and search. Can be rebuilt."],
  ["Ledger entries", "Reference, unique", "The same event can never be booked twice."],
  ["Idempotency keys", "Merchant and key, unique", "Removed after 30 days."],
  ["Webhook deliveries", "Next attempt, only if one is due", "Finished ones cost the worker nothing."],
  ["API keys", "Hash, unique", "The key itself is never stored."],
];

export const AI_STEPS = [
  ["Code finds the facts", "Amounts, dates and reasons come from the ledger and the events. The model never calculates."],
  ["Personal data stays here", "Names, emails and card numbers are left out before anything is sent."],
  ["Claude writes", "It turns the facts into plain words, in a fixed format that is checked. Evidence we cannot prove is removed."],
  ["A person decides", "The model has no tool that changes anything. A dispute answer is sent by the merchant, not by the model."],
];

export const NOT_REAL = [
  "The banks are simulated. They answer at once, so the speed measured here is our own work, not a bank's.",
  "The shop that receives webhooks is simulated too. Messages are stored, signed and sent again, but they do not leave this site.",
  "No real money moves. Moving it in India needs a payment aggregator licence from the RBI, an escrow account and a PCI audit.",
  "The numbers come from one machine. Nobody has run this at 1,000 a second, and the plan above is a plan.",
  "Reconciliation starts when you press the button. In production it would run every few minutes, from files the banks send.",
];
