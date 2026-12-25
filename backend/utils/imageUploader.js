const cloudinary = require("cloudinary").v2;
const ApiError = require("./ApiError");

// Uploads a file received by the upload middleware to Cloudinary.
exports.uploadToCloudinary = async (file, { type, height, quality } = {}) => {
  if (type && !file.mimetype?.startsWith(`${type}/`)) throw new ApiError(400, `Please upload a valid ${type} file`);

  return cloudinary.uploader.upload(file.tempFilePath, {
    folder: process.env.FOLDER_NAME,
    resource_type: "auto",
    ...(height && { height }),
    ...(quality && { quality }),
  });
};
