import { RequestError } from "../services/RequestError";
import content from "./content.json";
import { db, lecturesOf, toPerson } from "./database";

// Finds courses in the guest's data, and gives them the shape that the server would send.

export const secondsOf = (course) => lecturesOf(course).reduce((sum, lecture) => sum + (parseFloat(lecture.timeDuration) || 0), 0);
export const formatDuration = (total) => {
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), Math.floor(total % 60)];
  if (h) return `${h}h ${m}m`;
  return m ? `${m}m ${s}s` : `${s}s`;
};
export const studentCount = (course) => course.sampleStudents + (db.enrollments[course._id] ? 1 : 0);
const averageRating = ({ ratingAndReviews: reviews }) =>
  reviews.length ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10 : 0;
export const personOf = (id) => {
  const { _id, firstName, lastName, image } =
    Object.values(db.users).find((user) => user._id === id) ?? toPerson(content.instructors.find((person) => person.id === id));
  return { _id, firstName, lastName, image };
};
export const categoryOf = (id) => {
  const { name, description } = content.categories.find((category) => category.id === id);
  return { _id: id, name, description };
};

export const toCard = (course) => ({
  _id: course._id,
  courseName: course.courseName,
  level: course.level,
  courseDescription: course.courseDescription,
  price: course.price,
  thumbnail: course.thumbnail,
  tag: course.tag,
  status: course.status,
  createdAt: course.createdAt,
  instructor: personOf(course.instructor),
  category: categoryOf(course.category),
  studentCount: studentCount(course),
  averageRating: averageRating(course),
  ratingCount: course.ratingAndReviews.length,
  totalLectures: lecturesOf(course).length,
  totalDuration: formatDuration(secondsOf(course)),
});

export const toFullCourse = ({ sampleStudents, ...course }) => ({
  ...course,
  instructor: {
    ...personOf(course.instructor),
    additionalDetails: { about: content.instructors.find((person) => person.id === course.instructor)?.about ?? "" },
  },
  category: categoryOf(course.category),
  studentCount: studentCount({ ...course, sampleStudents }),
  averageRating: averageRating(course),
  ratingCount: course.ratingAndReviews.length,
  totalLectures: lecturesOf(course).length,
});

export const lockLectures = (course) => {
  const [first] = lecturesOf(course);
  return {
    ...course,
    courseContent: course.courseContent.map((section) => ({
      ...section,
      subSection: section.subSection.map(({ videoUrl, notes, quiz, ...lecture }) =>
        lecture._id === first._id ? { ...lecture, isPreview: true, videoUrl, notes, quiz } : { ...lecture, isPreview: false }
      ),
    })),
  };
};

export const findCourse = (id) => {
  const course = db.courses.find(({ _id }) => _id === id);
  if (!course) throw new RequestError("We could not find that course", 404);
  return course;
};
export const findOwnCourse = (id, user) => {
  const course = findCourse(id);
  if (course.instructor !== user._id) throw new RequestError("You can only change your own courses", 403);
  return course;
};
export const findOwnSection = (id, user) => {
  const course = db.courses.find((c) => c.instructor === user._id && c.courseContent.some((section) => section._id === id));
  if (!course) throw new RequestError("We could not find that section", 404);
  return course.courseContent.find((section) => section._id === id);
};
