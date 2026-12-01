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
import type { BloodRequest, HospitalResponse } from "@/lib/blood-bank.functions";

type MatchingDonorHospital = {
  hospitalId: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  donorCount: number;
  bloodGroups: string[];
};

type CoordinationMapInnerProps = {
  request: BloodRequest;
  matchingDonorsByHospital: MatchingDonorHospital[];
  onNotifyDonor?: (hospitalId: string) => void;
  onContactHospital?: (hospitalId: string, method: "Notification" | "SMS") => void;
};

// Custom DivIcons using Tailwind CSS styles
const requestingIcon = L.divIcon({
  html: `<div class="relative flex items-center justify-center"><div class="absolute h-8 w-8 rounded-full bg-primary animate-ping opacity-75"></div><div class="relative flex items-center justify-center h-8 w-8 rounded-full bg-primary border-2 border-white text-white shadow-lg"><span class="text-xs">🩸</span></div></div>`,
  className: "custom-div-icon",
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

const greenIcon = L.divIcon({
  html: `<div class="flex items-center justify-center h-7 w-7 rounded-full bg-green-600 border-2 border-white text-white shadow-md font-extrabold text-[10px] select-none">H</div>`,
  className: "custom-div-icon",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

const yellowIcon = L.divIcon({
  html: `<div class="flex items-center justify-center h-7 w-7 rounded-full bg-amber-500 border-2 border-white text-white shadow-md font-extrabold text-[10px] select-none">H</div>`,
  className: "custom-div-icon",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

const grayIcon = L.divIcon({
  html: `<div class="flex items-center justify-center h-7 w-7 rounded-full bg-gray-400 border-2 border-white text-white shadow-md font-extrabold text-[10px] select-none">H</div>`,
  className: "custom-div-icon",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

const donorIcon = (count: number) =>
  L.divIcon({
    html: `<div class="relative flex items-center justify-center"><div class="absolute h-6 w-6 rounded-full bg-purple-500 animate-pulse opacity-75"></div><div class="relative flex items-center justify-center h-7 w-7 rounded-full bg-purple-600 border-2 border-white text-white font-extrabold shadow-md text-[10px] select-none">${count}</div></div>`,
    className: "custom-div-icon",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });

function LeafletBoundsUpdater({ boundsList }: { boundsList: [number, number][] }) {
  const map = useLeafletMap();
  useEffect(() => {
    if (!map || boundsList.length === 0) return;
    try {
      const bounds = L.latLngBounds(boundsList);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    } catch (err) {
      console.error("Bounds Updater Error:", err);
    }
  }, [map, boundsList]);
  return null;
}

export function CoordinationMapInner({
  request,
  matchingDonorsByHospital,
  onNotifyDonor,
  onContactHospital,
}: CoordinationMapInnerProps) {
  // Request coordinates
  const reqLat = request.requestingHospitalLat ?? 20.0;
  const reqLng = request.requestingHospitalLng ?? 77.0;

  // Build bounds list to auto-fit
  const boundsList: [number, number][] = [[reqLat, reqLng]];

  // Participated hospitals in coordination flow
  const nearbyHospitals = (request.hospitalResponses ?? []).map((h: HospitalResponse) => {
    if (h.lat && h.lng) {
      boundsList.push([h.lat, h.lng]);
    }
    return h;
  });

  // Donor matching preferred hospitals
  const donorHospitals = (matchingDonorsByHospital ?? []).map((d: MatchingDonorHospital) => {
    if (d.lat && d.lng) {
      boundsList.push([d.lat, d.lng]);
    }
    return d;
  });

  return (
    <div className="relative h-[480px] w-full overflow-hidden rounded-2xl border border-border shadow-md flex flex-col md:flex-row">
      {/* Map */}
      <div className="flex-1 relative h-full min-h-[300px]">
        <MapContainer
          style={{ width: "100%", height: "100%", zIndex: 1 }}
          scrollWheelZoom={true}
          center={[reqLat, reqLng]}
          zoom={13}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <LeafletBoundsUpdater boundsList={boundsList} />

          {/* Requesting Hospital Marker */}
          <LeafletMarker position={[reqLat, reqLng]} icon={requestingIcon}>
            <LeafletPopup>
              <div className="p-1 space-y-1.5 min-w-[200px] text-red-900 text-xs">
                <p className="font-bold text-sm text-red-600">Requesting Hospital (A)</p>
                <p className="font-semibold text-red-900">{request.hospitalName}</p>
                <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">{request.hospitalLocation}</p>
                <p className="font-medium text-red-600 bg-primary/5 dark:bg-red-950/20 px-2 py-0.5 rounded inline-block">
                  Needs: {request.bloodGroup} ({request.unitsRequired} units)
                </p>
                <div className="pt-1.5 flex gap-2">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${reqLat},${reqLng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-blue-600 dark:text-blue-400 underline font-medium"
                  >
                    Get Directions
                  </a>
                </div>
              </div>
            </LeafletPopup>
          </LeafletMarker>

          {/* Nearby Participating Hospitals Markers */}
          {nearbyHospitals.map((h: HospitalResponse) => {
            const hLat = h.lat ?? 20.0;
            const hLng = h.lng ?? 77.0;
            const isAvailable = ["Blood Available", "Partially Available"].includes(
              h.responseStatus,
            );
            const isContacted = h.contactStatus !== "Not Contacted";
            const icon = isAvailable ? greenIcon : isContacted ? yellowIcon : grayIcon;

            return (
              <LeafletMarker key={h.hospitalId} position={[hLat, hLng]} icon={icon}>
                <LeafletPopup>
                  <div className="p-1 space-y-2 min-w-[220px] text-red-900 text-xs">
                    <p className="font-bold text-sm text-slate-800 dark:text-slate-200">
                      Participating Hospital
                    </p>
                    <p className="font-semibold">{h.name}</p>
                    <p className="text-muted-foreground text-[10px] leading-tight">{h.address}</p>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-muted/40 p-1.5 rounded-lg border">
                      <div>
                        <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">Distance</p>
                        <p className="font-bold">{h.distance} km</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">Availability</p>
                        <p
                          className={`font-bold ${isAvailable ? "text-green-600" : "text-amber-600"}`}
                        >
                          {h.responseStatus === "Blood Available"
                            ? `${h.unitsOffered} units`
                            : h.responseStatus === "Call Us"
                              ? "Call Us"
                              : h.responseStatus}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">Contact Status</p>
                        <p className="font-semibold text-slate-700 dark:text-slate-300">
                          {h.contactStatus}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2 justify-between items-center pt-1 border-t">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${hLat},${hLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-blue-600 underline font-medium"
                      >
                        Get Directions
                      </a>
                      {onContactHospital && h.contactStatus === "Not Contacted" && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => onContactHospital(h.hospitalId, "Notification")}
                            className="bg-primary hover:bg-primary/90 text-white text-[9px] font-bold px-2 py-1 rounded transition-colors"
                          >
                            Notify
                          </button>
                          <button
                            onClick={() => onContactHospital(h.hospitalId, "SMS")}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-bold px-2 py-1 rounded transition-colors"
                          >
                            SMS
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </LeafletPopup>
              </LeafletMarker>
            );
          })}

          {/* Donor-Associated Hospital Markers */}
          {donorHospitals.map((d: MatchingDonorHospital) => {
            const dLat = d.lat ?? 20.0;
            const dLng = d.lng ?? 77.0;

            return (
              <LeafletMarker
                key={d.hospitalId}
                position={[dLat, dLng]}
                icon={donorIcon(d.donorCount)}
              >
                <LeafletPopup>
                  <div className="p-1 space-y-2 min-w-[220px] text-red-900 text-xs">
                    <p className="font-bold text-sm text-purple-700">Donor Hub Hospital</p>
                    <p className="font-semibold">{d.name}</p>
                    <p className="text-muted-foreground text-[10px] leading-tight">{d.address}</p>

                    <div className="bg-purple-50 dark:bg-purple-950/20 p-2 rounded-lg border border-purple-100 dark:border-purple-900 text-[10px] space-y-1">
                      <p className="font-bold text-purple-700 flex items-center justify-between">
                        <span>Matching Donors:</span>
                        <span className="bg-purple-600 text-white px-1.5 py-0.5 rounded-full font-mono text-[10px]">
                          {d.donorCount}
                        </span>
                      </p>
                      <p className="text-muted-foreground leading-snug">
                        Available compatible groups:{" "}
                        <strong className="text-purple-950 dark:text-purple-300 font-bold">
                          {d.bloodGroups.join(", ")}
                        </strong>
                      </p>
                    </div>

                    <div className="flex gap-2 justify-between items-center pt-1.5 border-t">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${dLat},${dLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-blue-600 underline font-medium"
                      >
                        Get Directions
                      </a>
                      {onNotifyDonor && (
                        <button
                          onClick={() => onNotifyDonor(d.hospitalId)}
                          className="bg-purple-600 hover:bg-purple-700 text-white text-[9px] font-bold px-2 py-1.5 rounded transition-colors shadow"
                        >
                          Send Alert
                        </button>
                      )}
                    </div>
                  </div>
                </LeafletPopup>
              </LeafletMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Map Legend */}
      <div className="w-full md:w-56 bg-background p-4 border-t md:border-t-0 md:border-l flex flex-col justify-between text-xs shrink-0 z-10">
        <div className="space-y-4">
          <p className="font-bold text-sm border-b pb-1 text-slate-800 dark:text-slate-200">
            Coordination Legend
          </p>
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-primary border border-white shadow flex items-center justify-center text-[8px] animate-pulse">
                📍
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Requesting Hospital
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-green-600 border border-white shadow flex items-center justify-center text-[8px] text-white font-extrabold">
                H
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Blood Available
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-amber-500 border border-white shadow flex items-center justify-center text-[8px] text-white font-extrabold">
                H
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Contacted / Checking
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-gray-400 border border-white shadow flex items-center justify-center text-[8px] text-white font-extrabold">
                H
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Not Contacted Yet
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-4 rounded-full bg-purple-600 border border-white shadow flex items-center justify-center text-[8px] text-white font-bold">
                #
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Matching Donors Hub
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 text-[10px] text-muted-foreground bg-muted/50 p-2 rounded-lg leading-relaxed">
          📍 Donor private home locations are never displayed to ensure confidentiality.
        </div>
      </div>
    </div>
  );
}
