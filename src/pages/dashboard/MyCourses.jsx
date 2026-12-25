import { useState } from "react";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import PageHeading from "../../components/ui/PageHeading";
import { EmptyState, RequestState } from "../../components/ui/States";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import { COURSE_STATUS } from "../../utils/constants";
import { formatDate, formatPrice, plural } from "../../utils/format";
import { imageUrl } from "../../utils/media";

export default function MyCourses() {
  usePageTitle("Courses");
  const request = useRequest(() => api.get("/course/getInstructorCourses"));
  const [deleting, setDeleting] = useState(null);
  const [remove, busy] = useAction(
    async () => {
      await api.delete("/course/deleteCourse", { courseId: deleting._id });
      setDeleting(null);
      request.reload();
    },
    { success: "Course deleted" }
  );

  return (
    <>
      <PageHeading title="Courses"><Button to="/dashboard/add-course">New course</Button></PageHeading>
      <RequestState request={request}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState title="No courses yet" action={<Button to="/dashboard/add-course">Create a course</Button>} />
          ) : (
            <ul className="divide-y divide-richblack-700 border-y border-richblack-700">
              {data.map((course) => (
                <li key={course._id} className="flex flex-wrap items-center gap-5 py-5">
                  <img src={imageUrl(course.thumbnail, 320)} alt="" loading="lazy" className="aspect-video w-36 rounded-md object-cover" />
                  <div className="min-w-52 flex-1">
                    <h2 className="text-xl font-bold">{course.courseName}</h2>
                    <p className="mt-1 text-sm">
                      {course.status === COURSE_STATUS.PUBLISHED ? <span className="font-medium text-caribbeangreen-100">Published</span> : <span className="font-medium text-yellow-50">Draft</span>}
                      {`, created ${formatDate(course.createdAt)}`}
                    </p>
                    <p className="mt-1 text-sm">{formatPrice(course.price)}, {plural(course.studentCount, "student")}, {plural(course.totalLectures, "lesson")}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button to={`/dashboard/edit-course/${course._id}`} size="sm" variant="secondary" aria-label={`Edit ${course.courseName}`}>Edit</Button>
                    {course.studentCount === 0 && <Button size="sm" variant="ghost" onClick={() => setDeleting(course)} aria-label={`Delete ${course.courseName}`}>Delete</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </RequestState>
      {deleting && (
        <ConfirmDialog title={`Delete ${deleting.courseName}?`} confirmLabel="Delete course" danger busy={busy} onConfirm={remove} onClose={() => setDeleting(null)}>
          All of its sections and lectures are deleted too. This cannot be undone.
        </ConfirmDialog>
      )}
    </>
  );
}
