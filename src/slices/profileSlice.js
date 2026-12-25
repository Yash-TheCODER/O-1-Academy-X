import { createSlice } from "@reduxjs/toolkit";
import { readStored } from "../utils/storage";

const profileSlice = createSlice({
  name: "profile",
  initialState: { user: readStored("user", null) },
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
    },
  },
});

export const { setUser } = profileSlice.actions;
export default profileSlice.reducer;
