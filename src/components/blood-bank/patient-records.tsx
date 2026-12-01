import { useState, useEffect, useMemo } from "react";
import {
  Users,
  Search,
  Droplets,
  AlertTriangle,
  Clock,
  Calendar,
  Building2,
  User,
  Eye,
  PlusCircle,
  Copy,
  Check,
  Send,
  Truck,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  PackageCheck,
  MapPin,
  Phone,
  Flame,
  CheckCircle,
  XCircle,
  HeartPulse,
  Activity,
  UserCheck,
  Mail,
  Stethoscope,
  ChevronDown,
  ChevronUp,
  Layers,
  Share2,
  ExternalLink,
  ChevronRight,
  Filter,
  X,
  FileText,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  getAllBloodRequests,
  getRecommendedHospitalsForRequest,
  sendBloodRequestToMatchingHospitals,
  recordHospitalBloodDispatch,
  recordHospitalBloodReceived,
  recordDonorDonationForRequest,
  type BloodRequest,
  type RecommendedHospital,
  type DonorDonationRecord,
  type BloodGroup,
} from "@/lib/blood-bank.functions";
import { toast } from "sonner";

type PatientRecordsProps = {
  hospitalSession: any;
  onCreateRequestClick?: () => void;
};

// Safe date/time formatter: DD Mon YYYY, HH:MM AM/PM
function formatDateTime(dateStr?: string | Date | null) {
  if (!dateStr) return "N/A";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";

    const day = d.getDate();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = months[d.getMonth()];
    const year = d.getFullYear();

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = String(hours).padStart(2, "0");

    return `${day} ${month} ${year}, ${strHours}:${minutes} ${ampm}`;
  } catch {
    return "N/A";
  }
}

// Format date only (DD Mon YYYY)
function formatDateOnly(dateStr?: string | Date | null) {
  if (!dateStr) return "N/A";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";

    const day = d.getDate();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = months[d.getMonth()];
    const year = d.getFullYear();

    return `${day} ${month} ${year}`;
  } catch {
    return "N/A";
  }
}

// Format time only (HH:MM AM/PM)
function formatTimeOnly(dateStr?: string | Date | null) {
  if (!dateStr) return "N/A";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = String(hours).padStart(2, "0");

    return `${strHours}:${minutes} ${ampm}`;
  } catch {
    return "N/A";
  }
}

// Helper to compute fulfillment status category
function getPatientFulfillmentStatus(req: BloodRequest): "Fulfilled" | "Partially Fulfilled" | "Not Fulfilled" | "Cancelled" {
  if (req.status === "Cancelled") return "Cancelled";
  const received = req.unitsReceived || 0;
  const required = req.unitsRequired || 1;
  if (req.status === "Fulfilled" || received >= required) {
    return "Fulfilled";
  }
  if (received > 0) {
    return "Partially Fulfilled";
  }
  return "Not Fulfilled";
}

// Helper to determine if emergency
function isEmergencyRequest(req: BloodRequest): boolean {
  return Boolean(
    req.isEmergency ||
    req.emergencyStatus === "Emergency" ||
    req.priority === "Emergency" ||
    req.priority === "Critical" ||
    req.priority === "Urgent"
  );
}

// Helper to get formatted Patient ID
function getDisplayPatientId(req: BloodRequest): string {
  if (req.patientRef && req.patientRef !== req.patientName && req.patientRef.trim() !== "") {
    return req.patientRef.startsWith("P-") || req.patientRef.startsWith("PAT-")
      ? req.patientRef
      : `P-${req.patientRef}`;
  }
  // Extract digits or clean suffix from Request ID
  const digits = req.id.replace(/\D/g, "");
  const suffix = digits.length >= 4 ? digits.slice(-4) : "1024";
  return `P-${suffix}`;
}

// Visual badge for blood group
function getBloodGroupBadge(bg: string) {
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 font-black text-sm tracking-tight shadow-2xs">
      {bg}
    </span>
  );
}

// Visual badge for fulfillment status
function getFulfillmentStatusBadge(status: "Fulfilled" | "Partially Fulfilled" | "Not Fulfilled" | "Cancelled") {
  if (status === "Fulfilled") {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
        <Check className="w-3.5 h-3.5 text-emerald-600" />
        <span>Fulfilled</span>
      </Badge>
    );
  }
  if (status === "Partially Fulfilled") {
    return (
      <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        <span>Partially Fulfilled</span>
      </Badge>
    );
  }
  if (status === "Cancelled") {
    return (
      <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
        <X className="w-3.5 h-3.5 text-slate-500" />
        <span>Cancelled</span>
      </Badge>
    );
  }
  return (
    <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
      <Clock className="w-3.5 h-3.5 text-[#0F75BC]" />
      <span>Not Fulfilled</span>
    </Badge>
  );
}

// Visual badge for emergency / priority
function getEmergencyBadge(isEmerg: boolean, priority?: string) {
  if (isEmerg) {
    return (
      <Badge className="bg-red-50 text-red-600 border border-red-200 font-black text-xs px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 animate-pulse shadow-2xs">
        <Flame className="w-3.5 h-3.5 text-red-600" />
        <span>EMERGENCY</span>
      </Badge>
    );
  }
  return (
    <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
      {priority?.toUpperCase() || "NORMAL"}
    </Badge>
  );
}

// Partner hospital response status badge
function getHospitalContactStatusBadge(status?: string) {
  switch (status) {
    case "Fulfilled":
    case "Received":
      return (
        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-xs px-2 py-0.5 rounded-md">
          Fulfilled
        </Badge>
      );
    case "Dispatched":
      return (
        <Badge className="bg-purple-50 text-purple-700 border border-purple-200 font-bold text-xs px-2 py-0.5 rounded-md">
          Dispatched
        </Badge>
      );
    case "Accepted":
    case "Stock Confirmed":
    case "Blood Available":
      return (
        <Badge className="bg-teal-50 text-teal-700 border border-teal-200 font-bold text-xs px-2 py-0.5 rounded-md">
          Stock Confirmed
        </Badge>
      );
    case "Partially Fulfilled":
      return (
        <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs px-2 py-0.5 rounded-md">
          Partially Fulfilled
        </Badge>
      );
    case "Declined":
    case "Rejected":
      return (
        <Badge className="bg-red-50 text-red-600 border border-red-200 font-bold text-xs px-2 py-0.5 rounded-md">
          Declined
        </Badge>
      );
    case "Requested":
    case "Contacted":
    case "Notification Sent":
    case "SMS Sent":
    case "Pending":
      return (
        <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2 py-0.5 rounded-md">
          Requested
        </Badge>
      );
    default:
      return (
        <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-medium text-xs px-2 py-0.5 rounded-md">
          {status || "Pending"}
        </Badge>
      );
  }
}

const EMERGENCY_PIPELINE_STEPS = [
  { step: 1, label: "Hospitals Contacted", desc: "Dispatched to network" },
  { step: 2, label: "Blood Confirmed", desc: "Partner confirmed stock" },
  { step: 3, label: "Blood Dispatched", desc: "In transit to facility" },
  { step: 4, label: "Blood Received", desc: "Units received & verified" },
  { step: 5, label: "Fulfilled", desc: "Requirement complete" },
];

export function PatientRecords({
  hospitalSession,
  onCreateRequestClick,
}: PatientRecordsProps) {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Search and Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBloodGroup, setFilterBloodGroup] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [filterEmergency, setFilterEmergency] = useState<string>("All");
  const [filterDate, setFilterDate] = useState<string>("All");

  // Track expanded patient cards (for clean inline expand / collapse)
  const [expandedPatientIds, setExpandedPatientIds] = useState<Set<string>>(new Set());

  // Standalone Full Details Modal state (optional focused dialog view)
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null);

  // Coordination Drawer/Dialog state
  const [coordinationRequest, setCoordinationRequest] = useState<BloodRequest | null>(null);
  const [matchingHospitals, setMatchingHospitals] = useState<RecommendedHospital[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [sendingRequestToId, setSendingRequestToId] = useState<string | null>(null);
  const [sendingToAll, setSendingToAll] = useState(false);

  // Receive Units Dialog state
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receiveTargetHospital, setReceiveTargetHospital] = useState<{
    hospitalId: string;
    hospitalName: string;
    maxUnits: number;
    defaultUnits: number;
  } | null>(null);
  const [receiveUnitsCount, setReceiveUnitsCount] = useState<number>(1);
  const [isReceiving, setIsReceiving] = useState(false);

  // Record Donor Blood Modal state
  const [donorModalOpen, setDonorModalOpen] = useState(false);
  const [donorTargetRequest, setDonorTargetRequest] = useState<BloodRequest | null>(null);
  const [donorForm, setDonorForm] = useState({
    donorName: "",
    donorAge: "28",
    donorGender: "Male",
    bloodGroup: "A+",
    donorPhone: "",
    donorEmail: "",
    donationDate: new Date().toISOString().slice(0, 16),
    donationLocation: "",
    unitsDonated: 1,
    donationType: "Whole Blood",
    donorAvailability: true,
    lastDonationDate: "",
    weight: "65",
    recentIllness: false,
    medications: "None",
    recentSurgery: false,
    hasDonatedBefore: false,
    bloodPressure: "120/80",
    hemoglobin: "14.2",
    staffEligibilityDecision: "Eligible" as "Eligible" | "Deferred" | "Temporarily Ineligible",
    donorConsent: false,
  });
  const [donorErrors, setDonorErrors] = useState<Record<string, string>>({});
  const [isSubmittingDonor, setIsSubmittingDonor] = useState(false);

  // Copy helper
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyToClipboard = (text: string, idKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(idKey);
    toast.success(`Copied: ${text}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Toggle card expansion
  const toggleCardExpansion = (id: string) => {
    setExpandedPatientIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Fetch real patient blood requests
  const fetchPatientRequests = async (showToast = false) => {
    try {
      setLoading(true);
      const data = await (getAllBloodRequests as any)();
      if (Array.isArray(data)) {
        // Sort descending by creation date
        const sorted = [...data].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setRequests(sorted);
        if (showToast) {
          toast.success("Patient records refreshed successfully.");
        }
      }
    } catch (err: any) {
      console.error("Error fetching patient requests:", err);
      toast.error("Failed to load patient records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientRequests();
  }, []);

  // Summary Metrics
  const totalPatients = requests.length;
  const activePatients = requests.filter(
    (r) => getPatientFulfillmentStatus(r) === "Not Fulfilled"
  ).length;
  const partiallyFulfilledPatients = requests.filter(
    (r) => getPatientFulfillmentStatus(r) === "Partially Fulfilled"
  ).length;
  const fullyFulfilledPatients = requests.filter(
    (r) => getPatientFulfillmentStatus(r) === "Fulfilled"
  ).length;

  // Filtered Patient List
  const filteredPatients = useMemo(() => {
    return requests.filter((req) => {
      const pName = (req.patientName || req.patientRef || "").toLowerCase();
      const pId = getDisplayPatientId(req).toLowerCase();
      const rId = (req.id || "").toLowerCase();
      const hName = (req.requestingHospitalName || req.hospitalName || "").toLowerCase();
      const reason = (req.reason || "").toLowerCase();

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesQuery =
          pName.includes(q) ||
          pId.includes(q) ||
          rId.includes(q) ||
          hName.includes(q) ||
          reason.includes(q) ||
          req.bloodGroup.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      // Blood Group
      if (filterBloodGroup !== "All" && req.bloodGroup !== filterBloodGroup) {
        return false;
      }

      // Fulfillment Status
      if (filterStatus !== "All") {
        const fStatus = getPatientFulfillmentStatus(req);
        if (fStatus !== filterStatus) return false;
      }

      // Emergency Status
      if (filterEmergency !== "All") {
        const isEmerg = isEmergencyRequest(req);
        if (filterEmergency === "Emergency" && !isEmerg) return false;
        if (filterEmergency === "Normal" && isEmerg) return false;
      }

      // Date Filter
      if (filterDate !== "All") {
        const reqTime = new Date(req.createdAt).getTime();
        const now = Date.now();
        if (filterDate === "Today") {
          const reqDateStr = new Date(req.createdAt).toDateString();
          const nowDateStr = new Date().toDateString();
          if (reqDateStr !== nowDateStr) return false;
        } else if (filterDate === "Last 7 Days") {
          const cutoff = now - 7 * 24 * 60 * 60 * 1000;
          if (reqTime < cutoff) return false;
        } else if (filterDate === "Last 30 Days") {
          const cutoff = now - 30 * 24 * 60 * 60 * 1000;
          if (reqTime < cutoff) return false;
        }
      }

      return true;
    });
  }, [requests, searchQuery, filterBloodGroup, filterStatus, filterEmergency, filterDate]);

  // Open Coordination Drawer
  const openCoordinationDrawer = async (req: BloodRequest) => {
    setCoordinationRequest(req);
    try {
      setLoadingMatches(true);
      const res = await (getRecommendedHospitalsForRequest as any)({
        data: {
          requestId: req.id,
          bloodGroup: req.bloodGroup,
          unitsRequired: req.unitsRequired,
          hospitalLocation: req.hospitalLocation || req.city || "Hyderabad",
          requestingHospitalLat: req.requestingHospitalLat,
          requestingHospitalLng: req.requestingHospitalLng,
          requestingHospitalId: req.requestingHospitalId || hospitalSession?.id,
          requestingHospitalName: req.requestingHospitalName || hospitalSession?.name,
        },
      });

      if (res && res.success && Array.isArray(res.recommendations)) {
        setMatchingHospitals(res.recommendations);
      } else {
        setMatchingHospitals([]);
      }
    } catch (err: any) {
      console.error("Error fetching recommended hospitals:", err);
      toast.error("Failed to load matching hospitals.");
    } finally {
      setLoadingMatches(false);
    }
  };

  // Request Single Hospital
  const handleRequestSingleHospital = async (targetHospitalId: string, targetHospitalName: string) => {
    if (!coordinationRequest) return;
    try {
      setSendingRequestToId(targetHospitalId);
      const res = await (sendBloodRequestToMatchingHospitals as any)({
        data: {
          requestId: coordinationRequest.id,
          targetHospitalIds: [targetHospitalId],
        },
      });

      if (res && res.success) {
        toast.success(`Blood request dispatched to ${targetHospitalName}.`);
        await fetchPatientRequests();
        const updated = await (getAllBloodRequests as any)();
        const fresh = updated?.find((r: BloodRequest) => r.id === coordinationRequest.id);
        if (fresh) setCoordinationRequest(fresh);
      } else {
        toast.error(res?.error || "Failed to dispatch request.");
      }
    } catch (err: any) {
      console.error("Error dispatching request:", err);
      toast.error("Error sending request to hospital.");
    } finally {
      setSendingRequestToId(null);
    }
  };

  // Request All Hospitals
  const handleRequestAllHospitals = async () => {
    if (!coordinationRequest || matchingHospitals.length === 0) return;
    try {
      setSendingToAll(true);
      const targetIds = matchingHospitals.map((h) => h.hospitalId);
      const res = await (sendBloodRequestToMatchingHospitals as any)({
        data: {
          requestId: coordinationRequest.id,
          targetHospitalIds: targetIds,
        },
      });

      if (res && res.success) {
        toast.success(`Blood request dispatched to ${targetIds.length} partner hospitals.`);
        await fetchPatientRequests();
        const updated = await (getAllBloodRequests as any)();
        const fresh = updated?.find((r: BloodRequest) => r.id === coordinationRequest.id);
        if (fresh) setCoordinationRequest(fresh);
      } else {
        toast.error(res?.error || "Failed to dispatch request.");
      }
    } catch (err: any) {
      console.error("Error dispatching to all hospitals:", err);
      toast.error("Error dispatching requests.");
    } finally {
      setSendingToAll(false);
    }
  };

  // Mark Dispatched
  const handleMarkDispatched = async (targetHospitalId: string, targetHospitalName: string) => {
    if (!coordinationRequest) return;
    try {
      const res = await (recordHospitalBloodDispatch as any)({
        data: {
          requestId: coordinationRequest.id,
          hospitalId: targetHospitalId,
        },
      });

      if (res && res.success) {
        toast.success(`Marked as dispatched from ${targetHospitalName}.`);
        await fetchPatientRequests();
        const updated = await (getAllBloodRequests as any)();
        const fresh = updated?.find((r: BloodRequest) => r.id === coordinationRequest.id);
        if (fresh) setCoordinationRequest(fresh);
      } else {
        toast.error(res?.error || "Failed to update dispatch status.");
      }
    } catch (err: any) {
      console.error("Error updating dispatch:", err);
      toast.error("Error updating dispatch status.");
    }
  };

  // Open Receive Modal
  const openReceiveModal = (targetHospitalId: string, targetHospitalName: string, unitsOffered?: number) => {
    if (!coordinationRequest) return;
    const receivedSoFar = coordinationRequest.unitsReceived || 0;
    const remainingToFulfill = Math.max(1, coordinationRequest.unitsRequired - receivedSoFar);
    const maxPoss = unitsOffered ? Math.min(unitsOffered, remainingToFulfill) : remainingToFulfill;

    setReceiveTargetHospital({
      hospitalId: targetHospitalId,
      hospitalName: targetHospitalName,
      maxUnits: maxPoss,
      defaultUnits: maxPoss,
    });
    setReceiveUnitsCount(maxPoss);
    setReceiveModalOpen(true);
  };

  // Confirm Receive Blood
  const handleConfirmReceiveBlood = async () => {
    if (!coordinationRequest || !receiveTargetHospital) return;
    try {
      setIsReceiving(true);
      const res = await (recordHospitalBloodReceived as any)({
        data: {
          requestId: coordinationRequest.id,
          hospitalId: receiveTargetHospital.hospitalId,
          unitsReceived: receiveUnitsCount,
        },
      });

      if (res && res.success) {
        toast.success(
          `Successfully received ${receiveUnitsCount} unit(s) of ${coordinationRequest.bloodGroup} blood from ${receiveTargetHospital.hospitalName}.`
        );
        setReceiveModalOpen(false);
        await fetchPatientRequests();
        const updated = await (getAllBloodRequests as any)();
        const fresh = updated?.find((r: BloodRequest) => r.id === coordinationRequest.id);
        if (fresh) setCoordinationRequest(fresh);
      } else {
        toast.error(res?.error || "Failed to record blood receipt.");
      }
    } catch (err: any) {
      console.error("Error receiving blood units:", err);
      toast.error("Error recording blood receipt.");
    } finally {
      setIsReceiving(false);
    }
  };

  // Open Donor Modal
  const openDonorModal = (req: BloodRequest) => {
    const unitsReceived = req.unitsReceived || 0;
    const remaining = Math.max(1, req.unitsRequired - unitsReceived);
    setDonorTargetRequest(req);
    setDonorForm({
      donorName: "",
      donorAge: "28",
      donorGender: "Male",
      bloodGroup: req.bloodGroup,
      donorPhone: "",
      donorEmail: "",
      donationDate: new Date().toISOString().slice(0, 16),
      donationLocation: hospitalSession?.name || req.hospitalName || "Main Blood Center",
      unitsDonated: Math.min(1, remaining),
      donationType: "Whole Blood",
      donorAvailability: true,
      lastDonationDate: "",
      weight: "65",
      recentIllness: false,
      medications: "None",
      recentSurgery: false,
      hasDonatedBefore: false,
      bloodPressure: "120/80",
      hemoglobin: "14.2",
      staffEligibilityDecision: "Eligible",
      donorConsent: false,
    });
    setDonorErrors({});
    setDonorModalOpen(true);
  };

  // Handle Record Donor Donation
  const handleRecordDonorDonation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!donorTargetRequest) return;

    const errs: Record<string, string> = {};
    if (!donorForm.donorName.trim()) {
      errs.donorName = "Donor name is required.";
    }
    const age = parseInt(donorForm.donorAge);
    if (!donorForm.donorAge || isNaN(age) || age < 18 || age > 65) {
      errs.donorAge = "Donor age must be between 18 and 65.";
    }
    if (donorForm.donorPhone && !/^\d{10}$/.test(donorForm.donorPhone.trim())) {
      errs.donorPhone = "Phone number must be exactly 10 digits.";
    }
    if (donorForm.donorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorForm.donorEmail.trim())) {
      errs.donorEmail = "Invalid email address format.";
    }
    const units = parseInt(String(donorForm.unitsDonated));
    if (isNaN(units) || units < 1) {
      errs.unitsDonated = "At least 1 unit is required.";
    }
    const wt = parseFloat(donorForm.weight);
    if (!donorForm.weight || isNaN(wt) || wt < 45) {
      errs.weight = "Minimum donor weight must be at least 45 kg.";
    }
    if (!donorForm.donorConsent) {
      errs.donorConsent = "Donor informed consent is mandatory.";
    }

    if (Object.keys(errs).length > 0) {
      setDonorErrors(errs);
      toast.error("Please resolve the required screening fields.");
      return;
    }

    try {
      setIsSubmittingDonor(true);
      const res = await (recordDonorDonationForRequest as any)({
        data: {
          requestId: donorTargetRequest.id,
          donorName: donorForm.donorName.trim(),
          donorAge: parseInt(donorForm.donorAge),
          donorGender: donorForm.donorGender,
          bloodGroup: donorForm.bloodGroup as BloodGroup,
          donorPhone: donorForm.donorPhone.trim() || undefined,
          donorEmail: donorForm.donorEmail.trim() || undefined,
          donationDate: donorForm.donationDate ? new Date(donorForm.donationDate).toISOString() : new Date().toISOString(),
          donationLocation: donorForm.donationLocation || hospitalSession?.name || donorTargetRequest.hospitalName,
          units: units,
          donationType: donorForm.donationType,
          donorAvailability: donorForm.donorAvailability,
          lastDonationDate: donorForm.lastDonationDate ? new Date(donorForm.lastDonationDate).toISOString() : undefined,
          weight: wt,
          recentIllness: donorForm.recentIllness,
          medications: donorForm.medications,
          recentSurgery: donorForm.recentSurgery,
          hasDonatedBefore: donorForm.hasDonatedBefore,
          bloodPressure: donorForm.bloodPressure,
          hemoglobin: donorForm.hemoglobin,
          staffEligibilityDecision: donorForm.staffEligibilityDecision,
          donorConsent: donorForm.donorConsent,
        },
      });

      if (res && res.success) {
        toast.success(
          `Donor blood donation recorded. Unit ID: ${res.unitId || "Generated"} • Fulfilled ${units} unit(s).`
        );
        setDonorModalOpen(false);
        await fetchPatientRequests();
      } else {
        toast.error(res?.error || "Failed to record donor donation.");
      }
    } catch (err: any) {
      console.error("Error recording donation:", err);
      toast.error("Error recording donor blood donation.");
    } finally {
      setIsSubmittingDonor(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 1. HEADER & QUICK ACTIONS */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Users className="w-7 h-7 text-[#0F75BC]" />
            Patient Records
          </h2>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Clean registry of patient blood requirements, hospital allocations, and real-time fulfillment progress.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
          <Button
            variant="outline"
            onClick={() => fetchPatientRequests(true)}
            className="h-10 px-3.5 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-bold gap-2 cursor-pointer shadow-2xs text-xs"
            title="Refresh patient records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#0F75BC]" : ""}`} />
            <span>Refresh</span>
          </Button>

          {onCreateRequestClick && (
            <Button
              onClick={onCreateRequestClick}
              className="h-10 px-4 rounded-xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold shadow-sm gap-1.5 cursor-pointer text-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create Request</span>
            </Button>
          )}
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 2. TOP SUMMARY (4 COMPACT, CLEAN CARDS) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Total Patients */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Patients</p>
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-0.5">{totalPatients}</h3>
            <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Recorded cases</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Active Requirements */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Requirements</p>
            <h3 className="text-2xl sm:text-3xl font-black text-[#0F75BC] mt-0.5">{activePatients}</h3>
            <p className="text-[11px] font-semibold text-blue-600 mt-0.5">Awaiting fulfillment</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-[#0F75BC] shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Partially Fulfilled */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Partially Fulfilled</p>
            <h3 className="text-2xl sm:text-3xl font-black text-amber-600 mt-0.5">{partiallyFulfilledPatients}</h3>
            <p className="text-[11px] font-semibold text-amber-600 mt-0.5">Units in transit/partial</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        {/* Fully Fulfilled */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Fully Fulfilled</p>
            <h3 className="text-2xl sm:text-3xl font-black text-emerald-600 mt-0.5">{fullyFulfilledPatients}</h3>
            <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">Completed transfusions</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 3. SEARCH AND FILTERS (COMPACT ROW) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              placeholder="Search patient name, Patient ID, Request ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 rounded-xl bg-slate-50/80 border-slate-200 text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-[#0F75BC]"
            />
          </div>

          {/* Compact Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Blood Group */}
            <select
              value={filterBloodGroup}
              onChange={(e) => setFilterBloodGroup(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
            >
              <option value="All">All Blood Groups</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>

            {/* Fulfillment Status */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Not Fulfilled">Not Fulfilled</option>
              <option value="Partially Fulfilled">Partially Fulfilled</option>
              <option value="Fulfilled">Fulfilled</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            {/* Emergency Status */}
            <select
              value={filterEmergency}
              onChange={(e) => setFilterEmergency(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
            >
              <option value="All">All Urgencies</option>
              <option value="Emergency">Emergency</option>
              <option value="Normal">Normal</option>
            </select>

            {/* Date Filter */}
            <select
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
            >
              <option value="All">All Dates</option>
              <option value="Today">Today</option>
              <option value="Last 7 Days">Last 7 Days</option>
              <option value="Last 30 Days">Last 30 Days</option>
            </select>

            {/* Clear Filters */}
            {(searchQuery || filterBloodGroup !== "All" || filterStatus !== "All" || filterEmergency !== "All" || filterDate !== "All") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setFilterBloodGroup("All");
                  setFilterStatus("All");
                  setFilterEmergency("All");
                  setFilterDate("All");
                }}
                className="h-10 px-2.5 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* 4. PATIENT RECORDS — CLEAN LIST VIEW (SEPARATE COMPACT CARDS) */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80 shadow-2xs">
            <div className="flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-[#0F75BC] border-t-transparent animate-spin" />
              <p className="text-sm font-bold text-slate-700">Loading patient records...</p>
            </div>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80 shadow-2xs">
            <div className="flex flex-col items-center justify-center gap-2.5 max-w-sm mx-auto">
              <User className="w-10 h-10 text-slate-300" />
              <h4 className="text-base font-extrabold text-slate-800">
                {searchQuery || filterBloodGroup !== "All" || filterStatus !== "All" || filterEmergency !== "All" || filterDate !== "All"
                  ? "No patients match your filters"
                  : "No patient records found"}
              </h4>
              <p className="text-xs text-slate-500 font-medium">
                {searchQuery || filterBloodGroup !== "All" || filterStatus !== "All" || filterEmergency !== "All" || filterDate !== "All"
                  ? "Try resetting your search query or adjusting filter dropdowns."
                  : "When patient blood requirements are submitted, they will be listed here as clean patient records."}
              </p>
              {onCreateRequestClick && (
                <Button
                  onClick={onCreateRequestClick}
                  className="mt-2 bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl text-xs h-9 px-4 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
                  Create First Request
                </Button>
              )}
            </div>
          </div>
        ) : (
          filteredPatients.map((req) => {
            const isExpanded = expandedPatientIds.has(req.id);
            const fulfillmentStatus = getPatientFulfillmentStatus(req);
            const isEmerg = isEmergencyRequest(req);
            const displayPatientId = getDisplayPatientId(req);
            const patientName = req.patientName || req.patientRef || "Patient";
            const unitsReceived = req.unitsReceived || 0;
            const unitsRemaining = Math.max(0, req.unitsRequired - unitsReceived);
            const hospitalName = req.requestingHospitalName || req.hospitalName || "Hospital Facility";
            const hospitalLocation = req.hospitalLocation || (req.city ? `${req.city}, ${req.state || ""}` : "");

            return (
              <div
                key={req.id}
                className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? "border-blue-300 shadow-md ring-1 ring-blue-100"
                    : "border-slate-200/80 shadow-2xs hover:border-slate-300 hover:shadow-xs"
                }`}
              >
                {/* ── CARD MAIN SECTION ─────────────────────────────────── */}
                <div className="p-5 sm:p-6 space-y-4">
                  {/* TOP ROW: Patient Name, Patient ID, Status Badges */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    {/* Left: Avatar + Name + ID */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0 font-black text-sm">
                        <User className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-lg font-black text-slate-900 tracking-tight leading-tight">
                          {patientName}
                        </h4>
                        <p className="text-xs font-bold text-slate-500 mt-0.5">
                          Patient ID: <span className="font-mono text-slate-700">{displayPatientId}</span>
                        </p>
                      </div>
                    </div>

                    {/* Right: Badges */}
                    <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                      {getFulfillmentStatusBadge(fulfillmentStatus)}
                      {getEmergencyBadge(isEmerg, req.priority)}
                    </div>
                  </div>

                  {/* SECOND ROW: 4 Clean Columns (Blood Group, Units, Required By, Request ID) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 p-3.5 sm:p-4 rounded-xl bg-slate-50/70 border border-slate-100 text-xs">
                    {/* Blood Group */}
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Blood Group
                      </span>
                      <div>{getBloodGroupBadge(req.bloodGroup)}</div>
                    </div>

                    {/* Units */}
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Units
                      </span>
                      <p className="font-black text-slate-900 text-sm">
                        {req.unitsRequired} {req.unitsRequired === 1 ? "Unit" : "Units"}
                      </p>
                      {unitsReceived > 0 && (
                        <p className="text-[10px] font-bold text-emerald-600 mt-0.5">
                          {unitsReceived} Rec • {unitsRemaining} Rem
                        </p>
                      )}
                    </div>

                    {/* Required By */}
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Required By
                      </span>
                      <p className="font-bold text-slate-800 text-xs leading-snug">
                        {formatDateTime(req.requiredBy)}
                      </p>
                    </div>

                    {/* Request ID */}
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Request ID
                      </span>
                      <div className="inline-flex items-center gap-1.5 bg-white px-2 py-1 rounded-md border border-slate-200">
                        <span className="font-mono text-xs font-bold text-slate-700 truncate max-w-[90px]" title={req.id}>
                          {req.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(req.id, `req_${req.id}`)}
                          className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer transition-colors"
                          title="Copy Request ID"
                        >
                          {copiedId === `req_${req.id}` ? (
                            <Check className="w-3 h-3 text-green-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* THIRD ROW: Requesting Hospital & Action Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-100">
                    {/* Hospital Info */}
                    <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold min-w-0">
                      <Building2 className="w-4 h-4 text-[#0F75BC] shrink-0" />
                      <span className="text-slate-900 font-bold truncate">Requesting Hospital: {hospitalName}</span>
                      {hospitalLocation && (
                        <span className="text-slate-400 truncate hidden md:inline">• {hospitalLocation}</span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                      {/* Optional Action: Coordinate Blood if not fulfilled */}
                      {fulfillmentStatus !== "Fulfilled" && req.status !== "Cancelled" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openCoordinationDrawer(req)}
                          className="h-8 px-3 rounded-lg text-xs font-bold border-blue-200 text-[#0F75BC] hover:bg-blue-50 cursor-pointer shadow-2xs gap-1"
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          <span>Coordinate</span>
                        </Button>
                      )}

                      {/* Optional Action: Record Donor Blood if not fulfilled */}
                      {fulfillmentStatus !== "Fulfilled" && req.status !== "Cancelled" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openDonorModal(req)}
                          className="h-8 px-3 rounded-lg text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50 cursor-pointer shadow-2xs gap-1"
                        >
                          <Droplets className="w-3.5 h-3.5 text-red-500" />
                          <span>Record Donor</span>
                        </Button>
                      )}

                      {/* View Details / Expand Toggle */}
                      <Button
                        size="sm"
                        variant={isExpanded ? "secondary" : "outline"}
                        onClick={() => toggleCardExpansion(req.id)}
                        className={`h-8 px-3.5 rounded-lg text-xs font-bold transition-all cursor-pointer gap-1.5 ${
                          isExpanded
                            ? "bg-slate-100 text-slate-800 hover:bg-slate-200 border-slate-300"
                            : "bg-white text-[#0F75BC] border-slate-200 hover:bg-blue-50"
                        }`}
                      >
                        <span>{isExpanded ? "Hide Details" : "View Details →"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-slate-600" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[#0F75BC]" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* ── EXPANDABLE FULL DETAILS PANEL (5 CLEAR SECTIONS) ── */}
                {isExpanded && (
                  <div className="border-t border-slate-100 bg-slate-50/40 p-5 sm:p-6 space-y-6 animate-in slide-in-from-top-2 duration-200">
                    {/* SECTION 1: PATIENT INFORMATION */}
                    <div className="space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#0F75BC]" />
                        <span>1. Patient Information</span>
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Patient Name</span>
                          <p className="font-extrabold text-slate-900 mt-0.5">{patientName}</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Age</span>
                          <p className="font-bold text-slate-800 mt-0.5">
                            {req.patientAge ? `${req.patientAge} Years` : "Not specified"}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Gender</span>
                          <p className="font-bold text-slate-800 mt-0.5">
                            {req.patientGender || "Not specified"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* SECTION 2: ADDRESS */}
                    <div className="space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0F75BC]" />
                        <span>2. Patient Address</span>
                      </h5>
                      <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Address Line</span>
                            <p className="font-semibold text-slate-800 mt-0.5">
                              {req.patientAddressLine || req.hospitalLocation || "—"}
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">City</span>
                            <p className="font-semibold text-slate-800 mt-0.5">
                              {req.patientCity || req.city || "—"}
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">State</span>
                            <p className="font-semibold text-slate-800 mt-0.5">
                              {req.patientState || req.state || "—"}
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">PIN Code</span>
                            <p className="font-semibold text-slate-800 mt-0.5">
                              {req.patientPincode || "—"}
                            </p>
                          </div>
                        </div>
                        {req.patientAddress && (
                          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                            <span className="font-bold text-slate-600">Full Formatted Address:</span> {req.patientAddress}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* SECTION 3: BLOOD REQUIREMENT */}
                    <div className="space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <Droplets className="w-3.5 h-3.5 text-red-500" />
                        <span>3. Blood Requirement</span>
                      </h5>
                      <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Required Blood Group</span>
                            <div className="mt-1">{getBloodGroupBadge(req.bloodGroup)}</div>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Required</span>
                            <p className="font-black text-slate-900 text-sm mt-0.5">{req.unitsRequired} Units</p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Required By</span>
                            <p className="font-bold text-slate-800 mt-0.5">{formatDateTime(req.requiredBy)}</p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Emergency Status</span>
                            <div className="mt-1">{getEmergencyBadge(isEmerg, req.priority)}</div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Reason for Blood Requirement</span>
                          <p className="font-medium text-slate-700 italic mt-0.5">
                            "{req.reason || "Standard clinical requirement registered in MediFind Blood Bank."}"
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* SECTION 4: FULFILLMENT */}
                    <div className="space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <PackageCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>4. Fulfillment Summary</span>
                      </h5>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Required</span>
                          <p className="font-black text-slate-900 text-sm mt-0.5">{req.unitsRequired} Units</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Received</span>
                          <p className="font-black text-emerald-600 text-sm mt-0.5">{unitsReceived} Units</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Remaining</span>
                          <p className={`font-black text-sm mt-0.5 ${unitsRemaining === 0 ? "text-emerald-600" : "text-amber-600"}`}>
                            {unitsRemaining} Units
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Fulfillment Status</span>
                          <div className="mt-1">{getFulfillmentStatusBadge(fulfillmentStatus)}</div>
                        </div>
                      </div>
                    </div>

                    {/* SECTION 5: HOSPITAL FULFILLMENT */}
                    <div className="space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#0F75BC]" />
                        <span>5. Hospital Fulfillment Breakdown</span>
                      </h5>

                      {Array.isArray(req.hospitalResponses) && req.hospitalResponses.length > 0 ? (
                        <div className="space-y-2">
                          {req.hospitalResponses.map((hr: any, hIdx: number) => {
                            const hrReqUnits = hr.unitsOffered || req.unitsRequired;
                            const hrRecUnits =
                              typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled >= 0
                                ? hr.unitsFulfilled
                                : hr.responseStatus === "Fulfilled" || hr.contactStatus === "Received"
                                ? hrReqUnits
                                : 0;
                            const hrRemUnits = Math.max(0, hrReqUnits - hrRecUnits);
                            const hrStatus = hr.responseStatus || hr.contactStatus || "Requested";

                            return (
                              <div
                                key={hIdx}
                                className="p-3.5 bg-white rounded-xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                              >
                                <div>
                                  <p className="font-extrabold text-slate-900 text-sm">{hr.name || "Partner Hospital"}</p>
                                  {hr.address && <p className="text-[11px] text-slate-400">{hr.address}</p>}
                                  <div className="flex items-center gap-3 mt-1 font-semibold text-slate-700">
                                    <span>Requested: <strong className="text-slate-900">{hrReqUnits} Units</strong></span>
                                    <span>• Received: <strong className="text-emerald-600">{hrRecUnits} Units</strong></span>
                                    <span>• Remaining: <strong className="text-amber-600">{hrRemUnits} Units</strong></span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 self-start sm:self-auto">
                                  {getHospitalContactStatusBadge(hrStatus)}
                                  {(hr.contactStatus === "Accepted" || hr.contactStatus === "Dispatched" || hr.responseStatus === "Accepted") && hrRecUnits < hrReqUnits && (
                                    <Button
                                      size="sm"
                                      onClick={() => openReceiveModal(hr.hospitalId, hr.name || "Partner Hospital", hrReqUnits)}
                                      className="h-7 px-2.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-2xs"
                                    >
                                      Receive Blood
                                    </Button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs flex items-center justify-between">
                          <div>
                            <p className="font-extrabold text-slate-900">{hospitalName}</p>
                            <p className="text-slate-500 font-medium mt-0.5">
                              Requested: <strong className="text-slate-900">{req.unitsRequired} Units</strong> • Received: <strong className="text-emerald-600">{unitsReceived} Units</strong> • Remaining: <strong className="text-amber-600">{unitsRemaining} Units</strong>
                            </p>
                          </div>
                          <div>{getFulfillmentStatusBadge(fulfillmentStatus)}</div>
                        </div>
                      )}
                    </div>

                    {/* SECTION 6: DONOR / BLOOD PROVIDED */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-red-500" />
                          <span>6. Donor / Blood Provided</span>
                        </h5>
                        {fulfillmentStatus !== "Fulfilled" && (
                          <button
                            type="button"
                            onClick={() => openDonorModal(req)}
                            className="text-xs font-bold text-[#0F75BC] hover:underline cursor-pointer"
                          >
                            + Record Donor Blood
                          </button>
                        )}
                      </div>

                      {Array.isArray(req.donorDonations) && req.donorDonations.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {req.donorDonations.map((don: any, dIdx: number) => {
                            const donorBlood = don.bloodGroup || req.bloodGroup;
                            const givenBlood = don.bloodGroup || req.bloodGroup;
                            const unitsGiven = don.units || don.unitsUsed || 1;
                            const donorHospital = don.collectionHospitalName || don.donationLocation || hospitalName;
                            const donDate = don.donationDate || don.usedAt || don.issuedAt;

                            return (
                              <div
                                key={dIdx}
                                className="p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs space-y-1.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-extrabold text-slate-900 text-sm">
                                    👤 {don.donorName || "Voluntary Donor"}
                                  </span>
                                  <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                                    Direct Donor
                                  </Badge>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-slate-600 font-medium pt-1 border-t border-slate-100">
                                  <div>
                                    <span className="text-[10px] text-slate-400 block">Required Group</span>
                                    <strong className="text-red-600 font-black">{req.bloodGroup}</strong>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-slate-400 block">Given Blood Group</span>
                                    <strong className="text-emerald-700 font-black">{givenBlood}</strong>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-slate-400 block">Units Given</span>
                                    <strong className="text-slate-900 font-extrabold">{unitsGiven} Unit(s)</strong>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-slate-400 block">Date & Time</span>
                                    <span className="text-slate-700 font-bold text-[11px]">{formatDateTime(donDate)}</span>
                                  </div>
                                </div>
                                <div className="text-[11px] text-slate-500 font-medium pt-1">
                                  Supplying Facility: <strong className="text-slate-700">{donorHospital}</strong>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3.5 bg-white rounded-xl border border-slate-200/80 text-xs text-slate-500 font-medium flex items-center justify-between">
                          <span>No direct voluntary donors recorded yet for this case. Blood is fulfilled through hospital network inventory.</span>
                          {fulfillmentStatus !== "Fulfilled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openDonorModal(req)}
                              className="h-7 px-2.5 rounded-lg text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50 cursor-pointer"
                            >
                              Add Donor
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* COORDINATION DRAWER / MATCHING HOSPITALS MODAL */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <Dialog open={!!coordinationRequest} onOpenChange={(open) => !open && setCoordinationRequest(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 bg-white space-y-6">
          {coordinationRequest && (
            <>
              <DialogHeader className="pb-4 border-b border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                      <Building2 className="w-6 h-6 text-[#0F75BC]" />
                      Multi-Hospital Blood Coordination
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500 font-medium mt-0.5">
                      Patient: <strong className="text-slate-800">{coordinationRequest.patientName || coordinationRequest.patientRef}</strong> • Request ID: <strong className="font-mono text-slate-700">{coordinationRequest.id}</strong>
                    </DialogDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {getFulfillmentStatusBadge(getPatientFulfillmentStatus(coordinationRequest))}
                    {getEmergencyBadge(isEmergencyRequest(coordinationRequest), coordinationRequest.priority)}
                  </div>
                </div>
              </DialogHeader>

              {/* Requirement Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Required Blood</span>
                  <div className="mt-1">{getBloodGroupBadge(coordinationRequest.bloodGroup)}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Required</span>
                  <p className="font-black text-slate-900 text-base mt-0.5">{coordinationRequest.unitsRequired} Units</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Received</span>
                  <p className="font-black text-emerald-600 text-base mt-0.5">{coordinationRequest.unitsReceived || 0} Units</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Remaining</span>
                  <p className="font-black text-amber-600 text-base mt-0.5">
                    {Math.max(0, coordinationRequest.unitsRequired - (coordinationRequest.unitsReceived || 0))} Units
                  </p>
                </div>
              </div>

              {/* Matching Hospitals */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#0F75BC]" />
                      Partner Hospitals with Available Blood
                    </h4>
                    <p className="text-xs text-slate-500 font-medium">
                      Real-time live blood inventory across verified hospital network.
                    </p>
                  </div>

                  {matchingHospitals.length > 0 && (
                    <Button
                      onClick={handleRequestAllHospitals}
                      disabled={sendingToAll || coordinationRequest.status === "Fulfilled"}
                      className="h-9 px-4 rounded-xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold text-xs shadow-sm gap-1.5 cursor-pointer shrink-0"
                    >
                      {sendingToAll ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Dispatching...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Request All ({matchingHospitals.length})</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {loadingMatches ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 rounded-full border-2 border-[#0F75BC] border-t-transparent animate-spin" />
                      <p className="text-xs font-bold text-slate-600">Checking partner hospital blood inventory...</p>
                    </div>
                  </div>
                ) : matchingHospitals.length === 0 ? (
                  <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500 font-medium">
                    No partner hospitals currently have unallocated matching blood stock. Consider registering voluntary replacement donors.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {matchingHospitals.map((hosp) => {
                      const isContacted = hosp.contactStatus && hosp.contactStatus !== "Not Contacted";
                      const isAccepted = hosp.contactStatus === "Accepted" || (hosp.contactStatus as any) === "Stock Confirmed";
                      const isDispatched = hosp.contactStatus === "Dispatched";
                      const isReceived = hosp.contactStatus === "Received";

                      return (
                        <div
                          key={hosp.hospitalId}
                          className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h5 className="font-extrabold text-slate-900 text-sm leading-snug">{hosp.hospitalName}</h5>
                              <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>{hosp.address || hosp.city || "Location not specified"}</span>
                              </p>
                            </div>
                            <div>{getHospitalContactStatusBadge(hosp.contactStatus)}</div>
                          </div>

                          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-600">Available Stock:</span>
                            <div className="flex items-center gap-1.5 font-black text-red-600">
                              {getBloodGroupBadge(hosp.bloodGroupAvailable)}
                              <span>{hosp.availableUnits} Units Available</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="text-xs text-slate-500 font-medium">
                              {hosp.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-slate-400" /> {hosp.phone}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {!isContacted && (
                                <Button
                                  size="sm"
                                  onClick={() => handleRequestSingleHospital(hosp.hospitalId, hosp.hospitalName)}
                                  disabled={sendingRequestToId === hosp.hospitalId}
                                  className="h-8 px-3 rounded-lg text-xs font-bold bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white cursor-pointer"
                                >
                                  {sendingRequestToId === hosp.hospitalId ? (
                                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <Send className="w-3 h-3 mr-1" />
                                  )}
                                  <span>Request</span>
                                </Button>
                              )}

                              {isAccepted && (
                                <Button
                                  size="sm"
                                  onClick={() => handleMarkDispatched(hosp.hospitalId, hosp.hospitalName)}
                                  className="h-8 px-2.5 rounded-lg text-xs font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 cursor-pointer"
                                >
                                  <Truck className="w-3 h-3 mr-1" />
                                  <span>Dispatched</span>
                                </Button>
                              )}

                              {(isAccepted || isDispatched) && !isReceived && (
                                <Button
                                  size="sm"
                                  onClick={() => openReceiveModal(hosp.hospitalId, hosp.hospitalName, hosp.unitsOffered)}
                                  className="h-8 px-3 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-2xs"
                                >
                                  <PackageCheck className="w-3 h-3 mr-1" />
                                  <span>Receive</span>
                                </Button>
                              )}

                              {isReceived && (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Received</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <Button
                  onClick={() => setCoordinationRequest(null)}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl px-5 h-10 cursor-pointer text-xs"
                >
                  Close Coordination
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* CONFIRM RECEIVE BLOOD MODAL */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <Dialog open={receiveModalOpen} onOpenChange={setReceiveModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 bg-white space-y-4">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-emerald-600" />
              Confirm Blood Units Received
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 font-medium">
              Record receipt from <strong className="text-slate-800">{receiveTargetHospital?.hospitalName}</strong>.
            </DialogDescription>
          </DialogHeader>

          {coordinationRequest && receiveTargetHospital && (
            <div className="space-y-4">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Required Group:</span>
                  <span className="font-bold text-red-600">{coordinationRequest.bloodGroup}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Total Required:</span>
                  <span className="font-bold text-slate-900">{coordinationRequest.unitsRequired} Units</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Already Received:</span>
                  <span className="font-bold text-emerald-600">{coordinationRequest.unitsReceived || 0} Units</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Remaining to Fulfill:</span>
                  <span className="font-bold text-amber-600">{receiveTargetHospital.maxUnits} Units</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Number of Units Received:
                </label>
                <Input
                  type="number"
                  min={1}
                  max={receiveTargetHospital.maxUnits}
                  value={receiveUnitsCount}
                  onChange={(e) => setReceiveUnitsCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="h-11 rounded-xl font-black text-slate-900 text-base"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setReceiveModalOpen(false)}
                  disabled={isReceiving}
                  className="h-10 rounded-xl px-4 font-bold text-slate-600 cursor-pointer text-xs"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmReceiveBlood}
                  disabled={isReceiving}
                  className="h-10 rounded-xl px-5 font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm gap-1.5 cursor-pointer text-xs"
                >
                  {isReceiving ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Confirming...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Update Inventory</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ───────────────────────────────────────────────────────────────────── */}
      {/* RECORD DONOR BLOOD & REPLACEMENT MODAL */}
      {/* ───────────────────────────────────────────────────────────────────── */}
      <Dialog open={donorModalOpen} onOpenChange={setDonorModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 bg-white space-y-5">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Droplets className="w-5 h-5 text-red-500" />
              Record Donor Blood &amp; Fulfill Request
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 font-medium">
              Link a direct donor donation for patient <strong className="text-slate-800">{donorTargetRequest?.patientName || donorTargetRequest?.patientRef}</strong> (Req: <strong className="font-mono text-slate-700">{donorTargetRequest?.id}</strong>).
            </DialogDescription>
          </DialogHeader>

          {donorTargetRequest && (
            <form onSubmit={handleRecordDonorDonation} className="space-y-5 text-xs">
              {/* Patient Requirement Strip */}
              <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Patient Blood Group</span>
                  <span className="text-sm font-black text-red-600">{donorTargetRequest.bloodGroup}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Units Required</span>
                  <span className="text-sm font-bold text-slate-900">{donorTargetRequest.unitsRequired} Units</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Remaining Needed</span>
                  <span className="text-sm font-black text-amber-600">
                    {Math.max(0, donorTargetRequest.unitsRequired - (donorTargetRequest.unitsReceived || 0))} Units
                  </span>
                </div>
              </div>

              {/* 1. Donor Information */}
              <div className="space-y-3">
                <h5 className="font-extrabold text-slate-900 uppercase tracking-wider text-xs flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#0F75BC]" />
                  <span>1. Donor Information</span>
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Donor Name <span className="text-red-500">*</span>
                    </label>
                    <Input
                      placeholder="e.g. Rahul Sharma"
                      value={donorForm.donorName}
                      onChange={(e) => setDonorForm((p) => ({ ...p, donorName: e.target.value }))}
                      className={`h-10 rounded-xl ${donorErrors.donorName ? "border-red-400" : ""}`}
                    />
                    {donorErrors.donorName && <p className="text-[11px] text-red-600 mt-1">{donorErrors.donorName}</p>}
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Donor Blood Group <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={donorForm.bloodGroup}
                      onChange={(e) => setDonorForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-input px-3 font-bold text-red-600 bg-white outline-none focus:ring-2 focus:ring-[#0F75BC]"
                    >
                      {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Donor Age (18–65) <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="number"
                      min={18}
                      max={65}
                      value={donorForm.donorAge}
                      onChange={(e) => setDonorForm((p) => ({ ...p, donorAge: e.target.value }))}
                      className={`h-10 rounded-xl ${donorErrors.donorAge ? "border-red-400" : ""}`}
                    />
                    {donorErrors.donorAge && <p className="text-[11px] text-red-600 mt-1">{donorErrors.donorAge}</p>}
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Donor Gender <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={donorForm.donorGender}
                      onChange={(e) => setDonorForm((p) => ({ ...p, donorGender: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-input px-3 font-semibold bg-white outline-none focus:ring-2 focus:ring-[#0F75BC]"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Mobile Phone</label>
                    <Input
                      placeholder="10-digit phone"
                      maxLength={10}
                      value={donorForm.donorPhone}
                      onChange={(e) => setDonorForm((p) => ({ ...p, donorPhone: e.target.value.replace(/\D/g, "") }))}
                      className="h-10 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Units Donated <span className="text-red-500">*</span></label>
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      value={donorForm.unitsDonated}
                      onChange={(e) => setDonorForm((p) => ({ ...p, unitsDonated: Math.max(1, parseInt(e.target.value) || 1) }))}
                      className="h-10 rounded-xl font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Consent Verification */}
              <div className={`p-3.5 rounded-xl border transition-all ${donorErrors.donorConsent ? "bg-red-50/80 border-red-300" : "bg-emerald-50/50 border-emerald-200"}`}>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorForm.donorConsent}
                    onChange={(e) => setDonorForm((p) => ({ ...p, donorConsent: e.target.checked }))}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 mt-0.5 cursor-pointer"
                  />
                  <div className="space-y-0.5">
                    <span className="font-extrabold text-slate-900 block">
                      Donor Informed Consent &amp; Clinical Screening Verified
                    </span>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      The donor has provided voluntary donation consent and medical staff has verified eligibility.
                    </p>
                  </div>
                </label>
                {donorErrors.donorConsent && (
                  <p className="text-xs font-bold text-red-600 mt-1">{donorErrors.donorConsent}</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDonorModalOpen(false)}
                  disabled={isSubmittingDonor}
                  className="rounded-xl px-4 font-bold text-slate-600 cursor-pointer text-xs"
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmittingDonor}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl px-5 h-10 gap-1.5 cursor-pointer shadow-sm text-xs"
                >
                  {isSubmittingDonor ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Recording...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Record Blood &amp; Fulfill</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
