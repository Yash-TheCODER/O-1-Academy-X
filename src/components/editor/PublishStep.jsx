import toast from "react-hot-toast";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import { COURSE_STATUS } from "../../utils/constants";
import { formatPrice, plural } from "../../utils/format";
import { imageUrl } from "../../utils/media";
import Button from "../ui/Button";

export default function PublishStep({ course, onChange }) {
  const isPublished = course.status === COURSE_STATUS.PUBLISHED;
  const [setStatus, busy] = useAction(async (status) => {
    const body = new FormData();
    body.append("courseId", course._id);
    body.append("status", status);
    const { data } = await api.post("/course/editCourse", body);
    onChange(data);
    toast.success(status === COURSE_STATUS.PUBLISHED ? "Your course is live" : "Hidden from the catalog");
  });
  const lectures = course.courseContent.reduce((sum, section) => sum + section.subSection.length, 0);

  return (
    <div className="panel grid overflow-hidden md:grid-cols-2">
      <img src={imageUrl(course.thumbnail, 900)} alt="" className="aspect-video h-full w-full object-cover" />
      <div className="flex flex-col items-start justify-center gap-3 p-6 sm:p-8">
        <h2 className="text-3xl font-extrabold tracking-tight">{course.courseName}</h2>
        <p>{formatPrice(course.price)}, {plural(course.courseContent.length, "section")}, {plural(lectures, "lecture")}</p>
        {isPublished ? (
          <>
            <p className="font-medium text-caribbeangreen-100">It is live in the catalog.</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Button to={`/courses/${course._id}`}>See it</Button>
              <Button variant="secondary" busy={busy} onClick={() => setStatus(COURSE_STATUS.DRAFT)}>Unpublish</Button>
            </div>
          </>
        ) : (
          <>
            <p>Only you can see it now. Publishing puts it in the catalog, and you can unpublish at any time.</p>
            <Button size="lg" className="mt-2" busy={busy} onClick={() => setStatus(COURSE_STATUS.PUBLISHED)}>{busy ? "Publishing" : "Publish course"}</Button>
          </>
        )}
      </div>
    </div>
  );
}
