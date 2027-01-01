import { useState } from "react";

const STUDIO_ALBUM_IMAGES = {
  chocoBars: "/images/choco-bars-real.jpg",
  chocoTruffles: "/images/choco-truffles-real.jpg",
  desiGhee: "/images/desi-ghee-real.jpg",
  heroCombo: "/images/hero-combo-real.jpg",
};

function getAlbumImageForItem(id, category = "") {
  const key = String(id || "").toLowerCase();
  const cat = String(category || "").toLowerCase();
  if (cat === "ghee" || key.includes("ghee")) {
    return STUDIO_ALBUM_IMAGES.desiGhee;
  }
  if (
    key === "amul-choco" ||
    key === "hersheys" ||
    key.includes("truffle") ||
    key.includes("dark")
  ) {
    return STUDIO_ALBUM_IMAGES.chocoTruffles;
  }
  return STUDIO_ALBUM_IMAGES.chocoBars;
}

export function ProductArtwork({
  id,
  category = "",
  alt = "MeltOra Product",
  className = "item-custom-img is-photo-cover",
}) {
  const [hasError, setHasError] = useState(false);
  const src = getAlbumImageForItem(id, category);

  if (hasError) {
    return (
      <div className="artwork-fallback-emblem" aria-label={alt}>
        <span>MELTORA</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      decoding="async"
      onError={() => setHasError(true)}
    />
  );
}

export function ProductVisual({ item, className = "item-custom-img" }) {
  const [failedUrl, setFailedUrl] = useState("");
  const imgUrl = item?.imageUrl || item?.image_url;
  const label = item?.fullName || item?.full_name || "MeltOra Product";
  const isStudioPhoto = typeof imgUrl === "string" && imgUrl.startsWith("/images/");
  const resolvedClass = isStudioPhoto ? `${className} is-photo-cover` : className;

  if (imgUrl && failedUrl !== imgUrl) {
    return (
      <img
        src={imgUrl}
        alt={label}
        className={resolvedClass}
        decoding="async"
        onError={() => setFailedUrl(imgUrl)}
      />
    );
  }
  return (
    <ProductArtwork
      id={item?.id}
      category={item?.category}
      alt={label}
      className={`${className} is-photo-cover`}
    />
  );
}

function HeroCustomImage({ slide }) {
  const [failedUrl, setFailedUrl] = useState("");
  if (!slide.customImageUrl || failedUrl === slide.customImageUrl) {
    return null;
  }

  const layout = slide.imageLayout || "showcase";
  const blur = Number(slide.imageBlur ?? 0);
  const opacity = Number(slide.imageOpacity ?? 1);
  const brightness = Number(slide.imageBrightness ?? 1.05);
  const contrast = Number(slide.imageContrast ?? 1.05);
  const fit = slide.imageFit || (layout === "showcase" ? "contain" : "cover");
  const posX = slide.imagePosX ?? 50;
  const posY = slide.imagePosY ?? 50;
  const hasCustomPos = slide.imagePosX !== undefined || slide.imagePosY !== undefined;
  const position = hasCustomPos ? `${posX}% ${posY}%` : slide.imagePosition || "center";
  const scale = Number(slide.imageScale ?? 1);
  const overlayOpacity = Number(slide.overlayOpacity ?? 0.35);

  const imgStyle = {
    objectFit: fit,
    objectPosition: position,
    opacity,
    filter: `blur(${blur}px) brightness(${brightness}) contrast(${contrast})`,
    transform: `scale(${scale})`,
  };

  if (layout === "showcase") {
    return (
      <div className="hero-showcase-stage">
        <div className="hero-showcase-frame">
          <img
            src={slide.customImageUrl}
            alt={slide.titleWhite || slide.brand || "Meltora Product"}
            className="hero-showcase-img"
            style={imgStyle}
            decoding="async"
            fetchPriority="high"
            onError={() => setFailedUrl(slide.customImageUrl)}
          />
        </div>
      </div>
    );
  }

  const overlayStyle =
    layout === "full-banner"
      ? { background: "transparent" }
      : {
          background: `linear-gradient(90deg, rgba(6, 17, 11, ${overlayOpacity}) 0%, rgba(10, 30, 20, ${
            overlayOpacity * 0.5
          }) 52%, rgba(0, 0, 0, ${overlayOpacity * 0.06}) 100%)`,
        };

  return (
    <div className="hero-custom-img-wrap">
      <img
        src={slide.customImageUrl}
        alt={slide.titleWhite || slide.brand || "Meltora Product"}
        className="hero-custom-img"
        style={imgStyle}
        decoding="async"
        fetchPriority="high"
        onError={() => setFailedUrl(slide.customImageUrl)}
      />
      <div className="hero-custom-overlay" style={overlayStyle} />
    </div>
  );
}

export function HeroSlideArtwork({ slide }) {
  if (slide.customImageUrl) {
    return <HeroCustomImage slide={slide} />;
  }

  const defaultHeroUrl =
    slide.theme === "ghee"
      ? STUDIO_ALBUM_IMAGES.desiGhee
      : slide.theme === "combo"
        ? STUDIO_ALBUM_IMAGES.heroCombo
        : STUDIO_ALBUM_IMAGES.chocoBars;

  return (
    <HeroCustomImage
      slide={{
        ...slide,
        customImageUrl: defaultHeroUrl,
        imageLayout: slide.imageLayout === "showcase" ? "background" : slide.imageLayout || "background",
        imageFit: slide.imageLayout === "showcase" ? "cover" : slide.imageFit || "cover",
        overlayOpacity: slide.overlayOpacity ?? 0.45,
      }}
    />
  );
}
