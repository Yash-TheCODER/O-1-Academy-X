import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../components/ui/Button";
import { EmptyState } from "../components/ui/States";
import { useCheckout } from "../hooks/useCheckout";
import { usePageTitle } from "../hooks/usePageTitle";
import { removeFromCart, selectCartTotal } from "../slices/cartSlice";
import { formatPrice, formatRupees, fullName, plural } from "../utils/format";
import { imageUrl } from "../utils/media";

export default function Cart() {
  usePageTitle("Cart");
  const { cart } = useSelector((state) => state.cart);
  const total = useSelector(selectCartTotal);
  const dispatch = useDispatch();
  const { checkout, busy, dialog } = useCheckout();

  return (
    <div className="page w-full py-10 sm:py-14">
      <h1 className="mb-8 text-5xl font-extrabold tracking-tight">Cart</h1>
      {cart.length === 0 ? (
        <EmptyState title="Your cart is empty" action={<Button to="/catalog">Find a course</Button>}>Courses you add stay here, even if you close the tab.</EmptyState>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1.7fr_1fr] lg:items-start">
          <ul className="divide-y divide-richblack-700 border-y border-richblack-700">
            {cart.map((course) => (
              <li key={course._id} className="flex gap-4 py-5 sm:gap-6">
                <img src={imageUrl(course.thumbnail, 400)} alt="" className="aspect-video w-28 self-start rounded-md object-cover sm:w-48" />
                <div className="flex min-w-0 flex-1 flex-col items-start">
                  <Link to={`/courses/${course._id}`} className="font-display text-xl font-bold text-richblack-5 hover:text-yellow-50">{course.courseName}</Link>
                  {course.instructor && <p className="text-sm text-richblack-200">{fullName(course.instructor)}</p>}
                  <button type="button" onClick={() => dispatch(removeFromCart(course._id))} aria-label={`Remove ${course.courseName}`} className="link mt-auto min-h-10 pt-2 text-sm">Remove</button>
                </div>
                <p className="text-lg font-semibold text-richblack-5">{formatPrice(course.price)}</p>
              </li>
            ))}
          </ul>
          <div className="panel p-6 lg:sticky lg:top-24">
            <p>{plural(cart.length, "course")}</p>
            <p className="mt-1 font-mono text-4xl font-bold text-richblack-5">{formatRupees(total)}</p>
            <Button size="lg" busy={busy} onClick={() => checkout(cart.map(({ _id }) => _id))} className="mt-6 w-full">Check out</Button>
            <p className="mt-4 text-sm text-richblack-200">Each course can be refunded for 30 days, until half of it is done.</p>
          </div>
        </div>
      )}
      {dialog}
    </div>
  );
}
