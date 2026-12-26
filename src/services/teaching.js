import { api } from "./apiconnector";

// Making courses, and how they are doing.

// Uploads travel as forms. Lists are sent as JSON, and whatever is not set stays as it is.
const toForm = (fields) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) form.append(name, Array.isArray(value) ? JSON.stringify(value) : value);
  }
  return form;
};

export const listOwnCourses = () => api.get("/course/getInstructorCourses");
export const getTeachingStats = () => api.get("/profile/instructorDashboard");

export const createCourse = (fields) => api.post("/course/createCourse", toForm(fields));
export const updateCourse = (courseId, fields) => api.post("/course/editCourse", toForm({ courseId, ...fields }));
export const deleteCourse = (courseId) => api.delete("/course/deleteCourse", { courseId });

export const addSection = (courseId, sectionName) => api.post("/course/addSection", { courseId, sectionName });
export const renameSection = (courseId, { _id: sectionId, sectionName }) => api.post("/course/updateSection", { courseId, sectionId, sectionName });
export const deleteSection = (courseId, sectionId) => api.post("/course/deleteSection", { courseId, sectionId });

export const addLecture = (sectionId, fields) => api.post("/course/addSubSection", toForm({ sectionId, ...fields }));
export const updateLecture = (sectionId, subSectionId, fields) => api.post("/course/updateSubSection", toForm({ sectionId, subSectionId, ...fields }));
export const deleteLecture = (sectionId, subSectionId) => api.post("/course/deleteSubSection", { sectionId, subSectionId });
