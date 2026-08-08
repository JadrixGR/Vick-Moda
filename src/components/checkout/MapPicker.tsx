import { useEffect, useRef, useState } from "react";
import { Loader2, LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reverseGeocode } from "@/lib/maps.functions";

type LatLngLiteral = { lat: number; lng: number };
type MapMouseEvent = { latLng?: { lat: () => number; lng: () => number } };
type MapsListener = { remove: () => void };
type MapInstance = {
  panTo: (position: LatLngLiteral) => void;
  setZoom: (zoom: number) => void;
  addListener: (event: "click", listener: (event: MapMouseEvent) => void) => MapsListener;
};
type MarkerInstance = {
  setPosition: (position: LatLngLiteral) => void;
  addListener: (event: "dragend", listener: (event: MapMouseEvent) => void) => MapsListener;
};

declare global {
  interface Window {
    google?: {
      maps: {
        Map: new (
          container: HTMLElement,
          options: {
            center: LatLngLiteral;
            zoom: number;
            disableDefaultUI: boolean;
            zoomControl: boolean;
          },
        ) => MapInstance;
        Marker: new (options: {
          map: MapInstance;
          position: LatLngLiteral;
          draggable: boolean;
        }) => MarkerInstance;
      };
    };
    __initVickMap?: () => void;
    gm_authFailure?: () => void;
  }
}

const LIMA = { lat: -12.0464, lng: -77.0428 };

let mapsLoader: Promise<void> | null = null;

function loadMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.google?.maps) return Promise.resolve();
  if (mapsLoader) return mapsLoader;

  const key = import.meta.env["VITE_GOOGLE_MAPS_API_KEY"];
  if (!key) {
    return Promise.reject(new Error("Falta configurar VITE_GOOGLE_MAPS_API_KEY"));
  }

  mapsLoader = new Promise<void>((resolve, reject) => {
    window.__initVickMap = () => {
      if (window.google?.maps) resolve();
      else reject(new Error("Google Maps no terminó de cargar"));
    };
    window.gm_authFailure = () => {
      mapsLoader = null;
      reject(new Error("Google rechazó la clave del mapa. Revisa la API, facturación y dominio."));
    };

    const params = new URLSearchParams({
      key,
      loading: "async",
      callback: "__initVickMap",
      language: "es",
      region: "PE",
      v: "weekly",
    });
    const script = document.createElement("script");
    script.id = "vick-google-maps";
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.onerror = () => {
      mapsLoader = null;
      reject(new Error("No se pudo descargar Google Maps"));
    };
    document.head.appendChild(script);
  });
  return mapsLoader;
}

export type PickedLocation = { lat: number; lng: number; address: string; district: string };

export function MapPicker({
  value,
  onChange,
}: {
  value: PickedLocation | null;
  onChange: (location: PickedLocation) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<MarkerInstance | null>(null);
  const mapRef = useRef<MapInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingAddress, setLoadingAddress] = useState(false);

  const place = async (lat: number, lng: number) => {
    markerRef.current?.setPosition({ lat, lng });
    mapRef.current?.panTo({ lat, lng });
    setLoadingAddress(true);
    const result = await reverseGeocode({ data: { lat, lng } });
    setLoadingAddress(false);
    if ("error" in result) {
      setError(result.error);
      onChange({ lat, lng, address: "", district: "" });
      return;
    }
    setError(null);
    onChange({ lat, lng, address: result.address, district: result.district });
  };

  useEffect(() => {
    let cancelled = false;
    loadMaps()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google) return;
        const map = new window.google.maps.Map(containerRef.current, {
          center: value ? { lat: value.lat, lng: value.lng } : LIMA,
          zoom: value ? 17 : 12,
          disableDefaultUI: true,
          zoomControl: true,
        });
        mapRef.current = map;
        markerRef.current = new window.google.maps.Marker({
          map,
          position: value ? { lat: value.lat, lng: value.lng } : LIMA,
          draggable: true,
        });
        markerRef.current.addListener("dragend", (event) => {
          if (event.latLng) void place(event.latLng.lat(), event.latLng.lng());
        });
        map.addListener("click", (event) => {
          if (event.latLng) void place(event.latLng.lat(), event.latLng.lng());
        });
        setReady(true);
      })
      .catch((loadError: unknown) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "No se pudo cargar el mapa. Revisa tu conexión.",
        ),
      );
    return () => {
      cancelled = true;
    };
    // The map is intentionally created once; location updates happen through place().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Tu navegador no permite obtener la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        mapRef.current?.setZoom(17);
        void place(position.coords.latitude, position.coords.longitude);
      },
      () => setError("Activa los permisos de ubicación para usar esta opción."),
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Toca el mapa o arrastra el pin hasta la puerta de tu casa.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={useMyLocation}>
          <LocateFixed className="mr-1 h-4 w-4" /> Mi ubicación
        </Button>
      </div>
      <div className="relative h-72 w-full overflow-hidden rounded-md border border-border bg-muted">
        <div ref={containerRef} className="h-full w-full" />
        {!ready && !error ? (
          <div className="absolute inset-0 flex items-center justify-center bg-muted text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando mapa…
          </div>
        ) : null}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex items-start gap-2 rounded-md bg-secondary p-3 text-sm">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        {loadingAddress ? (
          <span className="text-muted-foreground">Obteniendo dirección…</span>
        ) : value ? (
          <span>
            {value.address || "Ubicación marcada"}
            <span className="block text-xs text-muted-foreground">
              Coordenadas: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">Aún no has marcado tu ubicación.</span>
        )}
      </div>
    </div>
  );
}
