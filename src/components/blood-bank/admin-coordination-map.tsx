import { useState, useEffect } from "react";
import {
  Building2,
  Users,
  Activity,
  AlertTriangle,
  Droplets,
  MapPin,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Send,
  Eye,
  UserCheck,
  Shield,
  Phone,
  Mail,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  getAdminCoordinationData,
  assignHospitalToEmergencyRequest,
} from "@/lib/blood-bank.functions";
import type { AdminMapMarker } from "./admin-coordination-map-inner";

export function AdminCoordinationMap() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [MapInnerComponent, setMapInnerComponent] = useState<any>(null);
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState<string>("");

  // Filters
  const [selectedState, setSelectedState] = useState<string>("all");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>("all");
  const [selectedHospital, setSelectedHospital] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Action Modals
  const [selectedEmergencyReq, setSelectedEmergencyReq] = useState<any | null>(null);
  const [assigningReq, setAssigningReq] = useState<any | null>(null);
  const [assignedHospitalId, setAssignedHospitalId] = useState<string>("");
  const [unitsToAssign, setUnitsToAssign] = useState<number>(1);
  const [assigningLoading, setAssigningLoading] = useState(false);
  const [monitoringReq, setMonitoringReq] = useState<any | null>(null);

  // Dynamic import of Leaflet map to prevent SSR window issues
  useEffect(() => {
    let isMounted = true;
    import("./admin-coordination-map-inner").then((m) => {
      if (isMounted) setMapInnerComponent(() => m.AdminCoordinationMapInner);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Data fetching & real-time auto updates
  const loadData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await getAdminCoordinationData();
      setData(res);
      setLastSyncTime(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Failed to load admin coordination map data:", err);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  // Initial load + 4 second real-time polling
  useEffect(() => {
    loadData(true);
    const interval = setInterval(() => {
      loadData(false);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // Filter application
  const filteredMarkers: AdminMapMarker[] = (data?.mapMarkers || []).filter((marker: any) => {
    const matchesState = selectedState === "all" || marker.state === selectedState;
    const matchesCity = selectedCity === "all" || marker.city === selectedCity;
    const matchesBloodGroup =
      selectedBloodGroup === "all" ||
      (marker.bloodGroup && marker.bloodGroup === selectedBloodGroup) ||
      (marker.bloodGroupsAvailable && marker.bloodGroupsAvailable.includes(selectedBloodGroup));
    const matchesHospital =
      selectedHospital === "all" ||
      marker.entityId === selectedHospital ||
      marker.name === selectedHospital;
    const matchesStatus =
      selectedStatus === "all" || (marker.status && marker.status === selectedStatus);
    const matchesSearch =
      !searchQuery ||
      marker.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      marker.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (marker.hospitalName && marker.hospitalName.toLowerCase().includes(searchQuery.toLowerCase()));

    return (
      matchesState &&
      matchesCity &&
      matchesBloodGroup &&
      matchesHospital &&
      matchesStatus &&
      matchesSearch
    );
  });

  const filteredEmergencyRequests = (data?.emergencyRequests || []).filter((req: any) => {
    const matchesState = selectedState === "all" || req.state === selectedState;
    const matchesCity = selectedCity === "all" || req.city === selectedCity;
    const matchesBloodGroup = selectedBloodGroup === "all" || req.bloodGroup === selectedBloodGroup;
    const matchesHospital = selectedHospital === "all" || req.requestingHospitalId === selectedHospital;
    const matchesStatus = selectedStatus === "all" || req.status === selectedStatus;
    const matchesSearch =
      !searchQuery ||
      req.hospitalName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.city.toLowerCase().includes(searchQuery.toLowerCase());

    return (
      matchesState &&
      matchesCity &&
      matchesBloodGroup &&
      matchesHospital &&
      matchesStatus &&
      matchesSearch
    );
  });

  const filteredHospitalsTable = (data?.hospitalsTable || []).filter((hosp: any) => {
    const matchesState = selectedState === "all" || hosp.state === selectedState;
    const matchesCity = selectedCity === "all" || hosp.city === selectedCity;
    const matchesHospital = selectedHospital === "all" || hosp.id === selectedHospital;
    const matchesStatus =
      selectedStatus === "all" ||
      (selectedStatus === "Online" && hosp.status === "Online") ||
      (selectedStatus === "Offline" && hosp.status === "Offline");
    const matchesSearch =
      !searchQuery ||
      hosp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      hosp.city.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesState && matchesCity && matchesHospital && matchesStatus && matchesSearch;
  });

  const handleAssignHospitalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningReq || !assignedHospitalId) return;

    setAssigningLoading(true);
    try {
      const res = await assignHospitalToEmergencyRequest({
        data: {
          requestId: assigningReq.id,
          hospitalId: assignedHospitalId,
          unitsOffered: unitsToAssign,
        },
      });
      if (res.success) {
        setAssigningReq(null);
        setAssignedHospitalId("");
        loadData(false);
        alert(`Hospital assigned successfully to Request #${assigningReq.id.slice(-8)}!`);
      } else {
        alert(`Failed to assign hospital: ${res.error || "Unknown error"}`);
      }
    } catch (err) {
      console.error("Assign hospital failed:", err);
      alert("Error assigning hospital.");
    } finally {
      setAssigningLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-96 items-center justify-center flex-col gap-4 bg-background">
        <RefreshCw className="h-10 w-10 animate-spin text-red-600" />
        <p className="text-xl font-medium text-muted-foreground">
          Loading live MediFind Coordination Map...
        </p>
      </div>
    );
  }

  const summary = data?.summary || {
    totalHospitals: 0,
    totalDonors: 0,
    activeRequests: 0,
    emergencyRequests: 0,
    bloodUnitsAvailable: 0,
    citiesConnected: 0,
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header & Real-Time Sync Indicator */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-red-500/10 via-card to-background p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
              📍 Coordination Map
            </h1>
            <Badge className="bg-primary text-white font-bold text-xs px-2.5 py-0.5 rounded-full">
              LIVE NETWORK
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-base">
            Centralized monitoring of hospitals, emergency requests, blood availability, and real-time network activity.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-card border border-border px-3.5 py-2 rounded-xl text-xs font-semibold">
            <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-emerald-600 font-bold uppercase tracking-wider">
              Real-Time Sync Active
            </span>
            {lastSyncTime && (
              <span className="text-muted-foreground border-l border-border pl-2">
                Last updated {lastSyncTime}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => loadData(true)}
            className="flex items-center gap-2 text-xs font-bold border-border"
          >
            <RefreshCw className="h-3.5 w-3.5 text-primary" /> Refresh
          </Button>
        </div>
      </div>

      {/* Network Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          {
            label: "Registered Hospitals",
            value: summary.totalHospitals,
            icon: Building2,
            color: "text-blue-500",
            bg: "bg-blue-500/10",
          },
          {
            label: "Registered Donors",
            value: summary.totalDonors,
            icon: Users,
            color: "text-orange-500",
            bg: "bg-orange-500/10",
          },
          {
            label: "Active Blood Requests",
            value: summary.activeRequests,
            icon: Activity,
            color: "text-amber-500",
            bg: "bg-amber-500/10",
          },
          {
            label: "Emergency Requests",
            value: summary.emergencyRequests,
            icon: AlertTriangle,
            color: "text-red-600",
            bg: "bg-red-500/10",
          },
          {
            label: "Blood Units Available",
            value: summary.bloodUnitsAvailable,
            icon: Droplets,
            color: "text-emerald-500",
            bg: "bg-emerald-500/10",
          },
          {
            label: "Cities Connected",
            value: summary.citiesConnected,
            icon: MapPin,
            color: "text-purple-500",
            bg: "bg-purple-500/10",
          },
        ].map((card, i) => (
          <Card key={i} className="bg-card border border-border shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex flex-col justify-between h-full">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  {card.label}
                </span>
                <div className={`p-2 rounded-lg ${card.bg} ${card.color}`}>
                  <card.icon className="h-4 w-4" />
                </div>
              </div>
              <h3 className="text-3xl font-extrabold text-foreground">{card.value}</h3>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters Toolbar */}
      <Card className="bg-card border border-border shadow-sm">
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Filter className="h-4 w-4 text-primary" />
            <h3 className="font-bold text-sm text-foreground">Global Network Filters</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Search Input */}
            <div className="relative col-span-1 sm:col-span-2">
              <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                placeholder="Search hospital, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 text-xs h-10 bg-input border border-border"
              />
            </div>

            {/* State Filter */}
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="text-xs h-10 px-3 rounded-xl border border-border bg-card text-foreground font-semibold outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All States</option>
              {(data?.filters?.states || []).map((st: string) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* City Filter */}
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="text-xs h-10 px-3 rounded-xl border border-border bg-card text-foreground font-semibold outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All Cities</option>
              {(data?.filters?.cities || []).map((ct: string) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>

            {/* Blood Group Filter */}
            <select
              value={selectedBloodGroup}
              onChange={(e) => setSelectedBloodGroup(e.target.value)}
              className="text-xs h-10 px-3 rounded-xl border border-border bg-card text-foreground font-semibold outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All Blood Groups</option>
              {(data?.filters?.bloodGroups || []).map((bg: string) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>

            {/* Request Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs h-10 px-3 rounded-xl border border-border bg-card text-foreground font-semibold outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All Statuses</option>
              <option value="Hospital Contacted">Hospital Contacted</option>
              <option value="Pending">Pending</option>
              <option value="Searching">Searching</option>
              <option value="Fulfilled">Fulfilled</option>
              <option value="Online">Online Hospitals</option>
              <option value="Offline">Offline Hospitals</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Main Grid: Interactive Map (Left) & Network Activity Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Interactive Coordination Map of India */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-foreground">Interactive Coordination Map</h2>
              <Badge variant="outline" className="text-xs font-semibold">
                {filteredMarkers.length} Markers Shown
              </Badge>
            </div>
          </div>

          {MapInnerComponent ? (
            <MapInnerComponent markers={filteredMarkers} />
          ) : (
            <div className="h-[550px] w-full animate-pulse bg-muted rounded-2xl border" />
          )}
        </div>

        {/* Network Activity Panel */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-foreground">Network Activity Panel</h2>
            <Badge className="bg-emerald-500/10 text-emerald-600 font-bold text-xs">LIVE STREAM</Badge>
          </div>

          <Card className="bg-card border border-border shadow-sm h-[550px] flex flex-col">
            <CardHeader className="p-4 border-b border-border bg-muted/30">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
                <Sparkles className="h-4 w-4 text-primary" /> Real-Time Network Events
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 flex-1 overflow-y-auto space-y-4">
              {(data?.activityLog || []).length === 0 ? (
                <div className="text-center py-16 text-muted-foreground text-sm font-medium">
                  No recent activity logged.
                </div>
              ) : (
                (data?.activityLog || []).map((act: any) => (
                  <div
                    key={act.id}
                    className="p-3.5 rounded-xl border border-border bg-card hover:bg-black/5 dark:hover:bg-white/5 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <Badge className={`text-[10px] font-bold px-2 py-0.5 ${act.badgeColor}`}>
                        {act.title}
                      </Badge>
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {new Date(act.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-foreground leading-snug">
                      {act.description}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      {new Date(act.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Emergency Coordination Panel */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-red-600 animate-pulse" />
            <h2 className="text-2xl font-bold text-foreground">Emergency Coordination Panel</h2>
          </div>
          <Badge className="bg-red-500/10 text-destructive font-bold text-xs px-3 py-1">
            {filteredEmergencyRequests.length} Active Emergency Requests
          </Badge>
        </div>

        <Card className="bg-card border border-border shadow-sm">
          <CardContent className="p-6">
            {filteredEmergencyRequests.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground font-medium">
                No active emergency or urgent blood requests found matching your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="border-b border-border bg-slate-50 dark:bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                        Hospital Name
                      </th>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                        Required Blood Group
                      </th>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                        Units Needed
                      </th>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                        Location
                      </th>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                        Priority
                      </th>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                        Status
                      </th>
                      <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase text-right">
                        Admin Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredEmergencyRequests.map((req: any) => (
                      <tr key={req.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="px-4 py-3.5 align-middle">
                          <p className="text-sm font-bold text-foreground">{req.hospitalName}</p>
                          <p className="text-[11px] text-muted-foreground font-mono">REQ ID: {req.id}</p>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <Badge className="text-xs font-black px-2.5 py-1 bg-red-500/10 text-red-600 border border-red-500/20">
                            🩸 {req.bloodGroup}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 text-sm font-bold text-foreground align-middle">
                          {req.unitsRequired} Units
                        </td>

                        <td className="px-4 py-3.5 text-xs text-muted-foreground align-middle">
                          <p className="font-semibold text-foreground">{req.city}</p>
                          <p>{req.state}</p>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <Badge className="text-xs px-2.5 py-1 bg-red-600 text-white font-extrabold animate-pulse">
                            🚨 {req.priority}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <Badge variant="outline" className="text-xs px-2.5 py-1 font-semibold text-amber-600 border-amber-500/30">
                            {req.status}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 text-right space-x-2 align-middle whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-8 px-2.5 font-semibold"
                            onClick={() => setSelectedEmergencyReq(req)}
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" /> View Details
                          </Button>
                          <Button
                            size="sm"
                            className="bg-primary hover:bg-primary/90 text-white text-xs h-8 px-2.5 font-bold"
                            onClick={() => {
                              setAssigningReq(req);
                              setAssignedHospitalId(req.donorHospitalId || "");
                            }}
                          >
                            <Send className="h-3.5 w-3.5 mr-1" /> Assign Hospital
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="text-xs h-8 px-2.5 font-semibold"
                            onClick={() => setMonitoringReq(req)}
                          >
                            <Activity className="h-3.5 w-3.5 mr-1" /> Monitor
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Hospital Status Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-foreground">Hospital Status Table</h2>
          </div>
          <Badge variant="outline" className="font-bold text-xs px-3 py-1">
            {filteredHospitalsTable.length} Hospitals Listed
          </Badge>
        </div>

        <Card className="bg-card border border-border shadow-sm">
          <CardContent className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-border bg-slate-50 dark:bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      Hospital Name
                    </th>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      City
                    </th>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      State
                    </th>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      Blood Units Available
                    </th>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      Active Requests
                    </th>
                    <th className="px-4 py-3 font-semibold text-xs text-foreground tracking-wider uppercase">
                      Last Updated
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredHospitalsTable.map((hosp: any) => (
                    <tr key={hosp.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                      <td className="px-4 py-3.5 align-middle">
                        <p className="text-sm font-bold text-foreground">{hosp.name}</p>
                        <p className="text-[11px] text-muted-foreground font-mono">{hosp.email}</p>
                      </td>

                      <td className="px-4 py-3.5 text-sm font-semibold text-foreground align-middle">
                        {hosp.city}
                      </td>

                      <td className="px-4 py-3.5 text-xs text-muted-foreground align-middle">
                        {hosp.state}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <Badge
                          className={`text-xs px-2.5 py-1 font-semibold ${
                            hosp.status === "Online"
                              ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {hosp.status === "Online" ? "🟢 Online" : "⚪ Offline"}
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <Badge variant="outline" className="text-xs font-bold px-2.5 py-1 text-emerald-600 border-emerald-500/30">
                          {hosp.availableUnits} Units
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5 align-middle text-sm font-semibold text-amber-600">
                        {hosp.activeRequests} Active
                      </td>

                      <td className="px-4 py-3.5 text-xs text-muted-foreground align-middle font-mono">
                        {new Date(hosp.lastUpdated).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MODAL 1: View Emergency Details */}
      <AlertDialog open={!!selectedEmergencyReq} onOpenChange={(open) => !open && setSelectedEmergencyReq(null)}>
        <AlertDialogContent className="max-w-2xl bg-card border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-bold text-red-600 flex items-center gap-2">
              🚨 Emergency Request Details
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Full coordination specs for Request #{selectedEmergencyReq?.id}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {selectedEmergencyReq && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-muted/40 p-3 rounded-xl border border-border">
                <div>
                  <span className="text-muted-foreground font-semibold block">Hospital Name</span>
                  <span className="text-sm font-bold text-foreground">{selectedEmergencyReq.hospitalName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Patient Name</span>
                  <span className="text-sm font-bold text-[#0F75BC]">{selectedEmergencyReq.patientName || selectedEmergencyReq.patientRef || "N/A"}</span>
                </div>
                {(selectedEmergencyReq.patientAge || selectedEmergencyReq.patientGender) && (
                  <div>
                    <span className="text-muted-foreground font-semibold block">Age / Gender</span>
                    <span className="text-xs font-semibold text-foreground">
                      {selectedEmergencyReq.patientAge ? `${selectedEmergencyReq.patientAge} yrs` : "—"} {selectedEmergencyReq.patientGender ? `(${selectedEmergencyReq.patientGender})` : ""}
                    </span>
                  </div>
                )}
                {selectedEmergencyReq.reason && (
                  <div>
                    <span className="text-muted-foreground font-semibold block">Reason for Requirement</span>
                    <span className="text-xs font-medium text-foreground">{selectedEmergencyReq.reason}</span>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground font-semibold block">Required Blood Group</span>
                  <span className="text-sm font-extrabold text-red-600">{selectedEmergencyReq.bloodGroup}</span>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Units Required</span>
                  <span className="text-sm font-bold text-foreground">{selectedEmergencyReq.unitsRequired} Units</span>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Location</span>
                  <span className="font-medium text-foreground">{selectedEmergencyReq.city}, {selectedEmergencyReq.state}</span>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Contact Number</span>
                  <span className="font-semibold text-foreground">{selectedEmergencyReq.contactNumber}</span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-sm text-foreground mb-2">Hospital Responses</h4>
                <div className="max-h-40 overflow-y-auto space-y-2 border border-border rounded-xl p-2 bg-card">
                  {(selectedEmergencyReq.hospitalResponses || []).length === 0 ? (
                    <p className="text-muted-foreground p-2 italic">No responses recorded yet.</p>
                  ) : (
                    selectedEmergencyReq.hospitalResponses.map((hr: any, idx: number) => (
                      <div key={idx} className="p-2 rounded-lg bg-muted/50 flex justify-between items-center text-xs">
                        <div>
                          <p className="font-bold text-foreground">{hr.name}</p>
                          <p className="text-[10px] text-muted-foreground">{hr.city} • {hr.contactStatus}</p>
                        </div>
                        <Badge className="bg-emerald-500/10 text-emerald-600 font-bold">
                          {hr.responseStatus} ({hr.unitsOffered} units)
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <AlertDialogFooter className="pt-2 border-t border-border">
                <AlertDialogCancel className="text-xs h-10">Close</AlertDialogCancel>
              </AlertDialogFooter>
            </div>
          )}
        </AlertDialogContent>
      </AlertDialog>

      {/* MODAL 2: Assign Hospital */}
      <AlertDialog open={!!assigningReq} onOpenChange={(open) => !open && setAssigningReq(null)}>
        <AlertDialogContent className="max-w-xl bg-card border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Send className="h-6 w-6 text-primary" /> Assign Hospital to Request
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Select a target hospital to fulfill emergency requirement for Request #{assigningReq?.id?.slice(-8)}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {assigningReq && (
            <form onSubmit={handleAssignHospitalSubmit} className="space-y-4 text-xs">
              <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/20 text-xs">
                <p className="font-bold text-red-600">
                  Patient Hospital: {assigningReq.hospitalName} ({assigningReq.city})
                </p>
                <p className="font-semibold text-foreground mt-0.5">
                  Needs: {assigningReq.bloodGroup} — {assigningReq.unitsRequired} Units
                </p>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-foreground">Select Hospital to Assign</label>
                <select
                  value={assignedHospitalId}
                  onChange={(e) => setAssignedHospitalId(e.target.value)}
                  required
                  className="w-full text-xs h-11 px-3 rounded-xl border border-border bg-input text-foreground outline-none font-semibold"
                >
                  <option value="">-- Choose Hospital --</option>
                  {(data?.hospitalsTable || []).map((h: any) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city}) — {h.availableUnits} units available
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-foreground">Units Offered / Allocated</label>
                <Input
                  type="number"
                  min={1}
                  max={assigningReq.unitsRequired}
                  value={unitsToAssign}
                  onChange={(e) => setUnitsToAssign(parseInt(e.target.value) || 1)}
                  required
                  className="h-10 text-xs bg-input border border-border"
                />
              </div>

              <AlertDialogFooter className="pt-3 border-t border-border">
                <AlertDialogCancel className="text-xs h-10">Cancel</AlertDialogCancel>
                <Button
                  type="submit"
                  disabled={assigningLoading || !assignedHospitalId}
                  className="bg-primary hover:bg-primary/90 text-white font-bold text-xs h-10 px-6"
                >
                  {assigningLoading ? "Assigning..." : "Assign & Notify Hospital"}
                </Button>
              </AlertDialogFooter>
            </form>
          )}
        </AlertDialogContent>
      </AlertDialog>

      {/* MODAL 3: Monitor Progress */}
      <AlertDialog open={!!monitoringReq} onOpenChange={(open) => !open && setMonitoringReq(null)}>
        <AlertDialogContent className="max-w-xl bg-card border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Activity className="h-6 w-6 text-amber-500" /> Progress Monitor
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Live tracking & dispatch history for Request #{monitoringReq?.id}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {monitoringReq && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-muted/40 p-3 rounded-xl border border-border">
                <div>
                  <span className="text-muted-foreground font-semibold block">Current Status</span>
                  <Badge variant="outline" className="font-bold text-amber-600 mt-1">
                    {monitoringReq.status}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Priority Stage</span>
                  <Badge className="bg-red-600 text-white font-bold mt-1">
                    {monitoringReq.priority}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Created Time</span>
                  <span className="font-mono text-foreground">{new Date(monitoringReq.createdAt).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-muted-foreground font-semibold block">Last Update</span>
                  <span className="font-mono text-foreground">{new Date(monitoringReq.updatedAt).toLocaleString()}</span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-sm text-foreground mb-2">Communication Log History</h4>
                <div className="max-h-48 overflow-y-auto space-y-2 border border-border rounded-xl p-2 bg-card">
                  {(monitoringReq.communicationHistory || []).length === 0 ? (
                    <p className="text-muted-foreground p-2 italic">No communication logs dispatched yet.</p>
                  ) : (
                    monitoringReq.communicationHistory.map((log: any, idx: number) => (
                      <div key={idx} className="p-2 rounded-lg bg-muted/50 space-y-1">
                        <div className="flex justify-between items-center text-[10px]">
                          <Badge variant="outline" className="font-bold">{log.type}</Badge>
                          <span className="font-mono text-muted-foreground">{new Date(log.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-xs text-foreground font-medium">{log.details}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <AlertDialogFooter className="pt-2 border-t border-border">
                <AlertDialogCancel className="text-xs h-10">Close</AlertDialogCancel>
              </AlertDialogFooter>
            </div>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
