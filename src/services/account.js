import { api } from "./apiconnector";

// Making, changing and closing an account. Logging in and out is in session.js.

export const sendCode = (email) => api.post("/auth/sendotp", { email });
export const signUp = (person, otp) => api.post("/auth/signup", { ...person, confirmPassword: person.password, otp });

export const sendResetLink = (email) => api.post("/auth/reset-password-token", { email });
export const resetPassword = (token, password) => api.post("/auth/reset-password", { token, password, confirmPassword: password });
export const changePassword = ({ oldPassword, newPassword }) => api.post("/auth/changepassword", { oldPassword, newPassword });

export const updateProfile = (profile) => api.put("/profile/updateProfile", profile);
export const updatePhoto = (file) => {
  const form = new FormData();
  form.append("displayPicture", file);
  return api.put("/profile/updateDisplayPicture", form);
};
export const deleteAccount = () => api.delete("/profile/deleteProfile");

export const contactUs = (message) => api.post("/reach/contact", message);
