import { shopCategories } from "@/data/site";
import styles from "./Nav.module.css";

/** Keep the desktop menu and mobile drawer on the same real JSCart deep links. */
export default function CategoryBar() {
  return (
    <div className={styles.categories} role="group" aria-label="Shop by category">
      <a href="/menu">All products</a>
      {shopCategories.map((c) => (
        <a key={c.label} href={c.href}>
          {c.label === "Prerolls" ? "Pre-Rolls" : c.label}
        </a>
      ))}
    </div>
  );
}
