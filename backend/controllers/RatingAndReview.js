const Course = require("../models/Course");
const RatingAndReview = require("../models/RatingAndReview");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const cache = require("../utils/cache");

exports.createRating = asyncHandler(async (req, res) => {
  const { rating, review, courseId } = req.body;
  const user = req.user.id;
  if (!(await Course.exists({ _id: courseId, studentsEnrolled: user }))) throw new ApiError(403, "Enroll in this course to review it");
  if (await RatingAndReview.exists({ user, course: courseId })) throw new ApiError(409, "You have already reviewed this course");

  const created = await RatingAndReview.create({ rating, review, course: courseId, user });
  await Course.updateOne({ _id: courseId }, { $addToSet: { ratingAndReviews: created._id } });
  cache.forget("reviews");

  res.status(201).json({ success: true, message: "Thanks for your review", ratingReview: created });
});

exports.getAllRating = asyncHandler(async (req, res) => {
  const reviews = await cache.remember("reviews", 5 * 60 * 1000, async () => {
    const latest = await RatingAndReview.find({})
      .sort({ rating: -1, _id: -1 })
      .limit(20)
      .populate("user", "firstName lastName image")
      .populate("course", "courseName")
      .lean();
    return latest.filter((review) => review.user && review.course);
  });
  res.json({ success: true, data: reviews });
});
