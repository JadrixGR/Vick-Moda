import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type GeocodeResult = { address: string; district: string } | { error: string };

export const reverseGeocode = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).parse(data),
  )
  .handler(async ({ data }): Promise<GeocodeResult> => {
    const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
    if (!mapsKey) return { error: "Google Maps no está configurado" };

    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("latlng", `${data.lat},${data.lng}`);
    url.searchParams.set("language", "es");
    url.searchParams.set("region", "pe");
    url.searchParams.set("key", mapsKey);

    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      console.error(`Geocode failed [${response.status}]`);
      return { error: "No se pudo obtener la dirección" };
    }

    const json = (await response.json()) as {
      status?: string;
      error_message?: string;
      results?: Array<{
        formatted_address?: string;
        address_components?: Array<{ long_name: string; types: string[] }>;
      }>;
    };

    if (json.status !== "OK") {
      console.error(`Geocode rejected [${json.status ?? "UNKNOWN"}]: ${json.error_message ?? ""}`);
      return {
        error:
          json.status === "ZERO_RESULTS"
            ? "Sin resultados para esa ubicación"
            : "Google no pudo obtener la dirección",
      };
    }

    const first = json.results?.[0];
    if (!first) return { error: "Sin resultados para esa ubicación" };

    const district =
      first.address_components?.find(
        (component) =>
          component.types.includes("locality") ||
          component.types.includes("sublocality") ||
          component.types.includes("sublocality_level_1") ||
          component.types.includes("administrative_area_level_2"),
      )?.long_name ?? "";

    return { address: first.formatted_address ?? "", district };
  });
