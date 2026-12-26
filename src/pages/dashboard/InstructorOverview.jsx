import { useSelector } from "react-redux";
import Button from "../../components/ui/Button";
import { BarList, ColumnChart } from "../../components/ui/Charts";
import PageHeading from "../../components/ui/PageHeading";
import Stat from "../../components/ui/Stat";
import { EmptyState, RequestState } from "../../components/ui/States";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { getEarnings } from "../../services/finance";
import { getTeachingStats } from "../../services/teaching";
import { formatPaise } from "../../utils/format";

const monthName = (month) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });

export default function InstructorOverview() {
  usePageTitle("Overview");
  const { user } = useSelector((state) => state.profile);
  const request = useRequest(async () => {
    const [{ courses, monthly }, { data: earnings }] = await Promise.all([getTeachingStats(), getEarnings()]);
    return { courses, monthly, earnings };
  });

  return (
    <>
      <PageHeading title={`Hi ${user.firstName}`}><Button to="/dashboard/add-course">New course</Button></PageHeading>
      <RequestState request={request}>
        {({ courses, monthly, earnings }) =>
          courses.length === 0 ? (
            <EmptyState title="Teach your first course" action={<Button to="/dashboard/add-course">Create a course</Button>}>Describe it, add a few short videos, and publish when you are happy with it.</EmptyState>
          ) : (
            <div className="grid gap-5">
              <dl className="grid gap-5 sm:grid-cols-3">
                <Stat label="Students" value={courses.reduce((sum, course) => sum + course.totalStudentsEnrolled, 0).toLocaleString("en-IN")} note={`${monthly.at(-1).enrollments} joined this month`} />
                <Stat label="Available to withdraw" value={formatPaise(earnings.available)} note={`${formatPaise(earnings.onHold)} still on hold`} />
                <Stat label="Courses" value={courses.length} />
              </dl>
              <div className="grid gap-5 xl:grid-cols-2">
                <ColumnChart title="New enrollments by month" unit="enrollments" points={monthly.map(({ month, enrollments }) => ({ label: monthName(month), value: enrollments }))} />
                <BarList title="Students per course" rows={courses.map((course) => ({ id: course._id, label: course.courseName, value: course.totalStudentsEnrolled })).sort((a, b) => b.value - a.value).slice(0, 8)} />
              </div>
            </div>
          )
        }
      </RequestState>
    </>
  );
}
