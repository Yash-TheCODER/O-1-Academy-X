// Measures how many payments per second one Node process can take, with the real engine
// and a real MongoDB. The simulated banks answer at once, so this is our own overhead.
//   MONGODB_URL=mongodb://127.0.0.1:27017/bench npm run bench -- [payments] [at the same time]
// It empties its own collections first, so never point it at a database you care about.
const mongoose = require("mongoose");
const { createPlatform } = require("../core/index.mjs");
const { createMongoStore } = require("../platform/mongoStore");

const [total = 3000, concurrency = 50] = process.argv.slice(2).map(Number);
const url = process.env.MONGODB_URL ?? "mongodb://127.0.0.1:27017/bench";

(async () => {
  if (!/bench/.test(url)) throw new Error('Use a database with "bench" in its name');
  await mongoose.connect(url, { maxPoolSize: 100 });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const platform = createPlatform({ store: createMongoStore(), random: () => 0.5 });

  const times = [];
  let next = 0;
  const worker = async () => {
    while (next < total) {
      const i = next++;
      const start = performance.now();
      await platform.createPayment(`merchant-${i % 20}`, { amount: 149900, method: "upi", customer: { name: "Bench", email: `user${i}@example.com` }, description: "Bench" }, `key-${i}`);
      times.push(performance.now() - start);
    }
  };
  const start = performance.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  const seconds = (performance.now() - start) / 1000;

  times.sort((a, b) => a - b);
  const at = (share) => `${times[Math.floor(times.length * share)].toFixed(0)} ms`;
  const ledgers = await Promise.all(Array.from({ length: 20 }, (_, i) => platform.ledger(`merchant-${i}`)));
  console.log({ payments: total, concurrency, perSecond: Math.round(total / seconds), p50: at(0.5), p95: at(0.95), p99: at(0.99), everyLedgerBalances: ledgers.every(({ balanced }) => balanced) });
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
