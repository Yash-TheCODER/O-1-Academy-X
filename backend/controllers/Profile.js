const mongoose = require("mongoose");
const Course = require("../models/Course");
const CourseProgress = require("../models/CourseProgress");
const Profile = require("../models/Profile");
const RatingAndReview = require("../models/RatingAndReview");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const cache = require("../utils/cache");
const { instructorBalance } = require("../services/ledgerService");
const { uploadToCloudinary } = require("../utils/imageUploader");
const { convertSecondsToDuration } = require("../utils/secToDuration");

const loadUser = async (id) => {
  const user = await User.findById(id).populate("additionalDetails");
  if (!user) throw new ApiError(401, "This account no longer exists");
  return user;
};

exports.getAllUserDetails = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await loadUser(req.user.id) });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { firstName, lastName, ...details } = req.body;
  const user = await loadUser(req.user.id);
  await User.updateOne({ _id: user._id }, { firstName, lastName });
  await Profile.updateOne({ _id: user.additionalDetails?._id }, { ...details, contactNumber: details.contactNumber || null });

  res.json({ success: true, message: "Profile updated", updatedUserDetails: await loadUser(req.user.id) });
});

exports.updateDisplayPicture = asyncHandler(async (req, res) => {
  if (!req.files?.displayPicture) throw new ApiError(400, "Choose an image first");
  const image = await uploadToCloudinary(req.files.displayPicture, { type: "image", height: 1000, quality: 80 });
  await User.updateOne({ _id: req.user.id }, { image: image.secure_url });
  res.json({ success: true, message: "Profile picture updated", data: await loadUser(req.user.id) });
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  const user = await loadUser(req.user.id);
  if (await Course.exists({ instructor: user._id })) {
    throw new ApiError(409, "Delete your courses first, so students are not left with a course that has no instructor");
  }
  if ((await instructorBalance(user._id)).balance > 0) throw new ApiError(409, "Withdraw your earnings before you delete your account");

  const reviewIds = await RatingAndReview.find({ user: user._id }).distinct("_id");
  await Course.updateMany(
    { $or: [{ studentsEnrolled: user._id }, { ratingAndReviews: { $in: reviewIds } }] },
    { $pull: { studentsEnrolled: user._id, ratingAndReviews: { $in: reviewIds } } }
  );
  await RatingAndReview.deleteMany({ user: user._id });
  await CourseProgress.deleteMany({ userId: user._id });
  await Profile.deleteOne({ _id: user.additionalDetails?._id });
  await user.deleteOne();
  cache.forget("reviews");

  res.json({ success: true, message: "Account deleted" });
});

exports.getEnrolledCourses = asyncHandler(async (req, res) => {
  const [user, progress] = await Promise.all([
    User.findById(req.user.id)
      .populate({
        path: "courses",
        select: "courseName courseDescription thumbnail courseContent instructor",
        populate: [
          { path: "courseContent", populate: { path: "subSection", select: "title timeDuration" } },
          { path: "instructor", select: "firstName lastName" },
        ],
      })
      .lean(),
    CourseProgress.find({ userId: req.user.id }).lean(),
  ]);
  if (!user) throw new ApiError(401, "This account no longer exists");

  const progressByCourse = new Map(progress.map((p) => [String(p.courseID), p]));
  const data = user.courses.map((course) => {
    const lectures = course.courseContent.flatMap((section) => section.subSection);
    const saved = progressByCourse.get(String(course._id));
    const completed = new Set(saved?.completedVideos.map(String));
    const done = lectures.filter((lecture) => completed.has(String(lecture._id))).length;
    return {
      ...course,
      totalLectures: lectures.length,
      completedLectures: done,
      completedVideos: [...completed],
      completedAt: saved?.completedAt ?? null,
      totalDuration: convertSecondsToDuration(lectures.reduce((sum, l) => sum + (parseFloat(l.timeDuration) || 0), 0)),
      progressPercentage: lectures.length ? Math.round((done / lectures.length) * 100) : 0,
    };
  });

  res.json({ success: true, data });
});

const TREND_MONTHS = 6;

exports.instructorDashboard = asyncHandler(async (req, res) => {
  const instructor = new mongoose.Types.ObjectId(req.user.id);
  const courses = await Course.aggregate([
    { $match: { instructor } },
    { $project: { courseName: 1, price: { $ifNull: ["$price", 0] }, totalStudentsEnrolled: { $size: { $ifNull: ["$studentsEnrolled", []] } } } },
    { $addFields: { totalAmountGenerated: { $multiply: ["$price", "$totalStudentsEnrolled"] } } },
  ]);

  // A progress record is created at enrollment, and its ObjectId carries that time,
  // so the trend also covers students who enrolled before orders were stored.
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (TREND_MONTHS - 1), 1));
  const counts = await CourseProgress.aggregate([
    {
      $match: {
        courseID: { $in: courses.map((course) => course._id) },
        _id: { $gte: mongoose.Types.ObjectId.createFromTime(start.getTime() / 1000) },
      },
    },
    { $group: { _id: { $dateToString: { format: "%Y-%m", date: { $toDate: "$_id" } } }, count: { $sum: 1 } } },
  ]);
  const countByMonth = new Map(counts.map(({ _id, count }) => [_id, count]));
  const monthly = Array.from({ length: TREND_MONTHS }, (_, i) => {
    const month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1)).toISOString().slice(0, 7);
    return { month, enrollments: countByMonth.get(month) || 0 };
  });

  res.json({ success: true, courses, monthly });
});
