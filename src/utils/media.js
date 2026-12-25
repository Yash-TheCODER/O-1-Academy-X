// Asks Cloudinary for a resized, compressed version instead of the original upload.
// Other URLs (sample covers, data URLs) are returned unchanged.
export const imageUrl = (url, width) =>
  url?.includes("res.cloudinary.com") ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
