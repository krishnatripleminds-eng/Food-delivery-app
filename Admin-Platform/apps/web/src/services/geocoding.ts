export interface GeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
  city?: string;
  state?: string;
  country?: string;
}

const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org";

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mealora-Admin/1.0 (admin@mealora.app)",
        Accept: "application/json",
      },
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function geocodeCity(city: string): Promise<GeocodeResult | null> {
  if (!city || !city.trim()) return null;

  const query = encodeURIComponent(city.trim());
  const url = `${NOMINATIM_BASE_URL}/search?q=${query}&format=json&limit=1&addressdetails=1`;

  try {
    const response = await fetchWithTimeout(url);
    if (!response.ok) {
      console.warn(`Geocoding failed for "${city}": ${response.status}`);
      return null;
    }

    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) {
      console.warn(`No geocoding results for "${city}"`);
      return null;
    }

    const result = data[0];
    return {
      latitude: parseFloat(result.lat),
      longitude: parseFloat(result.lon),
      displayName: result.display_name,
      city: result.address?.city ?? result.address?.town ?? result.address?.village ?? result.address?.municipality ?? city,
      state: result.address?.state,
      country: result.address?.country,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      console.warn(`Geocoding timeout for "${city}"`);
    } else {
      console.warn(`Geocoding error for "${city}":`, error);
    }
    return null;
  }
}

export async function geocodeCities(cities: string[]): Promise<Map<string, GeocodeResult>> {
  const results = new Map<string, GeocodeResult>();

  for (const city of cities) {
    const result = await geocodeCity(city);
    if (result) {
      results.set(city, result);
    }
    await new Promise((resolve) => setTimeout(resolve, 1100));
  }

  return results;
}

export function formatCoordinate(coord: { latitude: number; longitude: number }): string {
  return `${coord.latitude.toFixed(6)}, ${coord.longitude.toFixed(6)}`;
}

export function parseCoordinate(input: string): { latitude: number; longitude: number } | null {
  const parts = input.split(",").map((s) => s.trim());
  if (parts.length !== 2) return null;

  const latStr = parts[0];
  const lngStr = parts[1];
  if (!latStr || !lngStr) return null;

  const lat = parseFloat(latStr);
  const lng = parseFloat(lngStr);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { latitude: lat, longitude: lng };
}

export const INDIAN_CITIES: Record<string, { latitude: number; longitude: number }> = {
  "mumbai": { latitude: 19.076, longitude: 72.8777 },
  "delhi": { latitude: 28.7041, longitude: 77.1025 },
  "bangalore": { latitude: 12.9716, longitude: 77.5946 },
  "hyderabad": { latitude: 17.385, longitude: 78.4867 },
  "chennai": { latitude: 13.0827, longitude: 80.2707 },
  "kolkata": { latitude: 22.5726, longitude: 88.3639 },
  "pune": { latitude: 18.5204, longitude: 73.8567 },
  "ahmedabad": { latitude: 23.0225, longitude: 72.5714 },
  "jaipur": { latitude: 26.9124, longitude: 75.7873 },
  "surat": { latitude: 21.1702, longitude: 72.8311 },
  "lucknow": { latitude: 26.8467, longitude: 80.9462 },
  "kanpur": { latitude: 26.4499, longitude: 80.3319 },
  "nagpur": { latitude: 21.1458, longitude: 79.0882 },
  "indore": { latitude: 22.7196, longitude: 75.8577 },
  "thane": { latitude: 19.2183, longitude: 72.9781 },
  "bhopal": { latitude: 23.2599, longitude: 77.4126 },
  "visakhapatnam": { latitude: 17.6868, longitude: 83.2185 },
  "pimpri-chinchwad": { latitude: 18.6298, longitude: 73.7997 },
  "patna": { latitude: 25.5941, longitude: 85.1376 },
  "vadodara": { latitude: 22.3072, longitude: 73.1812 },
  "ghaziabad": { latitude: 28.6692, longitude: 77.4538 },
  "ludhiana": { latitude: 30.901, longitude: 75.8573 },
  "agra": { latitude: 27.1767, longitude: 78.0081 },
  "nashik": { latitude: 19.9975, longitude: 73.7898 },
  "faridabad": { latitude: 28.4089, longitude: 77.3178 },
  "meerut": { latitude: 28.9845, longitude: 77.7064 },
  "rajkot": { latitude: 22.3039, longitude: 70.8022 },
  "kalyan-dombivali": { latitude: 19.2437, longitude: 73.1355 },
  "vasai-virar": { latitude: 19.4919, longitude: 72.8054 },
  "varanasi": { latitude: 25.3176, longitude: 82.9739 },
  "srinagar": { latitude: 34.0837, longitude: 74.7973 },
  "aurangabad": { latitude: 19.8762, longitude: 75.3433 },
  "dhanbad": { latitude: 23.7957, longitude: 86.4304 },
  "amritsar": { latitude: 31.634, longitude: 74.8723 },
  "navi mumbai": { latitude: 19.033, longitude: 73.0297 },
  "allahabad": { latitude: 25.4358, longitude: 81.8463 },
  "ranchi": { latitude: 23.3441, longitude: 85.3096 },
  "howrah": { latitude: 22.5958, longitude: 88.2636 },
  "coimbatore": { latitude: 11.0168, longitude: 76.9558 },
  "jabalpur": { latitude: 23.1815, longitude: 79.9864 },
  "gwalior": { latitude: 26.2183, longitude: 78.1828 },
  "vijayawada": { latitude: 16.5062, longitude: 80.648 },
  "jodhpur": { latitude: 26.2389, longitude: 73.0243 },
  "madurai": { latitude: 9.9252, longitude: 78.1198 },
  "raipur": { latitude: 21.2514, longitude: 81.6296 },
  "kota": { latitude: 25.2138, longitude: 75.8648 },
  "guwahati": { latitude: 26.1445, longitude: 91.7362 },
  "chandigarh": { latitude: 30.7333, longitude: 76.7794 },
  "solapur": { latitude: 17.6599, longitude: 75.9064 },
  "hubli-dharwad": { latitude: 15.3647, longitude: 75.124 },
  "mysore": { latitude: 12.2958, longitude: 76.6394 },
  "tiruchirappalli": { latitude: 10.7905, longitude: 78.7047 },
  "bareilly": { latitude: 28.367, longitude: 79.4304 },
  "aligarh": { latitude: 27.8974, longitude: 78.088 },
  "tiruppur": { latitude: 11.1085, longitude: 77.3411 },
  "moradabad": { latitude: 28.8386, longitude: 78.7733 },
  "jalandhar": { latitude: 31.326, longitude: 75.5762 },
  "bhubaneswar": { latitude: 20.2961, longitude: 85.8245 },
  "salem": { latitude: 11.6643, longitude: 78.146 },
  "warangal": { latitude: 17.9784, longitude: 79.5941 },
  "guntur": { latitude: 16.3067, longitude: 80.4365 },
  "bhiwandi": { latitude: 19.3002, longitude: 73.0635 },
  "saharanpur": { latitude: 29.968, longitude: 77.5552 },
  "gorakhpur": { latitude: 26.7606, longitude: 83.3732 },
  "bikaner": { latitude: 28.0229, longitude: 73.3119 },
  "amravati": { latitude: 20.9374, longitude: 77.7796 },
  "noida": { latitude: 28.5355, longitude: 77.391 },
  "jamshedpur": { latitude: 22.8046, longitude: 86.2029 },
  "bhilai": { latitude: 21.1938, longitude: 81.3509 },
  "cuttack": { latitude: 20.4625, longitude: 85.8828 },
  "firozabad": { latitude: 27.1592, longitude: 78.3957 },
  "kochi": { latitude: 9.9312, longitude: 76.2673 },
  "nellore": { latitude: 14.4426, longitude: 79.9865 },
  "bhavnagar": { latitude: 21.7645, longitude: 72.1519 },
  "dehradun": { latitude: 30.3165, longitude: 78.0322 },
  "durgapur": { latitude: 23.5204, longitude: 87.3119 },
  "asansol": { latitude: 23.6739, longitude: 86.9524 },
  "rourkela": { latitude: 22.2604, longitude: 84.8536 },
  "nanded": { latitude: 19.1383, longitude: 77.321 },
  "kolhapur": { latitude: 16.705, longitude: 74.2433 },
  "ajmer": { latitude: 26.4499, longitude: 74.6399 },
  "akola": { latitude: 20.7002, longitude: 77.0082 },
  "gulbarga": { latitude: 17.3297, longitude: 76.8343 },
  "jamnagar": { latitude: 22.4707, longitude: 70.0577 },
  "ujjain": { latitude: 23.1765, longitude: 75.7885 },
  "loni": { latitude: 28.7333, longitude: 77.2833 },
  "siliguri": { latitude: 26.7271, longitude: 88.3953 },
  "jhansi": { latitude: 25.4484, longitude: 78.5685 },
  "ulhasnagar": { latitude: 19.2215, longitude: 73.1645 },
  "jammu": { latitude: 32.7266, longitude: 74.857 },
  "sangli": { latitude: 16.8524, longitude: 74.5815 },
  "mangalore": { latitude: 12.9141, longitude: 74.856 },
  "erode": { latitude: 11.341, longitude: 77.7172 },
  "belgaum": { latitude: 15.8497, longitude: 74.4977 },
  "ambattur": { latitude: 13.1143, longitude: 80.1548 },
  "tirunelveli": { latitude: 8.7139, longitude: 77.7567 },
  "malegaon": { latitude: 20.5579, longitude: 74.5287 },
  "gaya": { latitude: 24.7914, longitude: 84.9993 },
  "jalgaon": { latitude: 21.0077, longitude: 75.5626 },
  "udaipur": { latitude: 24.5854, longitude: 73.7125 },
  "maheshtala": { latitude: 22.505, longitude: 88.2489 },
};

export function getKnownCityCoordinates(city: string): { latitude: number; longitude: number } | null {
  const normalized = city.toLowerCase().trim();
  return INDIAN_CITIES[normalized] ?? null;
}