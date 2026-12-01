import { useEffect, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker as LeafletMarker,
  Popup as LeafletPopup,
  useMap as useLeafletMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

type DonorHospital = {
  hospitalId: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  donorCount: number;
  bloodGroups: string[];
  distanceKm?: number;
  sameCityAsRequest: boolean;
  email?: string;
  phone?: string;
  availableUnits?: number;
};

type RequestMapInnerProps = {
  bloodGroup: string;
  requestingHospitalId?: string;
  requestingHospitalName?: string;
  requestingHospitalLat?: number;
  requestingHospitalLng?: number;
  donorHospitals: DonorHospital[];
  selectedHospitalId?: string;
  onSelectHospital: (hospital: DonorHospital) => void;
};

// ── Requesting hospital marker (blue pulsing) ──────────────────────────────
const requestingHospitalIcon = L.divIcon({
  html: `<div class="relative flex items-center justify-center" style="width:36px;height:36px">
    <div style="position:absolute;width:36px;height:36px;border-radius:50%;background:rgba(37,99,235,0.25);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite"></div>
    <div style="position:relative;width:36px;height:36px;border-radius:50%;background:#1d4ed8;border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center">
      <span style="font-size:16px;line-height:1">🏥</span>
    </div>
  </div>`,
  className: "custom-div-icon",
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  popupAnchor: [0, -20],
});

// ── Donor hospital marker (red/blood, pulsing) — with donor count ──────────
const donorHospitalIcon = (count: number, selected: boolean) =>
  L.divIcon({
    html: `<div style="position:relative;width:44px;height:52px;display:flex;flex-direction:column;align-items:center">
      ${
        selected
          ? `<div style="position:absolute;inset:-4px;border-radius:50%;background:rgba(234,179,8,0.3);animation:ping 1.2s cubic-bezier(0,0,0.2,1) infinite"></div>`
          : `<div style="position:absolute;top:0;left:4px;width:36px;height:36px;border-radius:50%;background:rgba(220,38,38,0.2);animation:ping 2s cubic-bezier(0,0,0.2,1) infinite"></div>`
      }
      <div style="position:relative;width:44px;height:44px;border-radius:50%;background:${selected ? "#ca8a04" : "#dc2626"};border:3px solid #fff;box-shadow:0 2px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:1px">
        <span style="font-size:14px;line-height:1">🩸</span>
        <span style="font-size:9px;font-weight:800;color:#fff;line-height:1;background:${selected ? "#854d0e" : "#991b1b"};border-radius:8px;padding:1px 4px">${count}</span>
      </div>
    </div>`,
    className: "custom-div-icon",
    iconSize: [44, 52],
    iconAnchor: [22, 44],
    popupAnchor: [0, -46],
  });

// ── Auto-fit bounds ────────────────────────────────────────────────────────
function BoundsUpdater({ positions }: { positions: [number, number][] }) {
  const map = useLeafletMap();
  const prevPositions = useRef<string>("");

  useEffect(() => {
    if (!map || positions.length === 0) return;
    const key = JSON.stringify(positions);
    if (prevPositions.current === key) return;
    prevPositions.current = key;
    try {
      const bounds = L.latLngBounds(positions);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
    } catch {
      // ignore invalid bounds
    }
  }, [map, positions]);

  return null;
}

export function RequestMapInner({
  bloodGroup,
  requestingHospitalId,
  requestingHospitalName,
  requestingHospitalLat,
  requestingHospitalLng,
  donorHospitals,
  selectedHospitalId,
  onSelectHospital,
}: RequestMapInnerProps) {
  const hasRequestingHospital = requestingHospitalLat != null && requestingHospitalLng != null;

  // Build all positions for auto-fitting bounds
  const positions: [number, number][] = [];
  if (hasRequestingHospital) {
    positions.push([requestingHospitalLat!, requestingHospitalLng!]);
  }
  donorHospitals.forEach((h) => {
    if (h.lat && h.lng) positions.push([h.lat, h.lng]);
  });

  // Default center: requesting hospital, or first donor hospital, or India center
  const defaultCenter: [number, number] = hasRequestingHospital
    ? [requestingHospitalLat!, requestingHospitalLng!]
    : donorHospitals.length > 0 && donorHospitals[0].lat && donorHospitals[0].lng
      ? [donorHospitals[0].lat, donorHospitals[0].lng]
      : [20.5937, 78.9629];

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-border shadow-md"
      style={{ height: "480px", width: "100%" }}
    >
      <MapContainer
        style={{ width: "100%", height: "100%", zIndex: 1 }}
        center={defaultCenter}
        zoom={12}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <BoundsUpdater positions={positions} />

        {/* Patient's Hospital Marker */}
        {hasRequestingHospital && (
          <LeafletMarker
            position={[requestingHospitalLat!, requestingHospitalLng!]}
            icon={requestingHospitalIcon}
          >
            <LeafletPopup>
              <div
                style={{
                  minWidth: "200px",
                  fontFamily: "inherit",
                  padding: "4px",
                  fontSize: "12px",
                }}
              >
                <p
                  style={{
                    fontWeight: 700,
                    fontSize: "13px",
                    color: "#1d4ed8",
                    marginBottom: "4px",
                  }}
                >
                  🏥 Patient's Hospital
                </p>
                <p style={{ fontWeight: 600, color: "#111", marginBottom: "2px" }}>
                  {requestingHospitalName}
                </p>
                <p style={{ color: "#555", fontSize: "11px" }}>
                  This is the hospital where the patient is currently admitted.
                </p>
              </div>
            </LeafletPopup>
          </LeafletMarker>
        )}

        {/* Donor Preferred Hospitals Markers */}
        {donorHospitals.map((h) => {
          if (!h.lat || !h.lng) return null;
          const isSelected = h.hospitalId === selectedHospitalId;

          const matchedGroupsStr = h.bloodGroups.join(", ");

          // Wording: "B+ — 3 matching eligible donors associated with this hospital"
          const associationLabel =
            h.donorCount === 1
              ? `Compatible ${matchedGroupsStr} donor associated with this hospital`
              : `Compatible ${matchedGroupsStr} donors associated with this hospital`;

          // Wording: "Matching B+ donor registered for this hospital" or "4 matching B+ donors registered for this hospital"
          const registrationLabel =
            h.donorCount === 1
              ? `Compatible ${matchedGroupsStr} donor registered for this hospital`
              : `Compatible ${matchedGroupsStr} donors registered for this hospital`;

          // Wording: "Matching donor available for donation at [Hospital Name]"
          const availabilityLabel =
            h.donorCount === 1
              ? `Compatible ${matchedGroupsStr} donor available for donation at ${h.name}`
              : `Compatible ${matchedGroupsStr} donors available for donation at ${h.name}`;

          return (
            <LeafletMarker
              key={h.hospitalId}
              position={[h.lat, h.lng]}
              icon={donorHospitalIcon(h.donorCount, isSelected)}
            >
              <LeafletPopup>
                <div
                  style={{
                    minWidth: "240px",
                    fontFamily: "inherit",
                    padding: "4px",
                    fontSize: "12px",
                  }}
                >
                  {/* Title */}
                  <p
                    style={{
                      fontWeight: 700,
                      fontSize: "13px",
                      color: isSelected ? "#92400e" : "#991b1b",
                      marginBottom: "6px",
                    }}
                  >
                    🩸 Donor Registration Hospital
                    {isSelected && (
                      <span
                        style={{
                          marginLeft: "6px",
                          background: "#ca8a04",
                          color: "#fff",
                          borderRadius: "6px",
                          padding: "1px 6px",
                          fontSize: "9px",
                          fontWeight: 800,
                          verticalAlign: "middle",
                        }}
                      >
                        SELECTED
                      </span>
                    )}
                  </p>

                  {/* Hospital name */}
                  <p
                    style={{
                      fontWeight: 600,
                      color: "#111",
                      marginBottom: "2px",
                      fontSize: "13px",
                    }}
                  >
                    {h.name}
                  </p>

                  {/* Address */}
                  {h.address && (
                    <p style={{ color: "#666", fontSize: "11px", marginBottom: "6px" }}>
                      {h.address}
                    </p>
                  )}

                  {/* Donor info box */}
                  <div
                    style={{
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      borderRadius: "8px",
                      padding: "8px",
                      marginBottom: "8px",
                      fontSize: "11px",
                    }}
                  >
                    <p style={{ fontWeight: 700, color: "#b91c1c", marginBottom: "2px" }}>
                      Required Blood Group: {bloodGroup}
                    </p>
                    <p style={{ fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
                      Matching Available Donors: {h.donorCount}
                    </p>
                    <p
                      style={{
                        color: "#4b5563",
                        fontSize: "10.5px",
                        fontStyle: "italic",
                        marginBottom: "6px",
                        lineHeight: "1.3",
                      }}
                    >
                      {associationLabel}
                    </p>
                    <p style={{ color: "#1f2937", fontWeight: 500, marginBottom: "4px" }}>
                      {registrationLabel}
                    </p>
                    <p style={{ color: "#047857", fontWeight: 600, fontSize: "11px" }}>
                      📢 {availabilityLabel}
                    </p>
                    {h.availableUnits != null && (
                      <p style={{ color: "#b91c1c", fontWeight: 700, fontSize: "11px", marginTop: "4px" }}>
                        Blood Available: {h.availableUnits} Unit{h.availableUnits === 1 ? "" : "s"}
                      </p>
                    )}
                    {h.distanceKm != null && (
                      <p
                        style={{
                          color: "#6b7280",
                          marginTop: "6px",
                          borderTop: "1px solid #fee2e2",
                          paddingTop: "4px",
                        }}
                      >
                        Distance: <strong>{h.distanceKm} km</strong>
                      </p>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <button
                      onClick={() => onSelectHospital(h)}
                      style={{
                        flex: 1,
                        background: isSelected ? "#ca8a04" : "#dc2626",
                        color: "#fff",
                        border: "none",
                        borderRadius: "8px",
                        padding: "6px 10px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {isSelected ? "✓ Selected" : "Select Hospital"}
                    </button>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        color: "#2563eb",
                        fontSize: "10px",
                        textDecoration: "underline",
                        fontWeight: 500,
                        whiteSpace: "nowrap",
                      }}
                    >
                      Directions
                    </a>
                  </div>
                </div>
              </LeafletPopup>
            </LeafletMarker>
          );
        })}
      </MapContainer>

      {/* Map Legend overlay */}
      <div
        style={{
          position: "absolute",
          bottom: "12px",
          left: "12px",
          background: "rgba(255,255,255,0.96)",
          borderRadius: "12px",
          padding: "10px 12px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.15)",
          fontSize: "11px",
          zIndex: 1000,
          border: "1px solid #e5e7eb",
          maxWidth: "200px",
        }}
      >
        <p style={{ fontWeight: 700, fontSize: "11px", marginBottom: "8px", color: "#374151" }}>
          Map Legend
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
          <div
            style={{
              width: "22px",
              height: "22px",
              borderRadius: "50%",
              background: "#1d4ed8",
              border: "2px solid #fff",
              boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "10px",
            }}
          >
            🏥
          </div>
          <span style={{ color: "#374151" }}>Patient's Hospital</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
          <div
            style={{
              width: "22px",
              height: "22px",
              borderRadius: "50%",
              background: "#dc2626",
              border: "2px solid #fff",
              boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "10px",
            }}
          >
            🩸
          </div>
          <span style={{ color: "#374151" }}>Donor Preferred Hospital</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              width: "22px",
              height: "22px",
              borderRadius: "50%",
              background: "#ca8a04",
              border: "2px solid #fff",
              boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "10px",
            }}
          >
            ⭐
          </div>
          <span style={{ color: "#374151" }}>Selected Hospital</span>
        </div>
        <p
          style={{
            marginTop: "8px",
            color: "#9ca3af",
            fontSize: "9px",
            lineHeight: "1.4",
            borderTop: "1px solid #e5e7eb",
            paddingTop: "6px",
          }}
        >
          🔒 Donor locations are never shown.
        </p>
      </div>
    </div>
  );
}
