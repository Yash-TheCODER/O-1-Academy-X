const mongoose = require("mongoose");

exports.connect = async (url = process.env.MONGODB_URL) => {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 10000, maxPoolSize: 20 });
  console.log("Database connected");
};
