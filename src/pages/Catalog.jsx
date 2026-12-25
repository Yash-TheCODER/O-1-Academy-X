import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { HiMagnifyingGlass } from "react-icons/hi2";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import CourseCard, { CourseCardSkeleton } from "../components/course/CourseCard";
import Button from "../components/ui/Button";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/States";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRequest } from "../hooks/useRequest";
import { api } from "../services/apiconnector";
import { plural, slugify } from "../utils/format";

const PAGE_SIZE = 12;
const TYPING_PAUSE = 250;
const SORTS = [
  ["popular", "Most popular"],
  ["newest", "Newest"],
  ["rating", "Highest rated"],
  ["price-low", "Price: low to high"],
  ["price-high", "Price: high to low"],
];
const PRICES = [["", "Any price"], ["free", "Free"], ["paid", "Paid"]];
const grid = "grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

// Lets cards slide to their new place when the list changes, where the browser supports it.
const animateChange = (update) => {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (document.startViewTransition && !still) document.startViewTransition(() => flushSync(update));
  else update();
};

export default function Catalog() {
  // Every filter lives in the URL, so a filtered list can be shared and the back button works.
  const { category: slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const search = params.get("search") ?? "";
  const sort = params.get("sort") ?? "popular";
  const price = params.get("price") ?? "";
  const page = Number(params.get("page")) || 1;

  const [term, setTerm] = useState(search);
  const categories = useRequest(() => api.get("/course/showAllCategories"));
  const category = slug ? categories.data?.data.find(({ name }) => slugify(name) === slug) : null;
  const waitingForCategory = Boolean(slug) && !categories.data;

  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

  usePageTitle(category?.name ?? "Courses");

  const update = (changes) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
    setParams(next, { replace: true, preventScrollReset: !changes.page });
  };

  useEffect(() => setTerm(search), [search]);
  useEffect(() => {
    if (term.trim() === search) return undefined;
    const timer = setTimeout(() => update({ search: term.trim() }), TYPING_PAUSE);
    return () => clearTimeout(timer);
    // Only typing should restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  useEffect(() => {
    if (waitingForCategory || (slug && !category)) return;
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    api
      .get("/course/getAllCourses", { sort, page, limit: PAGE_SIZE, ...(search && { search }), ...(price && { price }), ...(category && { category: category._id }) })
      .then((data) => {
        if (id !== latest.current) return;
        animateChange(() => {
          setResult(data);
          setLoading(false);
        });
      })
      .catch((failure) => {
        if (id !== latest.current) return;
        setError(failure);
        setLoading(false);
      });
  }, [slug, category, waitingForCategory, sort, page, search, price, attempt]);

  const openCategory = (name) => navigate({ pathname: name ? `/catalog/${slugify(name)}` : "/catalog", search: params.toString() }, { preventScrollReset: true });

  if (categories.error && slug) return <ErrorState error={categories.error} onRetry={categories.reload} />;
  if (slug && categories.data && !category) {
    return <div className="page py-16"><EmptyState title="We could not find that category" action={<Button to="/catalog">See all courses</Button>} /></div>;
  }

  const total = result?.pagination?.total ?? 0;
  const totalPages = result?.pagination?.totalPages ?? 1;

  return (
    <div className="page w-full py-10 sm:py-14">
      <h1 className="text-5xl font-extrabold tracking-tight sm:text-7xl">{category?.name ?? "Courses"}</h1>
      <p className="mt-3 max-w-2xl text-lg">{category?.description ?? "Short lessons you can finish today."} <span className="hidden [@media(hover:hover)]:inline">Point at a course to see its first lesson.</span></p>

      <div className="mt-8 grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <label className="relative">
          <span className="sr-only">Search courses</span>
          <HiMagnifyingGlass aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xl text-richblack-200" />
          <input type="search" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Search by topic, like caching or refunds" className="field min-h-12 pl-11" />
        </label>
        <label>
          <span className="sr-only">Price</span>
          <select value={price} onChange={(event) => update({ price: event.target.value })} className="field min-h-12">
            {PRICES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort by</span>
          <select value={sort} onChange={(event) => update({ sort: event.target.value === "popular" ? "" : event.target.value })} className="field min-h-12">
            {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      <div role="group" aria-label="Category" className="mt-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[{ name: "", label: "All" }, ...(categories.data?.data ?? []).filter(({ courseCount }) => courseCount !== 0)].map(({ name, label }) => {
          const selected = name ? slugify(name) === slug : !slug;
          return (
            <button key={name} type="button" aria-pressed={selected} onClick={() => openCategory(name)}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition ${selected ? "bg-yellow-50 text-richblack-900" : "bg-richblack-800 hover:bg-richblack-700 hover:text-richblack-5"}`}>
              {label ?? name}
            </button>
          );
        })}
      </div>

      <p role="status" className="mb-6 mt-8 text-sm text-richblack-200">{result && !error ? plural(total, "course") : " "}</p>

      {error ? (
        <ErrorState error={error} onRetry={() => setAttempt(attempt + 1)} />
      ) : !result ? (
        <PageLoader><div className={grid}>{Array.from({ length: 8 }, (_, i) => <CourseCardSkeleton key={i} />)}</div></PageLoader>
      ) : result.data.length === 0 ? (
        <EmptyState title="Nothing matches that" action={<Button onClick={() => { setTerm(""); navigate("/catalog"); }}>Clear search and filters</Button>}>
          Try a shorter word, or look in another category.
        </EmptyState>
      ) : (
        <ul className={`${grid} transition-opacity duration-200 ${loading ? "opacity-60" : ""}`}>
          {result.data.map((course) => (
            <li key={course._id} style={{ viewTransitionName: `card-${course._id}` }}><CourseCard course={course} /></li>
          ))}
        </ul>
      )}

      {totalPages > 1 && !error && (
        <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-4">
          <Button variant="secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Previous</Button>
          <span className="text-sm">Page {page} of {totalPages}</span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => update({ page: String(page + 1) })}>Next</Button>
        </nav>
      )}
    </div>
  );
}
