import { JOURNEY } from "@/lib/profile";
import { Constellation } from "./constellation";

/** Tempat tiap bintang di lajurnya, dalam persen. Garis rasi menghubungkannya dari atas ke bawah. */
const PLACES = [22, 78, 40, 88, 14, 62, 30, 82, 48, 18];

export function Journey() {
  const total = JOURNEY.reduce((sum, { entries }) => sum + entries.length, 0);
  const firsts = JOURNEY.map((_, i) =>
    JOURNEY.slice(0, i).reduce((sum, { entries }) => sum + entries.length, 0),
  );

  return (
    <section id="experience" className="journey">
      <div className="section">
        <h2>Belajar dari proyek, tumbuh bersama orang.</h2>
        <Constellation>
          {JOURNEY.map(({ year, entries }, y) => (
            <section
              key={year}
              className="journey-year"
              aria-labelledby={`year-${year}`}
            >
              <h3 id={`year-${year}`}>{year}</h3>
              <ul>
                {entries.map(({ kind, title, place, description }, i) => {
                  const index = firsts[y] + i;
                  const from = PLACES[index % PLACES.length];
                  const to = PLACES[(index + 1) % PLACES.length];
                  return (
                    <li key={title} data-kind={kind}>
                      <div className="journey-lane" aria-hidden="true">
                        {index < total - 1 && (
                          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                            <line
                              x1={from}
                              y1="0"
                              x2={to}
                              y2="100"
                              pathLength="1"
                            />
                          </svg>
                        )}
                        <span className="journey-star" style={{ left: `${from}%` }} />
                      </div>
                      <div>
                        <p className="journey-kind">{kind}</p>
                        <h4>{title}</h4>
                        <p className="journey-place">{place}</p>
                        {description && <p>{description}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </Constellation>
      </div>
    </section>
  );
}
