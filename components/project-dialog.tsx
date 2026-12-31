import type { MouseEvent, Ref } from "react";
import type { Project } from "@/lib/projects";
import { Planet } from "./planet";

function isOutside({ currentTarget, target, clientX, clientY }: MouseEvent<HTMLDialogElement>) {
  if (target !== currentTarget) return false;
  const box = currentTarget.getBoundingClientRect();
  return (
    clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom
  );
}

export function ProjectDialog({
  ref,
  project,
  onClose,
}: {
  ref: Ref<HTMLDialogElement>;
  project: Project;
  onClose: () => void;
}) {
  return (
    <dialog
      ref={ref}
      className={`project-dialog project-${project.id}`}
      aria-labelledby="dialog-title"
      // Rodanya menggulir isi dialog ini, bukan halaman di belakangnya.
      data-lenis-prevent
      onClick={(event) => isOutside(event) && onClose()}
      onCancel={(event) => {
        // Escape lewat jalan yang sama, supaya planetnya ikut pulang.
        event.preventDefault();
        onClose();
      }}
    >
      <button type="button" className="dialog-close" onClick={onClose}>
        Tutup
      </button>
      <div className="dialog-planet">
        <Planet id={project.id} sizes="(max-width: 760px) 143vw, 1085px" />
      </div>
      <div className="dialog-body">
        <h2 id="dialog-title">{project.title}</h2>
        <p className="project-role">{project.role}</p>
        <p className="dialog-intro">{project.intro}</p>
        <h3>Kontribusi saya</h3>
        <ul>
          {project.contributions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <h3>Fokus pekerjaan</h3>
        <p>{project.focus}</p>
      </div>
    </dialog>
  );
}
