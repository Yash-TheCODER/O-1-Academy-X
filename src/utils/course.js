// Fills in what an older server leaves out, so that pages can rely on it. The site and the API
// are deployed separately, and for a while one of them is always the older one.
export const completeCourse = (course) => {
  const courseContent = (course.courseContent ?? []).map((section) => ({ ...section, subSection: section.subSection ?? [] }));
  const reviews = (course.ratingAndReviews ?? []).filter((review) => review.user);
  const average = reviews.length ? reviews.reduce((sum, { rating }) => sum + Number(rating), 0) / reviews.length : 0;
  return {
    ...course,
    courseContent,
    ratingAndReviews: reviews,
    totalLectures: course.totalLectures ?? courseContent.reduce((sum, { subSection }) => sum + subSection.length, 0),
    studentCount: course.studentCount ?? course.studentsEnrolled?.length ?? 0,
    ratingCount: course.ratingCount ?? reviews.length,
    averageRating: course.averageRating ?? average,
  };
};

// The one lecture that everyone may watch.
export const previewLecture = (course) => course.courseContent.flatMap((section) => section.subSection).find((lecture) => lecture.isPreview);
