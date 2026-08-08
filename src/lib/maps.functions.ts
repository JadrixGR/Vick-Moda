import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

type GeocodeResult = { address: string; district: string } | { error: string };

export const reverseGeocode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).parse(data),
  )
  .handler(async ({ data }): Promise<GeocodeResult> => {
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
    if (!lovableKey || !mapsKey) return { error: "Google Maps no está configurado" };

    const response = await fetch(
      `${GATEWAY_URL}/maps/api/geocode/json?latlng=${data.lat},${data.lng}&language=es`,
      {
        headers: {
          Authorization: `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": mapsKey,
        },
      },
    );

    if (!response.ok) {
      const body = await response.text();
      console.error(`Geocode failed [${response.status}]: ${body}`);
      return { error: "No se pudo obtener la dirección" };
    }

    const json = (await response.json()) as {
      results?: Array<{
        formatted_address?: string;
        address_components?: Array<{ long_name: string; types: string[] }>;
      }>;
    };
    const first = json.results?.[0];
    if (!first) return { error: "Sin resultados para esa ubicación" };

    const district =
      first.address_components?.find(
        (c) => c.types.includes("locality") || c.types.includes("sublocality"),
      )?.long_name ?? "";

    return { address: first.formatted_address ?? "", district };
  });
