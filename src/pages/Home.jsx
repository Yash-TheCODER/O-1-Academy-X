import CourseCard, { CourseCardSkeleton } from "../components/course/CourseCard";
import Hero from "../components/home/Hero";
import HowItWorks from "../components/home/HowItWorks";
import MoneyFlow from "../components/home/MoneyFlow";
import Button from "../components/ui/Button";
import Illustration from "../components/ui/Illustration";
import { RequestState } from "../components/ui/States";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { api } from "../services/apiconnector";

const row = "flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 scrollbar-none *:w-[78vw] *:shrink-0 *:snap-start sm:*:w-80 lg:grid lg:grid-cols-4 lg:overflow-visible lg:*:w-auto";

export default function Home() {
  usePageTitle();
  const popular = useRequest(() => api.get("/course/getAllCourses", { sort: "popular", limit: 4 }));

  return (
    <>
      <Hero />

      <section className="page pt-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Popular right now</h2>
          <Button to="/catalog" variant="secondary">All courses</Button>
        </div>
        <RequestState request={popular} skeleton={<div className={row}>{[1, 2, 3, 4].map((n) => <CourseCardSkeleton key={n} />)}</div>}>
          {({ data }) => <div className={row}>{data.map((course) => <CourseCard key={course._id} course={course} />)}</div>}
        </RequestState>
      </section>

      <HowItWorks />
      <MoneyFlow />

      <section className="page grid items-center gap-10 py-24 sm:py-32 lg:grid-cols-[1.2fr_1fr]">
        <div className="grid justify-items-start gap-6">
        <h2 className="reveal max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">Go on, press all the buttons.</h2>
        <p className="reveal max-w-xl text-lg">Guest mode is a full copy of the platform that lives in your browser. Buy courses, publish one, approve a payout. One click resets it.</p>
        <Button to="/guest" size="lg">Try it as a guest</Button>
        </div>
        <Illustration name="student" className="rounded-xl" />
      </section>
    </>
  );
}
