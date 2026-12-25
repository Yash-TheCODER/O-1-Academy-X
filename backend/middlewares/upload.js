const fs = require("fs/promises");
const os = require("os");
const fileUpload = require("express-fileupload");

const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

// Express never deletes upload temp files, so remove them once the response is done,
// whether the upload succeeded, failed validation or threw.
const cleanUp = (req, res, next) => {
  res.on("close", () => {
    for (const file of Object.values(req.files ?? {}).flat()) fs.unlink(file.tempFilePath).catch(() => {});
  });
  next();
};

// Used per route, after auth, so an anonymous request cannot write files to disk.
exports.upload = [
  fileUpload({
    useTempFiles: true,
    tempFileDir: os.tmpdir(),
    limits: { fileSize: MAX_UPLOAD_BYTES },
    abortOnLimit: true,
    responseOnLimit: JSON.stringify({ success: false, message: "That file is too large (200 MB max)" }),
  }),
  cleanUp,
];
