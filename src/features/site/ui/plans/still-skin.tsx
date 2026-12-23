import Image from "next/image";
import shell from "../shell/site.module.css";
import styles from "./plans.module.css";

/** Skin that does not move, behind the pages where people pay: nothing competes with the form. */
export function StillSkin() {
  return (
    <div className={`${shell.skin} ${styles.skin}`} aria-hidden="true">
      <Image src="/site/skin-blue-tall.webp" alt="" fill sizes="100vw" priority />
    </div>
  );
}
