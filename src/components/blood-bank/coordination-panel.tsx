import { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Clock,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Heart,
  Award,
  Send,
  Building2,
  MessageSquare,
  User,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CoordinationMap } from "./coordination-map";
import {
  getBloodRequestDetails,
  contactHospital,
  updateRequestStatus,
  recordCallAction,
  closeBloodRequest,
  checkAndTriggerEscalations,
  getEligibleDonorsForRequest,
  respondToBloodRequest,
  logDonorEmergencyContact,
  type BloodRequest,
  type RequestStatus,
} from "@/lib/blood-bank.functions";

type CoordinationPanelProps = {
  requestId: string;
  onBack: () => void;
};

// Simplified workflow steps — no manual verification required
const TIMELINE_STEPS = [
  { key: "created", label: "Request Created" },
  { key: "searching", label: "Searching Hospitals" },
  { key: "contacted", label: "Hospitals Notified" },
  { key: "waiting", label: "Awaiting Response" },
  { key: "available", label: "Blood Available" },
  { key: "received", label: "Blood Received" },
  { key: "fulfilled", label: "Fulfilled" },
];

export function CoordinationPanel({ requestId, onBack }: CoordinationPanelProps) {
  const [request, setRequest] = useState<BloodRequest | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [matchingDonorsByHospital, setMatchingDonorsByHospital] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // ── Donor confirmation modal state ─────────────────────────────────────────
  const [showDonorModal, setShowDonorModal] = useState(false);
  const [pendingHospitalName, setPendingHospitalName] = useState("");
  const [eligibleDonors, setEligibleDonors] = useState<
    {
      id: string;
      name: string;
      bloodGroup: string;
      preferredHospitalName: string;
      available: boolean;
      recentlyDonated: boolean;
    }[]
  >([]);
  const [selectedDonorId, setSelectedDonorId] = useState<string | "none" | null>(null);
  const [emergencyDonors, setEmergencyDonors] = useState<any[]>([]);

  // Load emergency donors in fallback stage
  useEffect(() => {
    if (request && request.status === "Emergency Donor Contact Required") {
      getEligibleDonorsForRequest({ data: { requestId } }).then((res) => {
        setEmergencyDonors(res.donors || []);
      });
    }
  }, [request, requestId]);

  const loadDetails = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const res = await getBloodRequestDetails({ data: { requestId } });
        if (res.found && res.request) {
          setRequest(res.request);
          setMatchingDonorsByHospital(res.matchingDonorsByHospital ?? []);
        } else {
          setError("Request details not found.");
        }
      } catch (e) {
        console.error("[CoordinationPanel] loadDetails error:", e);
        setError("Failed to load blood coordination details.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [requestId],
  );

  // Load on mount
  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  // Auto-refresh every 12 seconds (simulate real-time hospital responses)
  useEffect(() => {
    const timer = setInterval(async () => {
      await checkAndTriggerEscalations();
      loadDetails(true);
    }, 12000);
    return () => clearInterval(timer);
  }, [loadDetails]);

  // ── Send request / contact hospital ────────────────────────────────────────
  const handleContactHospital = async (hospitalId: string, method: "Notification" | "SMS") => {
    setActionLoading(`contact_${hospitalId}`);
    try {
      const res = await contactHospital({ data: { requestId, hospitalId, method } });
      if (res.success) {
        setActionSuccess("Request sent to hospital successfully!");
        await loadDetails(true);
      } else {
        setError(
          res.error ?? "Throttled: Hospital contacted recently. Please wait before re-sending.",
        );
      }
    } catch (e) {
      console.error(e);
      setError("Failed to contact hospital.");
    } finally {
      setActionLoading(null);
      setTimeout(() => setActionSuccess(null), 4000);
    }
  };

  // ── Record manual phone call ─────────────────────────────────────────────
  const handleRecordCall = async (hospitalId: string, hospitalName: string) => {
    setActionLoading(`call_${hospitalId}`);
    try {
      const res = await recordCallAction({ data: { requestId, hospitalId, hospitalName } });
      if (res.success) {
        setActionSuccess(`Call with ${hospitalName} recorded.`);
        await loadDetails(true);
      } else {
        setError("Failed to record call.");
      }
    } catch (e) {
      console.error(e);
      setError("Failed to record call.");
    } finally {
      setActionLoading(null);
      setTimeout(() => setActionSuccess(null), 4000);
    }
  };

  // ── Update request status ───────────────────────────────────────────────
  const handleUpdateStatus = async (status: RequestStatus) => {
    setActionLoading("status");
    try {
      await updateRequestStatus({
        data: {
          requestId,
          status,
          fulfilledByType: status === "Fulfilled" ? "Hospital" : undefined,
          fulfilledByName: status === "Fulfilled" ? "Coordinated Partner Network" : undefined,
        },
      });
      await loadDetails();
    } catch (e) {
      console.error(e);
      setError("Failed to update status.");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Open donor confirmation modal before marking Blood Received ────────────
  const openBloodReceivedModal = async (hospitalName: string) => {
    setPendingHospitalName(hospitalName);
    setSelectedDonorId(null);
    setShowDonorModal(true);
    try {
      const res = await getEligibleDonorsForRequest({ data: { requestId } });
      setEligibleDonors(res.donors);
    } catch {
      setEligibleDonors([]);
    }
  };

  // ── Confirm: close request with optional donor ──────────────────────────────
  const handleConfirmBloodReceived = async () => {
    if (!selectedDonorId) return; // must explicitly choose (or choose "none")
    setShowDonorModal(false);
    setActionLoading(`close_${pendingHospitalName}`);
    try {
      const confirmedDonorId = selectedDonorId === "none" ? undefined : selectedDonorId;
      const res = await closeBloodRequest({
        data: {
          requestId,
          sourceHospitalName: pendingHospitalName,
          confirmedDonorId,
        },
      });
      if (res.success) {
        if (confirmedDonorId) {
          const donor = eligibleDonors.find((d) => d.id === confirmedDonorId);
          setActionSuccess(
            `Blood received from ${pendingHospitalName}. Donor ${donor?.name ?? confirmedDonorId} confirmed — marked temporarily unavailable.`,
          );
        } else {
          setActionSuccess(
            `Blood received from ${pendingHospitalName} (hospital inventory). Request fulfilled. Registered donor availability unchanged.`,
          );
        }
        await loadDetails();
      } else {
        setError("Failed to mark request as fulfilled.");
      }
    } catch (e) {
      console.error(e);
      setError("Failed to close request.");
    } finally {
      setActionLoading(null);
      setTimeout(() => setActionSuccess(null), 6000);
    }
  };

  // ── Handle direct response from contacted hospital ──────────────────────────
  const handleHospitalResponse = async (
    hospitalId: string,
    response: "Accepted" | "Partially Available" | "Not Available",
  ) => {
    setActionLoading(`respond_${hospitalId}`);
    try {
      const res = await respondToBloodRequest({
        data: {
          requestId,
          hospitalId,
          response,
        },
      });
      if (res.success) {
        setActionSuccess(`Recorded response "${response}" for hospital.`);
        await loadDetails(true);
      } else {
        setError(res.error ?? "Failed to record hospital response.");
      }
    } catch (e) {
      console.error(e);
      setError("Failed to record response.");
    } finally {
      setActionLoading(null);
      setTimeout(() => setActionSuccess(null), 4000);
    }
  };

  // ── Handle emergency fallback donor actions ─────────────────────────────────
  const handleDonorAction = async (
    donorId: string,
    donorName: string,
    actionType: "Call Donor" | "Send Emergency SMS" | "Contact Eligible Donor",
  ) => {
    setActionLoading(`donor_${donorId}_${actionType}`);
    try {
      const res = await logDonorEmergencyContact({
        data: {
          requestId,
          donorId,
          donorName,
          actionType,
          staffName: "Authorized Coordinator",
        },
      });
      if (res.success) {
        setActionSuccess(
          `Successfully logged emergency action: "${actionType}" for donor ${donorName}`,
        );
        await loadDetails(true);
      } else {
        setError("Failed to log donor contact action.");
      }
    } catch (e) {
      console.error(e);
      setError("Failed to contact donor.");
    } finally {
      setActionLoading(null);
      setTimeout(() => setActionSuccess(null), 4000);
    }
  };

  // ── Priority colour helpers ──────────────────────────────────────────────
  const priorityColor = (p: string) => {
    switch (p) {
      case "Critical":
        return "bg-primary text-primary-foreground";
      case "Emergency":
        return "bg-orange-500 text-white animate-pulse";
      case "Urgent":
        return "bg-yellow-500 text-black";
      default:
        return "bg-blue-500 text-white";
    }
  };

  // ── Map current request state → timeline index ───────────────────────────
  const getTimelineIndex = (req: BloodRequest): number => {
    if (req.status === "Fulfilled") return 6;
    if (req.status === "Blood Found") return 5;
    if (
      req.hospitalResponses &&
      req.hospitalResponses.some((h) =>
        ["Blood Available", "Partially Available"].includes(h.responseStatus),
      )
    )
      return 4;
    if (
      req.hospitalResponses &&
      req.hospitalResponses.some((h) => h.contactStatus !== "Not Contacted")
    )
      return 3;
    if (req.status === "Hospital Contacted" || req.status === "Donor Contacted") return 3;
    if (req.hospitalResponses && req.hospitalResponses.length > 0) return 2;
    if (req.status === "Searching") return 1;
    return 0;
  };

  // ── Determine whether "Blood Received" button should be shown ───────────
  const hasHospitalAccepted = (req: BloodRequest): boolean =>
    !!req.hospitalResponses?.some((h) =>
      ["Blood Available", "Partially Available"].includes(h.responseStatus),
    ) || req.status === "Blood Found";

  // ── Loading / error screens ──────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <RefreshCw className="h-8 w-8 animate-spin text-red-600" />
        <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">Loading coordination dashboard…</p>
      </div>
    );
  }

  if (error && !request) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-red-600">
        <AlertTriangle className="h-8 w-8" />
        <p>{error}</p>
        <Button onClick={onBack} variant="outline">
          Go Back
        </Button>
      </div>
    );
  }

  if (!request) return null;

  const currentTimelineIndex = getTimelineIndex(request);
  const isClosed = ["Fulfilled", "Cancelled", "Expired"].includes(request.status);
  const bloodAvailable = hasHospitalAccepted(request);

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-300">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack} className="rounded-xl border">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                {request.id}
              </span>
              <Badge className={priorityColor(request.priority)}>{request.priority} Request</Badge>
              <Badge
                className={
                  request.status === "Fulfilled"
                    ? "bg-green-100 text-green-700"
                    : request.status === "Searching"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-yellow-100 text-yellow-700"
                }
              >
                {request.status}
              </Badge>
            </div>
            <h2 className="text-xl font-bold mt-1 flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-600" />
              Coordination: <span className="text-red-600">{request.bloodGroup}</span> Blood Group
              <span className="text-sm text-muted-foreground font-normal">
                ({request.unitsRequired} Units Required)
              </span>
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadDetails()} className="gap-2">
            <RefreshCw className="h-3 w-3" />
            Refresh Responses
          </Button>
          {/* Mark Fulfilled only shown after blood is available or received */}
          {!isClosed && bloodAvailable && (
            <Button
              variant="default"
              size="sm"
              onClick={() => handleUpdateStatus("Fulfilled")}
              disabled={actionLoading === "status"}
              className="bg-green-600 hover:bg-green-700 text-white font-semibold"
            >
              {actionLoading === "status" ? "…" : "Mark Fulfilled"}
            </Button>
          )}
        </div>
      </div>

      {/* ── Toast messages ──────────────────────────────────────────────────── */}
      {actionSuccess && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600" />
          {actionSuccess}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          {error}
        </div>
      )}

      {/* ── Main Grid ───────────────────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* ── Left column: timeline + requesting hospital info ─────────────── */}
        <div className="space-y-6 lg:col-span-1">
          {/* Progress Timeline */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200 border-b pb-2">
                Coordination Progress
              </h3>

              <div className="relative pl-5 space-y-4 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-muted">
                {TIMELINE_STEPS.map((step, idx) => {
                  const completed = idx < currentTimelineIndex;
                  const active = idx === currentTimelineIndex;

                  return (
                    <div key={step.key} className="relative flex gap-3 text-xs">
                      <span
                        className={`absolute left-[-22px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border text-[8px] font-bold transition-colors z-10
                          ${
                            completed
                              ? "bg-green-500 border-green-500 text-white"
                              : active
                                ? "bg-primary border-red-500 text-white animate-pulse"
                                : "bg-background border-muted-foreground/30 text-muted-foreground"
                          }`}
                      >
                        {completed ? "✓" : idx + 1}
                      </span>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`font-semibold ${
                            completed
                              ? "text-green-600"
                              : active
                                ? "text-red-600"
                                : "text-muted-foreground"
                          }`}
                        >
                          {step.label}
                        </p>
                        {active && (
                          <p className="text-[10px] text-muted-foreground mt-0.5 font-medium">
                            Current Active Phase
                          </p>
                        )}
                        {completed && !active && idx === 0 && (
                          <p className="text-[10px] text-muted-foreground">
                            {new Date(request.createdAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Requesting Hospital Credentials */}
          <Card>
            <CardContent className="p-5 space-y-4 text-xs">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200 border-b pb-2 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-red-600" />
                Requesting Hospital (Patient's Hospital)
              </h3>

              <div className="space-y-3">
                <div className="flex gap-2.5 items-start">
                  <Award className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-muted-foreground">Hospital Name</p>
                    <p className="font-bold text-red-900 text-xs mt-0.5">
                      {request.hospitalName}
                    </p>
                    <p className="text-muted-foreground mt-0.5 leading-snug">
                      {request.hospitalLocation}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <MapPin className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-muted-foreground">City / State</p>
                    <p className="font-bold text-red-900 mt-0.5">
                      {request.city}, {request.state}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <Phone className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-muted-foreground">Contact Phone</p>
                    <p className="font-bold text-red-900 mt-0.5">{request.contactNumber}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Person: {request.contactPerson}
                    </p>
                  </div>
                </div>

                {request.hospitalEmail && (
                  <div className="flex gap-2.5 items-start">
                    <Mail className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-muted-foreground">Official Email</p>
                      <p className="font-bold text-red-900 mt-0.5 break-all">
                        {request.hospitalEmail}
                      </p>
                      <p className="text-[10px] text-emerald-600 mt-0.5">
                        ↩ Reply-to address on outbound emails
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex gap-2.5 items-start">
                  <Calendar className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-muted-foreground">Blood Required By</p>
                    <p className="font-bold text-red-600 mt-0.5">
                      {new Date(request.requiredBy).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Patient Blood Requirement Details */}
                <div className="border-t pt-3 space-y-2 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 p-3 border border-blue-100 dark:border-blue-900/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800 dark:text-slate-200">
                      <User className="h-3.5 w-3.5 text-[#0F75BC]" />
                      <span>Patient Blood Requirement</span>
                    </div>
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 text-[9px] px-1.5 py-0 font-semibold">
                      <ShieldCheck className="h-2.5 w-2.5 mr-0.5" /> Authorized
                    </Badge>
                  </div>

                  <div className="space-y-1 text-xs">
                    <p className="text-slate-600 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-foreground">Patient Name:</strong> {request.patientName || request.patientRef}
                    </p>
                    {(request.patientAge || request.patientGender) && (
                      <p className="text-slate-600 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-foreground">Age / Gender:</strong> {request.patientAge ? `${request.patientAge} yrs` : "—"} {request.patientGender ? `(${request.patientGender})` : ""}
                      </p>
                    )}
                    {request.reason && (
                      <p className="text-slate-600 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-foreground">Clinical Reason:</strong> {request.reason}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Right columns: map + matching hospitals list ─────────────────── */}
        <div className="space-y-6 lg:col-span-2">
          {/* Blood Availability / Coordination Map — always visible */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                Blood Availability Map
              </h3>
              <CoordinationMap
                request={request}
                matchingDonorsByHospital={matchingDonorsByHospital}
                onContactHospital={handleContactHospital}
              />
            </CardContent>
          </Card>

          {/* Matching Hospitals — Contact & Response Section */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Send className="h-4 w-4 text-red-600" />
                  Matching Hospitals
                </h3>
                <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 font-semibold text-[10px]">
                  {(request.hospitalResponses ?? []).length} Found
                </Badge>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Hospitals in <strong>{request.city}</strong> with compatible {request.bloodGroup}{" "}
                blood availability. Requests are sent hospital-to-hospital only — not to individual
                donors.
              </p>

              <div className="overflow-x-auto border rounded-xl border-border">
                <table className="w-full text-sm text-left min-w-[620px] border-collapse">
                  <thead className="bg-slate-50 dark:bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-4 py-3.5 font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Hospital</th>
                      <th className="px-4 py-3.5 font-semibold text-sm text-foreground tracking-normal whitespace-nowrap text-center">Distance</th>
                      <th className="px-4 py-3.5 font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Blood Status</th>
                      <th className="px-4 py-3.5 font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Email / SMS</th>
                      <th className="px-4 py-3.5 font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Response</th>
                      <th className="px-4 py-3.5 font-semibold text-sm text-foreground tracking-normal whitespace-nowrap text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(request.hospitalResponses ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                          <RefreshCw className="h-4 w-4 animate-spin inline mr-2 opacity-50" />
                          Searching for matching hospitals nearby…
                        </td>
                      </tr>
                    ) : (
                      (request.hospitalResponses ?? []).map((h) => {
                        const isAvailable = ["Blood Available", "Partially Available"].includes(
                          h.responseStatus,
                        );
                        const emailSent = [
                          "Notification Sent",
                          "SMS Sent",
                          "Delivered",
                          "Responded",
                          "Accepted",
                          "Declined",
                        ].includes(h.contactStatus);
                        const smsSent = [
                          "SMS Sent",
                          "Delivered",
                          "Responded",
                          "Accepted",
                          "Declined",
                        ].includes(h.contactStatus);
                        const lastContactStr = new Date(h.lastContactTime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        });

                        return (
                          <tr
                            key={h.hospitalId}
                            className={`hover:bg-muted/30 ${isAvailable ? "bg-green-50/30 dark:bg-green-950/10" : ""}`}
                          >
                            {/* Hospital Name */}
                            <td className="px-3 py-2.5 font-medium">
                              <p className="truncate max-w-[150px] font-semibold" title={h.name}>
                                {h.name}
                              </p>
                              <p className="text-[10px] text-muted-foreground truncate max-w-[150px]">
                                {h.address}
                              </p>
                            </td>

                            {/* Distance */}
                            <td className="px-3 py-2.5 text-center font-semibold text-blue-700">
                              {h.distance} km
                            </td>

                            {/* Blood availability */}
                            <td className="px-3 py-2.5">
                              <Badge
                                className={`text-[9px] font-semibold ${
                                  h.responseStatus === "Blood Available"
                                    ? "bg-green-100 text-green-700"
                                    : h.responseStatus === "Partially Available"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : h.responseStatus === "Blood Not Available"
                                        ? "bg-primary/5 text-red-600"
                                        : h.responseStatus === "Call Us"
                                          ? "bg-orange-100 text-orange-700"
                                          : "bg-gray-100 text-gray-500"
                                }`}
                              >
                                {h.responseStatus === "Pending"
                                  ? "Matching eligible donor linked to this hospital"
                                  : h.responseStatus}
                              </Badge>
                              {h.unitsOffered > 0 && (
                                <p className="text-[9px] font-bold text-green-700 mt-0.5">
                                  {h.unitsOffered} unit{h.unitsOffered !== 1 ? "s" : ""} offered
                                </p>
                              )}
                            </td>

                            {/* Email / SMS sent indicators */}
                            <td className="px-3 py-2.5">
                              <div className="flex gap-1 flex-wrap">
                                <Badge
                                  className={`text-[8px] px-1.5 ${
                                    emailSent
                                      ? "bg-blue-100 text-blue-700"
                                      : "bg-gray-100 text-gray-400"
                                  }`}
                                >
                                  <Mail className="h-2 w-2 mr-0.5" />
                                  {emailSent ? "Sent" : "Pending"}
                                </Badge>
                                <Badge
                                  className={`text-[8px] px-1.5 ${
                                    smsSent
                                      ? "bg-purple-100 text-purple-700"
                                      : "bg-gray-100 text-gray-400"
                                  }`}
                                >
                                  <MessageSquare className="h-2 w-2 mr-0.5" />
                                  {smsSent ? "Sent" : "Pending"}
                                </Badge>
                              </div>
                              {emailSent && (
                                <p className="text-[9px] text-muted-foreground mt-0.5">
                                  Last: {lastContactStr}
                                </p>
                              )}
                            </td>

                            {/* Response status */}
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-[10px]">{h.contactStatus}</p>
                            </td>

                            {/* Actions */}
                            <td className="px-3 py-2.5 text-center">
                              <div className="flex gap-1.5 justify-center flex-wrap">
                                {/* Send Request (Email) */}
                                {!isClosed && (
                                  <Button
                                    size="sm"
                                    className="h-6 text-[9px] px-2 py-0 bg-blue-600 hover:bg-blue-700 text-white"
                                    disabled={actionLoading === `contact_${h.hospitalId}`}
                                    onClick={() =>
                                      handleContactHospital(h.hospitalId, "Notification")
                                    }
                                    title="Send Email Request"
                                  >
                                    <Mail className="h-2.5 w-2.5 mr-0.5" />
                                    Send
                                  </Button>
                                )}
                                {/* SMS */}
                                {!isClosed && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-6 text-[9px] px-2 py-0 border-purple-200 text-purple-700 hover:bg-purple-50"
                                    disabled={actionLoading === `contact_${h.hospitalId}`}
                                    onClick={() => handleContactHospital(h.hospitalId, "SMS")}
                                    title="Send SMS"
                                  >
                                    <MessageSquare className="h-2.5 w-2.5 mr-0.5" />
                                    SMS
                                  </Button>
                                )}
                                {/* Call */}
                                {!isClosed && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-6 text-[9px] px-2 py-0 border-blue-200 text-blue-700 hover:bg-blue-50"
                                    disabled={actionLoading === `call_${h.hospitalId}`}
                                    onClick={() => handleRecordCall(h.hospitalId, h.name)}
                                  >
                                    <Phone className="h-2.5 w-2.5 mr-0.5" />
                                    Call
                                  </Button>
                                )}
                                {/* Blood Received — only when hospital has accepted */}
                                {!isClosed && isAvailable && (
                                  <Button
                                    size="sm"
                                    className="h-6 text-[9px] px-2 py-0 bg-green-600 hover:bg-green-700 text-white"
                                    disabled={actionLoading === `close_${h.name}`}
                                    onClick={() => openBloodReceivedModal(h.name)}
                                  >
                                    <CheckCircle className="h-2.5 w-2.5 mr-0.5" />
                                    Blood Received
                                  </Button>
                                )}
                                {/* Quick Response simulation buttons */}
                                {!isClosed && emailSent && h.responseStatus === "Pending" && (
                                  <div className="flex gap-1 border-l pl-1.5 ml-1">
                                    <Button
                                      size="sm"
                                      className="h-6 text-[9px] px-1.5 py-0 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                      disabled={actionLoading != null}
                                      onClick={() =>
                                        handleHospitalResponse(h.hospitalId, "Accepted")
                                      }
                                    >
                                      Accept
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-6 text-[9px] px-1.5 py-0 border-amber-200 text-amber-700 hover:bg-amber-50 font-semibold"
                                      disabled={actionLoading != null}
                                      onClick={() =>
                                        handleHospitalResponse(h.hospitalId, "Partially Available")
                                      }
                                    >
                                      Partial
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-6 text-[9px] px-1.5 py-0 border-primary/20 text-primary hover:bg-primary/10 font-semibold"
                                      disabled={actionLoading != null}
                                      onClick={() =>
                                        handleHospitalResponse(h.hospitalId, "Not Available")
                                      }
                                    >
                                      Decline
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Communication history / audit log */}
              {request.communicationHistory && request.communicationHistory.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Communication History
                  </h4>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto border rounded-xl p-3 bg-muted/20">
                    {request.communicationHistory
                      .slice()
                      .reverse()
                      .map((c, i) => (
                        <div key={i} className="flex gap-2 text-[10px]">
                          <span className="text-muted-foreground shrink-0 w-[120px]">
                            {new Date(c.timestamp).toLocaleTimeString()}
                          </span>
                          <span
                            className={`font-semibold shrink-0 ${
                              c.status === "Sent" || c.status === "Recorded"
                                ? "text-green-600"
                                : c.status === "Failed"
                                  ? "text-red-600"
                                  : "text-muted-foreground"
                            }`}
                          >
                            [{c.type}]
                          </span>
                          <span className="text-red-900 leading-snug">{c.details}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Emergency Fallback Donor Contact Panel */}
          {request.status === "Emergency Donor Contact Required" && (
            <Card className="border-primary/20 bg-primary/5/10">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-red-800 dark:text-red-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-600 animate-pulse" />
                    Emergency Donor Contacts Required (Fallback Mode)
                  </h3>
                  <Badge className="bg-primary/10 text-red-600 font-semibold text-[10px]">
                    {emergencyDonors.length} Eligible Donors
                  </Badge>
                </div>

                <p className="text-[11px] text-muted-foreground">
                  Escalation cycle completed without hospital stock confirmation. You are now
                  authorized to view and contact compatible matching donors directly.
                </p>

                <div className="overflow-x-auto border rounded-xl bg-background">
                  <table className="w-full text-xs text-left min-w-[650px]">
                    <thead className="bg-muted/50 font-semibold border-b">
                      <tr>
                        <th className="px-3 py-2.5">Donor Name</th>
                        <th className="px-3 py-2.5">Blood Group</th>
                        <th className="px-3 py-2.5">Preferred Hospital</th>
                        <th className="px-3 py-2.5">City</th>
                        <th className="px-3 py-2.5">Phone Number</th>
                        <th className="px-3 py-2.5">Email Address</th>
                        <th className="px-3 py-2.5">Last Donation</th>
                        <th className="px-3 py-2.5">Availability</th>
                        <th className="px-3 py-2.5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {emergencyDonors.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                            No eligible matching donors found for this blood group in the city.
                          </td>
                        </tr>
                      ) : (
                        emergencyDonors.map((d) => (
                          <tr key={d.id} className="hover:bg-muted/30">
                            <td className="px-3 py-2.5 font-medium">{d.name}</td>
                            <td className="px-3 py-2.5 font-bold text-red-600">{d.bloodGroup}</td>
                            <td className="px-3 py-2.5">{d.preferredHospitalName}</td>
                            <td className="px-3 py-2.5">{d.city}</td>
                            <td className="px-3 py-2.5 font-mono">{d.phone}</td>
                            <td className="px-3 py-2.5 truncate max-w-[120px]" title={d.email}>{d.email}</td>
                            <td className="px-3 py-2.5">{d.lastDonationDate || "Never"}</td>
                            <td className="px-3 py-2.5">
                              <Badge className="bg-green-100 text-green-700 text-[9px]">
                                Eligible & Available
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <div className="flex gap-1.5 justify-center">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 text-[9px] px-2 py-0 border-blue-200 text-blue-700 hover:bg-blue-50"
                                  disabled={actionLoading != null}
                                  onClick={() => handleDonorAction(d.id, d.name, "Call Donor")}
                                >
                                  Call Donor
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 text-[9px] px-2 py-0 border-purple-200 text-purple-700 hover:bg-purple-50"
                                  disabled={actionLoading != null}
                                  onClick={() =>
                                    handleDonorAction(d.id, d.name, "Send Emergency SMS")
                                  }
                                >
                                  Send SMS
                                </Button>
                                <Button
                                  size="sm"
                                  className="h-6 text-[9px] px-2 py-0 bg-primary hover:bg-primary/90 text-white"
                                  disabled={actionLoading != null}
                                  onClick={() =>
                                    handleDonorAction(d.id, d.name, "Contact Eligible Donor")
                                  }
                                >
                                  Contact Donor
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ── Donor Confirmation Modal ───────────────────────────────────────── */}
      {showDonorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <Card className="w-full max-w-md mx-4 shadow-xl border bg-background">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 border-b pb-3">
                <Heart className="h-6 w-6 text-red-600 shrink-0" />
                <div>
                  <h3 className="font-bold text-base text-slate-800 dark:text-slate-200">
                    Confirm Donor & Fulfill Request
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Request ID: {request.id} ({request.bloodGroup})
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Select which registered donor actually donated blood at{" "}
                  <strong>{pendingHospitalName}</strong>, or choose hospital inventory if no
                  specific registered donor donated.
                </p>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Select Donor
                  </label>
                  <select
                    className="w-full p-2 border rounded-md text-xs bg-background"
                    value={selectedDonorId || ""}
                    onChange={(e) => setSelectedDonorId(e.target.value)}
                  >
                    <option value="" disabled>
                      -- Choose Donor --
                    </option>
                    <option value="none">Hospital Inventory (No registered donor)</option>
                    {eligibleDonors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.bloodGroup}) - Preferred: {d.preferredHospitalName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3 mt-4">
                <Button variant="outline" size="sm" onClick={() => setShowDonorModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white"
                  disabled={!selectedDonorId || actionLoading != null}
                  onClick={handleConfirmBloodReceived}
                >
                  Confirm Received
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
