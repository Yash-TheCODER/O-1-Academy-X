import { createSlice } from "@reduxjs/toolkit";
import { readStored } from "../utils/storage";

// Which steps of the console tour are done. Each is ticked off by the real action.
const tourSlice = createSlice({
  name: "tour",
  initialState: { done: readStored("tour", []) },
  reducers: {
    completeStep(state, action) {
      if (!state.done.includes(action.payload)) state.done.push(action.payload);
    },
    resetTour(state) {
      state.done = [];
    },
  },
});

export const { completeStep, resetTour } = tourSlice.actions;
export default tourSlice.reducer;
