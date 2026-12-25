import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import Button from "../ui/Button";
import Field from "../ui/Field";
import Modal from "../ui/Modal";
import FileDrop from "./FileDrop";

export default function LectureDialog({ sectionId, lecture, onClose, onSaved }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { title: lecture?.title, description: lecture?.description } });
  const [video, setVideo] = useState(null);
  const [videoError, setVideoError] = useState(null);

  const [save, busy] = useAction(
    async ({ title, description }) => {
      if (!video && !lecture) return setVideoError("Add a video");
      const body = new FormData();
      body.append("sectionId", sectionId);
      body.append("title", title);
      body.append("description", description);
      if (video) body.append("video", video);
      if (lecture) body.append("subSectionId", lecture._id);
      const { data } = await api.post(lecture ? "/course/updateSubSection" : "/course/addSubSection", body);
      return onSaved(data);
    }
  );

  return (
    <Modal title={lecture ? "Edit lecture" : "New lecture"} onClose={() => !busy && onClose()}>
      <form onSubmit={handleSubmit(save)} noValidate className="grid gap-5">
        <FileDrop kind="video" label="Video" file={video} current={lecture?.videoUrl} error={videoError} onChange={(file) => { setVideo(file); setVideoError(null); }} />
        <Field label="Title" error={errors.title?.message} {...register("title", { required: "Give the lecture a title" })} />
        <Field label="Description" as="textarea" rows={3} error={errors.description?.message} {...register("description", { required: "Say what it covers" })} />
        <Button type="submit" busy={busy} className="justify-self-end">{busy ? "Uploading" : "Save lecture"}</Button>
      </form>
    </Modal>
  );
}
