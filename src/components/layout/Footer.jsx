import { Link } from "react-router-dom";
import Logo from "../ui/Logo";

const GROUPS = [
  { title: "Learn", links: [["All courses", "/catalog"], ["Fintech", "/catalog/fintech-engineering"], ["Algorithms", "/catalog/data-structures-and-algorithms"]] },
  { title: "Try it", links: [["Guest mode", "/guest"], ["Create an account", "/signup"], ["Log in", "/login"]] },
  { title: "Project", links: [["How it's built", "/about"], ["Contact", "/contact"], ["Source code", "https://github.com/Yash-TheCODER/O-1-Academy-X"]] },
];

export default function Footer() {
  return (
    <footer className="no-print border-t border-richblack-700">
      <div className="page flex flex-col gap-10 py-12 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm text-richblack-200">
            Built by <a className="link" href="https://www.linkedin.com/in/yash-kumar-rastogi/">Yash Kumar Rastogi</a>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-8 sm:grid-cols-3">
          {GROUPS.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="mb-3 font-sans text-sm font-semibold">{title}</h2>
              <ul className="grid gap-2 text-sm text-richblack-200">
                {links.map(([label, to]) => (
                  <li key={to}>
                    {to.startsWith("http") ? <a href={to} className="hover:text-richblack-5">{label}</a> : <Link to={to} className="hover:text-richblack-5">{label}</Link>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}
