import { configureStore } from "@reduxjs/toolkit";
import auth from "../slices/authSlice";
import cart from "../slices/cartSlice";
import profile from "../slices/profileSlice";
import tour from "../slices/tourSlice";
import { writeStored } from "../utils/storage";

export const store = configureStore({ reducer: { auth, profile, cart, tour } });

// Reducers stay pure. Anything that must survive a reload is written here, only when it changed.
const persisted = {
  token: (state) => state.auth.token,
  user: (state) => state.profile.user,
  cart: (state) => state.cart.cart,
  tour: (state) => state.tour.done,
};

let previous = store.getState();
store.subscribe(() => {
  const next = store.getState();
  for (const [key, select] of Object.entries(persisted)) {
    if (select(next) !== select(previous)) writeStored(key, select(next));
  }
  previous = next;
});
