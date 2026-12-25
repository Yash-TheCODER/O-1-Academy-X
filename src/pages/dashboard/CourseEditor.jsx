import { useParams, useSearchParams } from "react-router-dom";
import DetailsStep from "../../components/editor/DetailsStep";
import LessonsStep from "../../components/editor/LessonsStep";
import PublishStep from "../../components/editor/PublishStep";
import PageHeading from "../../components/ui/PageHeading";
import { RequestState } from "../../components/ui/States";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";

const STEPS = ["Details", "Lessons", "Publish"];

function Editor({ course, onChange, onReload }) {
  // The step is in the URL, so a reload in the middle of the work loses nothing.
  const [params, setParams] = useSearchParams();
  const step = course ? Math.min(3, Math.max(1, Number(params.get("step")) || 1)) : 1;
  const goTo = (next) => setParams({ step: String(next) });

  return (
    <>
      <ol className="mb-10 grid grid-cols-3 gap-2">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={!course} onClick={() => goTo(i + 1)} aria-current={step === i + 1 ? "step" : undefined}
              className={`w-full border-t-4 pt-3 text-left font-semibold transition ${step >= i + 1 ? "border-yellow-50 text-richblack-5" : "border-richblack-600"}`}>
              {i + 1}. {label}
            </button>
          </li>
        ))}
      </ol>
      {step === 1 && <DetailsStep course={course} onSaved={() => { onReload(); goTo(2); }} />}
      {step === 2 && <LessonsStep course={course} onChange={onChange} onNext={() => goTo(3)} />}
      {step === 3 && <PublishStep course={course} onChange={onChange} />}
    </>
  );
}

export default function CourseEditor() {
  const { courseId } = useParams();
  usePageTitle(courseId ? "Edit course" : "New course");
  const request = useRequest(async () => (courseId ? (await api.post("/course/getFullCourseDetails", { courseId })).data.courseDetails : "new"), [courseId]);

  return (
    <>
      <PageHeading title={courseId ? "Edit course" : "New course"} />
      <RequestState request={request}>
        {(course) => <Editor course={course === "new" ? null : course} onChange={request.setData} onReload={request.reload} />}
      </RequestState>
    </>
  );
}
