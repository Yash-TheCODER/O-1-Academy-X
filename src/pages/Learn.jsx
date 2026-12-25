import { useEffect, useMemo, useState } from "react";
import { HiArrowLeft, HiCheck } from "react-icons/hi2";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import RichText from "../components/course/RichText";
import LessonHelper from "../components/learn/LessonHelper";
import Quiz from "../components/learn/Quiz";
import ReviewDialog from "../components/learn/ReviewDialog";
import VideoPlayer from "../components/learn/VideoPlayer";
import Button from "../components/ui/Button";
import ProgressBar from "../components/ui/ProgressBar";
import { ErrorState, PageLoader } from "../components/ui/States";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { api } from "../services/apiconnector";

export default function Learn() {
  const { courseId, lectureId } = useParams();
  const navigate = useNavigate();
  const request = useRequest(() => api.post("/course/getFullCourseDetails", { courseId }), [courseId]);
  const [completed, setCompleted] = useState([]);
  const [reviewing, setReviewing] = useState(false);
  const course = request.data?.data.courseDetails;

  useEffect(() => {
    if (request.data) setCompleted(request.data.data.completedVideos);
  }, [request.data]);

  const lectures = useMemo(
    () => course?.courseContent.flatMap((section) => section.subSection.map((lecture) => ({ ...lecture, sectionId: section._id }))) ?? [],
    [course]
  );
  const pathTo = (lecture) => `/view-course/${courseId}/section/${lecture.sectionId}/sub-section/${lecture._id}`;
  const index = lectures.findIndex(({ _id }) => _id === lectureId);
  const lecture = lectures[index];
  const next = lectures[index + 1];
  const isDone = completed.includes(lectureId);
  usePageTitle(lecture?.title ?? course?.courseName);

  const [complete, busy] = useAction(async () => {
    const { data } = await api.post("/course/updateCourseProgress", { courseId, subsectionId: lectureId });
    setCompleted(data.completedVideos);
    if (lectures.every(({ _id }) => data.completedVideos.includes(_id))) navigate(`/certificate/${courseId}`, { state: { celebrate: true } });
    else if (next) navigate(pathTo(next));
  });

  if (request.error) return <ErrorState error={request.error} onRetry={request.reload} />;
  if (!course) return <PageLoader />;
  if (!lectures.length) return <ErrorState error={new Error("This course has no lessons yet")} />;
  if (!lecture) {
    // Opened without a lesson: go to the first unfinished one.
    const start = lectures.find(({ _id }) => !request.data.data.completedVideos.includes(_id)) ?? lectures[0];
    return <Navigate to={pathTo(start)} replace />;
  }

  const doneCount = lectures.filter(({ _id }) => completed.includes(_id)).length;
  const percent = Math.round((doneCount / lectures.length) * 100);

  return (
    <div className="page grid w-full max-w-none gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <Link to="/dashboard/enrolled-courses" className="mb-4 inline-flex min-h-10 items-center gap-2 text-sm hover:text-richblack-5"><HiArrowLeft /> My courses</Link>
        <VideoPlayer key={lectureId} src={lecture.videoUrl} lectureId={lectureId} />
        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold sm:text-4xl">{lecture.title}</h1>
            <p className="mt-3 whitespace-pre-line text-xl text-richblack-5">{lecture.description}</p>
          </div>
          {isDone ? (
            next ? <Button to={pathTo(next)}>Next lesson</Button> : percent === 100 && <Button to={`/certificate/${courseId}`}>See your certificate</Button>
          ) : (
            <Button onClick={() => complete()} busy={busy}>{next ? "Done, next lesson" : "Finish the course"}</Button>
          )}
        </div>
        <div className="mt-8 grid max-w-2xl gap-6 pb-10">
          {lecture.notes?.length > 0 && <div className="mb-2 grid gap-4 text-lg leading-relaxed">{lecture.notes.map((note) => <p key={note}><RichText>{note}</RichText></p>)}</div>}
          <LessonHelper key={`help-${lectureId}`} courseId={courseId} lectureId={lectureId} />
          {lecture.quiz && <Quiz key={`quiz-${lectureId}`} quiz={lecture.quiz} />}
        </div>
      </div>

      <aside aria-label="Lessons" className="panel self-start overflow-hidden lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto">
        <div className="border-b border-richblack-700 p-4">
          <h2 className="text-lg font-bold">{course.courseName}</h2>
          <p className="mb-2 mt-1 text-sm">{doneCount} of {lectures.length} lessons done</p>
          <ProgressBar value={percent} label="Course progress" />
          <button type="button" onClick={() => setReviewing(true)} className="link mt-3 min-h-9 text-sm">Write a review</button>
        </div>
        {course.courseContent.map((section) => (
          <section key={section._id} className="py-3">
            <h3 className="px-4 pb-1 font-sans text-sm font-semibold text-richblack-200">{section.sectionName}</h3>
            <ol>
              {section.subSection.map((item) => (
                <li key={item._id}>
                  <Link to={pathTo({ ...item, sectionId: section._id })} aria-current={item._id === lectureId ? "true" : undefined}
                    className="flex min-h-11 items-center gap-3 px-4 py-2 hover:bg-richblack-700 aria-[current]:bg-richblack-700 aria-[current]:font-semibold aria-[current]:text-richblack-5">
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-sm ${completed.includes(item._id) ? "bg-caribbeangreen-100 text-richblack-900" : "border-2 border-richblack-500"}`}>
                      {completed.includes(item._id) && <HiCheck aria-label="Done" className="animate-pop" />}
                    </span>
                    {item.title}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </aside>
      {reviewing && <ReviewDialog courseId={courseId} courseName={course.courseName} onClose={() => setReviewing(false)} />}
    </div>
  );
}
