import type { ImageSourcePropType } from "react-native";

export const mealoraFallbackImage = require("../../assets/mealora-food-landscape.png") as number;

type ImageLike = {
  uri?: unknown;
  source?: unknown;
  default?: unknown;
};

/**
 * Converts API/image-loader values into a valid native Image source.
 * Unknown objects are deliberately rejected instead of stringified.
 */
export function normalizeImageSource(value: unknown, fallback: ImageSourcePropType = mealoraFallbackImage): ImageSourcePropType {
  if (typeof value === "number") return value;
  if (typeof value === "string" && isSupportedUri(value)) return { uri: value.trim() };
  if (!value || typeof value !== "object") return fallback;

  const image = value as ImageLike;
  if (typeof image.uri === "string" && isSupportedUri(image.uri)) return { uri: image.uri.trim() };
  if (typeof image.source !== "undefined") return normalizeImageSource(image.source, fallback);
  if (typeof image.default !== "undefined") return normalizeImageSource(image.default, fallback);
  return fallback;
}

function isSupportedUri(value: string) {
  const uri = value.trim();
  return uri.startsWith("https://") || uri.startsWith("http://") || uri.startsWith("data:");
}
