import { PLATS } from "@/features/applications/domain/platforms";

function PlatformList({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="lp-marquee-list" {...(hidden ? { "aria-hidden": true } : { "aria-label": "Plataformas de empleo" })}>
      {PLATS.map((p) => (
        <li key={p.id}>{p.name}</li>
      ))}
    </ul>
  );
}

/** Self-scrolling band of job platforms: a duplicated track moved by CSS, paused on hover and offscreen. */
export function PlatformMarquee() {
  return (
    <section aria-labelledby="lp-marquee-label" className="border-y border-line bg-surface py-6 md:py-8">
      <p id="lp-marquee-label" className="lp-label mb-4 px-4 text-center">Plataformas de empleo</p>
      <div className="lp-marquee">
        <div className="lp-marquee-track">
          <PlatformList />
          <PlatformList hidden />
        </div>
      </div>
    </section>
  );
}
