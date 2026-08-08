import { useEffect, useRef, useState } from "react";
import { Loader2, LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reverseGeocode } from "@/lib/maps.functions";

declare global {
  interface Window {
    google?: any;
    __initVickMap?: () => void;
  }
}

const LIMA = { lat: -12.0464, lng: -77.0428 };

let mapsLoader: Promise<void> | null = null;

function loadMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.google?.maps) return Promise.resolve();
  if (mapsLoader) return mapsLoader;

  const key = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
  const channel = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"];

  mapsLoader = new Promise<void>((resolve, reject) => {
    window.__initVickMap = () => resolve();
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=__initVickMap&channel=${channel}&language=es&region=PE`;
    script.async = true;
    script.onerror = () => reject(new Error("No se pudo cargar Google Maps"));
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
  onChange: (loc: PickedLocation) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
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
      onChange({ lat, lng, address: "", district: "" });
      return;
    }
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
        markerRef.current.addListener("dragend", (e: any) => {
          void place(e.latLng.lat(), e.latLng.lng());
        });
        map.addListener("click", (e: any) => {
          void place(e.latLng.lat(), e.latLng.lng());
        });
        setReady(true);
      })
      .catch(() => setError("No se pudo cargar el mapa. Revisa tu conexión."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current?.setZoom(17);
        void place(pos.coords.latitude, pos.coords.longitude);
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
