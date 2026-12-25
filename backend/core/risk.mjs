// Each rule looks at one signal and adds points. The total decides what happens.
// Adding a rule means adding an object here: nothing else in the platform changes.

const DISPOSABLE = ["mailinator.com", "tempmail.com", "guerrillamail.com"];
const RUPEE = 100;

export const RULES = [
  {
    id: "velocity",
    name: "Many payments in a minute",
    why: "Stolen cards are tested with a burst of small payments.",
    points: 90,
    test: ({ recent }) => recent.length >= 4 && `${recent.length} other payments from this customer in the last minute`,
  },
  {
    id: "stolen_instrument",
    name: "Instrument reported stolen",
    why: "Banks and card networks share lists of cards reported lost.",
    points: 100,
    test: ({ payment }) => payment.instrument.flagged && "This instrument is on the stolen list",
  },
  {
    id: "large_first_payment",
    name: "Large first payment",
    why: "Fraudsters go for high amounts before an account is noticed.",
    points: 50,
    test: ({ payment, known }) => !known && payment.amount >= 25_000 * RUPEE && "First payment from this customer, and it is a large one",
  },
  {
    id: "disposable_email",
    name: "Throwaway email",
    why: "A real buyer wants the receipt.",
    points: 40,
    test: ({ payment }) => DISPOSABLE.includes(payment.customer.email.split("@")[1]) && "The email address is from a disposable provider",
  },
  {
    id: "night_hours",
    name: "Large payment at night",
    why: "Account takeovers often happen while the owner is asleep.",
    points: 30,
    test: ({ payment, hour }) => hour < 5 && payment.amount >= 10_000 * RUPEE && "A large payment between midnight and 5 am",
  },
];

export const DEFAULT_RISK = { enabled: RULES.map(({ id }) => id), reviewAt: 50, blockAt: 80 };

const indianHour = (now) => new Date(now + 5.5 * 60 * 60 * 1000).getUTCHours();

export const assess = ({ payment, recent, known, now }, { enabled, reviewAt, blockAt }) => {
  const context = { payment, recent, known, hour: indianHour(now) };
  const reasons = RULES.filter(({ id }) => enabled.includes(id)).flatMap(({ id, points, test }) => {
    const message = test(context);
    return message ? [{ rule: id, points, message }] : [];
  });
  const score = Math.min(100, reasons.reduce((sum, { points }) => sum + points, 0));
  return { score, decision: score >= blockAt ? "block" : score >= reviewAt ? "review" : "allow", reasons };
};
