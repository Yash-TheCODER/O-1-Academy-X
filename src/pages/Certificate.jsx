import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useParams } from "react-router-dom";
import Button from "../components/ui/Button";
import { EmptyState, RequestState } from "../components/ui/States";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { api } from "../services/apiconnector";
import { selectIsGuest } from "../slices/authSlice";
import { completeTask } from "../slices/guestSlice";
import { formatDate, fullName, plural } from "../utils/format";

const celebrate = async () => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["#E2B294", "#7CC7AC", "#8FBCD4", "#EBA9B7"];
  confetti({ particleCount: 140, spread: 100, origin: { y: 0.6 }, colors });
  setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0 }, colors }), 250);
  setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1 }, colors }), 400);
};

// Dark like the site on screen, and dark on white when printed.
function CertificateCard({ user, course, isGuest }) {
  return (
    <article className="relative mx-auto flex aspect-[297/210] w-full max-w-4xl flex-col justify-between overflow-hidden rounded-xl border border-accent/40 bg-richblack-800 p-[6%] shadow-2xl print:border-0 print:bg-white print:text-richblack-800 print:h-[210mm] print:max-w-none print:rounded-none print:shadow-none">
      <svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full" fill="none" strokeLinecap="round">
        <g opacity="0.16" strokeWidth="0.5" className="stroke-accent"><path d="M0 69C45 67 78 50 92 0" /><path d="M0 69L100 26" /></g>
      </svg>
      <p className="relative font-display text-[clamp(0.9rem,2.4vw,1.5rem)] font-bold text-richblack-5 print:text-richblack-900">O(1) Academy X</p>
      <div className="relative">
        <p className="text-[clamp(0.75rem,1.8vw,1.15rem)]">This certifies that</p>
        <h1 className="mt-[1%] text-[clamp(1.9rem,7.4vw,4.75rem)] font-extrabold leading-none tracking-tight text-accent print:text-richblack-900">{fullName(user)}</h1>
        <p className="mt-[3%] text-[clamp(0.75rem,1.8vw,1.15rem)]">
          finished all {plural(course.totalLectures, "lesson")} of <strong className="font-display text-[1.25em] text-richblack-5 print:text-richblack-900">{course.courseName}</strong>
        </p>
      </div>
      <div className="relative flex justify-between border-t-2 border-accent/60 pt-[2%] text-[clamp(0.7rem,1.5vw,1rem)] font-medium">
        <span>{course.completedAt && formatDate(course.completedAt)}</span>
        <span>{isGuest ? "Sample from guest mode" : `Taught by ${fullName(course.instructor)}`}</span>
      </div>
    </article>
  );
}

export default function Certificate() {
  usePageTitle("Certificate");
  const { courseId } = useParams();
  const { state } = useLocation();
  const { user } = useSelector((store) => store.profile);
  const isGuest = useSelector(selectIsGuest);
  const dispatch = useDispatch();
  const request = useRequest(() => api.get("/profile/getEnrolledCourses"), [courseId]);
  const course = request.data?.data.find(({ _id }) => _id === courseId);
  const earned = course?.progressPercentage === 100;

  useEffect(() => {
    if (!earned) return;
    dispatch(completeTask("certificate"));
    if (state?.celebrate) celebrate();
  }, [earned, state, dispatch]);

  return (
    <div className="page w-full py-10 print:max-w-none print:p-0">
      <RequestState request={request}>
        {() =>
          earned ? (
            <div className="animate-rise">
              <CertificateCard user={user} course={course} isGuest={isGuest} />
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
