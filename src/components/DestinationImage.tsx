import { useState } from "react";
import { MapPin } from "lucide-react";

interface DestinationImageProps {
  name: string;
  state?: string;
  imageKey?: string;
  imageUrl?: string;
  className?: string;
  priority?: boolean;
}

export function DestinationImage({
  name,
  state,
  imageKey,
  imageUrl,
  className = "h-56 w-full",
  priority = false,
}: DestinationImageProps) {
  const resolvedSrc = imageUrl?.trim()
    ? imageUrl.trim()
    : imageKey?.trim()
    ? `/images/destinations/${imageKey.trim()}.jpg`
    : "";

  const [imgState, setImgState] = useState<{ src: string; loaded: boolean; error: boolean }>({
    src: resolvedSrc,
    loaded: false,
    error: false,
  });

  const isCurrent = imgState.src === resolvedSrc;
  const loaded = isCurrent && imgState.loaded;
  const hasError = isCurrent && imgState.error;

  if (!resolvedSrc || hasError) {
    return (
      <div
        className={`relative flex flex-col justify-end bg-[#181613] p-6 text-[#EFE9DE] ${className}`}
      >
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#E8C89E]">
          <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>{state || "India"}</span>
        </div>
        <p className="mt-1 font-display text-2xl font-normal tracking-tight">{name}</p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-subtle ${className}`}>
      {!loaded && <div className="absolute inset-0 bg-subtle" />}
      <img
        key={resolvedSrc}
        src={resolvedSrc}
        alt={`${name}, ${state || "India"}`}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        referrerPolicy="no-referrer"
        onLoad={() => setImgState({ src: resolvedSrc, loaded: true, error: false })}
        onError={() => setImgState({ src: resolvedSrc, loaded: false, error: true })}
        className={`h-full w-full object-cover transition-opacity duration-200 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
