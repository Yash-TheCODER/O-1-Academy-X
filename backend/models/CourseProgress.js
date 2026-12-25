const mongoose = require("mongoose")

const courseProgress = new mongoose.Schema({
  courseID: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
  },
  completedVideos: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubSection",
    },
  ],
  completedAt: Date, // set once, when the last lecture is finished
})

courseProgress.index({ userId: 1, courseID: 1 }, { unique: true })

module.exports = mongoose.model("courseProgress", courseProgress)