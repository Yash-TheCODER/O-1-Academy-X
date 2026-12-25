import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useLocation, useParams } from "react-router-dom";
import Button from "../components/ui/Button";
import Illustration from "../components/ui/Illustration";
import Logo from "../components/ui/Logo";
import { EmptyState, RequestState } from "../components/ui/States";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { api } from "../services/apiconnector";
import { selectIsSandbox, selectUser } from "../slices/authSlice";
import { formatDate, fullName, plural } from "../utils/format";

const celebrate = async () => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["#8983B5", "#7F9C8B", "#6C9FA8", "#BE966B"];
  confetti({ particleCount: 140, spread: 100, origin: { y: 0.6 }, colors });
  setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0 }, colors }), 250);
  setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1 }, colors }), 400);
};

function CertificateCard({ user, course, isSandbox }) {
  return (
    <article className="relative mx-auto flex aspect-[297/210] w-full max-w-4xl flex-col justify-between overflow-hidden rounded-xl border border-line bg-bg p-[6%] text-ink print:h-[210mm] print:max-w-none print:rounded-none print:border-0">
      <Illustration name="hero" dark eager width={1500} height={900} className="absolute -right-[8%] -top-[4%] w-[62%]" />
      <div className="relative"><Logo /></div>
      <div className="relative">
        <p className="text-[clamp(0.75rem,1.8vw,1.15rem)]">This certifies that</p>
        <h1 className="mt-[1%] text-[clamp(1.8rem,6.6vw,4.25rem)] font-semibold leading-none tracking-tight">{fullName(user)}</h1>
        <p className="mt-[3%] text-[clamp(0.75rem,1.8vw,1.15rem)]">finished all {plural(course.totalLectures, "lesson")} of <strong className="text-[1.2em] font-semibold text-ink">{course.courseName}</strong></p>
      </div>
      <div className="relative flex justify-between border-t border-muted pt-[2%] text-[clamp(0.7rem,1.5vw,1rem)]">
        <span>{course.completedAt && formatDate(course.completedAt)}</span>
        <span>{isSandbox ? "Sample, made without an account" : `Taught by ${fullName(course.instructor)}`}</span>
      </div>
    </article>
  );
}

export default function Certificate() {
  usePageTitle("Certificate");
  const { courseId } = useParams();
  const { state } = useLocation();
  const user = useSelector(selectUser);
  const isSandbox = useSelector(selectIsSandbox);
  const request = useRequest(() => api.get("/profile/getEnrolledCourses"), [courseId]);
  const course = request.data?.data.find(({ _id }) => _id === courseId);
  const earned = course?.progressPercentage === 100;

  useEffect(() => {
    if (earned && state?.celebrate) celebrate();
  }, [earned, state]);

  return (
    <div className="page w-full py-10 print:max-w-none print:p-0">
      <RequestState request={request}>
        {() =>
          earned ? (
            <div className="animate-rise">
              <CertificateCard user={user} course={course} isSandbox={isSandbox} />
              <div className="no-print mt-8 flex flex-wrap justify-center gap-3">
                <Button size="lg" onClick={() => window.print()}>Print or save as PDF</Button>
                <Button size="lg" variant="secondary" to="/catalog">Find your next course</Button>
              </div>
            </div>
          ) : (
            <EmptyState
              title={course ? "Almost there" : "You are not enrolled in this course"}
              action={course ? <Button to={`/view-course/${courseId}`}>Continue learning</Button> : <Button to={`/courses/${courseId}`}>See the course</Button>}
            >
              {course && `You have finished ${course.completedLectures} of ${plural(course.totalLectures, "lesson")}. The certificate unlocks when they are all done.`}
            </EmptyState>
          )
        }
      </RequestState>
    </div>
  );
}
