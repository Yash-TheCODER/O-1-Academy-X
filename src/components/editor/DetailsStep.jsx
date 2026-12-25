import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { useAction } from "../../hooks/useAction";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import Button from "../ui/Button";
import Field from "../ui/Field";
import { RequestState } from "../ui/States";
import FileDrop from "./FileDrop";

const toList = (text, separator) => text.split(separator).map((item) => item.trim()).filter(Boolean);
const required = (message) => ({ validate: (value) => Boolean(String(value ?? "").trim()) || message });

// The form waits for the categories: a select cannot hold a value it has no option for yet.
export default function DetailsStep(props) {
  const categories = useRequest(() => api.get("/course/showAllCategories"));
  return <RequestState request={categories}>{({ data }) => <DetailsForm {...props} categories={data} />}</RequestState>;
}

function DetailsForm({ course, categories, onSaved }) {
  const navigate = useNavigate();
  const [thumbnail, setThumbnail] = useState(null);
  const [thumbnailError, setThumbnailError] = useState(null);
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: course ? {
      category: course.category?._id ?? "",
      courseName: course.courseName,
      courseDescription: course.courseDescription,
      price: course.price,
      whatYouWillLearn: course.whatYouWillLearn,
      tag: course.tag.join(", "),
      instructions: course.instructions.join("\n"),
    } : { category: "" },
  });

  const [save, busy] = useAction(async (form) => {
    if (!thumbnail && !course) return setThumbnailError("Add a cover image");
    const body = new FormData();
    for (const key of ["courseName", "courseDescription", "price", "whatYouWillLearn", "category"]) body.append(key, form[key]);
    body.append("tag", JSON.stringify(toList(form.tag, ",")));
    body.append("instructions", JSON.stringify(toList(form.instructions, "\n")));
    if (thumbnail) body.append("thumbnailImage", thumbnail);

    if (course) {
      body.append("courseId", course._id);
      await api.post("/course/editCourse", body);
      return onSaved();
    }
    const { data } = await api.post("/course/createCourse", body);
    return navigate(`/dashboard/edit-course/${data._id}?step=2`, { replace: true });
  });

  return (
    <form onSubmit={handleSubmit(save)} noValidate className="grid gap-8 xl:grid-cols-[1fr_20rem]">
      <div className="grid content-start gap-5">
        <Field label="Title" error={errors.courseName?.message} {...register("courseName", required("Give the course a title"))} />
        <Field label="Description" as="textarea" rows={3} hint="One or two sentences. It is shown at the top of the course page." error={errors.courseDescription?.message} {...register("courseDescription", required("Describe the course"))} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Price in rupees" type="number" min="0" inputMode="numeric" hint="0 makes it free" error={errors.price?.message}
            {...register("price", { required: "Set a price, or 0 for free", min: { value: 0, message: "The price cannot be negative" } })} />
          <Field label="Category" as="select" error={errors.category?.message} {...register("category", required("Pick a category"))}>
            <option value="" disabled>Choose one</option>
            {categories.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
          </Field>
        </div>
        <Field label="What students will be able to do" as="textarea" rows={4} hint="One per line" error={errors.whatYouWillLearn?.message} {...register("whatYouWillLearn", required("Add at least one"))} />
        <Field label="What they need before starting" as="textarea" rows={3} hint="One per line" error={errors.instructions?.message} {...register("instructions", required("Add at least one, even if it is nothing"))} />
        <Field label="Tags" hint="Separated by commas. They help people find the course." placeholder="react, state, beginner" error={errors.tag?.message} {...register("tag", required("Add at least one tag"))} />
      </div>
      <div className="grid content-start gap-6">
        <FileDrop kind="image" label="Cover image" file={thumbnail} current={course?.thumbnail} error={thumbnailError} onChange={(file) => { setThumbnail(file); setThumbnailError(null); }} />
        <Button type="submit" size="lg" busy={busy}>{busy ? "Saving" : "Save and add lessons"}</Button>
      </div>
    </form>
  );
}
