import { findCourse, formatDuration, secondsOf, toFullCourse } from "../courseViews";
import { db, lecturesOf } from "../database";
import { readImage } from "../files";

export const profileRoutes = {
  "GET /profile/getUserDetails": ({ user }) => ({ data: user }),
  "GET /profile/getEnrolledCourses": () => ({
    data: Object.entries(db.enrollments).map(([courseId, { completed, completedAt }]) => {
      const course = findCourse(courseId);
      const lectures = lecturesOf(course);
      const done = lectures.filter((lecture) => completed.includes(lecture._id)).length;
      return {
        ...toFullCourse(course),
        completedVideos: completed,
        completedLectures: done,
        completedAt,
        totalDuration: formatDuration(secondsOf(course)),
        progressPercentage: lectures.length ? Math.round((done / lectures.length) * 100) : 0,
      };
    }),
  }),
  "PUT /profile/updateProfile": ({ body, user }) => {
    const { firstName, lastName, ...details } = body;
    Object.assign(user, { firstName, lastName, additionalDetails: { ...user.additionalDetails, ...details } });
    return { updatedUserDetails: user };
  },
  "PUT /profile/updateDisplayPicture": async ({ body, user }) => {
    user.image = await readImage(body.get("displayPicture"));
    return { data: user };
  },
};
