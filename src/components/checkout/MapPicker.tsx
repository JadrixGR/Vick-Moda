import { useEffect, useRef, useState } from "react";
import { Loader2, LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

type LatLng = { lat: number; lng: number };
type LeafletMap = {
  setView: (position: [number, number], zoom: number) => LeafletMap;
  on: (event: "click", listener: (event: { latlng: LatLng }) => void) => LeafletMap;
  remove: () => void;
};
type LeafletMarker = {
  addTo: (map: LeafletMap) => LeafletMarker;
  setLatLng: (position: [number, number]) => LeafletMarker;
  on: (event: "dragend", listener: () => void) => LeafletMarker;
  getLatLng: () => LatLng;
};
type LeafletApi = {
  map: (container: HTMLElement, options: { zoomControl: boolean }) => LeafletMap;
  tileLayer: (
    url: string,
    options: { attribution: string; maxZoom: number },
  ) => {
    addTo: (map: LeafletMap) => void;
  };
  marker: (position: [number, number], options: { draggable: boolean }) => LeafletMarker;
};

declare global {
  interface Window {
    L?: LeafletApi;
  }
}

const LIMA: [number, number] = [-12.0464, -77.0428];
const LEAFLET_VERSION = "1.9.4";
let leafletLoader: Promise<LeafletApi> | null = null;

function loadLeaflet(): Promise<LeafletApi> {
  if (window.L) return Promise.resolve(window.L);
  if (leafletLoader) return leafletLoader;

  leafletLoader = new Promise((resolve, reject) => {
    if (!document.querySelector("link[data-vick-leaflet]")) {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
      stylesheet.dataset["vickLeaflet"] = "true";
      document.head.appendChild(stylesheet);
    }
    const existing = document.querySelector<HTMLScriptElement>("script[data-vick-leaflet]");
    const script = existing ?? document.createElement("script");
    script.onload = () =>
      window.L ? resolve(window.L) : reject(new Error("OpenStreetMap no terminó de cargar."));
    script.onerror = () => reject(new Error("No se pudo descargar el mapa gratuito."));
    if (!existing) {
      script.src = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;
      script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
      script.crossOrigin = "";
      script.dataset["vickLeaflet"] = "true";
      document.head.appendChild(script);
    }
  });
  return leafletLoader;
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
  const markerRef = useRef<LeafletMarker | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const place = (lat: number, lng: number, zoom = 17) => {
    markerRef.current?.setLatLng([lat, lng]);
    mapRef.current?.setView([lat, lng], zoom);
    setError(null);
    onChange({ lat, lng, address: "", district: "" });
  };

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((leaflet) => {
        if (cancelled || !containerRef.current) return;
        const initial: [number, number] = value ? [value.lat, value.lng] : LIMA;
        const map = leaflet
          .map(containerRef.current, { zoomControl: true })
          .setView(initial, value ? 17 : 12);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          })
          .addTo(map);
        const marker = leaflet.marker(initial, { draggable: true }).addTo(map);
        marker.on("dragend", () => {
          const point = marker.getLatLng();
          place(point.lat, point.lng);
        });
        map.on("click", (event) => place(event.latlng.lat, event.latlng.lng));
        mapRef.current = map;
        markerRef.current = marker;
        setReady(true);
      })
      .catch((loadError: unknown) =>
        setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el mapa."),
      );
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Tu navegador no permite obtener la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => place(position.coords.latitude, position.coords.longitude),
      () => setError("Activa los permisos de ubicación para usar esta opción."),
    );
  };

  return (
    <div className="min-w-0 max-w-full space-y-3 overflow-hidden">
      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <p className="text-sm text-muted-foreground">
          Toca el mapa o arrastra el pin hasta la puerta de tu casa.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={useMyLocation}
          disabled={!ready}
        >
          <LocateFixed className="mr-1 h-4 w-4" /> Mi ubicación
        </Button>
      </div>
      <div className="relative h-64 w-full max-w-full overflow-hidden rounded-md border border-border bg-muted sm:h-72">
        <div
          ref={containerRef}
          className="h-full w-full max-w-full [&_.leaflet-control-attribution]:max-w-[80%] [&_.leaflet-control-attribution]:whitespace-normal [&_.leaflet-control-attribution]:text-right [&_.leaflet-control-attribution]:text-[9px]"
        />
        {!ready && !error ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando mapa…
          </div>
        ) : null}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex items-start gap-2 rounded-md bg-secondary p-3 text-sm">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        {value ? (
          <span>
            Ubicación marcada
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
