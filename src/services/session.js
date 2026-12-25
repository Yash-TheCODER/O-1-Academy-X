import { setToken, guestToken, isGuestToken } from "../slices/authSlice";
import { resetCart } from "../slices/cartSlice";
import { resetGuest } from "../slices/guestSlice";
import { setUser } from "../slices/profileSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { api } from "./apiconnector";

const HOME = {
  [ACCOUNT_TYPE.STUDENT]: "/dashboard/enrolled-courses",
  [ACCOUNT_TYPE.INSTRUCTOR]: "/dashboard/instructor",
  [ACCOUNT_TYPE.ADMIN]: "/dashboard/finance",
};
export const homeFor = (accountType) => HOME[accountType] ?? "/";

const wipeDemo = async () => {
  const { resetDemo } = await import("../demo/demoApi");
  resetDemo();
};

export const login = (credentials) => async (dispatch, getState) => {
  const { token, user } = await api.post("/auth/login", credentials);
  dispatch(resetCart()); // sample courses do not exist on the real server
  if (isGuestToken(getState().auth.token)) {
    dispatch(resetGuest());
    await wipeDemo();
  }
  dispatch(setToken(token));
  dispatch(setUser(user));
  return user;
};

export const logout = () => (dispatch) => {
  dispatch(setToken(null));
  dispatch(setUser(null));
  dispatch(resetCart());
};

// Also used to switch roles: the sandbox data stays, so a course published
// as an instructor is there when the guest comes back as a student.
export const enterGuestMode = (accountType, { keepCart = false } = {}) => async (dispatch, getState) => {
  const alreadyGuest = isGuestToken(getState().auth.token);
  if (!alreadyGuest) {
    if (!keepCart) dispatch(resetCart());
    dispatch(resetGuest());
    await wipeDemo();
  }
  const { GUEST_USERS } = await import("../demo/demoApi");
  dispatch(setToken(guestToken(accountType)));
  dispatch(setUser(GUEST_USERS[accountType]));
  dispatch(refreshUser());
};

export const restartGuestMode = () => async (dispatch) => {
  await wipeDemo();
  dispatch(resetCart());
  dispatch(resetGuest());
  dispatch(refreshUser());
};

export const leaveGuestMode = () => async (dispatch) => {
  await wipeDemo();
  dispatch(logout());
  dispatch(resetGuest());
};

// The stored user can be out of date, for example after a change on another device.
export const refreshUser = () => async (dispatch, getState) => {
  const { token } = getState().auth;
  if (!token) return;
  try {
    const { data } = await api.get("/profile/getUserDetails");
    if (getState().auth.token === token) dispatch(setUser(data));
  } catch {
    // Offline or asleep: keep what we have. An expired session is handled by the API layer.
  }
};
