import { createSlice } from "@reduxjs/toolkit";
import { readStored } from "../utils/storage";

// Guests get a token too, so routing and role checks treat them like any other user.
// The API layer sees this prefix and answers in the browser instead of calling the server.
const GUEST_PREFIX = "guest-";
const TEST_PREFIX = "test-"; // accounts of a preview, which behave like members

const authSlice = createSlice({
  name: "auth",
  initialState: {
    signupData: null, // kept between the sign-up form and the email code page
    token: readStored("token", null),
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

export const guestToken = (accountType) => `${GUEST_PREFIX}${accountType.toLowerCase()}`;
export const testToken = (accountType) => `${TEST_PREFIX}${accountType.toLowerCase()}`;
export const isGuestToken = (token) => typeof token === "string" && token.startsWith(GUEST_PREFIX);
export const selectIsGuest = (state) => isGuestToken(state.auth.token);

export const { setSignupData, setToken } = authSlice.actions;
export default authSlice.reducer;
