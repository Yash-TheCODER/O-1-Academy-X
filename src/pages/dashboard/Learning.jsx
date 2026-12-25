import Button from "../../components/ui/Button";
import PageHeading from "../../components/ui/PageHeading";
import ProgressBar from "../../components/ui/ProgressBar";
import { EmptyState, RequestState } from "../../components/ui/States";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import { imageUrl } from "../../utils/media";

const nextLesson = (course) => course.courseContent.flatMap((section) => section.subSection).find(({ _id }) => !course.completedVideos.includes(_id));

export default function Learning() {
  usePageTitle("My courses");
  const request = useRequest(() => api.get("/profile/getEnrolledCourses"));

  return (
    <RequestState request={request}>
      {({ data }) => {
        if (!data.length) {
          return <EmptyState title="No courses yet" action={<Button to="/catalog">Find your first course</Button>}>The first lesson of every course can be watched before you buy.</EmptyState>;
        }
        // Closest to the finish line first.
        const active = data.filter((course) => course.progressPercentage < 100).sort((a, b) => b.progressPercentage - a.progressPercentage);
        const [current, ...others] = active;
        const finished = data.filter((course) => course.progressPercentage === 100);
        return (
          <>
            {current && (
              <section className="panel mb-12 grid overflow-hidden xl:grid-cols-[1fr_1.1fr]">
                <img src={imageUrl(current.thumbnail, 900)} alt="" className="aspect-video h-full w-full object-cover" />
                <div className="flex flex-col items-start justify-center gap-4 p-6 sm:p-8">
                  <h1 className="text-4xl font-extrabold leading-none tracking-tight">{current.courseName}</h1>
                  {nextLesson(current) && <p>Next: <span className="font-medium text-richblack-5">{nextLesson(current).title}</span></p>}
                  <div className="w-full">
                    <ProgressBar value={current.progressPercentage} label={`${current.courseName} progress`} />
                    <p className="mt-2 text-sm">{current.completedLectures} of {current.totalLectures} lessons done</p>
                  </div>
                  <Button to={`/view-course/${current._id}`} size="lg">{current.completedLectures ? "Continue" : "Start"}</Button>
                </div>
              </section>
            )}
            {!current && <PageHeading title="My courses" />}
            <CourseRows title="Also in progress" courses={others} />
            <CourseRows title="Finished" courses={finished} />
          </>
        );
      }}
    </RequestState>
  );
}

function CourseRows({ title, courses }) {
  if (!courses.length) return null;
  return (
    <section className="mb-12">
      <h2 className="mb-3 text-2xl font-bold">{title}</h2>
      <ul className="divide-y divide-richblack-700 border-y border-richblack-700">
        {courses.map((course) => (
          <li key={course._id} className="flex flex-wrap items-center gap-4 py-4">
            <img src={imageUrl(course.thumbnail, 300)} alt="" loading="lazy" className="aspect-video w-28 rounded-md object-cover" />
            <div className="min-w-48 flex-1">
              <h3 className="text-lg font-bold">{course.courseName}</h3>
              <p className="mb-2 text-sm">{course.completedLectures} of {course.totalLectures} lessons, {course.totalDuration}</p>
              <ProgressBar value={course.progressPercentage} label={`${course.courseName} progress`} />
            </div>
            <div className="flex gap-2">
              {course.progressPercentage === 100 && <Button to={`/certificate/${course._id}`} size="sm">Certificate</Button>}
              <Button to={`/view-course/${course._id}`} size="sm" variant="secondary">{course.progressPercentage === 100 ? "Watch again" : course.completedLectures ? "Continue" : "Start"}</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
