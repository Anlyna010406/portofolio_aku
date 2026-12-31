"use client";

import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { GlassSegmented } from "@zakisheriff/liquid-glass";
import { isPlaying } from "@/lib/motion";
import { planetOf } from "@/lib/planet";
import { PROJECT_FILTERS, PROJECTS, type Project } from "@/lib/projects";
import { ProjectCard } from "./project-card";
import { ProjectDialog } from "./project-dialog";

const planetIn = (box: HTMLElement | null) => box?.querySelector<HTMLElement>(".planet") ?? null;

/** Bagian kanvas planet yang terlihat di kepala dialog. */
function cropOf(canvas: HTMLElement) {
  const box = canvas.getBoundingClientRect();
  const view = canvas.parentElement!.getBoundingClientRect();
  const edges = [view.top - box.top, box.right - view.right, box.bottom - view.bottom, view.left - box.left];
  return `inset(${edges.map((edge) => `${edge.toFixed(1)}px`).join(" ")} round 28px 28px 0 0)`;
}

/** Menjalankan `change` sambil menerbangkan planet antara kartu dan dialognya. Di ujung dialog planetnya
    pelan-pelan terpotong seperti di kepala dialog. Tanpa dukungan browser, atau kalau geraknya dimatikan,
    perubahannya langsung terjadi. */
function fly(way: "in" | "out", id: Project["id"], change: () => void) {
  const canvas = planetOf(id)?.canvas;
  if (!canvas || !document.startViewTransition || !isPlaying()) return change();
  const root = document.documentElement;
  root.dataset.flight = way;
  canvas.style.viewTransitionName = "planet";
  if (way === "out") root.style.setProperty("--planet-crop", cropOf(canvas));
  const flight = document.startViewTransition(() => {
    change();
    if (way === "in") root.style.setProperty("--planet-crop", cropOf(canvas));
  });
  const land = () => {
    canvas.style.viewTransitionName = "";
    delete root.dataset.flight;
  };
  flight.finished.then(land, land);
}

export function ProjectBrowser({ children }: { children: ReactNode }) {
  const [filterIndex, setFilterIndex] = useState(0);
  const [selected, setSelected] = useState<Project>(PROJECTS[0]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLElement>(null);

  const filter = PROJECT_FILTERS[filterIndex].value;
  const visible = PROJECTS.filter(
    (project) => filter === "all" || project.category === filter,
  );

  // Planetnya satu benda yang sama: ikut masuk ke dialog, lalu pulang ke kartunya.
  const openProject = (project: Project, from: HTMLElement) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    card.current = from;
    fly("in", project.id, () => {
      flushSync(() => setSelected(project));
      dialog.showModal();
      const host = planetIn(dialog);
      if (host) planetOf(project.id)?.mount(host, host.parentElement!);
    });
  };

  const closeProject = () => {
    const dialog = dialogRef.current;
    if (!dialog?.open) return;
    fly("out", selected.id, () => {
      dialog.close();
      const host = planetIn(card.current);
      if (host && card.current) planetOf(selected.id)?.mount(host, card.current);
    });
  };

  return (
    <>
      <div className="work-head">
        <div>{children}</div>
        <GlassSegmented
          className="work-filter"
          aria-label="Saring proyek"
          options={PROJECT_FILTERS.map(({ label }) => label)}
          value={filterIndex}
          onChange={setFilterIndex}
        />
      </div>
      <p className="visually-hidden" aria-live="polite">
        {`${visible.length} proyek ditampilkan`}
      </p>
      <div className={visible.length === 1 ? "projects is-single" : "projects"}>
        {visible.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            onOpen={(from) => openProject(project, from)}
          />
        ))}
      </div>
      <ProjectDialog ref={dialogRef} project={selected} onClose={closeProject} />
    </>
  );
}
