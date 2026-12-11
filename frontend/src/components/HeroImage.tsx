import { useState } from "react";
import { readHeroData } from "../lib/hero";

/**
 * Photo background of the home hero (RF-02). A real `<img>` inside a
 * `<picture>`, so the browser finds the LCP candidate early: the shell
 * preloads the very same srcset and media per crop, and the browser downloads
 * one variant. The photo is decorative (`alt=""`: the text of the hero carries
 * the message) and is never animated. Without data the hero keeps its dark
 * background.
 */
export default function HeroImage() {
  const [data] = useState(readHeroData);
  if (!data) return null;
  return (
    <div className="home-hero__media">
      <picture>
        {data.crops.flatMap((crop) => [
          <source
            key={`${crop.name}-avif`}
            media={crop.media}
            type="image/avif"
            srcSet={crop.avif}
            sizes={crop.sizes}
          />,
          <source
            key={`${crop.name}-webp`}
            media={crop.media}
            type="image/webp"
            srcSet={crop.webp}
            sizes={crop.sizes}
          />,
        ])}
        <img
          className="home-hero__image"
          src={data.src}
          width={data.width}
          height={data.height}
          alt=""
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <div className="home-hero__shade" aria-hidden="true" />
    </div>
  );
}
