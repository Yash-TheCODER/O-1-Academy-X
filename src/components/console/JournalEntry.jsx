import { accountName } from "../../content/platform";
import { formatPaise } from "../../utils/format";

// Both sides of one movement of money.
export default function JournalEntry({ entries }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted">
          <tr><th className="pb-2 font-medium">Account</th><th className="pb-2 pl-4 text-right font-medium">Debit</th><th className="pb-2 pl-4 text-right font-medium">Credit</th></tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {entries.map(({ account, side, amount }, i) => (
            <tr key={`${account}-${i}`}>
              <td className="py-2 text-ink">{accountName(account)}</td>
              <td className="number pl-4 text-right">{side === "debit" && formatPaise(amount)}</td>
              <td className="number pl-4 text-right">{side === "credit" && formatPaise(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
