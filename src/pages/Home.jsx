import CourseCard, { CourseCardSkeleton } from "../components/course/CourseCard";
import Charges from "../components/home/Charges";
import Failures from "../components/home/Failures";
import LiveNetwork from "../components/home/LiveNetwork";
import Button from "../components/ui/Button";
import Illustration from "../components/ui/Illustration";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { api } from "../services/apiconnector";

const FACTS = [
  ["1 engine", "The rules run in your browser and on the server. The same tests check both."],
  ["220 a second", "Payments through one server process, measured with a real database. Two processes took 431."],
  ["AI drafts only", "It explains and drafts. It gets no names, no cards, and no way to move money."],
];

export default function Home() {
  usePageTitle();
  const courses = useRequest(() => api.get("/course/getAllCourses", { sort: "popular", limit: 3 }));

  return (
    <>
      <section className="overflow-hidden">
        <div className="page grid items-center pt-10 sm:pt-14 lg:grid-cols-[1fr_1.1fr]">
          <div className="relative">
            <h1 className="text-[clamp(2.5rem,5.2vw,4.25rem)] font-semibold leading-[1.04] tracking-tight">Break it. The money still adds up.</h1>
            <p className="mt-6 max-w-xl text-lg sm:text-xl">
              Nodal is a payments platform you can take apart. Below is a live copy, running in your browser. Take a bank down and watch what happens to the payments.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button to="/console" size="lg">Open the console</Button>
              <Button to="/architecture" size="lg" variant="secondary">How it is built</Button>
              <p className="w-full text-sm text-muted">No sign-up. Test money only.</p>
            </div>
          </div>
          <Illustration name="hero" dark eager width={1500} height={900} className="-mx-6 w-[calc(100%+3rem)] max-w-none lg:-mr-24 lg:ml-0 lg:w-[calc(100%+6rem)]" />
        </div>
        <div className="page pb-12 pt-6"><LiveNetwork /></div>
      </section>

      <Failures />
      <Charges />

      <section className="page py-20 lg:py-28">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Learn it, then try it</h2>
            <p className="mt-4 text-lg">Short lessons on how payments really work. Each one ends in the console, where you do the thing you just read about.</p>
          </div>
          <Button to="/catalog" variant="secondary">All courses</Button>
        </div>
        <div className="grid gap-x-6 gap-y-10 md:grid-cols-3">
          {courses.data?.data.map((course) => <CourseCard key={course._id} course={course} />) ?? (!courses.error && [1, 2, 3].map((n) => <CourseCardSkeleton key={n} />))}
        </div>
      </section>

      <section className="border-t border-line">
        <div className="page grid gap-12 py-20 lg:grid-cols-[1fr_1.4fr] lg:py-28">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Look inside</h2>
            <p className="mt-4 text-lg">Diagrams, design decisions, measured numbers and the parts that are still simple on purpose.</p>
            <Button to="/architecture" className="mt-7">Read the architecture</Button>
          </div>
          <dl className="divide-y divide-line border-y border-line">
            {FACTS.map(([fact, text]) => <div key={fact} className="grid gap-2 py-6 sm:grid-cols-[12rem_1fr]"><dt className="text-2xl font-semibold tracking-tight text-ink">{fact}</dt><dd className="text-lg">{text}</dd></div>)}
          </dl>
        </div>
      </section>
    </>
  );
}
