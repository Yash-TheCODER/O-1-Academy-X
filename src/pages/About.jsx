import Button from "../components/ui/Button";
import { usePageTitle } from "../hooks/usePageTitle";

const SOURCE = `https://github.com/Yash-TheCODER/O-1-Academy-X/blob/${import.meta.env.REACT_APP_COMMIT || "main"}/`;

const DECISIONS = [
  {
    title: "Guest mode is the whole app, not a tour",
    text: "Every request in the site goes through one function. For guests, it is answered by a second version of the API that runs in the browser and returns the same shapes. No page knows the difference, and the real database never sees a guest.",
    file: "src/demo/demoApi.js",
  },
  {
    title: "A payment cannot be charged twice",
    text: "Each checkout carries an idempotency key, and a unique index makes sure one key means one order. After paying, students get what the stored order says, never what the browser claims. If they close the tab, the webhook finishes the job.",
    file: "backend/services/orderService.js",
  },
  {
    title: "Balances are added up, never stored",
    text: "Money is kept in whole paise in an append-only, double-entry ledger. A balance is the sum of its history, so it can always be explained. The database model refuses to save an entry whose sides differ, or to change one that exists.",
    file: "backend/services/ledgerService.js",
  },
  {
    title: "Refunds survive a dropped connection",
    text: "If the gateway refunds a student but its answer never reaches us, trying again must not pay them twice. Before each attempt the server takes a lock and asks the gateway what already happened.",
    file: "backend/services/refundService.js",
  },
  {
    title: "Disputed money belongs to nobody",
    text: "When a student reports a problem, the sale moves out of both shares and onto hold, so it cannot be paid out in the meantime. The finance team sees the facts and decides. One database rule allows a single dispute per purchase, and a refund can only leave once.",
    file: "backend/services/disputeService.js",
  },
  {
    title: "The assistant writes, a person decides",
    text: "It answers questions from a lesson's own text and drafts replies to disputes. It gets facts from our records, never a name or an email, and it has no way to move money or change data. If Claude is slow, down or not set up, built-in rules answer instead.",
    file: "backend/services/assistantService.js",
  },
  {
    title: "Nobody can withdraw the same money twice",
    text: "Earnings stay on hold until their refund window closes. A database rule allows one open payout per instructor, so two requests sent at the same moment cannot both succeed.",
    file: "backend/services/payoutService.js",
  },
  {
    title: "Paid videos stay on the server",
    text: "The public course page lists every lesson, but only the first one comes with a video address. The rest are sent once the server has checked that you are enrolled.",
    file: "backend/services/courseService.js",
  },
];

const STACK = [
  ["Front end", "React 18, Redux Toolkit, React Router, Tailwind CSS, Vite"],
  ["API", "Node.js, Express, Mongoose, Zod"],
  ["Data", "MongoDB, with a unique index behind every rule that money depends on"],
  ["Services", "Razorpay for payments, Cloudinary for media, Brevo for email, Claude for the assistant"],
  ["Tests", "Node's test runner against a real MongoDB, Vitest for the pages, and Playwright clicking through the whole site"],
];

const GROWTH = [
  ["A few hundred students", "One API server and one database", "Nothing. The catalog is cached for a minute, lists are paged, and every query has an index."],
  ["Tens of thousands", "Rate limits and the cache live in one server's memory", "They move to Redis. The API keeps no other state, so more servers can stand behind a load balancer. Emails and reconciliation go to a queue."],
  ["Millions", "One database, and videos from one place", "Lists read from replicas. Balances use a nightly total plus today's entries. Videos stream in small parts from a CDN. The ledger is split by instructor, because every question about it names one."],
];

const LIMITS = [
  "Payouts are approved here, but someone still sends the bank transfer by hand.",
  "Disputes start on this site. Chargebacks that a bank opens with Razorpay are not connected yet.",
  "The assistant has no memory between questions, and it only knows the lesson you are in.",
];

const box = "grid content-center justify-items-center rounded-lg px-4 py-5 text-center font-semibold";

function Architecture() {
  return (
    <figure className="reveal mt-14">
      <div className="grid items-stretch gap-3 md:grid-cols-[1fr_auto_1.3fr_auto_1.6fr] md:gap-4">
        <div className={`${box} border border-accent/40 bg-accent/10 text-accent`}>Pages<span className="text-sm font-normal text-richblack-50">Same code for everyone</span></div>
        <Arrow />
        <div className="grid gap-3">
          <div className={`${box} border border-caribbeangreen-100/40 bg-caribbeangreen-100/10 text-caribbeangreen-100`}>Sandbox API<span className="text-sm font-normal text-richblack-50">Guests: runs in the browser</span></div>
          <div className={`${box} border border-blue-50/40 bg-blue-50/10 text-blue-50`}>Express API<span className="text-sm font-normal text-richblack-50">Members: checks identity, input and ownership</span></div>
        </div>
        <Arrow />
        <div className="grid gap-3">
          <div className={`${box} border-2 border-dashed border-richblack-500 font-normal`}>This browser's storage</div>
          <div className="grid grid-cols-2 gap-3">
            {["MongoDB", "Razorpay", "Cloudinary", "Claude"].map((name) => <div key={name} className={`${box} bg-richblack-700 py-3 text-richblack-5`}>{name}</div>)}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-sm text-richblack-200">Where a request goes. Guests and members use the same pages, and only the last step differs.</figcaption>
    </figure>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 40 16" aria-hidden="true" className="mx-auto h-4 w-10 rotate-90 self-center md:rotate-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 8h35M30 2l7 6-7 6" />
    </svg>
  );
}

export default function About() {
  usePageTitle("How it's built");
  return (
    <div className="page w-full py-12 sm:py-20">
      <h1 className="max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-8xl">Go ahead, look inside.</h1>
      <p className="mt-6 max-w-2xl text-xl">
        O(1) Academy X is a full-stack course platform by Yash Kumar Rastogi. The visible part is simple: watch, learn, get paid. This page is about the parts you cannot see.
      </p>
      <Architecture />

      <div className="mt-20 divide-y divide-richblack-700 border-y border-richblack-700">
        {DECISIONS.map(({ title, text, file }) => (
          <section key={title} className="reveal grid gap-3 py-8 md:grid-cols-2 md:gap-12 md:py-10">
            <h2 className="text-2xl font-bold sm:text-4xl">{title}</h2>
            <div>
              <p className="text-lg">{text}</p>
              <a href={SOURCE + file} className="link mt-3 inline-block break-all font-mono text-sm">{file}</a>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-20">
        <h2 className="text-4xl font-extrabold tracking-tight">What changes when more people come</h2>
        <div className="panel mt-6 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left">
            <thead className="text-sm text-richblack-300"><tr><th className="px-5 py-3 font-medium">Students</th><th className="px-3 font-medium">What gets tight</th><th className="px-5 font-medium">What we change</th></tr></thead>
            <tbody className="divide-y divide-richblack-700 border-t border-richblack-600">
              {GROWTH.map(([size, limit, change]) => <tr key={size} className="align-top"><td className="px-5 py-4 font-semibold text-richblack-5">{size}</td><td className="px-3 py-4">{limit}</td><td className="max-w-md px-5 py-4">{change}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-richblack-300">The first row is what runs today. The other two are the plan, not something we have measured.</p>
      </section>

      <section className="mt-20 grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-4xl font-extrabold tracking-tight">Not done yet</h2>
        <ul className="grid gap-3 text-lg">{LIMITS.map((text) => <li key={text} className="border-l-2 border-richblack-300 pl-4">{text}</li>)}</ul>
      </section>

      <section className="mt-20 grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-4xl font-extrabold tracking-tight">Made with</h2>
        <dl className="grid gap-4">
          {STACK.map(([name, items]) => (
            <div key={name} className="grid gap-1 sm:grid-cols-[8rem_1fr]">
              <dt className="font-semibold text-richblack-5">{name}</dt>
              <dd>{items}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-20 flex flex-wrap gap-3">
        <Button to="/guest" size="lg">Try it as a guest</Button>
        <a href="https://github.com/Yash-TheCODER/O-1-Academy-X" className="link inline-flex min-h-14 items-center px-4 text-lg">Read the source</a>
      </div>
    </div>
  );
}
