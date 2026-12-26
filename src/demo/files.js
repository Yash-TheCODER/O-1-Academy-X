import { RequestError } from "../services/RequestError";

// Forms, pictures and videos, read in the browser instead of uploaded.

export const readForm = (body) => (body instanceof FormData ? Object.fromEntries(body) : { ...body });
export const parseCourseForm = (body) => {
  const form = readForm(body);
  const fields = {};
  for (const key of ["courseName", "courseDescription", "whatYouWillLearn", "category", "status"]) {
    if (form[key] !== undefined) fields[key] = form[key];
  }
  for (const key of ["tag", "instructions"]) if (form[key] !== undefined) fields[key] = JSON.parse(form[key]);
  if (form.price !== undefined) fields.price = Number(form.price);
  return { fields, courseId: form.courseId, thumbnail: form.thumbnailImage };
};

// Shrinks a picked image to a data URL small enough for localStorage.
export const readImage = async (file) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 800 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.8);
};
export const readVideo = (file) =>
  new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const videoUrl = URL.createObjectURL(file);
    video.onloadedmetadata = () => resolve({ videoUrl, timeDuration: `${video.duration}` });
    video.onerror = () => reject(new RequestError("That video could not be read. Try an MP4 file", 400));
    video.src = videoUrl;
  });
