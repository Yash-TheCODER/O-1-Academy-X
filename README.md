# O(1) Academy X

Short courses for developers, on a platform you can look inside. Students learn and earn certificates, instructors publish courses and get paid, and a finance team keeps the books in a double-entry ledger.

**[Open the site](https://study-sphere-yash-rastogi-frontend.vercel.app/)** and look around, or choose **Try as guest**. No sign-up, no email: you get a full copy of the platform with sample data that lives in your browser, as a student, an instructor or the finance team. With an account, courses are paid with Razorpay.

![The course catalog](src/assets/tour/catalog.webp)

## What you can do

| As a | You can |
| --- | --- |
| **Student** | Search and filter courses, watch the first lesson of each for free, buy several at once, continue where you stopped, ask the lesson helper, test yourself, print a certificate, ask for a refund or report a problem |
| **Instructor** | Build a course in three steps, publish or unpublish it, see enrollments by month, withdraw earnings |
| **Finance team** | Check the trial balance, open any journal entry, decide disputes, approve payouts, find missing payments with reconciliation |

Guests can switch between all three. A checklist in the top bar suggests what to try next. A course you publish as an instructor shows up when you come back as a student, and a purchase shows up in the ledger.

## How it works

```mermaid
flowchart LR
  pages[React pages] --> request["request()"]
  request -->|guest| sandbox[Sandbox API in the browser] --> storage[(localStorage)]
  request -->|member| api[Express API] --> mongo[(MongoDB)]
  api --> razorpay[Razorpay]
  api --> cloudinary[Cloudinary]
  api --> brevo[Brevo]
  api --> claude[Claude]
  razorpay -.->|webhook| api
```

**Guest mode.** Every call goes through [`request()`](src/services/apiconnector.js). For guests it is answered by [`demoApi.js`](src/demo/demoApi.js), which has the same paths and response shapes as the server. The pages do not know the difference, and the real database never sees a guest.

**Payments.** The server stores an order before it opens Razorpay, and enrolls students in what that order says, never in what the browser sends. Each checkout has an idempotency key, so a retry returns the same order. If a student closes the tab after paying, the webhook or the reconciliation job finishes the enrollment.

**Ledger.** Every sale, refund and payout is one balanced journal entry in whole paise. Entries are never edited or deleted, and balances are always added up from them. The rules are in [`money.mjs`](backend/shared/money.mjs), and guest mode uses the same file.

| Event | Debit | Credit |
| --- | --- | --- |
| Sale of ₹500 | Gateway 500 | Instructor 400, platform fees 100 |
| Refund | Instructor 400, platform fees 100 | Gateway 500 |
| Gateway charge, 2% and 18% GST on it | Gateway charges 10, GST on charges 1.80 | Gateway 11.80 |
| Dispute opened | Instructor 400, platform fees 100 | On hold 500 |
| Dispute refunded | On hold 500 | Gateway 500 |
| Dispute rejected | On hold 500 | Instructor 400, platform fees 100 |
| Payout requested | Instructor 400 | Payouts pending 400 |
| Payout sent | Payouts pending 400 | Gateway 400 |

**Rules around money**

- Refunds are open for 30 days, until half of the course is done.
- Earnings are on hold until that window closes, so a payout never includes money that may have to go back.
- One refund per purchase and one open payout per instructor. Unique indexes enforce both, so two requests at the same moment cannot both succeed.
- A refund that failed half-way checks with Razorpay before it tries again.

**Disputes.** A student can report a problem for 120 days. The money goes on hold, the finance team sees the facts (lessons finished, days since the purchase, other payments) and decides. A refund leaves once, even if the server stops half-way.

**Assistant.** Claude answers questions about a lesson from that lesson's text, and drafts replies to disputes. It gets no names or emails and has no way to change anything. Without `ANTHROPIC_API_KEY`, or when Claude is slow, [built-in rules](backend/shared/assistant.mjs) answer. Guest mode always uses the rules.

**Not done yet:** chargebacks that a bank opens with Razorpay, and matching settlements against the bank statement. Payouts are approved here but sent by hand.

**Access.** Paid video URLs are only sent to enrolled students. Instructors can only change their own courses. Input is validated with Zod, and fields a schema does not list are dropped.

## Run it

You need Node 20.19 or newer.

Guest mode only, without a database or keys:

```sh
npm install
npm start
```

Everything:

```sh
docker compose up -d                 # MongoDB
cp .env.example .env
cp backend/.env.example backend/.env
npm install
npm --prefix backend install
npm --prefix backend run seed        # sample courses and accounts
npm run dev                          # site on :3000, API on :4000
```

The seed prints two accounts you can log in with. Without an Anthropic key, the assistant uses its built-in rules. Without a Brevo key, emails such as the sign-up code are printed in the API's console. Uploads need Cloudinary keys, and buying needs Razorpay test keys.

| Command | What it does |
| --- | --- |
| `npm test` | Front-end tests: the guest sandbox and the main pages |
| `npm run e2e` | Builds a preview and clicks through it in a real browser: buying, refunds, disputes, accounts, phone layout. The first time, run `npx playwright install chromium` |
| `npm --prefix backend test` | API tests against a real MongoDB on port 27017 |
| `npm run lint` | ESLint for both parts |
| `npm --prefix backend run seed` | Adds the 10 courses with sample people. Safe to run again. On a public database, add `-- --instructor you@example.com`: the courses go to your account, without sample people or reviews. `--hide-others` also unpublishes every other course |
| `npm --prefix backend run make-admin -- you@example.com` | Gives an existing account access to the finance console |
| `npm --prefix backend run reconcile` | Compares the books with Razorpay, for a daily scheduled job |

## Deploy

**Site (Vercel).** [`vercel.json`](vercel.json) has the build settings. Set `REACT_APP_BASE_URL` to the API address, ending in `/api/v1`, and `REACT_APP_RAZORPAY_KEY` to the public key id.

**API (Render).** Root directory `backend`, start command `npm start`, health check `/health`. [`render.yaml`](render.yaml) lists every variable, and [`backend/.env.example`](backend/.env.example) explains them. To use the webhook, point Razorpay's `payment.captured` event at `/api/v1/payment/webhook` and set `RAZORPAY_WEBHOOK_SECRET`.

Release both together: the site and the API changed in step.

**Previews.** Vercel builds one for every push. It brings its own sample server along in the browser, with test accounts on the log in page, so a version can be tried before it is released. To try the real Razorpay window as well, run a test server:

1. On Render, make a web service from the branch, without a root directory. Build: `cd backend && npm ci --omit=dev`. Start: `cd backend && npm run start:test`.
2. Set `MONGODB_URL` (a database of its own), `JWT_SECRET`, `SEED_SAMPLE_PEOPLE=yes`, and Razorpay's **test** `RAZORPAY_KEY` and `RAZORPAY_SECRET`.
3. On Vercel, set `REACT_APP_TEST_SERVER` for previews to its address, ending in `/api/v1`.

## Where things are

```
src/
  pages/               one file per route, each loaded when it is opened
  components/          grouped by feature, shared pieces in ui/
  hooks/               loading, saving and checking out
  services/            every call to the server, one file per topic. The pages never call it directly
  slices/              the Redux state: session, cart, guest checklist
  demo/                guest mode: its data (database.js), and the server's answers (routes/)
backend/
  controllers/         HTTP in and out
  services/            orders, ledger, refunds, disputes, payouts, enrollment, reconciliation
  models/              Mongoose schemas and the indexes the rules depend on
  middlewares/         auth, validation, rate limits, uploads, errors
  shared/              the rules for money and for the assistant, also used by guest mode
  tests/               against a real MongoDB
e2e/                   clicks through a preview build in a real browser
scripts/demo-media/    renders the sample lessons, the pictures (a shader) and the screenshots
```

## Contact

Yash Kumar Rastogi, [LinkedIn](https://www.linkedin.com/in/yash-kumar-rastogi/), yashykr2002@gmail.com
