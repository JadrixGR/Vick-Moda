import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIconUrl from "leaflet/dist/images/marker-icon.png?url";
import markerIconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png?url";
import markerShadowUrl from "leaflet/dist/images/marker-shadow.png?url";
import { Loader2, LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

const TARAPOTO: [number, number] = [-6.4869, -76.3653];
let leafletLoader: Promise<typeof import("leaflet")> | null = null;

function loadLeaflet(): Promise<typeof import("leaflet")> {
  leafletLoader ??= import("leaflet");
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
        const initial: [number, number] = value ? [value.lat, value.lng] : TARAPOTO;
        const map = leaflet
          .map(containerRef.current, { zoomControl: true })
          .setView(initial, value ? 17 : 14);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          })
          .addTo(map);
        const markerIcon = leaflet.icon({
          iconUrl: markerIconUrl,
          iconRetinaUrl: markerIconRetinaUrl,
          shadowUrl: markerShadowUrl,
          iconSize: [25, 41],
          iconAnchor: [12, 41],
          popupAnchor: [1, -34],
          shadowSize: [41, 41],
        });
        const marker = leaflet.marker(initial, { draggable: true, icon: markerIcon }).addTo(map);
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
