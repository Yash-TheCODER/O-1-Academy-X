import { setToken } from "../slices/authSlice";
import { resetCart } from "../slices/cartSlice";
import { setUser } from "../slices/profileSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { api } from "./apiconnector";

const HOME = {
  [ACCOUNT_TYPE.STUDENT]: "/console",
  [ACCOUNT_TYPE.INSTRUCTOR]: "/dashboard/instructor",
  [ACCOUNT_TYPE.ADMIN]: "/dashboard/finance",
};
export const homeFor = (accountType) => HOME[accountType] ?? "/";

export const login = (credentials) => async (dispatch) => {
  const { token, user } = await api.post("/auth/login", credentials);
  dispatch(resetCart()); // sample courses do not exist on the server
  dispatch(setToken(token));
  dispatch(setUser(user));
  return user;
};

export const logout = () => (dispatch) => {
  dispatch(setToken(null));
  dispatch(setUser(null));
  dispatch(resetCart());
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
