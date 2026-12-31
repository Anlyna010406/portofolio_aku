"use client";

import { useEffect, useRef } from "react";
import { wakeUp } from "@/lib/motion";
import { planetOf } from "@/lib/planet";
import type { Project } from "@/lib/projects";
import { Planet } from "./planet";

export function ProjectCard({
  project,
  onOpen,
}: {
  project: Project;
  onOpen: (card: HTMLElement) => void;
}) {
  const { id, title, role, summary } = project;
  const card = useRef<HTMLElement>(null);
  const planet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = planet.current;
    if (!host || !card.current) return;
    wakeUp();
    const stage = planetOf(id);
    stage?.mount(host, card.current);
    return () => stage?.unmount(host);
  }, [id]);

  return (
    <article ref={card} className={`project project-${id}`}>
      <Planet ref={planet} id={id} sizes="(max-width: 760px) 120vw, 990px" />
      <div className="project-text">
        <h3>{title}</h3>
        <p className="project-role">{role}</p>
        <p>{summary}</p>
        <button
          type="button"
          className="text-link project-open"
          onClick={() => card.current && onOpen(card.current)}
          aria-label={`Lihat kontribusi di ${title}`}
        >
          Lihat kontribusi
        </button>
      </div>
    </article>
  );
}
