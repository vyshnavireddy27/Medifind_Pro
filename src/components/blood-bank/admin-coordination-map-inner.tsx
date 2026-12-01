import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker as LeafletMarker,
  Popup as LeafletPopup,
  useMap as useLeafletMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Badge } from "@/components/ui/badge";
import { Phone, Building2, Droplets, AlertTriangle, MapPin, Activity } from "lucide-react";

export type AdminMapMarker = {
  id: string;
  entityId: string;
  name: string;
  hospitalName: string;
  type: "emergency_request" | "hospital" | "blood_available" | "blood_bank";
  lat: number;
  lng: number;
  city: string;
  state: string;
  contactNumber: string;
  email?: string;
  bloodGroup?: string;
  unitsRequired?: number;
  priority?: string;
  status?: string;
  bloodGroupsAvailable: string[];
  activeRequests: number;
  availableUnits: number;
};

type AdminCoordinationMapInnerProps = {
  markers: AdminMapMarker[];
  onSelectMarker?: (marker: AdminMapMarker) => void;
};

// 🔴 Emergency Request (Red Marker)
const emergencyIcon = L.divIcon({
  html: `<div class="relative flex items-center justify-center cursor-pointer">
    <div class="absolute h-9 w-9 rounded-full bg-red-600 animate-ping opacity-75"></div>
    <div class="relative flex items-center justify-center h-8 w-8 rounded-full bg-red-600 border-2 border-white text-white shadow-lg text-xs font-bold">
      🔴
    </div>
  </div>`,
  className: "custom-admin-marker",
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

// 🔵 Hospital (Blue Marker)
const hospitalIcon = L.divIcon({
  html: `<div class="flex items-center justify-center h-8 w-8 rounded-full bg-blue-600 border-2 border-white text-white font-extrabold text-xs shadow-md select-none cursor-pointer">
    🔵
  </div>`,
  className: "custom-admin-marker",
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

// 🟢 Blood Available (Green Marker)
const bloodAvailableIcon = L.divIcon({
  html: `<div class="flex items-center justify-center h-8 w-8 rounded-full bg-emerald-600 border-2 border-white text-white font-extrabold text-xs shadow-md select-none cursor-pointer">
    🟢
  </div>`,
  className: "custom-admin-marker",
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

// 🟣 Blood Bank (Purple Marker)
const bloodBankIcon = L.divIcon({
  html: `<div class="flex items-center justify-center h-8 w-8 rounded-full bg-purple-600 border-2 border-white text-white font-extrabold text-xs shadow-md select-none cursor-pointer">
    🟣
  </div>`,
  className: "custom-admin-marker",
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

function LeafletMapBoundsUpdater({ markers }: { markers: AdminMapMarker[] }) {
  const map = useLeafletMap();

  useEffect(() => {
    if (!map || markers.length === 0) return;
    try {
      const validPoints = markers
        .filter((m) => typeof m.lat === "number" && typeof m.lng === "number" && !isNaN(m.lat) && !isNaN(m.lng))
        .map((m) => [m.lat, m.lng] as [number, number]);

      if (validPoints.length > 0) {
        const bounds = L.latLngBounds(validPoints);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
      }
    } catch (err) {
      console.error("Leaflet bounds error:", err);
    }
  }, [map, markers]);

  return null;
}

export function AdminCoordinationMapInner({ markers, onSelectMarker }: AdminCoordinationMapInnerProps) {
  const defaultCenter: [number, number] = [20.5937, 78.9629]; // Center of India

  return (
    <div className="relative h-[550px] w-full overflow-hidden rounded-2xl border border-border shadow-lg">
      <MapContainer
        style={{ width: "100%", height: "100%", zIndex: 1 }}
        scrollWheelZoom={true}
        center={defaultCenter}
        zoom={5}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <LeafletMapBoundsUpdater markers={markers} />

        {markers.map((marker) => {
          let icon = hospitalIcon;
          if (marker.type === "emergency_request") icon = emergencyIcon;
          else if (marker.type === "blood_available") icon = bloodAvailableIcon;
          else if (marker.type === "blood_bank") icon = bloodBankIcon;

          return (
            <LeafletMarker
              key={marker.id}
              position={[marker.lat, marker.lng]}
              icon={icon}
              eventHandlers={{
                click: () => onSelectMarker && onSelectMarker(marker),
              }}
            >
              <LeafletPopup className="rounded-xl overflow-hidden shadow-xl">
                <div className="p-2 space-y-2.5 min-w-[240px] text-foreground text-xs font-sans">
                  {/* Header */}
                  <div className="flex items-start justify-between border-b border-border pb-2 gap-2">
                    <div>
                      <h4 className="font-bold text-sm leading-tight text-red-900">{marker.name}</h4>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3 shrink-0 text-red-500" />
                        {marker.city}, {marker.state}
                      </p>
                    </div>
                    {marker.type === "emergency_request" && (
                      <Badge className="bg-red-500/10 text-destructive text-[10px] font-bold px-2 py-0.5 border border-red-500/20 shrink-0">
                        🔴 EMERGENCY
                      </Badge>
                    )}
                    {marker.type === "blood_bank" && (
                      <Badge className="bg-purple-500/10 text-purple-600 text-[10px] font-bold px-2 py-0.5 border border-purple-500/20 shrink-0">
                        🟣 BLOOD BANK
                      </Badge>
                    )}
                    {marker.type === "blood_available" && (
                      <Badge className="bg-emerald-500/10 text-emerald-600 text-[10px] font-bold px-2 py-0.5 border border-emerald-500/20 shrink-0">
                        🟢 AVAILABLE
                      </Badge>
                    )}
                    {marker.type === "hospital" && (
                      <Badge className="bg-blue-500/10 text-blue-600 text-[10px] font-bold px-2 py-0.5 border border-blue-500/20 shrink-0">
                        🔵 HOSPITAL
                      </Badge>
                    )}
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-2 bg-muted/40 p-2 rounded-xl text-[11px] border border-border">
                    <div>
                      <span className="text-muted-foreground block text-[10px] font-semibold">Contact Phone</span>
                      <span className="font-semibold text-red-900 flex items-center gap-1 mt-0.5">
                        <Phone className="h-3 w-3 text-slate-500" /> {marker.contactNumber}
                      </span>
                    </div>

                    <div>
                      <span className="text-muted-foreground block text-[10px] font-semibold">Available Units</span>
                      <span className="font-bold text-emerald-600 text-xs">
                        {marker.availableUnits} Units
                      </span>
                    </div>

                    <div>
                      <span className="text-muted-foreground block text-[10px] font-semibold">Active Requests</span>
                      <span className="font-semibold text-amber-600">
                        {marker.activeRequests} Active
                      </span>
                    </div>

                    <div>
                      <span className="text-muted-foreground block text-[10px] font-semibold">Blood Groups</span>
                      <span className="font-bold text-red-600 truncate block">
                        {marker.bloodGroupsAvailable.length > 0
                          ? marker.bloodGroupsAvailable.join(", ")
                          : "None Registered"}
                      </span>
                    </div>
                  </div>

                  {/* Emergency specifics */}
                  {marker.type === "emergency_request" && marker.unitsRequired && (
                    <div className="bg-red-500/5 p-2 rounded-xl border border-red-500/20 text-[11px]">
                      <p className="font-bold text-destructive">
                        Required: {marker.bloodGroup} ({marker.unitsRequired} units)
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Status: {marker.status}</p>
                    </div>
                  )}

                  {/* Action Link */}
                  <div className="pt-1 flex items-center justify-between">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${marker.lat},${marker.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Google Maps Directions →
                    </a>
                  </div>
                </div>
              </LeafletPopup>
            </LeafletMarker>
          );
        })}
      </MapContainer>

      {/* Map Floating Legend overlay */}
      <div className="absolute bottom-4 left-4 z-[1000] bg-card/95 backdrop-blur-md p-3 rounded-xl border border-border shadow-xl max-w-xs text-xs space-y-2">
        <h5 className="font-bold text-foreground text-[11px] uppercase tracking-wider border-b border-border pb-1">
          Map Marker Legend
        </h5>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span>🔴</span> <span>Emergency Request</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span>🔵</span> <span>Registered Hospital</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span>🟢</span> <span>Blood Available</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span>🟣</span> <span>Blood Bank / Hub</span>
          </div>
        </div>
      </div>
    </div>
  );
}
