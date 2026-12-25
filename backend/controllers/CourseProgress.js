const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Section = require("../models/Section");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

exports.updateCourseProgress = asyncHandler(async (req, res) => {
  const { courseId, subsectionId } = req.body;
  const course = await Course.findById(courseId, "courseContent").lean();
  const belongs = course && (await Section.exists({ _id: { $in: course.courseContent }, subSection: subsectionId }));
  if (!belongs) throw new ApiError(404, "We could not find that lecture");

  // $addToSet makes this safe to repeat, for example from two open tabs.
  const progress = await CourseProgress.findOneAndUpdate(
    { courseID: courseId, userId: req.user.id },
    { $addToSet: { completedVideos: subsectionId } },
    { returnDocument: "after" }
  );
  if (!progress) throw new ApiError(403, "Enroll in this course to track progress");

  if (!progress.completedAt) {
    const sections = await Section.find({ _id: { $in: course.courseContent } }, "subSection").lean();
    const completed = new Set(progress.completedVideos.map(String));
    if (sections.flatMap((section) => section.subSection).every((lecture) => completed.has(String(lecture)))) {
      await CourseProgress.updateOne({ _id: progress._id }, { completedAt: new Date() });
    }
  }

  res.json({ success: true, message: "Progress saved", data: { completedVideos: progress.completedVideos } });
});
