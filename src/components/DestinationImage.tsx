import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";

interface DestinationImageProps {
  name: string;
  state?: string;
  imageKey?: string;
  imageUrl?: string;
  className?: string;
}

export function DestinationImage({
  name,
  state,
  imageKey,
  imageUrl,
  className = "h-56 w-full",
}: DestinationImageProps) {
  const resolvedSrc = imageUrl?.trim()
    ? imageUrl.trim()
    : imageKey?.trim()
    ? `/images/destinations/${imageKey.trim()}.jpg`
    : "";

  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Reset image state whenever the URL or key changes (e.g., Admin live preview / edits)
  useEffect(() => {
    setHasError(false);
    setLoaded(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div
        className={`relative flex flex-col justify-end bg-gradient-to-br from-slate-800 via-slate-700 to-amber-900 p-5 text-white ${className}`}
      >
        <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-amber-200/90">
          <MapPin className="h-3.5 w-3.5" />
          <span>{state || "India"}</span>
        </div>
        <p className="mt-1 text-xl font-bold tracking-tight">{name}</p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-stone-200 ${className}`}>
      {!loaded && <div className="absolute inset-0 animate-pulse bg-stone-200" />}
      <img
        key={resolvedSrc}
        src={resolvedSrc}
        alt={`${name}, ${state || "India"}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}