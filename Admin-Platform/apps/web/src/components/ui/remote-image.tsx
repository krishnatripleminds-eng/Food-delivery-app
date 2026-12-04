"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";
import { demoImageFallback } from "@/lib/demo-images";

type RemoteImageProps = Omit<ImageProps, "src"> & { src: string; fallbackSrc?: string };

export function RemoteImage({ src, alt, fallbackSrc = demoImageFallback, ...props }: RemoteImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc);
  }, [fallbackSrc, src]);

  return (
    <Image
      {...props}
      alt={alt}
      onError={() => {
        if (currentSrc !== fallbackSrc) setCurrentSrc(fallbackSrc);
      }}
      src={currentSrc}
      unoptimized
    />
  );
}
