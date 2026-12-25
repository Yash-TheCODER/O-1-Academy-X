import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { enterGuestMode, homeFor } from "../../services/session";
import { ACCOUNT_TYPE } from "../../utils/constants";
import Button from "../ui/Button";
import { TOUR } from "./tour";

export default function HowItWorks() {
  const [role, setRole] = useState(ACCOUNT_TYPE.STUDENT);
  const [active, setActive] = useState(0);
  const list = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { steps, action } = TOUR[role];

  // The picture follows whichever step is in the middle of the screen.
  useEffect(() => {
    const watcher = new IntersectionObserver(
      (entries) => {
        const entry = entries.find(({ isIntersecting }) => isIntersecting);
        if (entry) setActive(Number(entry.target.dataset.step));
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    for (const step of list.current.children) watcher.observe(step);
    return () => watcher.disconnect();
  }, [role]);

  const choose = (next) => {
    setRole(next);
    setActive(0);
  };
  const start = async () => {
    await dispatch(enterGuestMode(role));
    navigate(homeFor(role));
  };

  return (
    <section id="how-it-works" className="page py-20 lg:py-28">
      <div className="reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <h2 className="max-w-2xl text-4xl font-extrabold leading-none tracking-tight sm:text-6xl">One platform, three seats at the table.</h2>
        <div role="group" aria-label="Show the platform as" className="flex w-fit rounded-lg bg-richblack-800 p-1">
          {Object.entries(TOUR).map(([key, { label }]) => (
            <button key={key} type="button" aria-pressed={role === key} onClick={() => choose(key)}
              className={`min-h-11 rounded-md px-4 font-semibold transition ${role === key ? "bg-yellow-50 text-richblack-900" : "hover:text-richblack-5"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <ol ref={list} className="grid gap-12 lg:gap-0 lg:pb-[12vh]">
          {steps.map(({ title, text, image }, i) => (
            <li key={title} data-step={i} className={`transition-opacity duration-300 lg:flex lg:min-h-[44vh] lg:flex-col lg:justify-center ${active === i ? "" : "lg:opacity-40"}`}>
              <img src={image} alt="" loading="lazy" width="1200" height="750" className="mb-5 w-full rounded-lg border border-richblack-700 lg:hidden" />
              <h3 className="text-2xl font-bold sm:text-3xl">{title}</h3>
              <p className="mt-3 max-w-md text-lg">{text}</p>
            </li>
          ))}
        </ol>
        <div className="hidden lg:block">
          <div className="sticky top-[calc(50vh-15rem)]">
            <div className="relative aspect-[8/5] overflow-hidden rounded-xl border border-richblack-600 bg-richblack-800">
              {steps.map(({ title, image }, i) => (
                <img key={image} src={image} alt={`Screenshot: ${title}`} loading="lazy" width="1200" height="750" aria-hidden={active !== i}
                  className={`absolute inset-0 h-full w-full object-cover object-top transition duration-500 ${active === i ? "" : i < active ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0"}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <Button size="lg" onClick={start} className="mt-12 lg:mt-0">{action}</Button>
    </section>
  );
}
