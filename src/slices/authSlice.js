import { createSlice } from "@reduxjs/toolkit";
import { ACCOUNT_TYPE } from "../utils/constants";
import { readStored } from "../utils/storage";

const saved = readStored("token", null);

const authSlice = createSlice({
  name: "auth",
  initialState: {
    signupData: null, // kept between the sign-up form and the email code page
    token: typeof saved === "string" && !saved.startsWith("guest-") ? saved : null,
  },
  reducers: {
    setSignupData(state, action) {
      state.signupData = action.payload;
    },
    setToken(state, action) {
      state.token = action.payload;
    },
  },
});

// Without an account you are in the sandbox: the whole product, with sample data that lives
// in this browser. There is no guest mode to find or enter, it is simply how the site opens.
export const SANDBOX_USER = {
  _id: "visitor", firstName: "Sandbox", lastName: "Visitor", email: "visitor@example.com", accountType: ACCOUNT_TYPE.STUDENT,
  image: null, additionalDetails: {},
};
export const selectIsSandbox = (state) => !state.auth.token;
export const selectUser = (state) => (state.auth.token ? state.profile.user : SANDBOX_USER);

export const { setSignupData, setToken } = authSlice.actions;
export default authSlice.reducer;
