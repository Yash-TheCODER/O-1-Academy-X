import { useState } from "react";
import { HiOutlinePencil, HiOutlineTrash, HiPlus } from "react-icons/hi2";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import { plural } from "../../utils/format";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import LectureDialog from "./LectureDialog";

const iconButton = "grid h-10 w-10 shrink-0 place-items-center rounded-md text-lg hover:bg-richblack-600 hover:text-richblack-5";

export default function LessonsStep({ course, onChange, onNext }) {
  const courseId = course._id;
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [lectureDialog, setLectureDialog] = useState(null); // { sectionId, lecture? }
  const [deleting, setDeleting] = useState(null); // { section, lecture? }

  const replaceSection = (section) => onChange({ ...course, courseContent: course.courseContent.map((item) => (item._id === section._id ? section : item)) });

  const [addSection, adding] = useAction(async () => {
    const { data } = await api.post("/course/addSection", { courseId, sectionName: name });
    onChange(data);
    setName("");
  });
  const [rename] = useAction(async () => {
    const { data } = await api.post("/course/updateSection", { courseId, sectionId: renaming._id, sectionName: renaming.sectionName });
    onChange(data);
    setRenaming(null);
  });
  const [remove, removing] = useAction(async () => {
    const { section, lecture } = deleting;
    if (lecture) replaceSection((await api.post("/course/deleteSubSection", { sectionId: section._id, subSectionId: lecture._id })).data);
    else onChange((await api.post("/course/deleteSection", { courseId, sectionId: section._id })).data);
    setDeleting(null);
  });

  const ready = course.courseContent.length > 0 && course.courseContent.every((section) => section.subSection.length > 0);
  return (
    <div className="grid gap-6">
      {course.courseContent.map((section) => (
        <section key={section._id} className="panel animate-rise">
          <div className="flex items-center gap-2 border-b border-richblack-700 py-3 pl-5 pr-3">
            {renaming?._id === section._id ? (
              <form onSubmit={(event) => { event.preventDefault(); rename(); }} className="flex flex-1 gap-2">
                <input aria-label="Section name" autoFocus value={renaming.sectionName} onChange={(event) => setRenaming({ ...renaming, sectionName: event.target.value })} className="field" />
                <Button type="submit" disabled={!renaming.sectionName.trim()}>Save</Button>
                <Button variant="ghost" onClick={() => setRenaming(null)}>Cancel</Button>
              </form>
            ) : (
              <>
                <h2 className="flex-1 text-xl font-bold">{section.sectionName}</h2>
                <button type="button" onClick={() => setRenaming(section)} aria-label={`Rename ${section.sectionName}`} className={iconButton}><HiOutlinePencil /></button>
                <button type="button" onClick={() => setDeleting({ section })} aria-label={`Delete ${section.sectionName}`} className={iconButton}><HiOutlineTrash /></button>
              </>
            )}
          </div>
          <ul>
            {section.subSection.map((lecture) => (
              <li key={lecture._id} className="flex items-center gap-2 border-b border-richblack-700 py-1.5 pl-5 pr-3">
                <span className="flex-1">{lecture.title}</span>
                <button type="button" onClick={() => setLectureDialog({ sectionId: section._id, lecture })} aria-label={`Edit ${lecture.title}`} className={iconButton}><HiOutlinePencil /></button>
                <button type="button" onClick={() => setDeleting({ section, lecture })} aria-label={`Delete ${lecture.title}`} className={iconButton}><HiOutlineTrash /></button>
              </li>
            ))}
          </ul>
          <div className="p-3"><Button variant="ghost" size="sm" onClick={() => setLectureDialog({ sectionId: section._id })}><HiPlus /> Add a lecture</Button></div>
        </section>
      ))}

      <form onSubmit={(event) => { event.preventDefault(); addSection(); }} className="flex flex-col gap-3 sm:flex-row">
        <input aria-label="New section name" value={name} onChange={(event) => setName(event.target.value)} placeholder={course.courseContent.length ? "Name of the next section" : "Name your first section, like Getting started"} className="field" />
        <Button type="submit" variant={course.courseContent.length ? "secondary" : "primary"} busy={adding} disabled={!name.trim()} className="shrink-0">Add section</Button>
      </form>

      <div className="flex flex-wrap items-center justify-end gap-4">
        {!ready && <p className="text-sm">Every section needs at least one lecture before you can publish.</p>}
        <Button size="lg" disabled={!ready} onClick={onNext}>Continue</Button>
      </div>

      {lectureDialog && <LectureDialog {...lectureDialog} onClose={() => setLectureDialog(null)} onSaved={(section) => { replaceSection(section); setLectureDialog(null); }} />}
      {deleting && (
        <ConfirmDialog title={`Delete ${deleting.lecture?.title ?? deleting.section.sectionName}?`} confirmLabel="Delete" danger busy={removing} onConfirm={remove} onClose={() => setDeleting(null)}>
          {deleting.lecture ? "The video is removed from the course." : `Its ${plural(deleting.section.subSection.length, "lecture")} will be deleted too.`}
        </ConfirmDialog>
      )}
    </div>
  );
}
