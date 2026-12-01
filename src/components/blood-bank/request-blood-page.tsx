import { useState, useEffect, useCallback } from "react";
import {
  Droplets,
  Send,
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
  Copy,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Layers,
  ArrowRight,
  HeartPulse,
  Activity,
  RefreshCw,
  PlusCircle,
  Check,
  XCircle,
  HelpCircle,
  Info,
  Calendar,
  User,
  ExternalLink,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  getAllBloodRequests,
  getRecommendedHospitalsForRequest,
  sendBloodRequestToMatchingHospitals,
  respondToBloodRequest,
  getIncomingHospitalBloodRequests,
  fulfillRequestFromOwnStock,
  isToday,
  getTodayDateHeader,
  type BloodRequest,
  type RecommendedHospital,
  type HospitalResponse,
  type BloodGroup,
} from "@/lib/blood-bank.functions";

// Helper to determine whether a request actively requires blood
export const isActivelyRequiringBlood = (r: BloodRequest | null | undefined): boolean => {
  if (!r) return false;
  const unitsReq = r.unitsRequired || 0;
  const unitsRec = r.unitsReceived || 0;
  const isFullyFulfilled = unitsRec >= unitsReq || r.status === "Fulfilled";
  const isTerminated =
    r.status === "Cancelled" ||
    r.status === "Expired" ||
    (r.status as string) === "No Longer Required";
  return !isFullyFulfilled && !isTerminated;
};

/**
 * Requesting Facility helper:
 * Returns the names of hospital(s) from Recommended Hospitals that we have actually requested blood from
 * for this specific Request ID (from real dispatch records in req.hospitalResponses).
 *
 * Rules:
 * 1. Shows only hospitals with real dispatch records (Request Blood clicked) where blood is actively requested.
 * 2. Does NOT show the requesting hospital itself, uncontacted hospitals, or hardcoded names.
 * 3. Shows multiple active contacted hospitals separated by comma (e.g. "Apollo Hospitals – Road No 72, Care Hospitals").
 * 4. As soon as a specific hospital fulfills its request, that hospital is immediately removed from Requesting Facility.
 * 5. If a hospital partially fulfills (e.g. 1 of 2 units), it remains in Requesting Facility until completely fulfilled.
 * 6. If all required blood is received or the request is marked Fulfilled, Requesting Facility becomes empty ("—").
 */
export const getContactedFacilitiesDisplay = (req: BloodRequest | null | undefined): string => {
  if (!req) return "—";

  // If the full blood requirement has been received or request is fulfilled, clear the active display
  const isFullyFulfilled =
    req.status === "Fulfilled" ||
    (req.unitsReceived !== undefined && req.unitsReceived >= req.unitsRequired);

  if (isFullyFulfilled) {
    return "—";
  }

  const activeContactedMap = new Map<string, string>();

  if (Array.isArray(req.hospitalResponses)) {
    req.hospitalResponses.forEach((hr) => {
      if (!hr || !hr.name || hr.name.trim() === "") return;

      // Must be actually contacted/dispatched
      if (hr.contactStatus === "Not Contacted") return;

      // Exclude hospitals that have already fulfilled or closed their request
      const respStatus = hr.responseStatus || "";
      const contactStat = hr.contactStatus || "";

      const isHospitalFulfilled =
        respStatus === "Fulfilled" ||
        respStatus === "Closed" ||
        respStatus === "Request Fulfilled – No Further Action Required" ||
        respStatus === "Blood Received" ||
        respStatus === "Received" ||
        contactStat === "Closed" ||
        contactStat === "Received";

      const isHospitalDeclined =
        respStatus === "Rejected" ||
        respStatus === "Blood Not Available" ||
        respStatus === "No Longer Required" ||
        contactStat === "Declined";

      // Keep hospital if it is pending, contacted, accepted, or partially fulfilled
      if (!isHospitalFulfilled && !isHospitalDeclined) {
        const trimmed = hr.name.trim();
        const key = trimmed.toLowerCase();
        if (!activeContactedMap.has(key)) {
          activeContactedMap.set(key, trimmed);
        }
      }
    });
  }

  const activeList = Array.from(activeContactedMap.values());
  if (activeList.length > 0) {
    return activeList.join(", ");
  }

  // If no external hospitals contacted, display the current hospital supplying the blood
  if (req.requestingHospitalName || req.hospitalName) {
    return req.requestingHospitalName || req.hospitalName || "—";
  }

  return "—";
};

type RequestBloodPageProps = {
  hospitalSession: any;
  onCreateRequestClick: () => void;
  onRequestUpdated?: () => void;
};

export function RequestBloodPage({
  hospitalSession,
  onCreateRequestClick,
  onRequestUpdated,
}: RequestBloodPageProps) {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string>("all");
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null);
  const [recommendedHospitals, setRecommendedHospitals] = useState<RecommendedHospital[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingHospitals, setLoadingHospitals] = useState<boolean>(false);
  const [dispatching, setDispatching] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [isRequirementExpanded, setIsRequirementExpanded] = useState<boolean>(true);
  const [isRecommendedExpanded, setIsRecommendedExpanded] = useState<boolean>(false);

  const [dispatchingHospitalId, setDispatchingHospitalId] = useState<string | null>(null);

  // Response dialog state (when responding to incoming requests or coordinating)
  const [respondingToRequest, setRespondingToRequest] = useState<BloodRequest | null>(null);
  const [responseType, setResponseType] = useState<"Accept" | "Partially Fulfill" | "Reject">("Accept");
  const [partialUnitsInput, setPartialUnitsInput] = useState<number>(1);
  const [submittingResponse, setSubmittingResponse] = useState<boolean>(false);

  // Status update modal state for Pending Hospital Requests
  const [statusUpdatingItem, setStatusUpdatingItem] = useState<{
    requestId: string;
    hospitalId: string;
    hospitalName: string;
    patientName: string;
    city: string;
    bloodGroup: string;
    unitsRequired: number;
    unitsReceived: number;
    priority: string;
    createdAt: string;
    requiredBy: string;
    requestStatus: string;
    requestObj: BloodRequest;
  } | null>(null);
  const [statusResponseType, setStatusResponseType] = useState<
    "Accepted" | "Partially Fulfilled" | "Fulfilled" | "Rejected" | "No Longer Required"
  >("Accepted");
  const [statusUnitsInput, setStatusUnitsInput] = useState<number>(1);
  const [submittingStatusUpdate, setSubmittingStatusUpdate] = useState<boolean>(false);
  const [fulfillingRequestId, setFulfillingRequestId] = useState<string | null>(null);

  // Current hospital's own blood stock state
  const [ownStockInfo, setOwnStockInfo] = useState<{
    hospitalId: string;
    hospitalName: string;
    bloodGroup: BloodGroup;
    availableUnits: number;
    totalCompatibleUnits: number;
    unitsRequired: number;
    unitsReceived: number;
    remainingUnits: number;
    canFulfillUnits: number;
    hasEnoughStock: boolean;
    isPartialStock: boolean;
    isZeroStock: boolean;
    allCompatibleGroups: { bloodGroup: BloodGroup; available: number }[];
  } | null>(null);
  const [fulfillingOwnStock, setFulfillingOwnStock] = useState<boolean>(false);

  // Load recommended hospitals for a given request
  const loadRecommendedHospitals = async (
    requestId: string,
    updateSelectedRequest = true,
    allReqsList?: BloodRequest[],
  ) => {
    if (!requestId || requestId === "all") {
      setRecommendedHospitals([]);
      setOwnStockInfo(null);
      return;
    }
    const currentReqs = allReqsList || requests;
    const reqObj = currentReqs.find((r) => r.id === requestId);
    if (reqObj && !isActivelyRequiringBlood(reqObj)) {
      setRecommendedHospitals([]);
      setOwnStockInfo(null);
      return;
    }
    setLoadingHospitals(true);
    try {
      const res = await getRecommendedHospitalsForRequest({
        data: {
          requestId,
          requestingHospitalId: hospitalSession?.id,
        },
      });

      if (res.success) {
        setRecommendedHospitals(res.hospitals || []);
        if (res.ownStock) {
          setOwnStockInfo(res.ownStock as any);
        } else {
          setOwnStockInfo(null);
        }
        if (res.request && updateSelectedRequest) {
          setSelectedRequest(res.request);
        }
      } else {
        setRecommendedHospitals([]);
        setOwnStockInfo(null);
      }
    } catch (err) {
      console.error("Error fetching recommended hospitals:", err);
      setRecommendedHospitals([]);
      setOwnStockInfo(null);
    } finally {
      setLoadingHospitals(false);
    }
  };

  // Load all requests and incoming requests
  const loadData = useCallback(
    async (preserveSelectedId?: string) => {
      setLoading(true);
      try {
        const [allReqsRes, incomingRes] = await Promise.allSettled([
          getAllBloodRequests(),
          hospitalSession?.id
            ? getIncomingHospitalBloodRequests({ data: { hospitalId: hospitalSession.id } })
            : Promise.resolve({ success: true, requests: [] }),
        ]);

        const allReqs: BloodRequest[] =
          allReqsRes.status === "fulfilled" && Array.isArray(allReqsRes.value)
            ? allReqsRes.value
            : [];

        const incoming: BloodRequest[] =
          incomingRes.status === "fulfilled" && incomingRes.value?.success
            ? incomingRes.value.requests
            : [];

        setRequests(allReqs);
        setIncomingRequests(incoming);

        // Determine which request to select:
        const targetId = preserveSelectedId !== undefined ? preserveSelectedId : selectedRequestId;

        if (targetId && targetId !== "all") {
          const candidate = allReqs.find((r) => r.id === targetId);
          if (candidate) {
            setSelectedRequestId(candidate.id);
            setSelectedRequest(candidate);
            if (isActivelyRequiringBlood(candidate)) {
              await loadRecommendedHospitals(candidate.id, true, allReqs);
            } else {
              setRecommendedHospitals([]);
            }
          } else {
            setSelectedRequestId("all");
            setSelectedRequest(null);
            const primaryReq = allReqs.find(isActivelyRequiringBlood) || null;
            if (primaryReq) {
              await loadRecommendedHospitals(primaryReq.id, false, allReqs);
            } else {
              setRecommendedHospitals([]);
            }
          }
        } else {
          setSelectedRequestId("all");
          setSelectedRequest(null);
          const primaryReq = allReqs.find(isActivelyRequiringBlood) || null;
          if (primaryReq) {
            await loadRecommendedHospitals(primaryReq.id, false, allReqs);
          } else {
            setRecommendedHospitals([]);
          }
        }
      } catch (err) {
        console.error("Error loading blood requests:", err);
        toast.error("Failed to load blood requests.");
      } finally {
        setLoading(false);
      }
    },
    [hospitalSession, selectedRequestId],
  );

  useEffect(() => {
    loadData();
  }, [hospitalSession]);

  const handleSelectRequest = async (reqId: string) => {
    setSelectedRequestId(reqId);
    setIsRecommendedExpanded(false);
    if (reqId === "all") {
      setSelectedRequest(null);
      const primaryReq = requests.find(isActivelyRequiringBlood) || null;
      if (primaryReq) {
        await loadRecommendedHospitals(primaryReq.id, false, requests);
      } else {
        setRecommendedHospitals([]);
      }
    } else {
      const found = requests.find((r) => r.id === reqId);
      if (found) {
        setSelectedRequest(found);
        if (isActivelyRequiringBlood(found)) {
          await loadRecommendedHospitals(reqId, true, requests);
        } else {
          setRecommendedHospitals([]);
        }
      }
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(true);
    toast.success("Request ID copied to clipboard!");
    setTimeout(() => setCopiedId(false), 2500);
  };

  // Active unfulfilled requests that still require blood
  const activeUnfulfilledRequests = requests.filter(isActivelyRequiringBlood);

  // Unfulfilled active request for Recommended Hospitals and active matching
  const activeUnfulfilledRequest =
    selectedRequest && isActivelyRequiringBlood(selectedRequest)
      ? selectedRequest
      : selectedRequestId !== "all"
        ? activeUnfulfilledRequests.find((r) => r.id === selectedRequestId) || null
        : activeUnfulfilledRequests[0] || null;

  const activeRequest =
    activeUnfulfilledRequest ||
    (selectedRequest && isActivelyRequiringBlood(selectedRequest) ? selectedRequest : null) ||
    activeUnfulfilledRequests[0] ||
    null;

  // Fulfill request from current hospital's own inventory
  const handleFulfillFromOwnStock = async (req: BloodRequest, unitsToFulfill?: number) => {
    setFulfillingOwnStock(true);
    try {
      const res = await fulfillRequestFromOwnStock({
        data: {
          requestId: req.id,
          unitsToFulfill,
          hospitalId: hospitalSession?.id,
        },
      });

      if (res.success && res.request) {
        if (res.status === "Fulfilled") {
          toast.success(
            `Request #${req.id} fully fulfilled from ${hospitalSession?.name || "your hospital"} inventory (${res.unitsFulfilled} units issued).`,
            { duration: 5000 },
          );
        } else {
          toast.success(
            `Request #${req.id} partially fulfilled: ${res.unitsFulfilled} units supplied from internal stock. ${res.remainingUnits} units remaining needed.`,
            { duration: 5000 },
          );
        }
        await loadData(selectedRequestId === "all" ? undefined : req.id);
        if (onRequestUpdated) onRequestUpdated();
      } else {
        toast.error(res.error || "Failed to fulfill blood request from inventory.");
      }
    } catch (err) {
      console.error("Error fulfilling from own stock:", err);
      toast.error("Failed to fulfill from inventory.");
    } finally {
      setFulfillingOwnStock(false);
    }
  };

  // Direct fulfill blood request action for Blood Fulfillment Status
  const handleDirectFulfillRequest = async (
    req: BloodRequest,
    targetHospitalId?: string,
    unitsToFulfill?: number,
  ) => {
    setFulfillingRequestId(req.id);
    try {
      const hospId =
        targetHospitalId ||
        hospitalSession?.id ||
        req.donorHospitalId ||
        "hosp_main";
      const remainingUnits =
        unitsToFulfill && unitsToFulfill > 0
          ? unitsToFulfill
          : Math.max(1, req.unitsRequired - (req.unitsReceived || 0));

      const res = await respondToBloodRequest({
        data: {
          requestId: req.id,
          hospitalId: hospId,
          response: "Fulfilled",
          unitsOffered: remainingUnits,
        },
      });

      if (res.success) {
        toast.success(
          `Request #${req.id} for ${req.patientName || req.patientRef || "Patient"} fulfillment updated!`,
          { duration: 4500 },
        );
        await loadData(selectedRequestId);
        if (onRequestUpdated) onRequestUpdated();
      } else {
        toast.error(res.error || "Failed to fulfill blood request.");
      }
    } catch (err) {
      console.error("Direct fulfillment error:", err);
      toast.error("Failed to fulfill request.");
    } finally {
      setFulfillingRequestId(null);
    }
  };

  // Dispatch blood request to a single hospital
  const handleRequestSingleHospital = async (hospitalId: string, hospitalName: string) => {
    const targetReq = selectedRequest || activeRequest;
    if (!targetReq) return;
    setDispatchingHospitalId(hospitalId);
    try {
      const res = await sendBloodRequestToMatchingHospitals({
        data: {
          requestId: targetReq.id,
          hospitalIds: [hospitalId],
        },
      });

      if (res.success && res.request) {
        toast.success(`Blood request sent to ${hospitalName}!`);
        if (selectedRequestId !== "all") {
          setSelectedRequest(res.request);
        }
        await loadData(selectedRequestId);
        if (onRequestUpdated) onRequestUpdated();
      } else {
        toast.error(res.error || `Failed to dispatch request to ${hospitalName}.`);
      }
    } catch (err) {
      console.error("Single dispatch error:", err);
      toast.error(`Failed to send blood request to ${hospitalName}.`);
    } finally {
      setDispatchingHospitalId(null);
    }
  };

  // Dispatch blood request to matching hospitals
  const handleSendBloodRequest = async () => {
    const targetReq = selectedRequest || activeRequest;
    if (!targetReq || recommendedHospitals.length === 0) return;

    const uncontactedHospitals = recommendedHospitals.filter((h) => h.contactStatus === "Not Contacted");
    const targetHospitalIds =
      uncontactedHospitals.length > 0
        ? uncontactedHospitals.map((h) => h.hospitalId)
        : recommendedHospitals.map((h) => h.hospitalId);

    if (targetHospitalIds.length === 0) return;

    setDispatching(true);
    try {
      const res = await sendBloodRequestToMatchingHospitals({
        data: {
          requestId: targetReq.id,
          hospitalIds: targetHospitalIds,
        },
      });

      if (res.success && res.request) {
        toast.success(
          `Blood request successfully sent to ${res.contactedCount || targetHospitalIds.length} matching hospital${(res.contactedCount || targetHospitalIds.length) > 1 ? "s" : ""}!`,
          { duration: 4500 },
        );
        if (selectedRequestId !== "all") {
          setSelectedRequest(res.request);
        }
        await loadData(selectedRequestId);
        if (onRequestUpdated) onRequestUpdated();
      } else {
        toast.error(res.error || "Failed to dispatch blood requests.");
      }
    } catch (err) {
      console.error("Dispatch error:", err);
      toast.error("Failed to send blood requests.");
    } finally {
      setDispatching(false);
    }
  };

  // Handle hospital response submission (Accept / Partially Fulfill / Reject)
  const handleSubmitHospitalResponse = async () => {
    if (!respondingToRequest || !hospitalSession?.id) return;
    setSubmittingResponse(true);
    try {
      let respParam: "Accepted" | "Partially Available" | "Not Available" = "Accepted";
      if (responseType === "Partially Fulfill") respParam = "Partially Available";
      if (responseType === "Reject") respParam = "Not Available";

      const remainingUnits = Math.max(
        1,
        respondingToRequest.unitsRequired - (respondingToRequest.unitsReceived || 0),
      );
      const unitsOffered =
        responseType === "Partially Fulfill"
          ? Math.min(partialUnitsInput, remainingUnits)
          : remainingUnits;

      const res = await respondToBloodRequest({
        data: {
          requestId: respondingToRequest.id,
          hospitalId: hospitalSession.id,
          response: respParam,
          unitsOffered,
        },
      });

      if (res.success) {
        toast.success(
          responseType === "Reject"
            ? `Responded: Declined Request #${respondingToRequest.id}`
            : `Blood Request Accepted (${unitsOffered} unit${unitsOffered > 1 ? "s" : ""} supplied). Stock deducted & requesting hospital notified!`,
          { duration: 5000 },
        );
        setRespondingToRequest(null);
        await loadData(selectedRequestId);
        if (onRequestUpdated) onRequestUpdated();
      } else {
        toast.error(res.error || "Failed to respond to blood request.");
      }
    } catch (err) {
      console.error("Response error:", err);
      toast.error("Failed to submit response.");
    } finally {
      setSubmittingResponse(false);
    }
  };

  const openStatusUpdateModal = (item: {
    requestId: string;
    hospitalId: string;
    hospitalName: string;
    patientName: string;
    city: string;
    bloodGroup: string;
    unitsRequired: number;
    unitsReceived: number;
    priority: string;
    createdAt: string;
    requiredBy: string;
    requestStatus: string;
    requestObj: BloodRequest;
  }) => {
    setStatusUpdatingItem(item);
    setStatusResponseType("Accepted");
    const remaining = Math.max(1, item.unitsRequired - item.unitsReceived);
    setStatusUnitsInput(remaining);
  };

  const handleSaveStatusUpdate = async () => {
    if (!statusUpdatingItem) return;
    setSubmittingStatusUpdate(true);
    try {
      const { requestId, hospitalId, unitsRequired, unitsReceived } = statusUpdatingItem;
      const remainingUnits = Math.max(1, unitsRequired - unitsReceived);

      let apiResponse:
        | "Accepted"
        | "Partially Available"
        | "Not Available"
        | "Fulfill"
        | "Fulfilled"
        | "Reject"
        | "No Longer Required" = "Accepted";
      let unitsOffered = remainingUnits;

      if (statusResponseType === "Accepted") {
        apiResponse = "Accepted";
        unitsOffered = remainingUnits;
      } else if (statusResponseType === "Partially Fulfilled") {
        apiResponse = "Partially Available";
        unitsOffered = Math.min(statusUnitsInput, remainingUnits);
      } else if (statusResponseType === "Fulfilled") {
        apiResponse = "Fulfilled";
        unitsOffered = remainingUnits;
      } else if (statusResponseType === "Rejected") {
        apiResponse = "Reject";
        unitsOffered = 0;
      } else if (statusResponseType === "No Longer Required") {
        apiResponse = "No Longer Required";
        unitsOffered = 0;
      }

      const res = await respondToBloodRequest({
        data: {
          requestId,
          hospitalId: hospitalId || hospitalSession?.id || "hosp_main",
          response: apiResponse,
          unitsOffered,
        },
      });

      if (res.success) {
        toast.success(`Request #${requestId} status updated to ${statusResponseType}!`);
        setStatusUpdatingItem(null);
        await loadData(selectedRequestId);
        if (onRequestUpdated) onRequestUpdated();
      } else {
        toast.error(res.error || "Failed to update request status.");
      }
    } catch (err) {
      console.error("Status update error:", err);
      toast.error("Failed to update status.");
    } finally {
      setSubmittingStatusUpdate(false);
    }
  };

  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case "Critical":
        return "bg-red-50 text-red-700 border-red-200 font-extrabold";
      case "Emergency":
        return "bg-orange-50 text-orange-700 border-orange-200 font-extrabold";
      case "Urgent":
        return "bg-amber-50 text-amber-700 border-amber-200 font-extrabold";
      case "Routine":
      case "Normal":
      default:
        return "bg-blue-50 text-blue-700 border-blue-200 font-semibold";
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "Fulfilled":
        return "bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold";
      case "Blood Found":
      case "Partially Fulfilled":
        return "bg-teal-50 text-teal-700 border-teal-200 font-bold";
      case "Hospital Contacted":
        return "bg-blue-50 text-blue-700 border-blue-200 font-bold";
      case "Searching":
      case "Pending":
        return "bg-amber-50 text-amber-700 border-amber-200 font-bold";
      case "Cancelled":
      case "Expired":
        return "bg-slate-100 text-slate-600 border-slate-200 font-medium";
      default:
        return "bg-blue-50 text-blue-700 border-blue-200 font-semibold";
    }
  };

  if (loading && requests.length === 0) {
    return (
      <div className="flex h-96 items-center justify-center flex-col gap-4">
        <RefreshCw className="h-9 w-9 animate-spin text-[#0F75BC]" />
        <p className="text-base text-slate-500 font-semibold">Loading Blood Requirements...</p>
      </div>
    );
  }

  const displayedRequests =
    selectedRequestId !== "all" && selectedRequest && !isActivelyRequiringBlood(selectedRequest)
      ? [selectedRequest]
      : activeUnfulfilledRequests.length > 0
        ? activeUnfulfilledRequests
        : selectedRequest
          ? [selectedRequest]
          : [];

  return (
    <div className="space-y-[44px] animate-in fade-in duration-400 pb-16">
      {/* ── Top Header ─────────────────────────────────── */}
      <div className="pb-2 border-b border-slate-200/80 dark:border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900/50 flex items-center justify-center text-[#0F75BC] shadow-xs">
            <Droplets className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-foreground tracking-tight">
              Request Blood
            </h1>
            <p className="text-slate-500 dark:text-muted-foreground text-sm md:text-base font-medium mt-0.5">
              Dispatch patient blood requirements to network hospitals with live available compatible blood.
            </p>
          </div>
        </div>

        {/* Request selector dropdown */}
        {requests.length > 0 && (
          <div className="flex items-center gap-2 self-start md:self-center">
            <span className="text-xs font-bold text-slate-500 dark:text-muted-foreground uppercase tracking-wider whitespace-nowrap">
              Select Request:
            </span>
            <select
              value={selectedRequestId}
              onChange={(e) => handleSelectRequest(e.target.value)}
              className="h-10 px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-border bg-white dark:bg-card text-slate-800 dark:text-foreground shadow-xs focus:ring-2 focus:ring-[#0F75BC] focus:outline-none cursor-pointer max-w-[340px] truncate"
            >
              <option value="all">All Requests</option>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.patientName || r.patientRef || "Patient"}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ── Empty State if no requests exist ──────────────────────────────── */}
      {requests.length === 0 && (
        <Card className="shadow-lg shadow-slate-200/50 dark:shadow-none border border-dashed border-slate-300 dark:border-border rounded-[2.25rem] bg-white dark:bg-card p-12 text-center">
          <CardContent className="space-y-4 max-w-md mx-auto p-0">
            <div className="w-16 h-16 rounded-3xl bg-blue-50 dark:bg-blue-950 text-[#0F75BC] flex items-center justify-center mx-auto shadow-inner">
              <Droplets className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-foreground">
              No Blood Requests Found
            </h3>
            <p className="text-slate-500 dark:text-muted-foreground text-sm font-medium">
              There are currently no active patient blood requirements in the system. Create a requirement using the existing workflow to find matching hospitals with available blood.
            </p>
            <div className="pt-2">
              <Button
                onClick={onCreateRequestClick}
                className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold rounded-xl px-6 py-2.5 shadow-md gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Blood Request</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Main Content when Requests Exist ─────────────────────────── */}
      {requests.length > 0 && (
        <div className="space-y-[44px]">
          {/* ── 1. SECTION A: BLOOD REQUIREMENT (SINGLE OUTER CONTAINER) ───── */}
          <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2.25rem] bg-white dark:bg-card overflow-hidden">
            {/* Emergency Alert Banner if any displayed request is Critical / Emergency */}
            {displayedRequests.some(
              (r) => r.priority === "Emergency" || r.priority === "Critical",
            ) && (
              <div className="bg-red-600 text-white px-6 py-3 flex items-center justify-between gap-3 text-sm font-black shadow-inner">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="w-5 h-5 animate-pulse text-white shrink-0" />
                  <span>EMERGENCY BLOOD REQUIREMENT — High Priority Immediate Network Dispatch</span>
                </div>
                <Badge className="bg-white text-red-700 border-none font-black text-xs uppercase px-2.5 py-0.5">
                  Emergency Level
                </Badge>
              </div>
            )}

            {/* Header: Exactly titled "Blood Requirement", no patient name beside it, no Status badge */}
            <div className="p-6 md:p-8 bg-gradient-to-r from-slate-50 via-white to-blue-50/40 dark:from-slate-900 dark:via-card dark:to-blue-950/20 border-b border-slate-100 dark:border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-500/20 flex items-center justify-center font-black">
                  <HeartPulse className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                      Blood Requirement
                    </h2>
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-bold px-2.5 py-0.5 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Hospital Verified
                    </Badge>
                  </div>
                  <p className="text-slate-500 dark:text-muted-foreground text-sm font-medium mt-0.5">
                    {selectedRequest && isActivelyRequiringBlood(selectedRequest)
                      ? `Real-time clinical requirement recorded for Request ID #${selectedRequest.id}.`
                      : displayedRequests.length > 0
                        ? `Real-time clinical requirements recorded for ${displayedRequests.length} active patient request${displayedRequests.length > 1 ? "s" : ""}.`
                        : "All registered blood requests have been fulfilled."}
                  </p>
                </div>
              </div>

              {/* Right side of header: Priority area above, ^ / v expand-collapse control below */}
              <div className="flex flex-col sm:items-end gap-2 self-start sm:self-center">
                {selectedRequest && isActivelyRequiringBlood(selectedRequest) ? (
                  <Badge className={`text-xs px-3 py-1 rounded-lg border ${getPriorityBadgeClass(selectedRequest.priority)}`}>
                    {selectedRequest.priority} Priority
                  </Badge>
                ) : (
                  <Badge className="bg-blue-50 text-[#0F75BC] dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-900 text-xs px-3 py-1 rounded-lg font-extrabold">
                    {displayedRequests.length} Active Requirement{displayedRequests.length !== 1 ? "s" : ""}
                  </Badge>
                )}

                {/* ^ / v Expand-Collapse Control placed below priority badge on the right side */}
                {displayedRequests.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setIsRequirementExpanded(!isRequirementExpanded)}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground transition-colors px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title={isRequirementExpanded ? "Collapse to first patient" : "Expand to view all patients"}
                  >
                    <span>{isRequirementExpanded ? "Collapse" : "Expand"}</span>
                    {isRequirementExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Patient Records: Render active patient requirement or fulfilled notice */}
            {displayedRequests.length === 0 ? (
              <CardContent className="p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-foreground">
                  {selectedRequest
                    ? `Blood Requirement Fulfilled for Request #${selectedRequest.id}`
                    : "All Patient Blood Requirements Fulfilled"}
                </h3>
                <p className="text-slate-500 dark:text-muted-foreground text-sm max-w-md mx-auto">
                  {selectedRequest
                    ? `The blood requirement for ${selectedRequest.patientName || "this patient"} has been completely supplied (${selectedRequest.unitsReceived || selectedRequest.unitsRequired} / ${selectedRequest.unitsRequired} Units). Completed details are preserved in Dispatched Hospitals & Responses below.`
                    : "There are currently no active pending or partially fulfilled blood requirements. Fulfilled responses and communication logs remain available in the dispatch tracking sections below."}
                </p>
              </CardContent>
            ) : (
              <CardContent className="p-6 md:p-8 space-y-6 animate-in fade-in-50 duration-200">
              {(isRequirementExpanded ? displayedRequests : displayedRequests.slice(0, 1)).map((req, index) => {
                  const unitsReceived = req.unitsReceived || 0;
                  const unitsRemaining = Math.max(0, req.unitsRequired - unitsReceived);
                  const isPartiallyFulfilled = req.status === "Partially Fulfilled" || (unitsReceived > 0 && unitsRemaining > 0);
                  const isSelected =
                    activeUnfulfilledRequest?.id === req.id ||
                    (!selectedRequest && selectedRequestId === "all" && index === 0) ||
                    selectedRequestId === req.id;
                  const reqOwnStock =
                    ownStockInfo && isSelected
                      ? ownStockInfo
                      : null;

                  return (
                    <div key={req.id} className="space-y-4">
                      {/* Subtle divider before subsequent patient records */}
                      {index > 0 && (
                        <div className="border-t border-slate-200/90 dark:border-border my-6 pt-2" />
                      )}

                      {/* Patient Subheading */}
                      <div className="flex items-center justify-between gap-3 pb-1 flex-wrap">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <div className="w-2.5 h-2.5 rounded-full bg-[#0F75BC]" />
                          <h3 className="text-base md:text-lg font-black text-slate-900 dark:text-foreground tracking-tight">
                            {displayedRequests.length > 1
                              ? `Patient ${index + 1} — ${req.patientName || "Patient"}`
                              : `Patient — ${req.patientName || "Patient"}`}
                          </h3>

                          {/* [View Hospitals] Action Button directly beside patient name */}
                          <Button
                            size="sm"
                            type="button"
                            onClick={() => handleSelectRequest(req.id)}
                            className={`h-7 px-3 text-xs font-extrabold rounded-lg transition-all cursor-pointer shadow-xs gap-1.5 ${
                              isSelected
                                ? "bg-[#0F75BC] hover:bg-[#0A5A91] text-white shadow-blue-500/20 ring-2 ring-[#0F75BC]/30"
                                : "border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/40 text-[#0F75BC] dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60"
                            }`}
                            title={`View recommended hospitals for ${req.patientName || "Patient"}`}
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>View Hospitals</span>
                          </Button>
                        </div>

                        <div className="flex items-center gap-2">
                          {isPartiallyFulfilled ? (
                            <Badge className="bg-teal-50 text-teal-700 border-teal-200 text-xs px-2.5 py-0.5 rounded-md font-bold">
                              Partially Fulfilled ({unitsReceived}/{req.unitsRequired} Units)
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-xs px-2.5 py-0.5 rounded-md font-bold">
                              Pending Blood Dispatch
                            </Badge>
                          )}
                          {displayedRequests.length > 1 && (
                            <Badge className={`text-xs px-2.5 py-0.5 rounded-md border ${getPriorityBadgeClass(req.priority)}`}>
                              {req.priority} Priority
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* 2-Row x 5-Field Container */}
                      <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-border/80 space-y-4">
                        {/* First Row: 5 Fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                          {/* 1. Patient Name */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Patient Name
                            </span>
                            <p className="font-extrabold text-sm md:text-base text-slate-900 dark:text-foreground truncate" title={req.patientName || "—"}>
                              {req.patientName || "—"}
                            </p>
                          </div>

                          {/* 2. Patient Age / Gender */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Patient Age / Gender
                            </span>
                            <p className="font-bold text-sm text-slate-800 dark:text-foreground">
                              {req.patientAge ? `${req.patientAge} Years` : "—"} / {req.patientGender || "—"}
                            </p>
                          </div>

                          {/* 3. Blood Group Required */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Blood Group Required
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xl font-black text-red-600 dark:text-red-500">
                                {req.bloodGroup}
                              </span>
                              <Badge className="bg-red-50 text-red-600 border border-red-200 text-[10px] font-black uppercase px-2 py-0.5 rounded-md">
                                Required
                              </Badge>
                            </div>
                          </div>

                          {/* 4. Units Required */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Units Required
                            </span>
                            <div className="space-y-0.5">
                              <p className="font-black text-base text-slate-900 dark:text-foreground">
                                {req.unitsRequired} Unit{req.unitsRequired > 1 ? "s" : ""}
                              </p>
                              {unitsReceived > 0 && (
                                <p className="text-[11px] font-bold text-teal-600 dark:text-teal-400">
                                  {unitsReceived} Rec'd • {unitsRemaining} Rem.
                                </p>
                              )}
                            </div>
                          </div>

                          {/* 5. Required By Date */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Required By Date
                            </span>
                            <p className="font-semibold text-sm text-slate-800 dark:text-foreground">
                              {req.requiredBy
                                ? new Date(req.requiredBy).toLocaleString("en-IN", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "Immediate"}
                            </p>
                          </div>
                        </div>

                        {/* Second Row: 5 Fields */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 pt-4 border-t border-slate-200/60 dark:border-border/60 items-start">
                          {/* 1. Priority */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Priority
                            </span>
                            <div>
                              <Badge className={`text-xs px-2.5 py-0.5 rounded-md border ${getPriorityBadgeClass(req.priority)}`}>
                                {req.priority}
                              </Badge>
                            </div>
                          </div>

                          {/* 2. Request ID */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Request ID
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-sm font-bold text-slate-900 dark:text-foreground truncate max-w-[130px]" title={req.id}>
                                {req.id}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyId(req.id)}
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 transition-colors cursor-pointer"
                                title="Copy Request ID"
                              >
                                {copiedId ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          {/* 3. Request Date & Time */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Request Date &amp; Time
                            </span>
                            <p className="font-semibold text-sm text-slate-800 dark:text-foreground">
                              {new Date(req.createdAt).toLocaleString("en-IN", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>

                          {/* 4. Requesting Facility */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Requesting Facility
                            </span>
                            <p
                              className="font-bold text-sm text-slate-800 dark:text-foreground leading-snug break-words whitespace-normal"
                              title={getContactedFacilitiesDisplay(req)}
                            >
                              {getContactedFacilitiesDisplay(req)}
                            </p>
                          </div>

                          {/* 5. Reason for Blood Requirement */}
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-400 dark:text-muted-foreground uppercase tracking-wider block">
                              Reason for Blood Requirement
                            </span>
                            <p className="text-xs md:text-sm font-medium text-slate-700 dark:text-slate-300 leading-snug break-words whitespace-normal">
                              {req.reason || "Clinical requirement registered through MediFind Hospital Portal."}
                            </p>
                          </div>
                        </div>

                        {/* Current Hospital Blood Stock Check & Fulfillment Action */}
                        {reqOwnStock && (
                          <div className="pt-4 border-t border-slate-200/60 dark:border-border/60">
                            <div
                              className={`p-4 rounded-xl border ${
                                reqOwnStock.availableUnits > 0
                                  ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/60"
                                  : unitsReceived > 0
                                    ? "bg-teal-50/70 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900/60"
                                    : "bg-slate-100/80 dark:bg-slate-800/50 border-slate-200 dark:border-border"
                              }`}
                            >
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                      Hospital Blood Stock Check:
                                    </span>
                                    <span className="font-extrabold text-sm text-slate-900 dark:text-foreground">
                                      {hospitalSession?.name || reqOwnStock.hospitalName}
                                    </span>
                                    {reqOwnStock.availableUnits > 0 ? (
                                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-xs font-bold">
                                        ✓ Available in Stock: {reqOwnStock.availableUnits} Unit{reqOwnStock.availableUnits > 1 ? "s" : ""} ({reqOwnStock.bloodGroup})
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-slate-200 text-slate-700 border-slate-300 text-xs font-bold">
                                        0 Units in Inventory ({req.bloodGroup})
                                      </Badge>
                                    )}
                                  </div>

                                  <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                                    {reqOwnStock.availableUnits >= unitsRemaining && unitsRemaining > 0 ? (
                                      <span>
                                        Your hospital has enough compatible blood ({reqOwnStock.availableUnits} units available) to fulfill this entire request ({unitsRemaining} units needed).
                                      </span>
                                    ) : reqOwnStock.availableUnits > 0 && unitsRemaining > 0 ? (
                                      <span>
                                        Partial stock available ({reqOwnStock.availableUnits} units in stock). You can fulfill {reqOwnStock.availableUnits} units now from your inventory; the remaining {unitsRemaining - reqOwnStock.availableUnits} units will stay open for partner hospital dispatch.
                                      </span>
                                    ) : unitsReceived > 0 ? (
                                      <span>
                                        ✓ {unitsReceived} Unit{unitsReceived > 1 ? "s" : ""} already supplied from hospital inventory. Remaining deficit ({unitsRemaining} Units) is active for network partner dispatch.
                                      </span>
                                    ) : (
                                      <span>
                                        No compatible stock available in your local inventory. Requirement will be dispatched to external network hospitals.
                                      </span>
                                    )}
                                  </p>
                                </div>

                                {/* Action button if own stock > 0 and remaining units needed > 0 */}
                                {reqOwnStock.availableUnits > 0 && unitsRemaining > 0 && (
                                  <div className="shrink-0">
                                    <Button
                                      size="sm"
                                      disabled={fulfillingOwnStock}
                                      onClick={() => handleFulfillFromOwnStock(req, Math.min(reqOwnStock.availableUnits, unitsRemaining))}
                                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-9 px-4 rounded-xl shadow-sm gap-1.5 cursor-pointer"
                                    >
                                      {fulfillingOwnStock ? (
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      )}
                                      <span>
                                        {reqOwnStock.availableUnits >= unitsRemaining
                                          ? `Fulfill Request from Hospital Stock (${unitsRemaining} Units)`
                                          : `Fulfill ${reqOwnStock.availableUnits} Units from Hospital Stock`}
                                      </span>
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            )}
          </Card>

          {/* ── 2. SECTION B: RECOMMENDED HOSPITALS (HOSPITALS WITH SENT BLOOD REQUESTS) ── */}
          {activeUnfulfilledRequest && (() => {
            // Filter to ONLY hospitals to which we have ACTUALLY SENT a blood request
            const actuallyRequestedHospitals = (() => {
              const map = new Map<string, any>();

              // 1. From activeUnfulfilledRequest.hospitalResponses
              if (Array.isArray(activeUnfulfilledRequest.hospitalResponses)) {
                activeUnfulfilledRequest.hospitalResponses.forEach((hr) => {
                  if (!hr || !hr.hospitalId) return;
                  const isDeclined =
                    hr.contactStatus === "Declined" ||
                    (hr.responseStatus as string) === "Declined" ||
                    hr.responseStatus === "Rejected" ||
                    hr.responseStatus === "Blood Not Available";
                  if (isDeclined) return;

                  const isNoLongerRequired =
                    hr.responseStatus === "No Longer Required" ||
                    hr.responseStatus === "Request Fulfilled – No Further Action Required" ||
                    (hr.responseStatus as string) === "Cancelled – Requirement Fulfilled Elsewhere" ||
                    (hr.contactStatus as string) === "No Longer Required";
                  if (isNoLongerRequired) return;

                  // Do not exclude fulfilled hospitals per multiple hospital fulfillment rules

                  if (hr.contactStatus !== "Not Contacted") {
                    const rec = recommendedHospitals.find((rh) => rh.hospitalId === hr.hospitalId);
                    map.set(hr.hospitalId, {
                      hospitalId: hr.hospitalId,
                      hospitalName: (hr as any).hospitalName || hr.name || rec?.hospitalName || "Network Hospital",
                      city: rec?.city || hr.city || "Hyderabad",
                      state: rec?.state || "Telangana",
                      address: rec?.address || hr.address || "",
                      phone: rec?.phone || "",
                      email: rec?.email || "",
                      bloodGroupAvailable: rec?.bloodGroupAvailable || activeUnfulfilledRequest.bloodGroup,
                      availableUnits: rec?.availableUnits || 0,
                      allCompatibleGroups: rec?.allCompatibleGroups,
                      distanceKm: rec?.distanceKm || hr.distance || 0,
                      matchStatus: rec?.matchStatus || "Compatible Match",
                      contactStatus: hr.contactStatus,
                      responseStatus: hr.responseStatus,
                      unitsOffered: hr.unitsOffered || 1,
                      unitsFulfilled: hr.unitsFulfilled || 0,
                    });
                  }
                });
              }

              // 2. Also check recommendedHospitals that have contactStatus !== "Not Contacted"
              recommendedHospitals.forEach((rh) => {
                if (
                  rh.contactStatus !== "Not Contacted" &&
                  rh.contactStatus !== "Declined" &&
                  (rh.responseStatus as string) !== "Declined" &&
                  rh.responseStatus !== "Rejected" &&
                  rh.responseStatus !== "Blood Not Available" &&
                  rh.responseStatus !== "No Longer Required" &&
                  (rh.contactStatus as string) !== "No Longer Required"
                ) {
                  if (!map.has(rh.hospitalId)) {
                    map.set(rh.hospitalId, {
                      hospitalId: rh.hospitalId,
                      hospitalName: rh.hospitalName,
                      city: rh.city,
                      state: rh.state,
                      address: rh.address,
                      phone: rh.phone,
                      email: rh.email,
                      bloodGroupAvailable: rh.bloodGroupAvailable,
                      availableUnits: rh.availableUnits,
                      allCompatibleGroups: rh.allCompatibleGroups,
                      distanceKm: rh.distanceKm,
                      matchStatus: rh.matchStatus,
                      contactStatus: rh.contactStatus,
                      responseStatus: rh.responseStatus,
                      unitsOffered: rh.unitsOffered || 1,
                      unitsFulfilled: rh.unitsFulfilled || 0,
                    });
                  }
                }
              });

              return Array.from(map.values());
            })();

            return (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight flex items-center gap-3">
                      <Building2 className="w-7 h-7 text-[#0F75BC]" />
                      Recommended Hospitals
                    </h2>
                    <p className="text-slate-500 dark:text-muted-foreground text-sm md:text-base font-medium mt-1">
                      {actuallyRequestedHospitals.length > 0
                        ? `Partner hospitals with active blood requests dispatched for this patient (${activeUnfulfilledRequest.bloodGroup}).`
                        : `No partner hospitals have been requested for this patient yet (${activeUnfulfilledRequest.bloodGroup}).`}
                    </p>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2 self-start sm:self-center shrink-0">
                    <Badge className="bg-blue-50 dark:bg-blue-950/60 text-[#0F75BC] dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-extrabold text-xs px-3 py-1 rounded-full">
                      {actuallyRequestedHospitals.length} Requested Facilit{actuallyRequestedHospitals.length === 1 ? "y" : "ies"}
                    </Badge>

                    {/* ^ / v Expand-Collapse Control placed on the far right of header */}
                    {actuallyRequestedHospitals.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setIsRecommendedExpanded(!isRecommendedExpanded)}
                        className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground transition-colors px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title={isRecommendedExpanded ? "Collapse view" : "Expand to view all"}
                      >
                        <span>{isRecommendedExpanded ? "Collapse" : "Expand"}</span>
                        {isRecommendedExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Patient Identification Line */}
                <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 w-fit">
                  <div className="w-5 h-5 rounded-md bg-[#0F75BC]/10 dark:bg-blue-500/20 text-[#0F75BC] dark:text-blue-400 flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs md:text-sm">
                    <span className="font-bold text-slate-600 dark:text-slate-400">
                      Blood Required For:
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-foreground">
                      {activeUnfulfilledRequest.patientName || activeUnfulfilledRequest.patientRef || "Patient"}
                    </span>
                  </div>
                </div>

                {/* Multi-hospital requested overview banner if requests sent to multiple hospitals */}
                {actuallyRequestedHospitals.length > 1 && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 text-xs space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 pb-3 border-b border-blue-200/60 dark:border-blue-900/40">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                          Patient
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-foreground text-sm">
                          {activeUnfulfilledRequest.patientName || activeUnfulfilledRequest.patientRef || "Patient"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                          Blood Group
                        </span>
                        <span className="font-black text-red-600 dark:text-red-500 text-sm">
                          {activeUnfulfilledRequest.bloodGroup}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                          Units Required
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-foreground text-sm">
                          {activeUnfulfilledRequest.unitsRequired} Unit{activeUnfulfilledRequest.unitsRequired > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="font-extrabold uppercase tracking-wider text-[11px] text-[#0F75BC] dark:text-blue-400 block mb-2">
                        Hospitals Requested:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {actuallyRequestedHospitals.map((h) => (
                          <Badge
                            key={h.hospitalId}
                            variant="outline"
                            className="bg-white dark:bg-card border-blue-200 dark:border-blue-800 text-slate-800 dark:text-slate-200 font-bold text-xs py-1.5 px-3 shadow-xs flex items-center gap-1.5"
                          >
                            <Building2 className="w-3.5 h-3.5 text-[#0F75BC]" />
                            <span>{h.hospitalName} — <strong>{h.unitsOffered || 1} Unit{(h.unitsOffered || 1) > 1 ? "s" : ""}</strong></span>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-6 animate-in fade-in-50 duration-200">
                  {loadingHospitals ? (
                    <div className="flex h-48 items-center justify-center flex-col gap-3 bg-white dark:bg-card rounded-[2rem] border border-slate-100 dark:border-border">
                      <RefreshCw className="h-7 w-7 animate-spin text-[#0F75BC]" />
                      <p className="text-sm font-semibold text-slate-500">Checking network blood inventory &amp; requests...</p>
                    </div>
                  ) : actuallyRequestedHospitals.length === 0 ? (
                    <Card className="shadow-lg shadow-slate-200/40 dark:shadow-none border border-dashed border-blue-200 dark:border-blue-900/60 bg-blue-50/30 dark:bg-blue-950/20 rounded-[2.25rem] p-8 text-center">
                      <CardContent className="space-y-3 max-w-md mx-auto p-0">
                        <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/50 text-[#0F75BC] dark:text-blue-400 flex items-center justify-center mx-auto">
                          <Building2 className="w-6 h-6" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-foreground">
                          No Hospitals Requested Yet
                        </h3>
                        <p className="text-slate-600 dark:text-muted-foreground text-sm font-medium">
                          No partner hospitals have been requested for this patient ({activeUnfulfilledRequest.patientName || "Patient"}). When you send a blood request, the requested hospitals, their requested unit breakdown, and real-time status will appear here.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {(isRecommendedExpanded ? actuallyRequestedHospitals : actuallyRequestedHospitals.slice(0, 2)).map((hosp) => {
                        const unitsRequestedThisHosp = hosp.unitsOffered || 1;
                        const unitsReceivedThisHosp =
                          typeof hosp.unitsFulfilled === "number" && hosp.unitsFulfilled >= 0
                            ? hosp.unitsFulfilled
                            : hosp.responseStatus === "Fulfilled" || hosp.contactStatus === "Received"
                              ? unitsRequestedThisHosp
                              : 0;
                        const unitsRemainingThisHosp = Math.max(0, unitsRequestedThisHosp - unitsReceivedThisHosp);

                        const isFulfilled =
                          (unitsReceivedThisHosp >= unitsRequestedThisHosp && unitsRequestedThisHosp > 0) ||
                          hosp.responseStatus === "Fulfilled" ||
                          hosp.contactStatus === "Fulfilled";
                        const isPartiallyFulfilled =
                          !isFulfilled &&
                          (unitsReceivedThisHosp > 0 ||
                            hosp.responseStatus === "Partially Fulfilled" ||
                            hosp.contactStatus === "Partially Fulfilled");
                        const isAccepted =
                          !isFulfilled &&
                          !isPartiallyFulfilled &&
                          (hosp.responseStatus === "Blood Available" ||
                            hosp.contactStatus === "Accepted" ||
                            hosp.responseStatus === "Accepted");
                        const isRequested = !isFulfilled && !isPartiallyFulfilled && !isAccepted;

                        return (
                          <Card
                            key={hosp.hospitalId}
                            className="shadow-lg hover:shadow-xl transition-all duration-300 rounded-[2rem] overflow-hidden border border-blue-300/90 dark:border-blue-800/80 bg-blue-50/10 dark:bg-card"
                          >
                            <div className="p-6 space-y-5">
                              {/* Top Hospital Info */}
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="font-black text-lg md:text-xl text-slate-900 dark:text-foreground tracking-tight">
                                      {hosp.hospitalName}
                                    </h3>
                                  </div>
                                  <p className="text-xs font-medium text-slate-500 dark:text-muted-foreground flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span>
                                      {hosp.address ? `${hosp.address}, ` : ""}
                                      {hosp.city}, {hosp.state}
                                    </span>
                                  </p>
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
                                  {isFulfilled ? (
                                    <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-extrabold text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Fulfilled
                                    </Badge>
                                  ) : isPartiallyFulfilled ? (
                                    <Badge className="bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-extrabold text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-amber-600" /> Partially Fulfilled
                                    </Badge>
                                  ) : isAccepted ? (
                                    <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-extrabold text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Accepted
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-blue-50 dark:bg-blue-950/60 text-[#0F75BC] dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-extrabold text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3 text-[#0F75BC] dark:text-blue-400" /> Requested
                                    </Badge>
                                  )}
                                </div>
                              </div>

                              {/* Patient & Request Details (PATIENT → BLOOD GROUP → UNITS REQUIRED → HOSPITAL REQUESTED) */}
                              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-border text-xs space-y-3.5">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                  <div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
                                      Patient
                                    </span>
                                    <span className="font-extrabold text-slate-900 dark:text-foreground truncate block text-sm">
                                      {activeUnfulfilledRequest.patientName || activeUnfulfilledRequest.patientRef || "Patient"}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
                                      Blood Group
                                    </span>
                                    <span className="font-black text-red-600 dark:text-red-500 text-sm block">
                                      {activeUnfulfilledRequest.bloodGroup}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
                                      Units Required
                                    </span>
                                    <span className="font-extrabold text-slate-900 dark:text-foreground text-sm block">
                                      {activeUnfulfilledRequest.unitsRequired} Unit{activeUnfulfilledRequest.unitsRequired > 1 ? "s" : ""}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
                                      Hospital Requested
                                    </span>
                                    <span className="font-extrabold text-[#0F75BC] dark:text-blue-400 text-sm truncate block">
                                      {hosp.hospitalName}
                                    </span>
                                  </div>
                                </div>

                                {/* Units Requested / Received Breakdown */}
                                <div className="pt-2.5 border-t border-slate-200/60 dark:border-border/60 flex items-center justify-between gap-2 flex-wrap text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  <div className="flex items-center gap-2.5 flex-wrap">
                                    <span>Units Requested: <strong className="text-[#0F75BC] dark:text-blue-400 font-extrabold">{unitsRequestedThisHosp} Unit{unitsRequestedThisHosp > 1 ? "s" : ""}</strong></span>
                                    <span>•</span>
                                    <span>Units Received: <strong className="text-emerald-600 dark:text-emerald-400 font-extrabold">{unitsReceivedThisHosp} Unit{unitsReceivedThisHosp === 1 ? "" : "s"}</strong></span>
                                    <span>•</span>
                                    <span>Units Remaining: <strong className="text-amber-600 dark:text-amber-400 font-extrabold">{unitsRemainingThisHosp} Unit{unitsRemainingThisHosp === 1 ? "" : "s"}</strong></span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-400 text-[10px] uppercase tracking-wider font-bold">Status:</span>
                                    <Badge className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${
                                      isFulfilled
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : isPartiallyFulfilled
                                          ? "bg-amber-50 text-amber-800 border-amber-200"
                                          : isAccepted
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-blue-50 text-[#0F75BC] border-blue-200"
                                    }`}>
                                      {isFulfilled ? "Fulfilled" : isPartiallyFulfilled ? "Partially Fulfilled" : isAccepted ? "Accepted" : "Requested"}
                                    </Badge>
                                  </div>
                                </div>
                              </div>

                              {/* Contact Information & Action Status */}
                              <div className="pt-3 border-t border-slate-100 dark:border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                <div className="space-y-1">
                                  {hosp.phone && (
                                    <p className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                      <Phone className="w-3.5 h-3.5 text-[#0F75BC]" />
                                      <span>{hosp.phone}</span>
                                    </p>
                                  )}
                                  {hosp.email && (
                                    <p className="font-medium text-slate-500 dark:text-muted-foreground flex items-center gap-1.5">
                                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                                      <span>{hosp.email}</span>
                                    </p>
                                  )}
                                </div>

                                <div className="shrink-0 self-start sm:self-center flex items-center gap-2">
                                  {isFulfilled ? (
                                    <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-extrabold text-xs px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                      <span>✓ Fulfilled ({unitsReceivedThisHosp}/{unitsRequestedThisHosp} Units)</span>
                                    </Badge>
                                  ) : isPartiallyFulfilled ? (
                                    <Badge className="bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-extrabold text-xs px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                                      <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                      <span>Partially Fulfilled ({unitsReceivedThisHosp}/{unitsRequestedThisHosp} Units)</span>
                                    </Badge>
                                  ) : isAccepted ? (
                                    <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-extrabold text-xs px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                      <span>✓ Request Accepted ({unitsRequestedThisHosp} Units)</span>
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-blue-50 dark:bg-blue-950/60 text-[#0F75BC] dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-extrabold text-xs px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0F75BC] dark:text-blue-400" />
                                      <span>✓ Request Sent ({unitsRequestedThisHosp} Unit{unitsRequestedThisHosp > 1 ? "s" : ""})</span>
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ── 3. SECTION C: SEND BLOOD REQUEST TO ALL MATCHING HOSPITALS ── */}
          {activeUnfulfilledRequest && recommendedHospitals.length > 0 && activeUnfulfilledRequest.status !== "Fulfilled" && (() => {
            const uncontactedHospitals = recommendedHospitals.filter((h) => h.contactStatus === "Not Contacted");
            const allContacted = uncontactedHospitals.length === 0;

            return (
              <Card className="shadow-2xl shadow-blue-500/10 border border-blue-200/80 dark:border-blue-900/60 rounded-[2.25rem] bg-gradient-to-r from-blue-50 via-white to-blue-50/50 dark:from-slate-900 dark:via-card dark:to-blue-950/30 overflow-hidden">
                <CardContent className="p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-1.5 max-w-2xl">
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-foreground tracking-tight flex items-center gap-3">
                      <Send className="w-6 h-6 text-[#0F75BC]" />
                      Send Blood Request
                    </h3>
                    <p className="text-slate-600 dark:text-muted-foreground text-sm md:text-base font-medium leading-relaxed">
                      {allContacted
                        ? `Blood request has been dispatched to all ${recommendedHospitals.length} matching partner hospital${recommendedHospitals.length > 1 ? "s" : ""}. Responses will appear in real-time below.`
                        : `Clicking below will dispatch this blood requirement to all ${uncontactedHospitals.length} available partner hospital${uncontactedHospitals.length > 1 ? "s" : ""} with compatible blood in stock.`}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <Button
                      onClick={handleSendBloodRequest}
                      disabled={dispatching || allContacted}
                      className={`w-full sm:w-auto h-14 px-8 rounded-2xl font-black text-base transition-all gap-3 cursor-pointer ${
                        allContacted
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed"
                          : "bg-[#0F75BC] hover:bg-[#0A5A91] text-white shadow-xl shadow-blue-500/25 hover:shadow-2xl hover:scale-[1.02] active:scale-95"
                      }`}
                    >
                      {dispatching ? (
                        <RefreshCw className="w-5 h-5 animate-spin" />
                      ) : allContacted ? (
                        <CheckCircle2 className="w-5 h-5 text-slate-400" />
                      ) : (
                        <Send className="w-5 h-5" />
                      )}
                      <span>
                        {dispatching
                          ? "Dispatching to Hospitals..."
                          : allContacted
                            ? "All Matching Hospitals Requested"
                            : `Send Blood Request to ${uncontactedHospitals.length} Hospital${uncontactedHospitals.length > 1 ? "s" : ""}`}
                      </span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* ── 4. SECTION D: BLOOD FULFILLMENT STATUS & DISPATCHED HOSPITALS TRACKER ── */}
          {(() => {
            const reqsForDispatched = selectedRequestId === "all" ? requests : (selectedRequest ? [selectedRequest] : []);

            // 1. Blood Fulfillment Status: Patient blood requests that are still not fully fulfilled
            const unfulfilledRequests: any[] = reqsForDispatched.filter(isActivelyRequiringBlood);

            // Blood Fulfillment Status: Patient blood requests flattened into per-hospital rows
            const bloodFulfillmentRows: any[] = unfulfilledRequests.flatMap((r: any): any[] => {
              const patientDisplayName = r.patientName || r.patientRef || "Patient";
              const totalRec = r.unitsReceived || (r.status === "Fulfilled" ? r.unitsRequired : 0);
              const isOverallFulfilled = r.status === "Fulfilled" || totalRec >= r.unitsRequired;

              if (r.hospitalResponses && r.hospitalResponses.length > 0) {
                return r.hospitalResponses.map((hr: any, idx: number) => {
                  const reqUnits = hr.unitsOffered || r.unitsRequired;
                  let recUnits = 0;
                  if (typeof hr.unitsFulfilled === "number" && hr.unitsFulfilled >= 0) {
                    recUnits = hr.unitsFulfilled;
                  } else if (
                    hr.responseStatus === "Fulfilled" ||
                    hr.contactStatus === "Received" ||
                    hr.contactStatus === "Fulfilled"
                  ) {
                    recUnits = hr.unitsOffered || r.unitsRequired;
                  } else if (
                    isOverallFulfilled &&
                    (((r.fulfilledBy as any)?.id && (r.fulfilledBy as any).id === hr.hospitalId) ||
                      (r.donorHospitalId && r.donorHospitalId === hr.hospitalId) ||
                      (r.fulfilledBy?.name && hr.name && r.fulfilledBy.name.toLowerCase().trim() === hr.name.toLowerCase().trim()))
                  ) {
                    recUnits = r.unitsReceived || r.unitsRequired;
                  } else if (
                    (hr.responseStatus === "Partially Fulfilled" || hr.contactStatus === "Partially Fulfilled") &&
                    ((r.donorHospitalId && r.donorHospitalId === hr.hospitalId) ||
                      ((r.fulfilledBy as any)?.id && (r.fulfilledBy as any).id === hr.hospitalId))
                  ) {
                    recUnits = r.unitsReceived || 0;
                  } else {
                    recUnits = 0;
                  }

                  const remUnits = Math.max(0, reqUnits - recUnits);
                  const isFulfilled =
                    recUnits >= reqUnits ||
                    hr.responseStatus === "Fulfilled" ||
                    hr.contactStatus === "Received" ||
                    hr.contactStatus === "Fulfilled";
                  const isPartially = !isFulfilled && recUnits > 0;
                  const isNoLongerRequired =
                    !isFulfilled &&
                    recUnits === 0 &&
                    (isOverallFulfilled ||
                      hr.responseStatus === "No Longer Required" ||
                      (hr.contactStatus as string) === "No Longer Required" ||
                      hr.contactStatus === "Closed");

                  // Resolve full hospital name
                  let resolvedHospitalName = hr.name;
                  if (!resolvedHospitalName || resolvedHospitalName === "Partner Hospital" || resolvedHospitalName.trim() === "") {
                    resolvedHospitalName = hr.hospitalId || "Partner Hospital";
                  }

                  const hospitalLocation = hr.address || hr.city || r.city || "";

                  let hospitalStatus = "Requested";
                  if (isFulfilled) {
                    hospitalStatus = "Fulfilled";
                  } else if (isNoLongerRequired) {
                    hospitalStatus = "No Longer Required";
                  } else if (hr.responseStatus === "Rejected" || hr.contactStatus === "Declined") {
                    hospitalStatus = "Declined";
                  } else if (hr.contactStatus === "Dispatched" || hr.responseStatus === "Blood Dispatched") {
                    hospitalStatus = "Dispatched";
                  } else if (
                    hr.contactStatus === "Accepted" ||
                    hr.responseStatus === "Accepted" ||
                    hr.responseStatus === "Blood Available"
                  ) {
                    hospitalStatus = "Stock Confirmed";
                  } else if (recUnits > 0) {
                    hospitalStatus = "Partially Fulfilled";
                  } else if (hr.contactStatus === "Received") {
                    hospitalStatus = "Units Received";
                  }

                  return {
                    rowKey: `${r.id}_${hr.hospitalId || idx}`,
                    request: r,
                    patientDisplayName,
                    hospitalId: hr.hospitalId,
                    hospitalName: resolvedHospitalName,
                    hospitalLocation,
                    unitsRequired: reqUnits,
                    unitsReceived: recUnits,
                    unitsRemaining: remUnits,
                    hospitalStatus,
                    isFulfilled,
                    isPartially,
                    isNoLongerRequired,
                    hospitalResponse: hr,
                  };
                });
              }

              return [
                {
                  rowKey: `${r.id}_single`,
                  request: r,
                  patientDisplayName,
                  hospitalId: r.requestingHospitalId || r.hospitalId || "local",
                  hospitalName: r.requestingHospitalName || r.hospitalName || "Local Hospital",
                  hospitalLocation: r.hospitalLocation || r.city || "",
                  unitsRequired: r.unitsRequired,
                  unitsReceived: totalRec,
                  unitsRemaining: Math.max(0, r.unitsRequired - totalRec),
                  hospitalStatus: isOverallFulfilled
                    ? "Fulfilled"
                    : totalRec > 0
                      ? "Partially Fulfilled"
                      : r.status === "Cancelled"
                        ? "Cancelled"
                        : "Requested",
                  isFulfilled: isOverallFulfilled,
                  isPartially: !isOverallFulfilled && (r.status === "Partially Fulfilled" || totalRec > 0),
                  isNoLongerRequired: false,
                  hospitalResponse: null,
                },
              ];
            });

            // 2. Dispatched Hospitals & Responses: Responded / fulfilled / active responses
            const allDispatchedHospitals = reqsForDispatched.flatMap((r) =>
              (r.hospitalResponses || [])
                .filter(
                  (hr) =>
                    hr.contactStatus !== "Not Contacted" &&
                    (hr.responseStatus === "Fulfilled" ||
                      hr.responseStatus === "Accepted" ||
                      hr.responseStatus === "Partially Fulfilled" ||
                      hr.responseStatus === "Partially Available" ||
                      hr.responseStatus === "Rejected" ||
                      hr.responseStatus === "No Longer Required" ||
                      hr.contactStatus === "Requested" ||
                      hr.contactStatus === "Notification Sent" ||
                      hr.contactStatus === "Contacted" ||
                      r.status === "Fulfilled"),
                )
                .map((hr) => {
                  const dispatchTime = hr.lastContactTime || r.updatedAt || r.createdAt;
                  const isFulfilled =
                    hr.responseStatus === "Fulfilled" ||
                    (hr.unitsFulfilled !== undefined &&
                      (hr.unitsOffered || 0) > 0 &&
                      hr.unitsFulfilled >= hr.unitsOffered);
                  const isNoLongerRequired =
                    hr.responseStatus === "No Longer Required" ||
                    hr.responseStatus === "Request Fulfilled – No Further Action Required" ||
                    (hr.responseStatus as string) === "Cancelled – Requirement Fulfilled Elsewhere" ||
                    (hr.contactStatus as string) === "No Longer Required";
                  const isPartial =
                    !isFulfilled &&
                    !isNoLongerRequired &&
                    (hr.responseStatus === "Partially Fulfilled" ||
                      hr.contactStatus === "Partially Fulfilled" ||
                      ((hr.unitsFulfilled || 0) > 0 && (hr.unitsFulfilled || 0) < (hr.unitsOffered || 1)));
                  const requestStatus = isFulfilled
                    ? "Fulfilled"
                    : isNoLongerRequired
                      ? "No Longer Required"
                      : isPartial
                        ? "Partially Fulfilled"
                        : hr.responseStatus === "Rejected" || hr.contactStatus === "Declined"
                          ? "Rejected"
                          : hr.contactStatus === "Accepted" || hr.responseStatus === "Accepted"
                            ? "Accepted"
                            : "Requested";

                  const unitsRequested = hr.unitsOffered || r.unitsRequired;
                  const unitsOfferedOrReceived =
                    hr.unitsFulfilled !== undefined && hr.unitsFulfilled > 0
                      ? hr.unitsFulfilled
                      : isFulfilled
                        ? hr.unitsOffered || r.unitsRequired
                        : 0;

                  return {
                    ...hr,
                    hospitalName: hr.name,
                    patientName: r.patientName || r.patientRef || "Patient",
                    bloodGroup: r.bloodGroup,
                    requestId: r.id,
                    unitsRequested,
                    unitsOfferedOrReceived,
                    requestStatus,
                    dispatchTimestamp: dispatchTime,
                  };
                }),
            );

            // If a request was marked fulfilled directly or has no response entry yet, include it in dispatchedHospitals
            reqsForDispatched.forEach((r) => {
              if (
                r.status === "Fulfilled" &&
                (!r.hospitalResponses ||
                  r.hospitalResponses.length === 0 ||
                  !r.hospitalResponses.some((hr) => hr.responseStatus === "Fulfilled"))
              ) {
                const dispatchTime = r.fulfilledAt || r.updatedAt || r.createdAt;
                allDispatchedHospitals.push({
                  hospitalId: r.donorHospitalId || r.hospitalId || "hosp_main",
                  name: r.fulfilledBy?.name || r.hospitalName || "Apollo Hospitals – Road No 72",
                  hospitalName: r.fulfilledBy?.name || r.hospitalName || "Apollo Hospitals – Road No 72",
                  address: r.hospitalLocation || "",
                  city: r.city,
                  lat: 20.0,
                  lng: 77.0,
                  distance: 0,
                  contactStatus: "Accepted",
                  responseStatus: "Fulfilled",
                  unitsOffered: r.unitsReceived || r.unitsRequired,
                  lastContactTime: dispatchTime,
                  patientName: r.patientName || r.patientRef || "Patient",
                  bloodGroup: r.bloodGroup,
                  requestId: r.id,
                  unitsRequested: r.unitsRequired,
                  unitsOfferedOrReceived: r.unitsReceived || r.unitsRequired,
                  requestStatus: "Fulfilled",
                  dispatchTimestamp: dispatchTime,
                });
              }
            });

            // Filter for TODAY only based on actual database timestamp
            const todayDispatchedHospitals = allDispatchedHospitals.filter((dh) => isToday(dh.dispatchTimestamp));

            return (
              <div className="space-y-10">
                {/* ── 4A. BLOOD FULFILLMENT STATUS ── */}
                {bloodFulfillmentRows.length > 0 && (
                  <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2.25rem] bg-white dark:bg-card overflow-hidden">
                    <div className="p-6 md:p-8 border-b border-slate-100 dark:border-border flex items-center justify-between">
                      <div>
                        <h3 className="text-2xl font-black text-slate-900 dark:text-foreground tracking-tight flex items-center gap-2.5">
                          <HeartPulse className="w-6 h-6 text-[#0F75BC]" />
                          Blood Fulfillment Status
                        </h3>
                        <p className="text-slate-500 dark:text-muted-foreground text-sm font-medium mt-0.5">
                          Patient blood requests that are still not fully fulfilled.
                        </p>
                      </div>
                      <Badge className="bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 font-extrabold text-xs px-3 py-1 rounded-full">
                        {bloodFulfillmentRows.length} Pending Fulfillment
                      </Badge>
                    </div>

                    <CardContent className="p-6 md:p-8">
                      <div className="w-full border border-slate-200/80 dark:border-border rounded-2xl overflow-x-auto">
                        <table className="w-full text-left text-sm border-collapse min-w-[1050px]">
                          <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-border">
                            <tr>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Patient Name</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Blood Group Required</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Hospital Requested</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Units Required</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Units Received</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Units Remaining</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Priority</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Required By Date</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Request ID</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Blood Status</th>
                              <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-border/60 bg-white dark:bg-card">
                            {bloodFulfillmentRows.map((item: any) => {
                              const r = item.request;
                              return (
                                <tr key={item.rowKey} className="hover:bg-slate-50/70 dark:hover:bg-accent/40 transition-colors">
                                  {/* Patient Name */}
                                  <td className="px-4 py-3.5 font-extrabold text-slate-900 dark:text-foreground">
                                    <div className="space-y-0.5">
                                      <div>{item.patientDisplayName}</div>
                                      {(r.patientAge || r.patientGender) && (
                                        <div className="text-xs font-medium text-slate-400">
                                          {r.patientAge ? `${r.patientAge} yrs` : ""}
                                          {r.patientAge && r.patientGender ? " • " : ""}
                                          {r.patientGender || ""}
                                        </div>
                                      )}
                                    </div>
                                  </td>

                                  {/* Blood Group Required */}
                                  <td className="px-4 py-3.5">
                                    <Badge className="bg-red-50 text-red-700 border-red-200 font-black text-xs px-2.5 py-0.5">
                                      {r.bloodGroup}
                                    </Badge>
                                  </td>

                                  {/* Hospital Requested */}
                                  <td className="px-4 py-3.5 align-middle">
                                    <div className="space-y-0.5 min-w-[180px]">
                                      <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-foreground text-sm">
                                        <Building2 className="w-3.5 h-3.5 text-[#0F75BC] shrink-0" />
                                        <span className="leading-snug break-words">{item.hospitalName}</span>
                                      </div>
                                      {item.hospitalLocation && (
                                        <p className="text-xs text-slate-500 dark:text-muted-foreground font-medium pl-5 break-words">
                                          {item.hospitalLocation}
                                        </p>
                                      )}
                                    </div>
                                  </td>

                                  {/* Units Required */}
                                  <td className="px-4 py-3.5 font-extrabold text-slate-900 dark:text-foreground whitespace-nowrap">
                                    {item.unitsRequired} Unit{item.unitsRequired > 1 ? "s" : ""}
                                  </td>

                                  {/* Units Received */}
                                  <td className="px-4 py-3.5 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                    {item.unitsReceived} Unit{item.unitsReceived === 1 ? "" : "s"}
                                  </td>

                                  {/* Units Remaining */}
                                  <td className="px-4 py-3.5 font-extrabold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                    {item.unitsRemaining} Unit{item.unitsRemaining === 1 ? "" : "s"}
                                  </td>

                                  {/* Priority */}
                                  <td className="px-4 py-3.5">
                                    <Badge className={`text-xs px-2.5 py-0.5 rounded-md border ${getPriorityBadgeClass(r.priority)}`}>
                                      {r.priority}
                                    </Badge>
                                  </td>

                                  {/* Required By Date */}
                                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
                                    {r.requiredBy
                                      ? new Date(r.requiredBy).toLocaleString("en-IN", {
                                          month: "short",
                                          day: "numeric",
                                          year: "numeric",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })
                                      : "Immediate"}
                                  </td>

                                  {/* Request ID */}
                                  <td className="px-4 py-3.5 whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-border">
                                      <span className="font-mono text-xs text-slate-700 dark:text-slate-300 font-semibold truncate max-w-[100px]" title={r.id}>
                                        {r.id}
                                      </span>
                                    </div>
                                  </td>

                                  {/* Blood Status */}
                                  <td className="px-4 py-3.5">
                                    {item.isFulfilled ? (
                                      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs px-2.5 py-0.5">
                                        Fulfilled
                                      </Badge>
                                    ) : item.isNoLongerRequired ? (
                                      <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs px-2.5 py-0.5">
                                        No Longer Required
                                      </Badge>
                                    ) : item.hospitalStatus === "Stock Confirmed" ? (
                                      <Badge className="bg-teal-50 text-teal-700 border border-teal-200 font-bold text-xs px-2.5 py-0.5">
                                        Stock Confirmed
                                      </Badge>
                                    ) : item.hospitalStatus === "Dispatched" ? (
                                      <Badge className="bg-purple-50 text-purple-700 border border-purple-200 font-bold text-xs px-2.5 py-0.5">
                                        Dispatched
                                      </Badge>
                                    ) : item.hospitalStatus === "Declined" ? (
                                      <Badge className="bg-red-50 text-red-600 border border-red-200 font-bold text-xs px-2.5 py-0.5">
                                        Declined
                                      </Badge>
                                    ) : item.isPartially ? (
                                      <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs px-2.5 py-0.5">
                                        Partially Fulfilled
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5">
                                        Requested
                                      </Badge>
                                    )}
                                  </td>

                                  {/* Fulfill Request Action */}
                                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                    <Button
                                      size="sm"
                                      disabled={fulfillingRequestId === r.id || item.isFulfilled}
                                      onClick={() => handleDirectFulfillRequest(r, item.hospitalId, item.unitsRemaining)}
                                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-8.5 px-3.5 rounded-xl shadow-xs gap-1.5 cursor-pointer disabled:opacity-40"
                                    >
                                      {fulfillingRequestId === r.id ? (
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      )}
                                      <span>Fulfill Request</span>
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* ── 4B. DISPATCHED HOSPITALS & RESPONSES ── */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2.25rem] bg-white dark:bg-card overflow-hidden">
                  <div className="p-6 md:p-8 border-b border-slate-100 dark:border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-2xl font-black text-slate-900 dark:text-foreground tracking-tight flex items-center gap-2.5">
                        <Activity className="w-6 h-6 text-[#0F75BC]" />
                        Dispatched Hospitals &amp; Responses
                      </h3>
                      <p className="text-slate-500 dark:text-muted-foreground text-sm font-medium mt-0.5">
                        Live response status for hospital dispatches belonging to today ({getTodayDateHeader()}).
                      </p>
                    </div>
                    <Badge className="bg-blue-50 dark:bg-blue-950/50 text-[#0F75BC] dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-extrabold text-xs px-3.5 py-1 rounded-full w-fit">
                      {todayDispatchedHospitals.length} Today's Record{todayDispatchedHospitals.length === 1 ? "" : "s"}
                    </Badge>
                  </div>

                  <CardContent className="p-6 md:p-8">
                    <div className="w-full border border-slate-200/80 dark:border-border rounded-2xl overflow-x-auto">
                      <table className="w-full text-left text-sm border-collapse min-w-[950px]">
                        <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-border">
                          <tr>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Hospital Name</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Patient Name</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Blood Group</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Units Requested</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Units Offered/Received</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Request ID</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Request Status</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Dispatch Date</th>
                            <th className="px-4 py-3.5 font-bold text-slate-900 dark:text-foreground">Dispatch Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-border/60 bg-white dark:bg-card">
                          {todayDispatchedHospitals.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="px-6 py-10 text-center text-slate-400 font-medium">
                                <div className="flex flex-col items-center justify-center gap-2 max-w-md mx-auto">
                                  <Activity className="w-8 h-8 text-slate-300" />
                                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No Dispatched Activity for Today</p>
                                  <p className="text-xs text-slate-500">
                                    Hospital dispatches initiated today will appear here in real-time. Historical records remain safely preserved in the database.
                                  </p>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            todayDispatchedHospitals.map((hr, idx) => {
                              const dDate = hr.dispatchTimestamp
                                ? new Date(hr.dispatchTimestamp).toLocaleDateString("en-IN", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "Today";
                              const dTime = hr.dispatchTimestamp
                                ? new Date(hr.dispatchTimestamp).toLocaleTimeString("en-IN", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "—";

                              return (
                                <tr key={`${hr.hospitalId}-${hr.requestId || idx}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-accent/40 transition-colors">
                                  {/* Hospital Name */}
                                  <td className="px-4 py-3.5 font-extrabold text-slate-900 dark:text-foreground">
                                    <div className="space-y-0.5">
                                      <div>{hr.name || hr.hospitalName}</div>
                                      <div className="text-xs font-medium text-slate-500 dark:text-muted-foreground flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                        <span>{hr.address ? `${hr.address}, ` : ""}{hr.city}</span>
                                      </div>
                                    </div>
                                  </td>

                                  {/* Patient Name */}
                                  <td className="px-4 py-3.5 font-extrabold text-slate-900 dark:text-foreground whitespace-nowrap">
                                    {hr.patientName}
                                  </td>

                                  {/* Blood Group */}
                                  <td className="px-4 py-3.5">
                                    <Badge className="bg-red-50 text-red-700 border-red-200 font-black text-xs px-2.5 py-0.5">
                                      {hr.bloodGroup}
                                    </Badge>
                                  </td>

                                  {/* Units Requested */}
                                  <td className="px-4 py-3.5 font-extrabold text-slate-900 dark:text-foreground whitespace-nowrap">
                                    {hr.unitsRequested} Unit{hr.unitsRequested === 1 ? "" : "s"}
                                  </td>

                                  {/* Units Offered/Received */}
                                  <td className="px-4 py-3.5 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                    {hr.unitsOfferedOrReceived} Unit{hr.unitsOfferedOrReceived === 1 ? "" : "s"}
                                  </td>

                                  {/* Request ID */}
                                  <td className="px-4 py-3.5 whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-border">
                                      <span className="font-mono text-xs text-slate-700 dark:text-slate-300 font-semibold truncate max-w-[100px]" title={hr.requestId}>
                                        {hr.requestId}
                                      </span>
                                    </div>
                                  </td>

                                  {/* Request Status */}
                                  <td className="px-4 py-3.5">
                                    {hr.requestStatus === "Fulfilled" ? (
                                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold text-xs px-2.5 py-0.5">
                                        ✓ Fulfilled
                                      </Badge>
                                    ) : hr.requestStatus === "No Longer Required" ? (
                                      <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-bold text-xs px-2.5 py-0.5">
                                        No Longer Required
                                      </Badge>
                                    ) : hr.requestStatus === "Accepted" ? (
                                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold text-xs px-2.5 py-0.5">
                                        ✓ Accepted
                                      </Badge>
                                    ) : hr.requestStatus === "Partially Fulfilled" ? (
                                      <Badge className="bg-teal-50 text-teal-700 border-teal-200 font-bold text-xs px-2.5 py-0.5">
                                        Partially Fulfilled
                                      </Badge>
                                    ) : hr.requestStatus === "Rejected" ? (
                                      <Badge className="bg-red-50 text-red-600 border-red-200 font-semibold text-xs px-2.5 py-0.5">
                                        Rejected
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-blue-50 text-[#0F75BC] border-blue-200 font-bold text-xs px-2.5 py-0.5">
                                        Requested
                                      </Badge>
                                    )}
                                  </td>

                                  {/* Dispatch Date */}
                                  <td className="px-4 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                    {dDate}
                                  </td>

                                  {/* Dispatch Time */}
                                  <td className="px-4 py-3.5 text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                    <span className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
                                      {dTime}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })()}

          {/* ── 5. SECTION E: INCOMING BLOOD REQUESTS (RECEIVING HOSPITAL WORKFLOW) ── */}
          {incomingRequests.length > 0 && (
            <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2.25rem] bg-white dark:bg-card overflow-hidden">
              <div className="p-6 md:p-8 bg-gradient-to-r from-blue-50/80 via-white to-indigo-50/40 dark:from-slate-900 dark:via-card dark:to-indigo-950/20 border-b border-slate-100 dark:border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-2xl font-black text-slate-900 dark:text-foreground tracking-tight flex items-center gap-2.5">
                    <Droplets className="w-6 h-6 text-[#0F75BC]" />
                    Incoming Blood Requests for Your Hospital
                  </h3>
                  <p className="text-slate-500 dark:text-muted-foreground text-sm font-medium mt-0.5">
                    Other network hospitals requested blood support from your available inventory.
                  </p>
                </div>
                <Badge className="bg-blue-600 text-white font-extrabold text-xs px-3 py-1 rounded-full shrink-0">
                  {incomingRequests.length} Incoming Request{incomingRequests.length > 1 ? "s" : ""}
                </Badge>
              </div>

              <CardContent className="p-6 md:p-8 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {incomingRequests.map((inc) => {
                    const myResponse = inc.hospitalResponses?.find(
                      (h) => h.hospitalId === hospitalSession?.id,
                    );
                    const isFulfilled = inc.status === "Fulfilled";

                    return (
                      <div
                        key={inc.id}
                        className="p-5 rounded-2xl border border-slate-200/90 dark:border-border bg-slate-50/50 dark:bg-card space-y-4 hover:shadow-md transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-bold text-slate-400 block">
                              {inc.id}
                            </span>
                            <h4 className="font-extrabold text-base text-slate-900 dark:text-foreground mt-0.5">
                              {inc.hospitalName} ({inc.city})
                            </h4>
                          </div>
                          <Badge className={`text-xs ${getPriorityBadgeClass(inc.priority)}`}>
                            {inc.priority}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-border">
                          <div>
                            <span className="text-slate-400 text-[10px] font-extrabold uppercase block">
                              Blood Group
                            </span>
                            <span className="text-lg font-black text-red-600">
                              {inc.bloodGroup}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] font-extrabold uppercase block">
                              Units Needed
                            </span>
                            <span className="text-base font-extrabold text-slate-900 dark:text-foreground">
                              {inc.unitsRequired - (inc.unitsReceived || 0)} Units Remaining
                            </span>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-border">
                          <div className="text-xs font-semibold text-slate-500">
                            {myResponse?.contactStatus === "Accepted" ? (
                              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold">
                                ✓ You Accepted ({myResponse.unitsOffered} units)
                              </Badge>
                            ) : isFulfilled ? (
                              <Badge className="bg-slate-100 text-slate-600 border-slate-200">
                                Fulfilled
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-50 text-amber-700 border-amber-200">
                                Action Needed
                              </Badge>
                            )}
                          </div>

                          {!isFulfilled && myResponse?.contactStatus !== "Accepted" && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setRespondingToRequest(inc);
                                setResponseType("Accept");
                                setPartialUnitsInput(
                                  Math.max(1, inc.unitsRequired - (inc.unitsReceived || 0)),
                                );
                              }}
                              className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold text-xs h-9 px-4 rounded-xl shadow-xs cursor-pointer"
                            >
                              Respond
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── Modal for Responding to an Incoming Blood Request ────────────── */}
      <Dialog
        open={!!respondingToRequest}
        onOpenChange={(open) => {
          if (!open) setRespondingToRequest(null);
        }}
      >
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-foreground flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[#0F75BC]" />
              Respond to Blood Request
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs font-medium">
              Supply compatible blood from your hospital's stock to {respondingToRequest?.hospitalName}.
            </DialogDescription>
          </DialogHeader>

          {respondingToRequest && (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-border space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-bold">Request ID:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-foreground">
                    {respondingToRequest.id}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-bold">Blood Group Needed:</span>
                  <span className="font-black text-red-600 text-sm">
                    {respondingToRequest.bloodGroup}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-bold">Units Needed:</span>
                  <span className="font-extrabold text-slate-900 dark:text-foreground">
                    {respondingToRequest.unitsRequired - (respondingToRequest.unitsReceived || 0)} Units
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-bold">Requesting Facility:</span>
                  <span className="font-bold text-slate-800 dark:text-foreground">
                    {respondingToRequest.hospitalName}, {respondingToRequest.city}
                  </span>
                </div>
              </div>

              {/* Response Options */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-foreground uppercase tracking-wider block">
                  Select Your Response:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setResponseType("Accept")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      responseType === "Accept"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Accept &amp; Fulfill
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponseType("Partially Fulfill")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      responseType === "Partially Fulfill"
                        ? "bg-teal-50 text-teal-700 border-teal-500 ring-2 ring-teal-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Partial Fulfill
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponseType("Reject")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      responseType === "Reject"
                        ? "bg-red-50 text-red-700 border-red-500 ring-2 ring-red-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Decline
                  </button>
                </div>
              </div>

              {/* Units Input for Partial Fulfillment */}
              {responseType === "Partially Fulfill" && (
                <div className="space-y-1.5 p-3 rounded-xl bg-teal-50/50 border border-teal-200">
                  <label className="text-xs font-bold text-teal-900 block">
                    Units to Supply:
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max={respondingToRequest.unitsRequired - (respondingToRequest.unitsReceived || 0)}
                    value={partialUnitsInput}
                    onChange={(e) => setPartialUnitsInput(Math.max(1, parseInt(e.target.value) || 1))}
                    className="h-10 rounded-lg bg-white text-slate-900 font-extrabold"
                  />
                  <p className="text-[11px] text-teal-700">
                    Remaining units will stay open for other partner hospitals.
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setRespondingToRequest(null)}
              className="rounded-xl font-bold"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitHospitalResponse}
              disabled={submittingResponse}
              className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold rounded-xl px-6 gap-2"
            >
              {submittingResponse && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>Confirm &amp; Update Stock</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal for Updating Pending Hospital Request Status ────────────── */}
      <Dialog
        open={!!statusUpdatingItem}
        onOpenChange={(open) => {
          if (!open) setStatusUpdatingItem(null);
        }}
      >
        <DialogContent className="max-w-lg rounded-3xl p-6 md:p-8 bg-white dark:bg-card">
          <DialogHeader>
            <DialogTitle className="text-xl md:text-2xl font-black text-slate-900 dark:text-foreground flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-[#0F75BC]" />
              Update Hospital Request Status
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs md:text-sm font-medium">
              Update fulfillment response status for patient <strong className="text-slate-900 dark:text-foreground">{statusUpdatingItem?.patientName}</strong> ({statusUpdatingItem?.hospitalName}).
            </DialogDescription>
          </DialogHeader>

          {statusUpdatingItem && (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-border space-y-2.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-500">Request ID:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-foreground">
                    {statusUpdatingItem.requestId}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-500">Patient Name:</span>
                  <span className="font-extrabold text-slate-900 dark:text-foreground">
                    {statusUpdatingItem.patientName}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-500">Blood Group Required:</span>
                  <span className="font-black text-red-600 text-sm">
                    {statusUpdatingItem.bloodGroup}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-500">Units Required:</span>
                  <span className="font-extrabold text-slate-900 dark:text-foreground">
                    {statusUpdatingItem.unitsRequired - statusUpdatingItem.unitsReceived} Units Remaining (of {statusUpdatingItem.unitsRequired})
                  </span>
                </div>
              </div>

              {/* Status Selection Buttons */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-foreground uppercase tracking-wider block">
                  Select Updated Status:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatusResponseType("Accepted")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      statusResponseType === "Accepted"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Accepted
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusResponseType("Partially Fulfilled")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      statusResponseType === "Partially Fulfilled"
                        ? "bg-teal-50 text-teal-700 border-teal-500 ring-2 ring-teal-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Partially Fulfilled
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusResponseType("Fulfilled")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      statusResponseType === "Fulfilled"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Fulfilled
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusResponseType("Rejected")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      statusResponseType === "Rejected"
                        ? "bg-red-50 text-red-700 border-red-500 ring-2 ring-red-500/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Rejected
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusResponseType("No Longer Required")}
                    className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer col-span-2 sm:col-span-1 ${
                      statusResponseType === "No Longer Required"
                        ? "bg-slate-100 text-slate-800 border-slate-400 ring-2 ring-slate-400/20"
                        : "bg-white dark:bg-card border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    No Longer Required
                  </button>
                </div>
              </div>

              {/* Units Input for Partial Fulfillment */}
              {statusResponseType === "Partially Fulfilled" && (
                <div className="space-y-1.5 p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900">
                  <label className="text-xs font-bold text-teal-900 dark:text-teal-300 block">
                    Units to Supply:
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max={statusUpdatingItem.unitsRequired - statusUpdatingItem.unitsReceived}
                    value={statusUnitsInput}
                    onChange={(e) => setStatusUnitsInput(Math.max(1, parseInt(e.target.value) || 1))}
                    className="h-10 rounded-lg bg-white dark:bg-card text-slate-900 dark:text-foreground font-extrabold"
                  />
                  <p className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                    Remaining units will stay open for other partner hospitals.
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              variant="outline"
              onClick={() => setStatusUpdatingItem(null)}
              className="rounded-xl font-bold"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveStatusUpdate}
              disabled={submittingStatusUpdate}
              className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold rounded-xl px-6 gap-2 cursor-pointer shadow-md"
            >
              {submittingStatusUpdate && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>Update Status</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
