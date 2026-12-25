import { Link } from "react-router-dom";
import { METHODS } from "../../content/platform";
import { formatMoment, formatPaise } from "../../utils/format";
import { PaymentStatus } from "../ui/Status";

export default function PaymentTable({ payments }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left">
        <thead className="border-b border-line text-sm text-muted">
          <tr><th className="px-5 py-3 font-medium">Customer</th><th className="px-3 font-medium">For</th><th className="px-3 font-medium">Status</th><th className="px-3 font-medium">When</th><th className="px-5 text-right font-medium">Amount</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {payments.map((payment) => (
            <tr key={payment.id} className="relative transition hover:bg-raised">
              <td className="px-5 py-3">
                <Link to={`/console/payments/${payment.id}`} className="font-medium text-ink after:absolute after:inset-0">{payment.customer.name}</Link>
                <span className="block text-sm text-muted">{payment.instrument.label}, {METHODS[payment.method]}</span>
              </td>
              <td className="px-3">{payment.description}</td>
              <td className="px-3"><PaymentStatus value={payment.status} /></td>
              <td className="whitespace-nowrap px-3 text-sm">{formatMoment(payment.createdAt)}</td>
              <td className="number px-5 text-right text-ink">{formatPaise(payment.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
