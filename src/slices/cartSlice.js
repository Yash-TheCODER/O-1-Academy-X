import { createSlice } from "@reduxjs/toolkit";
import { readStored } from "../utils/storage";

const cartSlice = createSlice({
  name: "cart",
  initialState: { cart: readStored("cart", []) },
  reducers: {
    addToCart(state, action) {
      const { _id, courseName, price, thumbnail, instructor, averageRating, ratingCount } = action.payload;
      if (state.cart.some((item) => item._id === _id)) return;
      state.cart.push({ _id, courseName, price, thumbnail, instructor, averageRating, ratingCount });
    },
    removeFromCart(state, action) {
      state.cart = state.cart.filter((item) => item._id !== action.payload);
    },
    resetCart(state) {
      state.cart = [];
    },
  },
});

export const selectCartTotal = (state) => state.cart.cart.reduce((sum, item) => sum + item.price, 0);
export const selectInCart = (courseId) => (state) => state.cart.cart.some((item) => item._id === courseId);

export const { addToCart, removeFromCart, resetCart } = cartSlice.actions;
export default cartSlice.reducer;
