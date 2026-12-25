const mongoose = require("mongoose");

exports.connect = async (url = process.env.MONGODB_URL) => {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 10000, maxPoolSize: 20 });
  console.log("Database connected");

  // Unique indexes enforce the rules around money. If old data stops one from being built, say so.
  for (const model of Object.values(mongoose.models)) {
    model.init().catch((error) => console.error(`Could not build the indexes of ${model.modelName}: ${error.message}`));
  }
};
