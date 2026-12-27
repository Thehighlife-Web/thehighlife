import Image from "next/image";
import type { Category } from "@/data/site";

/** Shared artwork for the home rail and the full category directory. */
export default function CategoryArtwork({
  category,
  eager,
  heading = false,
}: {
  category: Category;
  eager: boolean;
  heading?: boolean;
}) {
  const Label = heading ? "h2" : "strong";
  return (
    <div className="hl-category-art">
      <svg viewBox="0 0 240 85" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4Q28 2 37 27Q59 23 66 43Q86 39 98 54H144Q151 41 171 41Q182 17 205 23Q213 4 240 0V85H0Z" />
        <path d="M0 34Q14 31 23 47Q44 42 54 61Q72 56 85 74H159Q171 50 197 58Q205 36 224 41Q231 30 240 30V85H0Z" />
      </svg>
      <Image src={category.image} alt="" width={300} height={300} unoptimized loading={eager ? "eager" : "lazy"} />
      <Label className="hl-category-name">{category.name}</Label>
    </div>
  );
}
