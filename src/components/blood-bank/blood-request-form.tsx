import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  Copy,
  MapPin,
  ChevronDown,
  FileText,
  HeartPulse,
  Droplets,
  Search,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  submitBloodRequest,
  searchHospitalsByCity,
  getMatchingDonorsForMap,
  issueBloodFromInventory,
  getMatchingStockHospitals,
  type RecommendedHospital,
} from "@/lib/blood-bank.functions";
import { RequestMap } from "@/components/blood-bank/request-map";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
const PRIORITIES = ["Normal", "Routine", "Urgent", "Emergency", "Critical"] as const;

export const BLOOD_REQUIREMENT_REASON_CATEGORIES = [
  {
    category: "Emergency / Acute Blood Loss",
    options: [
      "Road accident / trauma",
      "Major blood loss",
      "Severe bleeding",
      "Internal bleeding",
      "Gastrointestinal bleeding",
      "Brain / intracranial bleeding",
      "Severe bleeding from injury",
      "Other emergency bleeding",
    ],
  },
  {
    category: "Surgery / Procedures",
    options: [
      "Major surgery",
      "Emergency surgery",
      "Orthopedic surgery",
      "Cardiac surgery",
      "Organ / transplant surgery",
      "Neurosurgery",
      "Obstetric / gynecological surgery",
      "Other surgical requirement",
    ],
  },
  {
    category: "Pregnancy / Childbirth",
    options: [
      "Postpartum hemorrhage",
      "Pregnancy-related bleeding",
      "Placental complications",
      "Obstetric emergency",
      "Other childbirth-related bleeding",
    ],
  },
  {
    category: "Anemia / Blood Disorders",
    options: [
      "Severe anemia",
      "Acute anemia",
      "Chronic anemia requiring transfusion",
      "Thalassemia",
      "Sickle cell disease",
      "Aplastic anemia",
      "Hemolytic anemia",
      "Other hematological disorder",
    ],
  },
  {
    category: "Cancer / Oncology",
    options: [
      "Cancer-related anemia",
      "Chemotherapy-related anemia",
      "Bone marrow disorder",
      "Bone marrow transplant",
      "Other oncology-related requirement",
    ],
  },
  {
    category: "Bleeding / Clotting Disorders",
    options: [
      "Hemophilia",
      "Platelet disorder",
      "Clotting disorder",
      "Disseminated intravascular coagulation (DIC)",
      "Other bleeding disorder",
    ],
  },
  {
    category: "Medical Conditions / Other",
    options: [
      "Liver disease with significant bleeding",
      "Kidney-related severe anemia",
      "Critical illness requiring transfusion",
      "Transfusion support for a medical procedure",
      "Other medical indication",
      "Other / Not Listed",
    ],
  },
] as const;

export const ALL_PREDEFINED_REASONS = BLOOD_REQUIREMENT_REASON_CATEGORIES.flatMap(
  (c) => c.options,
);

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
  contactPerson?: string;
  availableUnits?: number;
};

export type SelectedPartnerHospital = {
  hospitalId: string;
  hospitalName: string;
  address: string;
  city: string;
  state?: string;
  contactPerson: string;
  phone: string;
  email: string;
  units: number;
  availableUnits: number;
  bloodGroupAvailable: string;
  matchStatus?: string;
  distanceKm?: number;
  lat?: number;
  lng?: number;
  isOwnHospital?: boolean;
};

type FormData = {
  patientRef: string;
  patientName: string;
  patientAge: string;
  patientGender: string;
  patientAddressLine: string;
  patientCity: string;
  patientState: string;
  patientPincode: string;
  reason: string;
  bloodGroup: string;
  unitsRequired: string;
  isEmergency: "yes" | "no";
  priority: string;
  daysNeeded: string;
  requiredBy: string;
  city: string;
  state: string;
  // Step 3 — hospital + contact — filled after map selection
  requestingHospitalId: string;
  hospitalName: string;
  hospitalLocation: string;
  requestingHospitalLat: string;
  requestingHospitalLng: string;
  contactPerson: string;
  contactNumber: string;
  hospitalEmail: string;
};

const initial: FormData = {
  patientRef: "",
  patientName: "",
  patientAge: "",
  patientGender: "",
  patientAddressLine: "",
  patientCity: "",
  patientState: "",
  patientPincode: "",
  reason: "",
  bloodGroup: "",
  unitsRequired: "",
  isEmergency: "no",
  priority: "",
  daysNeeded: "",
  requiredBy: "",
  city: "",
  state: "",
  requestingHospitalId: "",
  hospitalName: "",
  hospitalLocation: "",
  requestingHospitalLat: "",
  requestingHospitalLng: "",
  contactPerson: "",
  contactNumber: "",
  hospitalEmail: "",
};

const priorityColor = (p: string) => {
  switch (p) {
    case "Critical":
      return "bg-primary text-primary-foreground";
    case "Emergency":
      return "bg-orange-500 text-white";
    case "Urgent":
      return "bg-yellow-500 text-white";
    default:
      return "bg-blue-500 text-white";
  }
};

function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium mb-1.5">
      {children}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
  );
}

export function BloodRequestForm({ 
  onSuccess,
  hospitalSession
}: { 
  onSuccess?: () => void;
  hospitalSession?: any;
}) {
  const [form, setForm] = useState<FormData>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [hospitalErrors, setHospitalErrors] = useState<
    Record<string, { contactPerson?: string; phone?: string; email?: string }>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [serverError, setServerError] = useState("");
  const [copied, setCopied] = useState(false);

  // Local inventory stock check notice state
  const [localStockInfo, setLocalStockInfo] = useState<{
    availableUnits: number;
    bloodGroup: string;
    unitsRequired: number;
    patientRef?: string;
  } | null>(null);
  const [issuingStock, setIssuingStock] = useState(false);
  const [issueSuccessMessage, setIssueSuccessMessage] = useState<string | null>(null);

  // ── Requesting Hospital dropdown (Step 1) ──────────────────────────────────
  const [hospitals, setHospitals] = useState<
    { id: string; name: string; address: string; city: string; lat?: number; lng?: number }[]
  >([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [hospitalSearchQuery, setHospitalSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [fetchError, setFetchError] = useState(false);

  // ── Reason for Blood Requirement searchable dropdown ─────────────────────
  const [reasonDropdownOpen, setReasonDropdownOpen] = useState(false);
  const [reasonSearchQuery, setReasonSearchQuery] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [isOtherReason, setIsOtherReason] = useState(false);
  const reasonDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        reasonDropdownRef.current &&
        !reasonDropdownRef.current.contains(event.target as Node)
      ) {
        setReasonDropdownOpen(false);
      }
    }
    if (reasonDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [reasonDropdownOpen]);

  // ── Blood Availability Map (Step 2) ───────────────────────────────────────
  const [donorHospitals, setDonorHospitals] = useState<DonorHospital[]>([]);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState("");
  const [selectedDonorHospital, setSelectedDonorHospital] = useState<DonorHospital | null>(null);

  // ── Multi-Hospital Selection (Step 2A) ─────────────────────────────────────
  const [selectedHospitals, setSelectedHospitals] = useState<SelectedPartnerHospital[]>([]);

  // ── Matching Hospitals with Live Blood Stock (Single Source of Truth) ─────
  const [matchingStockHospitals, setMatchingStockHospitals] = useState<RecommendedHospital[]>([]);
  const [loadingStockHospitals, setLoadingStockHospitals] = useState(false);
  const [ownStockInfo, setOwnStockInfo] = useState<{
    hospitalId: string;
    hospitalName: string;
    bloodGroup: string;
    availableUnits: number;
    totalCompatibleUnits: number;
    unitsRequired: number;
    remainingUnits: number;
    hasEnoughStock: boolean;
    isPartialStock: boolean;
    isZeroStock: boolean;
    allCompatibleGroups: { bloodGroup: string; available: number }[];
  } | null>(null);

  const unitsRequiredNum = useMemo(() => {
    const n = parseInt(form.unitsRequired);
    return isNaN(n) || n < 1 ? 1 : n;
  }, [form.unitsRequired]);

  const totalSelectedUnits = useMemo(() => {
    return selectedHospitals.reduce((sum, h) => sum + h.units, 0);
  }, [selectedHospitals]);

  const remainingUnitsToCover = useMemo(() => {
    return Math.max(0, unitsRequiredNum - totalSelectedUnits);
  }, [unitsRequiredNum, totalSelectedUnits]);

  const isRequirementCovered = totalSelectedUnits >= unitsRequiredNum;

  const set = (field: keyof FormData, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const filteredReasonCategories = useMemo(() => {
    const q = reasonSearchQuery.trim().toLowerCase();
    if (!q) return BLOOD_REQUIREMENT_REASON_CATEGORIES;
    return BLOOD_REQUIREMENT_REASON_CATEGORIES.map((cat) => {
      const categoryMatches = cat.category.toLowerCase().includes(q);
      const matchingOptions = cat.options.filter((opt) =>
        categoryMatches || opt.toLowerCase().includes(q),
      );
      return {
        category: cat.category,
        options: matchingOptions,
      };
    }).filter((cat) => cat.options.length > 0);
  }, [reasonSearchQuery]);

  // ── Fetch live matching partner hospitals from blood-inventory.json ───────
  const fetchMatchingStockHospitals = useCallback(async () => {
    const bg = form.bloodGroup;
    if (!bg) {
      setMatchingStockHospitals([]);
      setOwnStockInfo(null);
      return;
    }
    setLoadingStockHospitals(true);
    try {
      const units = parseInt(form.unitsRequired) || 1;
      const res = await getMatchingStockHospitals({
        data: {
          bloodGroup: bg as any,
          unitsRequired: units,
          city: form.city.trim() || undefined,
          requestingHospitalId: hospitalSession?.id || form.requestingHospitalId || undefined,
        },
      });
      if (res.success) {
        setMatchingStockHospitals(res.hospitals || []);
        setOwnStockInfo((res as any).ownStock || null);
      } else {
        setMatchingStockHospitals([]);
        setOwnStockInfo(null);
      }
    } catch (err) {
      console.error("[BloodRequestForm] fetchMatchingStockHospitals error:", err);
      setMatchingStockHospitals([]);
      setOwnStockInfo(null);
    } finally {
      setLoadingStockHospitals(false);
    }
  }, [form.bloodGroup, form.unitsRequired, form.city, form.requestingHospitalId, hospitalSession]);

  useEffect(() => {
    fetchMatchingStockHospitals();
  }, [fetchMatchingStockHospitals]);

  // ── Fetch requesting-hospital list when city+state changes ────────────────
  useEffect(() => {
    if (hospitalSession) {
      setForm((prev) => ({
        ...prev,
        city: hospitalSession.city || "Mumbai",
        state: hospitalSession.state || "Maharashtra",
        requestingHospitalId: hospitalSession.id || "",
        hospitalName: hospitalSession.name || "",
        hospitalLocation: hospitalSession.address || hospitalSession.city || "",
        contactPerson: prev.contactPerson || hospitalSession.administratorName || hospitalSession.contactPerson || hospitalSession.name || "Blood Bank Coordinator",
        contactNumber: prev.contactNumber || hospitalSession.phone || hospitalSession.contact || "",
        hospitalEmail: prev.hospitalEmail || hospitalSession.email || "",
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      requestingHospitalId: "",
      hospitalName: "",
      hospitalLocation: "",
      requestingHospitalLat: "",
      requestingHospitalLng: "",
    }));
    setHospitalSearchQuery("");
    setSelectedDonorHospital(null);

    const fetchHospitals = async () => {
      const city = form.city.trim();
      const state = form.state.trim();
      if (!city || !state) {
        setHospitals([]);
        return;
      }
      setLoadingHospitals(true);
      setFetchError(false);
      try {
        const res = await searchHospitalsByCity({ data: { city, state } });
        if (res.success && res.hospitals) {
          setHospitals(res.hospitals);
        } else {
          setHospitals([]);
          setFetchError(true);
        }
      } catch (err) {
        console.error("[BloodRequestForm] failed to fetch hospitals", err);
        setHospitals([]);
        setFetchError(true);
      } finally {
        setLoadingHospitals(false);
      }
    };

    fetchHospitals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.city, form.state]);

  // ── Fetch matching donors for the map when bloodGroup / city / requesting hospital changes ──
  const fetchDonorMap = useCallback(async () => {
    const bg = form.bloodGroup;
    const city = form.city.trim();
    if (!bg) {
      setDonorHospitals([]);
      return;
    }
    setMapLoading(true);
    setMapError("");
    try {
      const reqLat = form.requestingHospitalLat
        ? parseFloat(form.requestingHospitalLat)
        : undefined;
      const reqLng = form.requestingHospitalLng
        ? parseFloat(form.requestingHospitalLng)
        : undefined;
      const res = await getMatchingDonorsForMap({
        data: {
          bloodGroup: bg as (typeof BLOOD_GROUPS)[number],
          city: city || undefined,
          requestingHospitalLat: reqLat,
          requestingHospitalLng: reqLng,
        },
      });
      if (res.success) {
        setDonorHospitals(res.hospitals);
      } else {
        setDonorHospitals([]);
        setMapError("Unable to load donor data. Please try again.");
      }
    } catch (err) {
      console.error("[BloodRequestForm] fetchDonorMap error:", err);
      setDonorHospitals([]);
      setMapError("Unable to load donor data. Please try again.");
    } finally {
      setMapLoading(false);
    }
  }, [form.bloodGroup, form.city, form.requestingHospitalLat, form.requestingHospitalLng]);

  useEffect(() => {
    fetchDonorMap();
  }, [fetchDonorMap]);

  // Helper for strict hospital identity deduplication
  const isSameHospital = (
    a?: { hospitalId?: string; hospitalName?: string; name?: string } | null,
    b?: { hospitalId?: string; hospitalName?: string; name?: string } | null,
  ) => {
    if (!a || !b) return false;
    const aId = (a.hospitalId || "").trim().toLowerCase();
    const bId = (b.hospitalId || "").trim().toLowerCase();
    if (aId && bId && aId === bId) return true;

    const norm = (s?: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "").trim();
    const aName = norm(a.hospitalName || a.name);
    const bName = norm(b.hospitalName || b.name);
    if (aName && bName && aName === bName) return true;

    return false;
  };

  const uniqueMatchingStockHospitals = useMemo(() => {
    const unique: RecommendedHospital[] = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const norm = (s?: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "").trim();

    for (const hosp of matchingStockHospitals) {
      const hid = (hosp.hospitalId || "").trim().toLowerCase();
      const hname = norm(hosp.hospitalName);
      if ((hid && seenIds.has(hid)) || (hname && seenNames.has(hname))) {
        continue;
      }
      if (hid) seenIds.add(hid);
      if (hname) seenNames.add(hname);
      unique.push(hosp);
    }
    return unique;
  }, [matchingStockHospitals]);

  const uniqueDonorHospitals = useMemo(() => {
    const unique: DonorHospital[] = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const norm = (s?: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "").trim();

    for (const hosp of donorHospitals) {
      const hid = (hosp.hospitalId || "").trim().toLowerCase();
      const hname = norm(hosp.name);
      if ((hid && seenIds.has(hid)) || (hname && seenNames.has(hname))) {
        continue;
      }
      if (hid) seenIds.add(hid);
      if (hname) seenNames.add(hname);
      unique.push(hosp);
    }
    return unique;
  }, [donorHospitals]);

  // ── Handle partner hospital multi-selection and toggle ─────────────────────
  const allMatchingSelected = useMemo(() => {
    const validMatches = uniqueMatchingStockHospitals.filter((h) => h.availableUnits > 0);
    if (validMatches.length === 0) return false;
    return validMatches.every((h) => selectedHospitals.some((s) => isSameHospital(s, h)));
  }, [uniqueMatchingStockHospitals, selectedHospitals]);

  const handleToggleAllHospitals = () => {
    const validMatches = uniqueMatchingStockHospitals.filter((h) => h.availableUnits > 0);
    if (validMatches.length === 0) return;

    if (allMatchingSelected) {
      setSelectedHospitals((prev) =>
        prev.filter((p) => !validMatches.some((v) => isSameHospital(p, v)))
      );
      setSelectedDonorHospital(null);
    } else {
      const newEntries: SelectedPartnerHospital[] = [];
      const seen = new Set<string>();
      const norm = (s?: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "").trim();

      validMatches.forEach((hosp) => {
        const hid = (hosp.hospitalId || "").trim().toLowerCase();
        const hname = norm(hosp.hospitalName);
        if (seen.has(hid) || (hname && seen.has(hname))) return;
        if (hid) seen.add(hid);
        if (hname) seen.add(hname);

        const existing = selectedHospitals.find((s) => isSameHospital(s, hosp));
        if (existing) {
          newEntries.push(existing);
        } else {
          newEntries.push({
            hospitalId: hosp.hospitalId,
            hospitalName: hosp.hospitalName,
            address: hosp.address || hosp.city || "",
            city: hosp.city || "",
            state: hosp.state || "",
            contactPerson: hosp.contactPerson || "Blood Bank Coordinator",
            phone: (hosp.phone || "").replace(/\D/g, "").slice(0, 10),
            email: hosp.email || "",
            units: Math.min(hosp.availableUnits, unitsRequiredNum),
            availableUnits: hosp.availableUnits,
            bloodGroupAvailable: hosp.bloodGroupAvailable,
            matchStatus: hosp.matchStatus,
            distanceKm: hosp.distanceKm,
            lat: hosp.lat,
            lng: hosp.lng,
            isOwnHospital: hosp.isOwnHospital,
          });
        }
      });

      setSelectedHospitals(newEntries);
      if (newEntries.length > 0) {
        setSelectedDonorHospital({
          hospitalId: newEntries[0].hospitalId,
          name: newEntries[0].hospitalName,
          address: newEntries[0].address,
          city: newEntries[0].city,
          lat: newEntries[0].lat ?? 17.43,
          lng: newEntries[0].lng ?? 78.41,
          donorCount: 1,
          bloodGroups: [newEntries[0].bloodGroupAvailable],
          sameCityAsRequest:
            newEntries[0].city.toLowerCase().trim() === form.city.toLowerCase().trim(),
          email: newEntries[0].email,
          phone: newEntries[0].phone,
          contactPerson: newEntries[0].contactPerson,
        });
      }
    }
  };

  const handleToggleHospital = (
    hosp: RecommendedHospital | { hospitalId: string; hospitalName?: string; name?: string },
  ) => {
    setSelectedHospitals((prev) => {
      const existingIndex = prev.findIndex((h) => isSameHospital(h, hosp));
      if (existingIndex >= 0) {
        const updated = prev.filter((h) => !isSameHospital(h, hosp));
        setSelectedDonorHospital(
          updated.length > 0
            ? {
                hospitalId: updated[0].hospitalId,
                name: updated[0].hospitalName,
                address: updated[0].address,
                city: updated[0].city,
                lat: updated[0].lat ?? 17.43,
                lng: updated[0].lng ?? 78.41,
                donorCount: 1,
                bloodGroups: [updated[0].bloodGroupAvailable],
                sameCityAsRequest:
                  updated[0].city.toLowerCase().trim() === form.city.toLowerCase().trim(),
                email: updated[0].email,
                phone: updated[0].phone,
                contactPerson: updated[0].contactPerson,
              }
            : null,
        );
        return updated;
      } else {
        const recHosp = hosp as RecommendedHospital;
        const availableUnits = recHosp.availableUnits || 1;
        const allocatedUnits = Math.min(availableUnits, unitsRequiredNum);

        const newEntry: SelectedPartnerHospital = {
          hospitalId: recHosp.hospitalId,
          hospitalName: recHosp.hospitalName || "Partner Hospital",
          address: recHosp.address || recHosp.city || "",
          city: recHosp.city || "",
          state: recHosp.state || "",
          contactPerson: recHosp.contactPerson || "Blood Bank Coordinator",
          phone: (recHosp.phone || "").replace(/\D/g, "").slice(0, 10),
          email: recHosp.email || "",
          units: Math.max(1, allocatedUnits),
          availableUnits: availableUnits,
          bloodGroupAvailable: recHosp.bloodGroupAvailable || form.bloodGroup,
          matchStatus: recHosp.matchStatus,
          distanceKm: recHosp.distanceKm,
          lat: recHosp.lat,
          lng: recHosp.lng,
          isOwnHospital: recHosp.isOwnHospital,
        };

        const updated = [...prev.filter((p) => !isSameHospital(p, newEntry)), newEntry];
        setSelectedDonorHospital({
          hospitalId: updated[0].hospitalId,
          name: updated[0].hospitalName,
          address: updated[0].address,
          city: updated[0].city,
          lat: updated[0].lat ?? 17.43,
          lng: updated[0].lng ?? 78.41,
          donorCount: 1,
          bloodGroups: [updated[0].bloodGroupAvailable],
          sameCityAsRequest:
            updated[0].city.toLowerCase().trim() === form.city.toLowerCase().trim(),
          email: updated[0].email,
          phone: updated[0].phone,
          contactPerson: updated[0].contactPerson,
        });

        return updated;
      }
    });
  };

  const handleUpdateHospitalUnits = (hospitalId: string, delta: number) => {
    setSelectedHospitals((prev) =>
      prev.map((h) => {
        if (!isSameHospital(h, { hospitalId })) return h;
        const maxUnits = Math.min(h.availableUnits || 20, 20);
        const newUnits = Math.max(1, Math.min(maxUnits, h.units + delta));
        return { ...h, units: newUnits };
      }),
    );
  };

  const handleUpdateHospitalField = (
    hospitalId: string,
    field: "hospitalName" | "address" | "contactPerson" | "phone" | "email" | "units",
    value: any,
  ) => {
    setSelectedHospitals((prev) =>
      prev.map((h) => {
        if (!isSameHospital(h, { hospitalId })) return h;
        return { ...h, [field]: value };
      }),
    );
    if (hospitalErrors[hospitalId]?.[field as keyof (typeof hospitalErrors)[string]]) {
      setHospitalErrors((prev) => ({
        ...prev,
        [hospitalId]: {
          ...prev[hospitalId],
          [field]: undefined,
        },
      }));
    }
  };

  const handleRemoveHospital = (hospitalId: string) => {
    setSelectedHospitals((prev) => {
      const updated = prev.filter((h) => !isSameHospital(h, { hospitalId }));
      if (updated.length === 0) {
        setSelectedDonorHospital(null);
      } else if (isSameHospital(selectedDonorHospital, { hospitalId })) {
        const next = updated[0];
        setSelectedDonorHospital({
          hospitalId: next.hospitalId,
          name: next.hospitalName,
          address: next.address,
          city: next.city,
          lat: next.lat ?? 17.43,
          lng: next.lng ?? 78.41,
          donorCount: 1,
          bloodGroups: [next.bloodGroupAvailable],
          sameCityAsRequest: next.city.toLowerCase().trim() === form.city.toLowerCase().trim(),
          email: next.email,
          phone: next.phone,
          contactPerson: next.contactPerson,
        });
      }
      return updated;
    });
    setHospitalErrors((prev) => {
      const copy = { ...prev };
      delete copy[hospitalId];
      return copy;
    });
  };

  // ── Handle donor hospital selection from map / cards ──────────────────────
  const handleSelectDonorHospital = (hospital: DonorHospital) => {
    setSelectedDonorHospital(hospital);
    setSelectedHospitals((prev) => {
      const exists = prev.find((p) => isSameHospital(p, hospital));
      if (exists) return prev;
      const currentSelectedUnits = prev.reduce((sum, p) => sum + p.units, 0);
      const remainingNeeded = Math.max(1, unitsRequiredNum - currentSelectedUnits);
      const available =
        hospital.availableUnits ||
        uniqueMatchingStockHospitals.find((m) => isSameHospital(m, hospital))?.availableUnits ||
        1;
      const allocatedUnits = Math.min(available, remainingNeeded);

      const newEntry: SelectedPartnerHospital = {
        hospitalId: hospital.hospitalId,
        hospitalName: hospital.name,
        address: hospital.address || hospital.city || "",
        city: hospital.city || "",
        contactPerson: hospital.contactPerson || "Blood Bank Coordinator",
        phone: (hospital.phone || "").replace(/\D/g, "").slice(0, 10),
        email: hospital.email || "",
        units: Math.max(1, allocatedUnits),
        availableUnits: available,
        bloodGroupAvailable: form.bloodGroup,
        distanceKm: hospital.distanceKm,
        lat: hospital.lat,
        lng: hospital.lng,
      };
      return [...prev.filter((p) => !isSameHospital(p, newEntry)), newEntry];
    });

    setForm((prev) => ({
      ...prev,
      hospitalName: hospital.name,
      hospitalLocation: hospital.address,
      contactPerson: hospital.contactPerson || prev.contactPerson || "Blood Bank Coordinator",
      contactNumber: (hospital.phone || prev.contactNumber || "").replace(/\D/g, "").slice(0, 10),
      hospitalEmail: hospital.email || prev.hospitalEmail,
    }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof FormData, string>> = {};
    const pName = (form.patientName || form.patientRef || "").trim();
    if (!pName) {
      e.patientRef = "Patient name or reference ID is required.";
      e.patientName = "Patient name is required.";
    }
    if (!form.bloodGroup) e.bloodGroup = "Blood group is required.";
    if (!form.priority) e.priority = "Priority is required.";
    const units = parseInt(form.unitsRequired);
    if (!form.unitsRequired || isNaN(units) || units < 1 || units > 20)
      e.unitsRequired = "Units required must be between 1 and 20.";
    if (form.patientAge) {
      const ageNum = parseInt(form.patientAge);
      if (isNaN(ageNum) || ageNum < 0 || ageNum > 130) {
        e.patientAge = "Please enter a valid age (0–130).";
      }
    }
    if (!form.requiredBy && (!form.daysNeeded || form.daysNeeded === "custom")) {
      e.requiredBy = "Required date or timeframe is required.";
    }
    if (!form.city.trim()) e.city = "City is required.";
    if (!form.state.trim()) e.state = "State is required.";
    if (!form.requestingHospitalId) e.requestingHospitalId = "Patient's hospital is required.";

    const hospErrs: Record<string, { contactPerson?: string; phone?: string; email?: string }> = {};
    let hasHospError = false;

    if (selectedHospitals.length > 0) {
      selectedHospitals.forEach((h) => {
        const itemErr: { contactPerson?: string; phone?: string; email?: string } = {};
        if (!h.contactPerson || !h.contactPerson.trim()) {
          itemErr.contactPerson = "Contact person name is required.";
          hasHospError = true;
        }
        if (!h.phone || !h.phone.trim() || h.phone.replace(/\D/g, "").length !== 10) {
          itemErr.phone = "Phone number must contain exactly 10 digits.";
          hasHospError = true;
        }
        if (h.email && h.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(h.email.trim())) {
          itemErr.email = "Invalid email format.";
          hasHospError = true;
        }
        if (Object.keys(itemErr).length > 0) {
          hospErrs[h.hospitalId] = itemErr;
        }
      });
      setHospitalErrors(hospErrs);
    } else {
      if (!form.contactPerson.trim()) e.contactPerson = "Contact person name is required.";
      if (!form.contactNumber.trim() || form.contactNumber.length !== 10)
        e.contactNumber = "Phone number must contain exactly 10 digits.";
      if (form.hospitalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.hospitalEmail))
        e.hospitalEmail = "Invalid email format.";
      setHospitalErrors({});
    }

    setErrors(e);
    return Object.keys(e).length === 0 && !hasHospError;
  };

  const handleIssueLocalStock = async (unitsCount?: number) => {
    const reqUnits =
      unitsCount ??
      (ownStockInfo
        ? Math.min(ownStockInfo.availableUnits, parseInt(form.unitsRequired) || 1)
        : localStockInfo?.unitsRequired || 1);
    const targetBg = (ownStockInfo?.bloodGroup || localStockInfo?.bloodGroup || form.bloodGroup) as any;
    const patientRefVal = (form.patientName || form.patientRef || "").trim();
    setIssuingStock(true);
    setServerError("");
    try {
      const res = await issueBloodFromInventory({
        data: {
          bloodGroup: targetBg,
          units: reqUnits,
          patientRef: patientRefVal || undefined,
        },
      });
      if (res.success) {
        setIssueSuccessMessage(
          `Successfully issued ${reqUnits} unit${reqUnits > 1 ? "s" : ""} of ${targetBg} from your hospital inventory (${hospitalSession?.name || ownStockInfo?.hospitalName || "Your Hospital"}). Remaining stock: ${res.newAvailable ?? 0} units.`,
        );
        setLocalStockInfo(null);
        setForm(initial);
        setCustomReason("");
        setIsOtherReason(false);
        setReasonSearchQuery("");
        setReasonDropdownOpen(false);
        setErrors({});
        setSelectedDonorHospital(null);
        setSelectedHospitals([]);
        await fetchMatchingStockHospitals();
        if (onSuccess) onSuccess();
      } else {
        setServerError(res.error || "Failed to issue blood from local inventory.");
      }
    } catch (err) {
      console.error("[BloodRequestForm] handleIssueLocalStock error:", err);
      setServerError("Failed to issue blood from local inventory.");
    } finally {
      setIssuingStock(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent, forceSubmit = false) => {
    if (e) e.preventDefault();
    setServerError("");
    setLocalStockInfo(null);
    setIssueSuccessMessage(null);
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      // Derive top-level hospital details — if partner hospitals selected, use primary target hospital; otherwise fallback to donor/form hospital
      const primaryHosp = selectedHospitals.length > 0 ? selectedHospitals[0] : null;
      const finalHospitalName = (
        primaryHosp
          ? primaryHosp.hospitalName
          : selectedDonorHospital?.name || form.hospitalName
      ).trim();
      const finalHospitalLocation = (
        primaryHosp
          ? primaryHosp.address || primaryHosp.city
          : selectedDonorHospital?.address || form.hospitalLocation
      ).trim();

      const patientNameValue = (form.patientName || form.patientRef || "").trim();

      const res = await submitBloodRequest({
        data: {
          patientRef: patientNameValue,
          patientName: patientNameValue,
          patientAge: form.patientAge ? parseInt(form.patientAge) : undefined,
          patientGender: form.patientGender || undefined,
          patientAddressLine: form.patientAddressLine.trim() || undefined,
          patientCity: form.patientCity.trim() || undefined,
          patientState: form.patientState.trim() || undefined,
          patientPincode: form.patientPincode.trim() || undefined,
          reason: form.reason.trim() || undefined,
          bloodGroup: form.bloodGroup as (typeof BLOOD_GROUPS)[number],
          unitsRequired: parseInt(form.unitsRequired),
          hospitalName: finalHospitalName,
          hospitalLocation: finalHospitalLocation,
          city: form.city.trim(),
          state: form.state.trim(),
          contactPerson: primaryHosp ? primaryHosp.contactPerson : form.contactPerson.trim(),
          contactNumber: primaryHosp ? primaryHosp.phone : form.contactNumber.trim(),
          hospitalEmail: (primaryHosp ? primaryHosp.email : form.hospitalEmail).trim() || undefined,
          requiredBy: form.requiredBy || (() => {
            const days = parseInt(form.daysNeeded) || 3;
            const d = new Date();
            d.setDate(d.getDate() + days);
            return d.toISOString();
          })(),
          requiredWithinDays: form.daysNeeded && form.daysNeeded !== "custom" ? parseInt(form.daysNeeded) : undefined,
          priority: form.priority as (typeof PRIORITIES)[number],
          isEmergency: form.isEmergency === "yes",
          emergencyStatus: form.isEmergency === "yes" ? "Emergency" : "Not Emergency",
          requestingHospitalId: form.requestingHospitalId,
          requestingHospitalName: hospitalSession?.name || form.hospitalName,
          requestingHospitalLat: form.requestingHospitalLat
            ? parseFloat(form.requestingHospitalLat)
            : undefined,
          requestingHospitalLng: form.requestingHospitalLng
            ? parseFloat(form.requestingHospitalLng)
            : undefined,
          donorHospitalId:
            selectedHospitals.length > 0
              ? selectedHospitals[0].hospitalId
              : selectedDonorHospital?.hospitalId || undefined,
          donorHospitalPhone:
            selectedHospitals.length > 0
              ? selectedHospitals[0].phone
              : selectedDonorHospital?.phone || undefined,
          donorHospitalEmail:
            selectedHospitals.length > 0
              ? selectedHospitals[0].email
              : selectedDonorHospital?.email || undefined,
          selectedHospitals:
            selectedHospitals.length > 0
              ? selectedHospitals.map((h) => ({
                  hospitalId: h.hospitalId,
                  hospitalName: h.hospitalName,
                  address: h.address,
                  city: h.city,
                  state: h.state,
                  contactPerson: h.contactPerson,
                  contactNumber: h.phone,
                  phone: h.phone,
                  email: h.email,
                  hospitalEmail: h.email,
                  units: h.units,
                  bloodGroupAvailable: h.bloodGroupAvailable,
                  isOwnHospital: h.isOwnHospital,
                }))
              : undefined,
          forceSubmit,
        },
      });
      if (res.success && res.id) {
        setRequestId(res.id);
        setForm(initial);
        setCustomReason("");
        setIsOtherReason(false);
        setReasonSearchQuery("");
        setReasonDropdownOpen(false);
        setErrors({});
        setHospitalErrors({});
        setSelectedHospitals([]);
        setSelectedDonorHospital(null);
        setDonorHospitals([]);
      } else if (res.localStockAvailable) {
        setLocalStockInfo({
          availableUnits: res.availableUnits || 0,
          bloodGroup: form.bloodGroup,
          unitsRequired: parseInt(form.unitsRequired),
          patientRef: patientNameValue,
        });
      } else {
        setServerError(res.error || "We couldn't submit your request right now. Please try again.");
      }
    } catch (err) {
      console.error("[BloodRequestForm] Error:", err);
      setServerError("We couldn't submit your request right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyId = () => {
    if (requestId) {
      navigator.clipboard.writeText(requestId).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  // ── Success screen ─────────────────────────────────────────────────────────
  if (requestId) {
    return (
      <Card className="max-w-lg mx-auto border-green-200">
        <CardContent className="p-10 flex flex-col items-center gap-4 text-center">
          <CheckCircle2 className="h-14 w-14 text-green-500" />
          <h2 className="text-xl font-bold">Blood Request Submitted!</h2>
          <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">
            Your request has been received. We are searching nearby hospitals, blood banks, and
            eligible donors.
          </p>
          <div className="w-full bg-muted rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">
              Your Request ID — save this to track your request
            </p>
            <div className="flex items-center gap-2 justify-center">
              <code className="text-sm font-mono font-semibold break-all">{requestId}</code>
              <button
                onClick={copyId}
                title="Copy"
                className="text-muted-foreground hover:text-red-900"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            {copied && <p className="text-xs text-green-600 mt-1">Copied!</p>}
          </div>
          <div className="flex gap-3 w-full mt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setRequestId(null);
                setForm(initial);
                setCustomReason("");
                setIsOtherReason(false);
                setReasonSearchQuery("");
                setReasonDropdownOpen(false);
                setErrors({});
                setHospitalErrors({});
                setSelectedDonorHospital(null);
                setSelectedHospitals([]);
                setDonorHospitals([]);
              }}
            >
              Submit Another
            </Button>
            <Button className="flex-1 bg-primary hover:bg-primary/90 text-white" onClick={onSuccess}>
              Track This Request
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const err = (field: keyof FormData) =>
    errors[field] ? <p className="text-xs text-red-600 mt-1">{errors[field]}</p> : null;

  const reqLat = form.requestingHospitalLat ? parseFloat(form.requestingHospitalLat) : undefined;
  const reqLng = form.requestingHospitalLng ? parseFloat(form.requestingHospitalLng) : undefined;

  // Determine whether Step 3 is accessible
  const step3Active = selectedDonorHospital !== null || selectedHospitals.length > 0 || !!form.bloodGroup;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold">Blood Request</h2>
        <p className="text-muted-foreground mt-2">
          Submit a blood request for a patient. For Critical or Emergency priority, notifications
          are sent immediately to nearby hospitals and coordinators.
        </p>
      </div>

      {/* Priority indicator */}
      {form.priority && (
        <div className="mb-4 flex items-center gap-3">
          <span className="text-sm text-muted-foreground">Selected priority:</span>
          <Badge className={priorityColor(form.priority)}>{form.priority}</Badge>
          {(form.priority === "Emergency" || form.priority === "Critical") && (
            <span className="text-xs text-red-600 font-medium animate-pulse">
              ⚡ Immediate notifications will be triggered
            </span>
          )}
        </div>
      )}

      {/* ── STEP 1: Patient Blood Requirement ──────────────────────────────── */}
      <Card className="mb-6 shadow-sm border border-slate-200/90 dark:border-border/80 rounded-2xl bg-white dark:bg-card">
        <CardContent className="p-8">
          {issueSuccessMessage && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-5 text-sm text-emerald-900 dark:text-emerald-200 mb-6 shadow-sm">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                <span className="font-semibold text-base">{issueSuccessMessage}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIssueSuccessMessage(null)}
                className="text-xs border-emerald-300 text-emerald-800"
              >
                Dismiss
              </Button>
            </div>
          )}

          {localStockInfo && (
            <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/90 dark:bg-emerald-950/40 p-6 mb-6 shadow-lg space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-lg text-emerald-950 dark:text-emerald-100">
                    Stock Available in Hospital Inventory
                  </h4>
                  <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    The requested blood group (<strong className="text-emerald-950 dark:text-emerald-50 font-black">{localStockInfo.bloodGroup}</strong>) is available in your hospital inventory. Please use your existing stock.
                  </p>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Current Inventory: {localStockInfo.availableUnits} units available | Requested: {localStockInfo.unitsRequired} units
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 pt-2 border-t border-emerald-200/60 dark:border-emerald-900/50 flex-wrap">
                <Button
                  onClick={() => handleIssueLocalStock()}
                  disabled={issuingStock}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl shadow-md transition-all gap-2 cursor-pointer"
                >
                  {issuingStock ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Issuing Blood...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Issue Blood from Inventory
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => handleSubmit(undefined, true)}
                  disabled={submitting}
                  className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-bold px-5 py-2.5 rounded-xl shadow-md transition-all gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting to Network...
                    </>
                  ) : (
                    <>
                      <Droplets className="h-4 w-4" />
                      Proceed with Network Request
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setLocalStockInfo(null)}
                  className="text-xs text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {serverError && (
            <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-red-600 mb-6">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {serverError}
            </div>
          )}

          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-foreground tracking-tight">
                  Patient Blood Requirement
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Capture information about who needs the blood for hospital records and coordination.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {/* 1. Patient Name */}
              <div>
                <FieldLabel htmlFor="pbr-patient-name" required>
                  Patient Name
                </FieldLabel>
                <Input
                  id="pbr-patient-name"
                  placeholder="Enter patient name"
                  value={form.patientName || form.patientRef}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => ({ ...prev, patientName: val, patientRef: val }));
                  }}
                  className={`rounded-xl ${errors.patientName || errors.patientRef ? "border-red-400" : ""}`}
                />
                {errors.patientName && <p className="text-xs text-red-600 mt-1">{errors.patientName}</p>}
                <p className="text-[11px] text-muted-foreground mt-1">
                  Confidential patient identity protected from donor views.
                </p>
              </div>

              {/* 2. Patient Age */}
              <div>
                <FieldLabel htmlFor="pbr-patient-age">
                  Patient Age
                </FieldLabel>
                <Input
                  id="pbr-patient-age"
                  type="number"
                  min={0}
                  max={130}
                  placeholder="Enter patient age"
                  value={form.patientAge}
                  onChange={(e) => set("patientAge", e.target.value)}
                  className={`rounded-xl ${errors.patientAge ? "border-red-400" : ""}`}
                />
                {errors.patientAge && <p className="text-xs text-red-600 mt-1">{errors.patientAge}</p>}
              </div>

              {/* 3. Patient Gender */}
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="pbr-patient-gender">
                  Patient Gender
                </FieldLabel>
                <select
                  id="pbr-patient-gender"
                  value={form.patientGender}
                  onChange={(e) => set("patientGender", e.target.value)}
                  className="w-full rounded-xl border border-input px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* 4. Patient Address */}
              <div className="sm:col-span-2 p-4.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-[#0F75BC]" />
                  <span>Patient Address</span>
                </div>
                <div>
                  <FieldLabel htmlFor="pbr-patient-address-line">
                    Address Line
                  </FieldLabel>
                  <Input
                    id="pbr-patient-address-line"
                    placeholder="House / Flat / Street address"
                    value={form.patientAddressLine}
                    onChange={(e) => set("patientAddressLine", e.target.value)}
                    className="rounded-xl bg-white dark:bg-background"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <FieldLabel htmlFor="pbr-patient-city">
                      City
                    </FieldLabel>
                    <Input
                      id="pbr-patient-city"
                      placeholder="e.g. Hyderabad"
                      value={form.patientCity}
                      onChange={(e) => set("patientCity", e.target.value)}
                      className="rounded-xl bg-white dark:bg-background"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="pbr-patient-state">
                      State
                    </FieldLabel>
                    <Input
                      id="pbr-patient-state"
                      placeholder="e.g. Telangana"
                      value={form.patientState}
                      onChange={(e) => set("patientState", e.target.value)}
                      className="rounded-xl bg-white dark:bg-background"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="pbr-patient-pincode">
                      PIN Code
                    </FieldLabel>
                    <Input
                      id="pbr-patient-pincode"
                      placeholder="e.g. 500034"
                      value={form.patientPincode}
                      onChange={(e) => set("patientPincode", e.target.value)}
                      className="rounded-xl bg-white dark:bg-background"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Blood Group Required */}
              <div>
                <FieldLabel htmlFor="pbr-blood-group" required>
                  Blood Group Required
                </FieldLabel>
                <select
                  id="pbr-blood-group"
                  value={form.bloodGroup}
                  onChange={(e) => {
                    set("bloodGroup", e.target.value);
                    setSelectedDonorHospital(null);
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${errors.bloodGroup ? "border-red-400" : "border-input"}`}
                >
                  <option value="">Select blood group</option>
                  {BLOOD_GROUPS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                {err("bloodGroup")}
              </div>

              {/* 6. Units Required */}
              <div>
                <FieldLabel htmlFor="pbr-units-required" required>
                  Units Required
                </FieldLabel>
                <Input
                  id="pbr-units-required"
                  type="number"
                  min={1}
                  max={20}
                  placeholder="Enter units"
                  value={form.unitsRequired}
                  onChange={(e) => set("unitsRequired", e.target.value)}
                  className={`rounded-xl ${errors.unitsRequired ? "border-red-400" : ""}`}
                />
                {err("unitsRequired")}
              </div>

              {/* 7. Required By Date */}
              <div>
                <FieldLabel htmlFor="pbr-required-by" required>
                  Required By Date
                </FieldLabel>
                <Input
                  id="pbr-required-by"
                  type="datetime-local"
                  placeholder="Select required date"
                  value={form.requiredBy ? form.requiredBy.slice(0, 16) : ""}
                  onChange={(e) => set("requiredBy", e.target.value)}
                  className={`rounded-xl ${errors.requiredBy ? "border-red-400" : ""}`}
                />
                {err("requiredBy")}
              </div>

              {/* 8. Priority */}
              <div>
                <FieldLabel htmlFor="pbr-priority" required>
                  Priority
                </FieldLabel>
                <select
                  id="pbr-priority"
                  value={form.priority}
                  onChange={(e) => {
                    const newP = e.target.value;
                    const isEmerg = newP === "Emergency" || newP === "Critical" || newP === "Urgent";
                    setForm((prev) => ({
                      ...prev,
                      priority: newP,
                      isEmergency: isEmerg ? "yes" : (newP === "Normal" || newP === "Routine" ? "no" : prev.isEmergency),
                      daysNeeded: newP === "Normal" || newP === "Routine" ? (prev.daysNeeded || "3") : "",
                      requiredBy: newP === "Emergency" || newP === "Critical" ? new Date().toISOString() : prev.requiredBy,
                    }));
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${errors.priority ? "border-red-400" : "border-input"}`}
                >
                  <option value="">Select priority</option>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                {err("priority")}
              </div>

              {/* 8b. Emergency Status Selection */}
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="pbr-emergency-status" required>
                  Is this patient in an emergency?
                </FieldLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1.5" id="pbr-emergency-status">
                  <label
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      form.isEmergency === "yes"
                        ? "border-red-500 bg-red-50/60 dark:bg-red-950/20 text-red-700 dark:text-red-300 font-semibold shadow-2xs"
                        : "border-slate-200 hover:border-slate-300 bg-slate-50/50 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="isEmergency"
                      value="yes"
                      checked={form.isEmergency === "yes"}
                      onChange={() => {
                        setForm((prev) => ({
                          ...prev,
                          isEmergency: "yes",
                          priority: prev.priority === "Normal" || prev.priority === "Routine" || !prev.priority ? "Emergency" : prev.priority,
                          requiredBy: new Date().toISOString(),
                        }));
                      }}
                      className="text-red-600 focus:ring-red-500 h-4 w-4"
                    />
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0" />
                      <span className="text-sm font-bold">Yes — Emergency</span>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      form.isEmergency === "no"
                        ? "border-blue-500 bg-blue-50/60 dark:bg-blue-950/20 text-[#0F75BC] dark:text-blue-300 font-semibold shadow-2xs"
                        : "border-slate-200 hover:border-slate-300 bg-slate-50/50 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="isEmergency"
                      value="no"
                      checked={form.isEmergency === "no"}
                      onChange={() => {
                        setForm((prev) => ({
                          ...prev,
                          isEmergency: "no",
                          priority: prev.priority === "Emergency" || prev.priority === "Critical" ? "Normal" : (prev.priority || "Normal"),
                        }));
                      }}
                      className="text-[#0F75BC] focus:ring-[#0F75BC] h-4 w-4"
                    />
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0F75BC] shrink-0" />
                      <span className="text-sm font-bold">No — Not Emergency</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* 9. Reason for Blood Requirement */}
              <div className="sm:col-span-2" ref={reasonDropdownRef}>
                <FieldLabel htmlFor="pbr-reason">
                  Reason for Blood Requirement
                </FieldLabel>

                <div className="relative">
                  <button
                    id="pbr-reason"
                    type="button"
                    onClick={() => {
                      setReasonDropdownOpen((prev) => !prev);
                      setReasonSearchQuery("");
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm rounded-xl border bg-background text-left transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary/20 ${
                      reasonDropdownOpen ? "border-primary ring-2 ring-primary/20" : "border-input"
                    }`}
                  >
                    <span className={form.reason ? "text-foreground font-medium truncate pr-2" : "text-muted-foreground truncate pr-2"}>
                      {form.reason || "Select reason for blood requirement"}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200 ${reasonDropdownOpen ? "rotate-180" : ""}`} />
                  </button>

                  {reasonDropdownOpen && (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1.5 bg-popover text-popover-foreground border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-80 animate-in fade-in-0 zoom-in-95">
                      {/* Search Header */}
                      <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/75 backdrop-blur-xs sticky top-0 z-10">
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
                          <Input
                            placeholder="Search reasons or categories..."
                            value={reasonSearchQuery}
                            onChange={(e) => setReasonSearchQuery(e.target.value)}
                            className="h-8 pl-8 pr-3 text-xs rounded-lg bg-background border-slate-200 dark:border-slate-700"
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      </div>

                      {/* Options List */}
                      <div className="overflow-y-auto max-h-64 py-1 divide-y divide-slate-100 dark:divide-slate-800/60">
                        {filteredReasonCategories.length === 0 ? (
                          <div className="py-6 px-4 text-center text-xs text-muted-foreground">
                            No matching reasons found for "{reasonSearchQuery}"
                          </div>
                        ) : (
                          filteredReasonCategories.map((group) => (
                            <div key={group.category} className="py-1">
                              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-900/30">
                                {group.category}
                              </div>
                              <div className="mt-0.5 space-y-0.5">
                                {group.options.map((opt) => {
                                  const isSelected =
                                    opt === "Other / Not Listed"
                                      ? isOtherReason
                                      : form.reason === opt;

                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => {
                                        if (opt === "Other / Not Listed") {
                                          setIsOtherReason(true);
                                          set("reason", customReason.trim() ? customReason.trim() : "Other / Not Listed");
                                        } else {
                                          setIsOtherReason(false);
                                          setCustomReason("");
                                          set("reason", opt);
                                        }
                                        setReasonDropdownOpen(false);
                                        setReasonSearchQuery("");
                                      }}
                                      className={`w-full text-left px-3 py-1.5 text-xs sm:text-sm flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                                        isSelected
                                          ? "bg-red-50 text-red-700 font-semibold dark:bg-red-950/40 dark:text-red-300"
                                          : "text-foreground"
                                      }`}
                                    >
                                      <span className="truncate pr-2">{opt}</span>
                                      {isSelected && (
                                        <Check className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Optional specification text field if "Other / Not Listed" is selected */}
                {(isOtherReason || (form.reason && !ALL_PREDEFINED_REASONS.filter((r) => r !== "Other / Not Listed").includes(form.reason as any))) && (
                  <div className="mt-2.5 animate-in fade-in-0 duration-150">
                    <FieldLabel htmlFor="pbr-custom-reason">
                      Please specify the reason
                    </FieldLabel>
                    <Input
                      id="pbr-custom-reason"
                      placeholder="Please specify the reason"
                      value={customReason}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomReason(val);
                        set("reason", val.trim() ? val : "Other / Not Listed");
                      }}
                      className="rounded-xl"
                    />
                  </div>
                )}

                <p className="text-[11px] text-muted-foreground mt-1">
                  Medical indication for requirement (strictly confidential).
                </p>
              </div>
            </div>
          </section>
        </CardContent>
      </Card>

      {/* ── STEP 2A: Blood Availability & Partner Network ── */}
      {form.bloodGroup && (
        <Card className="mb-6 shadow-sm border border-slate-200/90 dark:border-border/80 rounded-2xl bg-white dark:bg-card overflow-hidden">
          <CardContent className="p-6 md:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-100 dark:border-red-900/50 flex items-center justify-center text-red-600 shrink-0 shadow-2xs">
                  <Droplets className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-foreground tracking-tight flex items-center gap-2">
                    Blood Availability &amp; Partner Network
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Real-time inventory verification for <strong className="text-red-600">{form.bloodGroup}</strong> ({parseInt(form.unitsRequired) || 1} Units Required).
                  </p>
                </div>
              </div>

              {ownStockInfo && ownStockInfo.hasEnoughStock ? (
                <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900 font-extrabold text-xs px-3 py-1 rounded-full shrink-0">
                  Available at Your Hospital
                </Badge>
              ) : ownStockInfo && ownStockInfo.isPartialStock ? (
                <Badge className="bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-900 font-extrabold text-xs px-3 py-1 rounded-full shrink-0">
                  Partial Stock at Your Hospital
                </Badge>
              ) : (
                <Badge className="bg-blue-50 text-[#0F75BC] dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-extrabold text-xs px-3 py-1 rounded-full shrink-0">
                  {uniqueMatchingStockHospitals.length} Matching Partner Facilit{uniqueMatchingStockHospitals.length === 1 ? "y" : "ies"}
                </Badge>
              )}
            </div>

            {loadingStockHospitals ? (
              <div className="h-32 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-[#0F75BC]" />
                <span>Checking live blood stock across your hospital and partner network...</span>
              </div>
            ) : (
              <div className="space-y-5">
                {/* ── 1. Own Hospital Stock Banner ── */}
                {ownStockInfo && (
                  <div
                    className={`rounded-2xl border p-5 transition-all ${
                      ownStockInfo.hasEnoughStock
                        ? "border-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/30"
                        : ownStockInfo.isPartialStock
                          ? "border-amber-300 bg-amber-50/70 dark:bg-amber-950/30"
                          : "border-slate-200 bg-slate-50/60 dark:bg-slate-900/30"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          {ownStockInfo.hasEnoughStock ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Droplets className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                          )}
                          <h4 className="font-bold text-sm md:text-base text-slate-900 dark:text-foreground">
                            {ownStockInfo.hasEnoughStock
                              ? "Available at Your Hospital"
                              : ownStockInfo.isPartialStock
                                ? "Partial Stock Available at Your Hospital"
                                : "Hospital Inventory Check"}
                          </h4>
                        </div>

                        {ownStockInfo.hasEnoughStock ? (
                          <div className="space-y-1">
                            <p className="font-extrabold text-sm md:text-base text-emerald-900 dark:text-emerald-200">
                              {ownStockInfo.hospitalName} — {ownStockInfo.bloodGroup} — {ownStockInfo.availableUnits} Units Available
                            </p>
                            <p className="text-xs text-emerald-800 dark:text-emerald-300">
                              Your hospital has sufficient stock to fulfill this requirement ({ownStockInfo.availableUnits} units available for {ownStockInfo.unitsRequired} units required).
                            </p>
                          </div>
                        ) : ownStockInfo.isPartialStock ? (
                          <div className="space-y-1">
                            <p className="font-extrabold text-sm text-slate-900 dark:text-foreground">
                              Your Hospital: <span className="text-emerald-700 dark:text-emerald-400 font-black">{ownStockInfo.availableUnits} Units Available</span> | Remaining Requirement: <span className="text-red-600 font-black">{ownStockInfo.remainingUnits} Units</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Searching external network ONLY for the remaining {ownStockInfo.remainingUnits} units.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <p className="font-bold text-sm text-slate-800 dark:text-slate-200">
                              0 compatible units available at your hospital
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Searching external partner network for all {ownStockInfo.unitsRequired} required units.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Own hospital action button */}
                      {(ownStockInfo.hasEnoughStock || ownStockInfo.isPartialStock) && (
                        <div className="shrink-0 flex items-center gap-2">
                          <Button
                            type="button"
                            onClick={() =>
                              handleIssueLocalStock(
                                ownStockInfo.hasEnoughStock
                                  ? parseInt(form.unitsRequired) || 1
                                  : ownStockInfo.availableUnits,
                              )
                            }
                            disabled={issuingStock}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs gap-1.5 cursor-pointer"
                          >
                            {issuingStock ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Issuing...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>
                                  {ownStockInfo.hasEnoughStock
                                    ? "Issue Blood from Inventory"
                                    : `Issue ${ownStockInfo.availableUnits} Units from Inventory`}
                                </span>
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ── 2. Matching Hospitals with Available Blood Stock ── */}
                <div className="space-y-4">
                  {/* Live Dynamic Requirement Allocation Status Banner */}
                    <div className="rounded-2xl border border-slate-200/90 dark:border-border/80 bg-slate-50/80 dark:bg-slate-900/40 p-4.5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Droplets className="w-4 h-4 text-[#0F75BC]" />
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                            Requirement Allocation Status
                          </span>
                        </div>
                        {isRequirementCovered ? (
                          <Badge className="bg-emerald-600 text-white font-extrabold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
                            <Check className="w-3.5 h-3.5" />
                            Requirement Covered ({totalSelectedUnits}/{unitsRequiredNum} Units Selected)
                          </Badge>
                        ) : selectedHospitals.length > 0 ? (
                          <Badge className="bg-amber-500 text-white font-extrabold text-xs px-3 py-1 rounded-full flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            {remainingUnitsToCover} More Unit{remainingUnitsToCover > 1 ? "s" : ""} Needed ({totalSelectedUnits}/{unitsRequiredNum} Selected)
                          </Badge>
                        ) : (
                          <Badge className="bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-bold text-xs px-3 py-1 rounded-full">
                            0/{unitsRequiredNum} Units Selected
                          </Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 pt-1 text-center">
                        <div className="p-2.5 rounded-xl bg-white dark:bg-card border border-slate-200/80 dark:border-slate-800">
                          <div className="text-[11px] text-muted-foreground font-medium">Required Units</div>
                          <div className="text-lg font-black text-slate-900 dark:text-foreground">{unitsRequiredNum}</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white dark:bg-card border border-slate-200/80 dark:border-slate-800">
                          <div className="text-[11px] text-muted-foreground font-medium">Selected Units</div>
                          <div className="text-lg font-black text-[#0F75BC]">
                            {totalSelectedUnits}{" "}
                            <span className="text-xs font-medium text-muted-foreground">
                              ({selectedHospitals.length} hosp)
                            </span>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white dark:bg-card border border-slate-200/80 dark:border-slate-800">
                          <div className="text-[11px] text-muted-foreground font-medium">Remaining to Cover</div>
                          <div
                            className={`text-lg font-black ${
                              remainingUnitsToCover === 0 ? "text-emerald-600" : "text-amber-600"
                            }`}
                          >
                            {remainingUnitsToCover}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Selected Hospitals Summary Tray */}
                    {selectedHospitals.length > 0 && (
                      <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/50 dark:bg-blue-950/30 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#0F75BC]" />
                            <h5 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
                              Selected Partner Hospitals ({selectedHospitals.length})
                            </h5>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedHospitals([])}
                            className="text-[11px] text-red-600 hover:underline font-semibold cursor-pointer"
                          >
                            Clear All Selections
                          </button>
                        </div>
                        <div className="divide-y divide-blue-100 dark:divide-blue-900/50">
                          {selectedHospitals.map((h) => (
                            <div
                              key={h.hospitalId}
                              className="py-2 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 dark:text-foreground">
                                  {h.hospitalName}
                                </span>
                                <span className="text-slate-500 ml-1.5">({h.city})</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-extrabold text-[#0F75BC]">
                                  {h.units} Unit{h.units > 1 ? "s" : ""}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  (max {h.availableUnits})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleHospital({ hospitalId: h.hospitalId, hospitalName: h.hospitalName })}
                                  className="text-slate-400 hover:text-red-600 font-bold px-1.5 cursor-pointer text-sm"
                                  title="Remove hospital"
                                >
                                  ×
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-foreground">
                          Hospitals with Available Blood Stock
                        </h4>
                        <span className="text-xs text-muted-foreground font-medium">
                          {uniqueMatchingStockHospitals.length} facilit{uniqueMatchingStockHospitals.length === 1 ? "y" : "ies"} found
                        </span>
                      </div>

                      {uniqueMatchingStockHospitals.length > 0 && (
                        <label className="inline-flex items-center gap-2.5 cursor-pointer bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs">
                          <input
                            type="checkbox"
                            checked={allMatchingSelected}
                            onChange={handleToggleAllHospitals}
                            className="w-4 h-4 rounded text-[#0F75BC] focus:ring-[#0F75BC] cursor-pointer"
                          />
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 select-none">
                            Contact All Hospitals ({uniqueMatchingStockHospitals.length})
                          </span>
                        </label>
                      )}
                    </div>

                    {uniqueMatchingStockHospitals.length === 0 ? (
                      <div className="p-5 rounded-xl border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300">
                        <p className="font-bold">
                          No hospitals currently have {form.bloodGroup} or compatible stock in inventory.
                        </p>
                        <p className="mt-1 text-muted-foreground">
                          You can still create the blood request to broadcast to the network and registered donors.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {uniqueMatchingStockHospitals.map((hosp) => {
                          const selectedEntry = selectedHospitals.find((s) => isSameHospital(s, hosp));
                          const isSelected = !!selectedEntry;
                          const isOwn = !!hosp.isOwnHospital || isSameHospital(hosp, ownStockInfo) || (hospitalSession?.id && isSameHospital(hosp, hospitalSession));
                          const isExact = hosp.matchStatus === "Exact Match";
                          const isPartial = hosp.matchStatus === "Partially Available";

                          return (
                            <div
                              key={hosp.hospitalId}
                              className={`p-4 rounded-2xl border transition-all ${
                                isSelected
                                  ? "border-[#0F75BC] bg-blue-50/70 dark:bg-blue-950/40 shadow-sm ring-2 ring-[#0F75BC]/20"
                                  : isOwn
                                    ? "border-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/20 hover:shadow-md"
                                    : isExact
                                      ? "border-emerald-200 bg-white dark:bg-card hover:shadow-md"
                                      : "border-slate-200 bg-white dark:bg-card hover:shadow-md"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h4
                                      className="font-bold text-sm text-slate-900 dark:text-foreground truncate"
                                      title={hosp.hospitalName}
                                    >
                                      {hosp.hospitalName}
                                    </h4>
                                    {isOwn && (
                                      <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 text-[10px] font-bold px-1.5 py-0">
                                        Your Hospital
                                      </Badge>
                                    )}
                                    {isSelected && (
                                      <Badge className="bg-[#0F75BC] text-white text-[10px] font-extrabold px-1.5 py-0">
                                        Selected: {selectedEntry.units} Unit{selectedEntry.units > 1 ? "s" : ""}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500 dark:text-muted-foreground flex items-center gap-1 truncate">
                                    <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                                    <span>
                                      {hosp.address ? `${hosp.address}, ` : ""}
                                      {hosp.city}, {hosp.state}
                                    </span>
                                  </p>
                                  <div className="pt-1.5 flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                      <strong className="text-red-600 font-extrabold">
                                        {hosp.bloodGroupAvailable}
                                      </strong>{" "}
                                      — {hosp.availableUnits} Unit{hosp.availableUnits > 1 ? "s" : ""}{" "}
                                      Available
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-2 shrink-0">
                                  <Badge
                                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                                      isExact
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : isPartial
                                          ? "bg-teal-50 text-teal-700 border-teal-200"
                                          : "bg-blue-50 text-blue-700 border-blue-200"
                                    }`}
                                  >
                                    {hosp.matchStatus}
                                  </Badge>

                                  {isSelected ? (
                                    <div className="flex items-center gap-1.5">
                                      <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-card overflow-hidden shadow-2xs">
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateHospitalUnits(hosp.hospitalId, -1)}
                                          disabled={selectedEntry.units <= 1}
                                          className="px-2 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                          title="Decrease units"
                                        >
                                          -
                                        </button>
                                        <span className="px-2.5 py-0.5 text-xs font-extrabold text-slate-900 dark:text-foreground">
                                          {selectedEntry.units}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateHospitalUnits(hosp.hospitalId, 1)}
                                          disabled={selectedEntry.units >= hosp.availableUnits}
                                          className="px-2 py-1 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                          title={`Increase units (Max available: ${hosp.availableUnits})`}
                                        >
                                          +
                                        </button>
                                      </div>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleToggleHospital(hosp)}
                                        className="text-xs h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                      >
                                        Remove
                                      </Button>
                                    </div>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() => handleToggleHospital(hosp)}
                                      className="text-xs h-7 px-3 rounded-lg font-bold bg-[#0F75BC] hover:bg-[#0A5A91] text-white cursor-pointer shadow-2xs transition-all"
                                    >
                                      Select Hospital
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── STEP 2: Blood Availability Map ──────────────────────────────────── */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-base flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  2
                </span>
                Blood Availability Map
              </h3>
              {form.bloodGroup && (
                <Badge className="bg-primary/10 text-red-600 border-primary/20">
                  Showing results for {form.bloodGroup}
                </Badge>
              )}
            </div>

            {!form.bloodGroup ? (
              <div className="h-[200px] flex flex-col items-center justify-center rounded-2xl border border-dashed border-muted-foreground/30 bg-muted/20 text-center px-6">
                <p className="text-muted-foreground text-sm font-medium">
                  Select a Required Blood Group in Step 1 to see matching donor hospitals on the
                  map.
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  The map will show hospitals where registered donors with your required blood group
                  have selected as their Preferred Donation Hospital.
                </p>
              </div>
            ) : mapLoading ? (
              <div className="h-[200px] flex flex-col items-center justify-center rounded-2xl border bg-muted/20 gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-red-600" />
                <p className="text-sm text-muted-foreground">
                  Searching for matching {form.bloodGroup} donors…
                </p>
              </div>
            ) : mapError ? (
              <div className="h-[80px] flex items-center justify-center rounded-xl border border-primary/20 bg-primary/5 text-red-600 text-sm gap-2">
                <AlertCircle className="h-4 w-4" />
                {mapError}
              </div>
            ) : (
              <>
                {/* Map */}
                <RequestMap
                  bloodGroup={form.bloodGroup}
                  requestingHospitalId={form.requestingHospitalId || undefined}
                  requestingHospitalName={form.hospitalName || undefined}
                  requestingHospitalLat={reqLat}
                  requestingHospitalLng={reqLng}
                  donorHospitals={uniqueDonorHospitals}
                  selectedHospitalId={selectedDonorHospital?.hospitalId}
                  onSelectHospital={handleSelectDonorHospital}
                />

                {/* No donors notice */}
                {uniqueDonorHospitals.length === 0 && (
                  <div className="mt-4 p-4 rounded-xl border border-amber-200 bg-amber-50/60 text-sm text-amber-800">
                    <p className="font-medium">No matching donor registrations found</p>
                    <p className="text-xs mt-1 text-amber-700">
                      No registered donors with blood group <strong>{form.bloodGroup}</strong>
                      {form.city ? ` in or near ${form.city}` : ""} have indicated availability at
                      this time. You can still submit a blood request — it will be broadcast to
                      nearby coordinators.
                    </p>
                  </div>
                )}

                {/* Result cards */}
                {uniqueDonorHospitals.length > 0 && (
                  <div className="mt-5 space-y-3">
                    <p className="text-sm font-semibold text-red-900">
                      Matching Donor Registration Hospitals
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        — hospitals where compatible donors are registered
                      </span>
                    </p>
                    {uniqueDonorHospitals.map((h) => {
                      const isSelected = isSameHospital(h, selectedDonorHospital);
                      const matchedGroupsStr = h.bloodGroups.join(", ");
                      const donorLabel =
                        h.donorCount === 1
                          ? `Compatible ${matchedGroupsStr} donor available for donation at this hospital`
                          : `Compatible ${matchedGroupsStr} donors available for donation at this hospital`;

                      return (
                        <div
                          key={h.hospitalId}
                          className={`rounded-xl border p-4 transition-all ${
                            isSelected
                              ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/20 shadow-sm"
                              : "border-red-100 bg-primary/5/30 dark:bg-red-950/10 hover:shadow-sm"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-sm text-red-900 truncate">
                                  {h.name}
                                </p>
                                {h.sameCityAsRequest && (
                                  <Badge className="bg-green-100 text-green-700 border-green-200 text-[10px] px-1.5 py-0">
                                    Same City
                                  </Badge>
                                )}
                                {isSelected && (
                                  <Badge className="bg-amber-500 text-white text-[10px] px-1.5 py-0">
                                    Selected
                                  </Badge>
                                )}
                              </div>
                              {h.address && (
                                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                  {h.address}
                                </p>
                              )}
                              <p className="text-xs font-medium text-red-600 mt-1.5 flex items-center gap-1">
                                <span className="text-base">🩸</span>
                                {donorLabel}
                              </p>
                              {h.availableUnits != null && (
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                                  Blood Available: {h.availableUnits} Unit{h.availableUnits === 1 ? "" : "s"}
                                </p>
                              )}
                              {h.distanceKm != null && (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  📏 {h.distanceKm} km from patient's hospital
                                </p>
                              )}
                            </div>
                            <div className="flex flex-col gap-2 shrink-0">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleSelectDonorHospital(h)}
                                className={`text-xs font-semibold ${
                                  isSelected
                                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                                    : "bg-primary hover:bg-primary/90 text-white"
                                }`}
                              >
                                {isSelected ? "✓ Selected" : "Select Hospital"}
                              </Button>
                              <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] text-blue-600 underline text-center"
                              >
                                Directions
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </CardContent>
      </Card>

      {/* ── STEP 3: Hospital Details ─────────────────────────────────────────── */}
      <Card
        className={`mb-6 transition-all duration-300 ${step3Active ? "opacity-100" : "opacity-40 pointer-events-none"}`}
      >
        <CardContent className="p-8">
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <section className="space-y-5">
              <div className="border-b pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="font-semibold text-base flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    3
                  </span>
                  <span>Hospital Details &amp; Contact</span>
                  {!step3Active && (
                    <span className="ml-2 text-xs text-muted-foreground font-normal">
                      — Select a hospital from the list or map above to unlock this section
                    </span>
                  )}
                </h3>
                {selectedHospitals.length > 0 && (
                  <span className="text-xs font-bold text-[#0F75BC] bg-blue-50 dark:bg-blue-950 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-800 self-start sm:self-auto">
                    {selectedHospitals.length} Hospital{selectedHospitals.length > 1 ? "s" : ""} Selected ({totalSelectedUnits} Total Units)
                  </span>
                )}
              </div>

              {/* Multi-hospital info banner */}
              {selectedHospitals.length > 0 ? (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 dark:bg-blue-950/30 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Droplets className="h-4.5 w-4.5 text-[#0F75BC] shrink-0" />
                      <p className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        Dispatches Will Be Sent to {selectedHospitals.length} Partner Hospital{selectedHospitals.length > 1 ? "s" : ""} ({totalSelectedUnits} Total Units)
                      </p>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-red-600 hover:underline font-semibold cursor-pointer"
                      onClick={() => {
                        setSelectedHospitals([]);
                        setSelectedDonorHospital(null);
                      }}
                    >
                      Clear All Selections
                    </button>
                  </div>
                </div>
              ) : selectedDonorHospital ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-4 flex gap-3 items-start">
                  <Droplets className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-amber-900 dark:text-amber-300">
                      Donor hospital selected: {selectedDonorHospital.name}
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                      {selectedDonorHospital.address}
                    </p>
                    <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                      Compatible {selectedDonorHospital.bloodGroups.join(", ")} donor
                      {selectedDonorHospital.donorCount !== 1 ? "s" : ""} available for donation at
                      this hospital. Please verify the contact details below to complete your
                      request.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="ml-auto text-xs text-amber-600 underline shrink-0 cursor-pointer"
                    onClick={() => setSelectedDonorHospital(null)}
                  >
                    Change
                  </button>
                </div>
              ) : null}

              {/* ── Separate Hospital Details & Contact Forms per Selected Hospital ── */}
              {selectedHospitals.length > 0 ? (
                <div className="space-y-6">
                  {selectedHospitals.map((hosp, idx) => {
                    const isExact = hosp.matchStatus === "Exact Match";
                    const isPartial = hosp.matchStatus === "Partially Available";
                    const hospErr = hospitalErrors[hosp.hospitalId] || {};

                    return (
                      <div
                        key={hosp.hospitalId}
                        className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 shadow-xs space-y-4 transition-all"
                      >
                        {/* Hospital Card Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F75BC] text-white text-xs font-black shadow-2xs">
                              {idx + 1}
                            </span>
                            <h4 className="font-bold text-base text-slate-900 dark:text-foreground">
                              Hospital {idx + 1} — {hosp.hospitalName}
                            </h4>
                            {hosp.bloodGroupAvailable && (
                              <Badge className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800 text-[11px] font-bold px-2 py-0.5">
                                {hosp.bloodGroupAvailable} • {hosp.availableUnits} Unit{hosp.availableUnits > 1 ? "s" : ""} Stock
                              </Badge>
                            )}
                            {hosp.matchStatus && (
                              <Badge
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  isExact
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    : isPartial
                                      ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300"
                                      : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300"
                                }`}
                              >
                                {hosp.matchStatus}
                              </Badge>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveHospital(hosp.hospitalId)}
                            className="text-xs h-7 px-2.5 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold cursor-pointer self-start sm:self-auto rounded-lg"
                          >
                            Remove Hospital
                          </Button>
                        </div>

                        {/* Two-Column Form Layout */}
                        <div className="grid gap-4 sm:grid-cols-2">
                          {/* 1. Hospital Name */}
                          <div>
                            <FieldLabel htmlFor={`br-hname-${hosp.hospitalId}`} required>
                              Hospital Name
                            </FieldLabel>
                            <Input
                              id={`br-hname-${hosp.hospitalId}`}
                              placeholder="Enter hospital name"
                              value={hosp.hospitalName}
                              onChange={(e) =>
                                handleUpdateHospitalField(hosp.hospitalId, "hospitalName", e.target.value)
                              }
                              className="rounded-xl bg-white dark:bg-card"
                            />
                          </div>

                          {/* 2. Hospital Address / Location */}
                          <div>
                            <FieldLabel htmlFor={`br-hloc-${hosp.hospitalId}`} required>
                              Hospital Address / Location
                            </FieldLabel>
                            <Input
                              id={`br-hloc-${hosp.hospitalId}`}
                              placeholder="Enter hospital address / location"
                              value={hosp.address}
                              onChange={(e) =>
                                handleUpdateHospitalField(hosp.hospitalId, "address", e.target.value)
                              }
                              className="rounded-xl bg-white dark:bg-card"
                            />
                          </div>

                          {/* 3. Contact Person */}
                          <div>
                            <FieldLabel htmlFor={`br-cp-${hosp.hospitalId}`} required>
                              Contact Person
                            </FieldLabel>
                            <Input
                              id={`br-cp-${hosp.hospitalId}`}
                              placeholder="Enter contact person name"
                              value={hosp.contactPerson || ""}
                              onChange={(e) =>
                                handleUpdateHospitalField(hosp.hospitalId, "contactPerson", e.target.value)
                              }
                              className={`rounded-xl bg-white dark:bg-card ${hospErr.contactPerson ? "border-red-400" : ""}`}
                            />
                            {hospErr.contactPerson && (
                              <p className="text-xs text-red-600 mt-1">{hospErr.contactPerson}</p>
                            )}
                          </div>

                          {/* 4. Official Contact Number */}
                          <div>
                            <FieldLabel htmlFor={`br-cn-${hosp.hospitalId}`} required>
                              Official Contact Number
                            </FieldLabel>
                            <Input
                              id={`br-cn-${hosp.hospitalId}`}
                              type="tel"
                              placeholder="Enter 10-digit contact number"
                              value={hosp.phone || ""}
                              maxLength={10}
                              onChange={(e) =>
                                handleUpdateHospitalField(
                                  hosp.hospitalId,
                                  "phone",
                                  e.target.value.replace(/\D/g, "").slice(0, 10),
                                )
                              }
                              className={`rounded-xl bg-white dark:bg-card ${hospErr.phone ? "border-red-400" : ""}`}
                            />
                            {hospErr.phone && (
                              <p className="text-xs text-red-600 mt-1">{hospErr.phone}</p>
                            )}
                          </div>

                          {/* 5. Hospital Email */}
                          <div>
                            <FieldLabel htmlFor={`br-email-${hosp.hospitalId}`}>
                              Hospital Email{" "}
                              <span className="text-muted-foreground font-normal">(optional)</span>
                            </FieldLabel>
                            <Input
                              id={`br-email-${hosp.hospitalId}`}
                              type="email"
                              placeholder="Enter hospital email (optional)"
                              value={hosp.email || ""}
                              onChange={(e) =>
                                handleUpdateHospitalField(hosp.hospitalId, "email", e.target.value)
                              }
                              className={`rounded-xl bg-white dark:bg-card ${hospErr.email ? "border-red-400" : ""}`}
                            />
                            {hospErr.email && (
                              <p className="text-xs text-red-600 mt-1">{hospErr.email}</p>
                            )}
                          </div>

                          {/* 6. Units Requested */}
                          <div>
                            <FieldLabel htmlFor={`br-units-${hosp.hospitalId}`} required>
                              Units Requested
                            </FieldLabel>
                            <div className="flex items-center gap-2">
                              <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-card overflow-hidden shadow-2xs h-10 px-1">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateHospitalUnits(hosp.hospitalId, -1)}
                                  disabled={hosp.units <= 1}
                                  className="w-8 h-8 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                  title="Decrease units"
                                >
                                  -
                                </button>
                                <span className="w-16 text-center text-xs font-extrabold text-slate-900 dark:text-foreground">
                                  {hosp.units} {hosp.units === 1 ? "Unit" : "Units"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateHospitalUnits(hosp.hospitalId, 1)}
                                  disabled={hosp.units >= (hosp.availableUnits || 20)}
                                  className="w-8 h-8 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                  title={`Increase units (Max available: ${hosp.availableUnits || 20})`}
                                >
                                  +
                                </button>
                              </div>
                              <span className="text-xs text-muted-foreground">
                                (Max available: {hosp.availableUnits || 1} Unit{hosp.availableUnits !== 1 ? "s" : ""})
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Fallback single hospital form if no partner hospital selected */
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="br-hname" required>
                      Contact Hospital Name
                    </FieldLabel>
                    <Input
                      id="br-hname"
                      placeholder="Enter contact hospital name"
                      value={selectedDonorHospital ? selectedDonorHospital.name : form.hospitalName}
                      onChange={(e) => set("hospitalName", e.target.value)}
                      className="rounded-xl"
                    />
                  </div>

                  <div>
                    <FieldLabel htmlFor="br-hloc" required>
                      Hospital Address / Location
                    </FieldLabel>
                    <Input
                      id="br-hloc"
                      placeholder="Enter hospital address / location"
                      value={selectedDonorHospital ? selectedDonorHospital.address : form.hospitalLocation}
                      onChange={(e) => set("hospitalLocation", e.target.value)}
                      className="rounded-xl"
                    />
                  </div>

                  <div>
                    <FieldLabel htmlFor="br-cp" required>
                      Contact Person
                    </FieldLabel>
                    <Input
                      id="br-cp"
                      placeholder="Enter contact person name"
                      value={form.contactPerson}
                      onChange={(e) => set("contactPerson", e.target.value)}
                      className={`rounded-xl ${errors.contactPerson ? "border-red-400" : ""}`}
                    />
                    {err("contactPerson")}
                  </div>

                  <div>
                    <FieldLabel htmlFor="br-cn" required>
                      Official Contact Number
                    </FieldLabel>
                    <Input
                      id="br-cn"
                      type="tel"
                      placeholder="Enter official contact number"
                      value={form.contactNumber}
                      maxLength={10}
                      onChange={(e) =>
                        set("contactNumber", e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      className={`rounded-xl ${errors.contactNumber ? "border-red-400" : ""}`}
                    />
                    {err("contactNumber")}
                  </div>

                  <div className="sm:col-span-2">
                    <FieldLabel htmlFor="br-email">
                      Hospital Email{" "}
                      <span className="text-muted-foreground font-normal">(optional)</span>
                    </FieldLabel>
                    <Input
                      id="br-email"
                      type="email"
                      placeholder="Enter hospital email (optional)"
                      value={form.hospitalEmail}
                      onChange={(e) => set("hospitalEmail", e.target.value)}
                      className={`rounded-xl ${errors.hospitalEmail ? "border-red-400" : ""}`}
                    />
                    {err("hospitalEmail")}
                  </div>
                </div>
              )}
            </section>

            <Button
              type="submit"
              disabled={submitting || !step3Active}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-md shadow-primary/10 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting Request…
                </>
              ) : (
                "Submit Blood Request"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
