import { useEffect } from "react";
import type { Hospital } from "@/lib/hospitals.functions";
import {
  MapContainer,
  TileLayer,
  Marker as LeafletMarker,
  Popup as LeafletPopup,
  useMap as useLeafletMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix Leaflet default marker icons for Vite
const defaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = defaultIcon;

function LeafletBoundsUpdater({ hospitals }: { hospitals: any[] }) {
  const map = useLeafletMap();
  useEffect(() => {
    if (!map || hospitals.length === 0) return;
    try {
      const bounds = L.latLngBounds(hospitals.map((h) => [h.latitude, h.longitude]));
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
    } catch (err) {
      console.error("Bounds Updater Error:", err);
    }
  }, [map, hospitals]);
  return null;
}

export function HospitalMapInner({ hospitals }: { hospitals: Hospital[] }) {
  const validHospitals = hospitals
    .map((h) => ({
      ...h,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      latitude: h.lat ?? (h as any).latitude ?? (h as any).location?.latitude,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      longitude: h.lng ?? (h as any).longitude ?? (h as any).location?.longitude,
    }))
    .filter((h) => typeof h.latitude === "number" && typeof h.longitude === "number");

  if (validHospitals.length === 0) return null;

  return (
    <div className="relative h-[500px] w-full overflow-hidden rounded-lg border border-border shadow-[var(--shadow-soft)]">
      <MapContainer
        style={{ width: "100%", height: "100%", zIndex: 1 }}
        scrollWheelZoom={true}
        bounds={L.latLngBounds(validHospitals.map((h) => [h.latitude, h.longitude]))}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LeafletBoundsUpdater hospitals={validHospitals} />
        {validHospitals.map((h, i) => {
          const markerId = `${h.placeId || h.name}-${i}`;
          return (
            <LeafletMarker key={markerId} position={[h.latitude, h.longitude]}>
              <LeafletPopup>
                <div
                  style={{
                    maxWidth: "240px",
                    fontFamily: "inherit",
                    color: "#1a1a1a",
                    padding: "4px",
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: "14px", marginBottom: "4px" }}>
                    {h.name}
                  </div>
                  <div style={{ fontSize: "12px", color: "#444", margin: "4px 0" }}>
                    {h.address}
                  </div>
                  {h.specialties && h.specialties.length > 0 && (
                    <div style={{ fontSize: "12px", color: "#666", margin: "4px 0" }}>
                      <strong>Specialty:</strong> {h.specialties.join(", ")}
                    </div>
                  )}
                  {h.mapsUrl && (
                    <a
                      href={h.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: "12px",
                        color: "#2563eb",
                        textDecoration: "underline",
                        fontWeight: 500,
                        display: "block",
                        marginTop: "8px",
                      }}
                    >
                      Open in Google Maps
                    </a>
                  )}
                </div>
              </LeafletPopup>
            </LeafletMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
