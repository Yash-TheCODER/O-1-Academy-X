import { RequestError } from "../../services/RequestError";
import { COURSE_STATUS } from "../../utils/constants";
import { findCourse, findOwnCourse, findOwnSection, studentCount, toCard, toFullCourse } from "../courseViews";
import { db, newId } from "../database";
import { parseCourseForm, readForm, readImage, readVideo } from "../files";
import { SORTS } from "./courses";

// New enrollments per month for the sample instructor. Adds up to her sample students.
const SAMPLE_TREND = [36, 67, 90, 105, 116, 128];

// Making courses, and how they are doing.
export const teachingRoutes = {
  "GET /course/getInstructorCourses": ({ user }) => ({
    data: db.courses.filter((course) => course.instructor === user._id).map(toCard).sort(SORTS.newest),
  }),

  "POST /course/createCourse": async ({ body, user }) => {
    const { fields, thumbnail } = parseCourseForm(body);
    const course = {
      _id: newId(),
      ...fields,
      status: COURSE_STATUS.DRAFT,
      instructor: user._id,
      thumbnail: await readImage(thumbnail),
      createdAt: new Date().toISOString(),
      sampleStudents: 0,
      ratingAndReviews: [],
      courseContent: [],
    };
    db.courses.push(course);
    return { data: { ...course, category: course.category } };
  },

  "POST /course/editCourse": async ({ body, user }) => {
    const { fields, courseId, thumbnail } = parseCourseForm(body);
    const course = findOwnCourse(courseId, user);
    if (fields.status === COURSE_STATUS.PUBLISHED && course.status !== COURSE_STATUS.PUBLISHED) {
      const { courseContent: sections } = course;
      if (!sections.length || sections.some((section) => !section.subSection.length)) {
        throw new RequestError("Add at least one lecture to every section before you publish", 400);
      }
    }
    if (thumbnail) fields.thumbnail = await readImage(thumbnail);
    Object.assign(course, fields);
    return { data: toFullCourse(course) };
  },

  "DELETE /course/deleteCourse": ({ body, user }) => {
    if (studentCount(findOwnCourse(body.courseId, user)) > 0) {
      throw new RequestError("Students are enrolled in this course. Unpublish it instead", 409);
    }
    db.courses = db.courses.filter((course) => course._id !== body.courseId);
    return {};
  },

  "POST /course/addSection": ({ body, user }) => {
    const course = findOwnCourse(body.courseId, user);
    course.courseContent.push({ _id: newId(), sectionName: body.sectionName, subSection: [] });
    return { data: toFullCourse(course) };
  },
  "POST /course/updateSection": ({ body, user }) => {
    findOwnSection(body.sectionId, user).sectionName = body.sectionName;
    return { data: toFullCourse(findCourse(body.courseId)) };
  },
  "POST /course/deleteSection": ({ body, user }) => {
    const course = findOwnCourse(body.courseId, user);
    course.courseContent = course.courseContent.filter((section) => section._id !== body.sectionId);
    return { data: toFullCourse(course) };
  },

  "POST /course/addSubSection": async ({ body, user }) => {
    const { sectionId, title, description, video } = readForm(body);
    const section = findOwnSection(sectionId, user);
    section.subSection.push({ _id: newId(), title, description, ...(await readVideo(video)) });
    return { data: section };
  },
  "POST /course/updateSubSection": async ({ body, user }) => {
    const { sectionId, subSectionId, video, title, description } = readForm(body);
    const section = findOwnSection(sectionId, user);
    const lecture = section.subSection.find(({ _id }) => _id === subSectionId);
    if (title !== undefined) lecture.title = title;
    if (description !== undefined) lecture.description = description;
    if (video) Object.assign(lecture, await readVideo(video));
    return { data: section };
  },
  "POST /course/deleteSubSection": ({ body, user }) => {
    const section = findOwnSection(body.sectionId, user);
    section.subSection = section.subSection.filter(({ _id }) => _id !== body.subSectionId);
    return { data: section };
  },

  "GET /profile/instructorDashboard": ({ user }) => {
    const own = db.courses.filter((course) => course.instructor === user._id);
    const newStudents = own.filter((course) => db.enrollments[course._id]).length;
    const now = new Date();
    return {
      courses: own.map((course) => ({
        _id: course._id,
        courseName: course.courseName,
        price: course.price,
        totalStudentsEnrolled: studentCount(course),
        totalAmountGenerated: studentCount(course) * course.price,
      })),
      monthly: SAMPLE_TREND.map((count, i) => ({
        month: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (SAMPLE_TREND.length - 1 - i), 1)).toISOString().slice(0, 7),
        enrollments: count + (i === SAMPLE_TREND.length - 1 ? newStudents : 0),
      })),
    };
  },
};
