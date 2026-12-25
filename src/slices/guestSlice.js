import { createSlice } from "@reduxjs/toolkit";
import { readStored } from "../utils/storage";
import { addToCart } from "./cartSlice";

const empty = { done: [], checklistOpen: false };

// Progress through the guided checklist that guests see.
const guestSlice = createSlice({
  name: "guest",
  initialState: { ...empty, done: readStored("guest", []) },
  reducers: {
    completeTask(state, action) {
      if (!state.done.includes(action.payload)) state.done.push(action.payload);
    },
    setChecklistOpen(state, action) {
      state.checklistOpen = action.payload;
    },
    resetGuest: () => empty,
  },
  extraReducers: (builder) => {
    builder.addCase(addToCart, (state) => {
      if (!state.done.includes("cart")) state.done.push("cart");
    });
  },
});

export const { completeTask, setChecklistOpen, resetGuest } = guestSlice.actions;
export default guestSlice.reducer;
