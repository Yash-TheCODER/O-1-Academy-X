import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { HiChevronDown, HiLockClosed, HiPlay } from "react-icons/hi2";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useParams } from "react-router-dom";
import { prefetchCourse, previewLecture } from "../components/course/coursePreview";
import RichText from "../components/course/RichText";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/States";
import { Stars } from "../components/ui/Stars";
import { useCheckout } from "../hooks/useCheckout";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { enterGuestMode } from "../services/session";
import { addToCart, selectInCart } from "../slices/cartSlice";
import { completeTask } from "../slices/guestSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { formatDate, formatPrice, fullName, plural } from "../utils/format";
import { imageUrl } from "../utils/media";

const clock = (seconds) => {
  const total = Math.round(parseFloat(seconds) || 0);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
const toLines = (text = "") => text.split("\n").map((line) => line.trim()).filter(Boolean);

function Curriculum({ course, onPreview }) {
  return (
    <div className="panel divide-y divide-richblack-700 overflow-hidden">
      {course.courseContent.map((section, i) => (
        <details key={section._id} open={i === 0} className="group">
          <summary className="flex cursor-pointer items-center gap-3 px-5 py-4 font-semibold text-richblack-5 hover:bg-richblack-700">
            <HiChevronDown className="shrink-0 transition group-open:rotate-180" />
            {section.sectionName}
            <span className="ml-auto shrink-0 text-sm font-normal text-richblack-200">{plural(section.subSection.length, "lesson")}</span>
          </summary>
          <ul className="pb-2">
            {section.subSection.map((lecture) => (
              <li key={lecture._id}>
                {lecture.isPreview ? (
                  <button type="button" onClick={onPreview} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-richblack-700">
                    <HiPlay className="shrink-0 text-yellow-50" />
                    <span className="text-richblack-5">{lecture.title}</span>
                    <span className="link shrink-0 text-sm">Watch free</span>
                    <span className="ml-auto font-mono text-sm">{clock(lecture.timeDuration)}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-3 px-5 py-2.5">
                    <HiLockClosed aria-label="Locked" className="shrink-0 text-richblack-300" />
                    {lecture.title}
                    <span className="ml-auto font-mono text-sm">{clock(lecture.timeDuration)}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

export default function CourseDetails() {
  const { courseId } = useParams();
  // The card that was clicked already has the title, price and cover. Show them at once.
  const card = useLocation().state?.card;
  const token = useSelector((state) => state.auth.token);
  const request = useRequest(() => prefetchCourse(courseId), [courseId, token]);
  const inCart = useSelector(selectInCart(courseId));
  const { checkout, busy, dialog } = useCheckout();
  const [previewing, setPreviewing] = useState(false);
  const dispatch = useDispatch();

  const loaded = request.data?.data;
  const course = loaded?.courseDetails ?? (card?._id === courseId ? card : null);
  usePageTitle(course?.courseName ?? "Course");

  useEffect(() => {
    if (loaded) dispatch(completeTask("open-course"));
  }, [loaded, dispatch]);

  // Real courses have a database id. Anything else is a link that someone copied in guest mode.
  if (request.error && !/^[a-f\d]{24}$/i.test(courseId)) {
    const openAsGuest = async () => {
      await dispatch(enterGuestMode(ACCOUNT_TYPE.STUDENT));
      request.reload();
    };
    return (
      <div className="page py-16">
        <EmptyState title="This is a sample course" action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={openAsGuest}>Open it in guest mode</Button><Button to="/catalog" variant="secondary">See all courses</Button></div>}>
          The link comes from guest mode, so it only works there.
        </EmptyState>
      </div>
    );
  }
  if (request.error) return <ErrorState error={request.error} onRetry={request.reload} />;
  if (!course) return <PageLoader />;

  const preview = loaded && previewLecture(course);
  const share = () =>
    navigator.clipboard.writeText(window.location.href).then(
      () => toast.success("Link copied"),
      () => toast.error("Your browser did not allow copying. Copy the address bar instead")
    );
  const add = () => {
    dispatch(addToCart(course));
    toast.success("Added to your cart");
  };

  return (
    <>
      <div className="border-b border-richblack-700 bg-richblack-800">
        <div className="page grid gap-8 py-8 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-14 lg:py-14">
          <button type="button" onClick={() => setPreviewing(true)} disabled={!preview} aria-label="Watch the first lesson free"
            className="group relative aspect-video overflow-hidden rounded-xl bg-richblack-700 lg:order-2" style={{ viewTransitionName: "course-cover" }}>
            <img src={imageUrl(course.thumbnail, 1000)} alt="" className="h-full w-full object-cover transition duration-500 group-enabled:group-hover:scale-105" />
            {preview && (
              <span className="absolute bottom-4 left-4 flex animate-rise items-center gap-2 rounded-md bg-richblack-900 px-4 py-2.5 font-semibold text-richblack-5 transition group-hover:bg-yellow-50 group-hover:text-richblack-900">
                <HiPlay /> First lesson free
              </span>
            )}
          </button>

          <div>
            <h1 className="text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">{course.courseName}</h1>
            <p className="mt-4 text-lg">{course.courseDescription}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {course.ratingCount > 0 && <span className="flex items-center gap-2"><Stars value={course.averageRating} size={18} /> {course.averageRating.toFixed(1)} from {plural(course.ratingCount, "review")}</span>}
              <span>{plural(course.studentCount ?? 0, "student")}</span>
              {course.instructor && <span>By {fullName(course.instructor)}</span>}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {!loaded ? (
                <span className="skeleton h-14 w-64" />
              ) : loaded.isEnrolled ? (
                <Button to={`/view-course/${courseId}`} size="lg">Continue learning</Button>
              ) : loaded.isOwner ? (
                <Button to={`/dashboard/edit-course/${courseId}`} size="lg">Edit this course</Button>
              ) : (
                <>
                  <span className="mr-2 font-display text-4xl font-bold text-richblack-5">{formatPrice(course.price)}</span>
                  <Button size="lg" busy={busy} onClick={() => checkout([courseId])}>{course.price > 0 ? "Buy now" : "Enroll for free"}</Button>
                  {course.price > 0 && (inCart ? <Button to="/cart" size="lg" variant="secondary">Go to cart</Button> : <Button size="lg" variant="secondary" onClick={add}>Add to cart</Button>)}
                </>
              )}
            </div>
            <p className="mt-4 text-sm text-richblack-200">
              {course.price > 0 && !loaded?.isEnrolled && "Refundable for 30 days, until half of it is done. "}
              <button type="button" onClick={share} className="link">Copy link</button>
            </p>
          </div>
        </div>
      </div>

      {loaded && (
        <div className="page grid animate-rise gap-12 py-12 lg:grid-cols-[1.6fr_1fr]">
          <div className="grid gap-12">
            <section>
              <h2 className="text-3xl font-bold">What you will be able to do</h2>
              <ul className="mt-4 grid gap-3 text-lg">
                {toLines(course.whatYouWillLearn ?? "").map((line) => <li key={line} className="border-l-4 border-yellow-50 pl-4">{line}</li>)}
              </ul>
            </section>
            <section>
              <h2 className="text-3xl font-bold">Lessons</h2>
              <p className="mb-4 mt-1">{plural(course.totalLectures, "lesson")}{preview?.notes && ", each with a short clip, notes and a question"}. {loaded.totalDuration} of video.</p>
              <Curriculum course={course} onPreview={() => setPreviewing(true)} />
            </section>
            <section>
              <h2 className="text-3xl font-bold">Reviews</h2>
              {course.ratingAndReviews.length === 0 ? (
                <p className="mt-3">No reviews yet. Finish the course and write the first one.</p>
              ) : (
                <ul className="mt-5 grid gap-6">
                  {course.ratingAndReviews.slice(0, 10).map((review) => (
                    <li key={review._id} className="flex gap-4">
                      <Avatar person={review.user} size={44} />
                      <div>
                        <p className="flex flex-wrap items-center gap-x-3 font-medium text-richblack-5">{fullName(review.user)} <Stars value={review.rating} /></p>
                        <p className="mt-1">{review.review}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid content-start gap-10">
            <section>
              <h2 className="text-2xl font-bold">Your instructor</h2>
              <div className="mt-4 flex items-center gap-4">
                <Avatar person={course.instructor} size={56} />
                <p className="text-lg font-semibold text-richblack-5">{fullName(course.instructor)}</p>
              </div>
              {course.instructor?.additionalDetails?.about && <p className="mt-3">{course.instructor.additionalDetails.about}</p>}
            </section>
            <section>
              <h2 className="text-2xl font-bold">Before you start</h2>
              <ul className="mt-3 grid list-disc gap-1.5 pl-5 marker:text-richblack-400">{course.instructions?.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
            <p className="text-sm text-richblack-200">Published {formatDate(course.createdAt)}</p>
          </div>
        </div>
      )}

      {previewing && (
        <Modal title={preview.title} onClose={() => setPreviewing(false)} width="max-w-3xl">
          <video src={preview.videoUrl} controls autoPlay playsInline className="aspect-video w-full rounded-md bg-richblack-900" />
          <p className="mt-4 text-richblack-5">{preview.description}</p>
          {preview.notes?.map((note) => <p key={note} className="mt-3"><RichText>{note}</RichText></p>)}
        </Modal>
      )}
      {dialog}
    </>
  );
}
