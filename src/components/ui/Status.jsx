const TONES = { good: "bg-good", bad: "bg-bad", warn: "bg-warn", info: "bg-info", quiet: "bg-muted" };

// Always a word next to the dot, so nothing depends on telling colours apart.
export default function Status({ tone = "quiet", children }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-ink">
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${TONES[tone]}`} />
      {children}
    </span>
  );
}

const PAYMENT = {
  created: ["quiet", "Created"], sent: ["warn", "Waiting for the bank"], pending: ["warn", "Pending"], captured: ["good", "Paid"],
  failed: ["bad", "Failed"], partly_refunded: ["info", "Partly refunded"], refunded: ["info", "Refunded"],
};
const DISPUTE = { open: ["warn", "Needs your answer"], under_review: ["info", "With the bank"], won: ["good", "Won"], lost: ["bad", "Lost"] };
const DELIVERY = { waiting: ["quiet", "Waiting"], retrying: ["warn", "Trying again"], delivered: ["good", "Delivered"], gave_up: ["bad", "Gave up"] };

const make = (map) => function NamedStatus({ value }) {
  const [tone, label] = map[value] ?? ["quiet", value];
  return <Status tone={tone}>{label}</Status>;
};
export const PaymentStatus = make(PAYMENT);
export const DisputeStatus = make(DISPUTE);
export const DeliveryStatus = make(DELIVERY);
