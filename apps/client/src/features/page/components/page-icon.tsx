import { useEffect, useState } from "react";
import { IconFileDescription, IconTable } from "@tabler/icons-react";
import {
  getPageIconImageUrl,
  parsePageIcon,
} from "./document-icon-picker/icon-token";
import {
  getIconViewBox,
  loadIconForToken,
  lookupIconBody,
} from "./document-icon-picker/icon-library";

type PageIconProps = {
  icon?: string | null;
  size?: number;
  isBase?: boolean;
  className?: string;
};

/**
 * Renders a page icon from its stored string representation.
 * Supports unicode emoji, Remix Icon tokens and uploaded images.
 */
export function PageIcon({
  icon,
  size = 18,
  isBase,
  className,
}: PageIconProps) {
  const parsed = parsePageIcon(icon);
  const [imageFailed, setImageFailed] = useState(false);
  const [iconBody, setIconBody] = useState<string | null>(() =>
    parsed.kind === "library"
      ? lookupIconBody(parsed.library, parsed.value)
      : null,
  );

  useEffect(() => {
    setImageFailed(false);
  }, [icon]);

  useEffect(() => {
    if (parsed.kind !== "library") {
      return;
    }

    const cached = lookupIconBody(parsed.library, parsed.value);
    if (cached) {
      setIconBody(cached);
      return;
    }

    let active = true;
    setIconBody(null);
    loadIconForToken(parsed.library, parsed.value)
      .then(() => {
        if (active) {
          setIconBody(lookupIconBody(parsed.library, parsed.value));
        }
      })
      .catch(() => {
        // Keep the empty layout placeholder if the chunk fails to load;
        // icon-library.ts drops failed promises so a later mount can retry.
      });

    return () => {
      active = false;
    };
  }, [
    parsed.kind,
    parsed.kind === "library" ? parsed.library : null,
    parsed.value,
  ]);

  if (parsed.kind === "empty" || (parsed.kind === "image" && imageFailed)) {
    return (
      <span
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          flex: "0 0 auto",
        }}
      >
        {isBase ? (
          <IconTable
            size={size}
            color="var(--mantine-color-gray-6)"
            aria-hidden="true"
          />
        ) : (
          <IconFileDescription
            size={size}
            color="var(--mantine-color-gray-6)"
            aria-hidden="true"
          />
        )}
      </span>
    );
  }

  if (parsed.kind === "emoji") {
    return (
      <span
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          fontSize: Math.round(size * 0.95),
          lineHeight: 1,
          flex: "0 0 auto",
        }}
      >
        {parsed.value}
      </span>
    );
  }

  if (parsed.kind === "image") {
    return (
      <img
        className={className}
        src={getPageIconImageUrl(parsed.value)}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setImageFailed(true)}
        style={{
          width: size,
          height: size,
          objectFit: "contain",
          flex: "0 0 auto",
          display: "block",
        }}
      />
    );
  }

  if (!iconBody) {
    // The icon data chunk is still loading (or the icon was removed from the
    // library). Keep the layout stable with an empty placeholder.
    return (
      <span
        className={className}
        aria-hidden="true"
        style={{
          display: "inline-block",
          width: size,
          height: size,
          flex: "0 0 auto",
        }}
      />
    );
  }

  return (
    <svg
      className={className}
      viewBox={getIconViewBox(parsed.library)}
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      style={{ flex: "0 0 auto", display: "block" }}
      dangerouslySetInnerHTML={{ __html: iconBody }}
    />
  );
}

export default PageIcon;
