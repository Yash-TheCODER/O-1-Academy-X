import { Link } from "react-router-dom";
import Logo from "../ui/Logo";

const GROUPS = [
  { title: "Platform", links: [["Console", "/console"], ["Payments", "/console/payments"], ["Ledger", "/console/ledger"], ["Disputes", "/console/disputes"]] },
  { title: "Learn", links: [["All courses", "/catalog"], ["Never Charge Twice", "/courses/reliability"], ["Scaling a Payments Backend", "/courses/scaling"]] },
  { title: "Project", links: [["Architecture", "/architecture"], ["Source code", "https://github.com/Yash-TheCODER/O-1-Academy-X"], ["Contact", "/contact"]] },
];

export default function Footer() {
  return (
    <footer className="no-print border-t border-line">
      <div className="page flex flex-col gap-10 py-12 md:flex-row md:justify-between">
        <div className="max-w-xs text-sm">
          <Logo />
          <p className="mt-3">A payments platform in test mode. The banks and the money are simulated, the engineering is not.</p>
          <p className="mt-3">Built by <a className="link" href="https://www.linkedin.com/in/yash-kumar-rastogi/">Yash Kumar Rastogi</a></p>
        </div>
        <div className="grid grid-cols-2 gap-x-14 gap-y-8 sm:grid-cols-3">
          {GROUPS.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="mb-3 text-sm font-semibold">{title}</h2>
              <ul className="grid gap-2 text-sm">
                {links.map(([label, to]) => (
                  <li key={to}>{to.startsWith("http") ? <a href={to} className="hover:text-ink">{label}</a> : <Link to={to} className="hover:text-ink">{label}</Link>}</li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
