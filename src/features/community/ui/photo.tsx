import { BrandMark } from "@/shared/ui/brand-mark";
import type { PersonView } from "../domain/member-profile";

/** The person's photo, or the frog for the host. Nobody else gets a stand-in: without a photo there is no picture. */
export function Photo({ person, large = false }: { person: Pick<PersonView, "photo" | "host">; large?: boolean }) {
  if (person.photo) {
    const size = large ? "max-h-[340px] w-full lg:max-h-[540px]" : "h-[95px] w-[76px] sm:h-[110px] sm:w-[88px]";
    return (
      // eslint-disable-next-line @next/next/no-img-element -- served by our own route, already shrunk and behind the session
      <img src={person.photo} alt="" loading={large ? "eager" : "lazy"} className={`block rounded-[4px] object-cover object-[50%_25%] ${size}`} />
    );
  }
  return person.host ? <BrandMark className={large ? "block h-auto w-full max-w-[280px]" : "block size-[76px] sm:size-[88px]"} /> : null;
}

export const hasPicture = (person: Pick<PersonView, "photo" | "host">) => Boolean(person.photo || person.host);
