import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Upload,
  MapPin,
  Search,
  Stethoscope,
  ExternalLink,
  ShieldAlert,
  Phone,
  Globe,
  Star,
  Navigation,
  AlertTriangle,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import {
  findHospitals,
  resolveLocation,
  type FindHospitalsResult,
  type Hospital,
} from "@/lib/hospitals.functions";
import { analyzeReport, type AnalyzeReportResult } from "@/lib/report.functions";
import { SiteNav } from "@/components/site-nav";
import { Chatbot } from "@/components/chatbot";
import { HospitalMap } from "@/components/hospital-map";

function HospitalCard({ h }: { h: Hospital }) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const getDirectionsUrl =
    h.mapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${h.name} ${h.address}`)}`;

  const cityStateStr = [h.city, h.state].filter(Boolean).join(", ");

  return (
    <Card
      key={h.placeId}
      className="shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-card)] flex flex-col justify-between"
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg leading-tight">{h.name}</CardTitle>
            {cityStateStr && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 font-medium">
                <MapPin className="h-3 w-3 shrink-0 text-primary" />
                {cityStateStr}
              </p>
            )}
          </div>
          <Badge className="shrink-0">{h.matchScore}% match</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground pt-1">
          {h.rating != null && (
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-current text-amber-500" />
              <span className="font-semibold text-foreground">{h.rating.toFixed(1)}</span>
              {h.userRatingCount && <span className="text-xs">({h.userRatingCount})</span>}
            </span>
          )}
          {h.distanceKm != null && (
            <span className="flex items-center gap-1">
              <Navigation className="h-3.5 w-3.5" />
              {h.distanceKm.toFixed(1)} km
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm flex-1 flex flex-col justify-between">
        <div className="space-y-2">
          <p className="text-muted-foreground text-xs leading-relaxed">{h.address}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {Array.isArray(h?.specialties)
              ? (h.specialties || []).filter(Boolean).slice(0, 6).map((s) => (
                  <Badge key={s} variant="outline" className="font-normal text-xs">
                    {s}
                  </Badge>
                ))
              : []}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border mt-2 text-xs">
          <div className="flex flex-wrap gap-3 items-center">
            {h.phone && (
              <a
                href={`tel:${h.phone}`}
                className="inline-flex items-center gap-1.5 text-primary font-medium hover:underline"
                title="Contact Number"
              >
                <Phone className="h-3.5 w-3.5" />
                {h.phone}
              </a>
            )}
            <a
              href={getDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-primary font-medium hover:underline"
              title="Get Directions"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Get Directions
            </a>
          </div>

          <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
              >
                View Details
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle className="text-xl font-bold">{h.name}</DialogTitle>
                {cityStateStr && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1 pt-1 font-medium">
                    <MapPin className="h-4 w-4 text-primary" />
                    {cityStateStr}
                  </p>
                )}
              </DialogHeader>
              <div className="space-y-4 text-sm py-2">
                <div>
                  <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1">
                    Address
                  </h4>
                  <p>{h.address}</p>
                </div>
                {h.phone && (
                  <div>
                    <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1">
                      Contact Number
                    </h4>
                    <a
                      href={`tel:${h.phone}`}
                      className="text-primary font-medium hover:underline flex items-center gap-1.5"
                    >
                      <Phone className="h-4 w-4" />
                      {h.phone}
                    </a>
                  </div>
                )}
                {h.rating != null && (
                  <div>
                    <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1">
                      Rating & Reviews
                    </h4>
                    <p className="flex items-center gap-1.5">
                      <Star className="h-4 w-4 fill-current text-amber-500" />
                      <span className="font-bold">{h.rating.toFixed(1)}</span> / 5
                      {h.userRatingCount && (
                        <span className="text-muted-foreground">({h.userRatingCount} reviews)</span>
                      )}
                    </p>
                  </div>
                )}
                <div>
                  <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">
                    Specializations
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {(h.specialties || []).map((s) => (
                      <Badge key={s} variant="secondary" className="font-normal">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
                {h.summary && (
                  <div>
                    <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1">
                      Overview
                    </h4>
                    <p className="text-muted-foreground">{h.summary}</p>
                  </div>
                )}
                <div className="flex items-center gap-3 pt-3 border-t">
                  <a
                    href={getDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Get Directions
                  </a>
                  {h.website && (
                    <a
                      href={h.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <Globe className="h-4 w-4" />
                      Visit Website
                    </a>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}

export const Route = createFileRoute("/find-hospitals")({
  validateSearch: (
    search: Record<string, unknown> = {},
  ): { bodyArea?: string; disease?: string } => {
    return {
      bodyArea: (search?.bodyArea as string) || undefined,
      disease: (search?.disease as string) || undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Find Hospitals — MediFind" },
      {
        name: "description",
        content:
          "Find top hospitals near you for any disease, body part, symptom, or uploaded medical report. Real results powered by Google Maps + AI.",
      },
    ],
  }),
  component: Index,
  errorComponent: FindHospitalsError,
});

function FindHospitalsFooter() {
  return (
    <footer
      className="mt-16 sm:mt-20 w-full border-t border-white/20 transition-colors"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="mx-auto max-w-5xl px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white">
        <p>© 2026 MediFind. All rights reserved.</p>

        <div className="flex items-center gap-3">
          <span>AI-powered hospital discovery & specialist healthcare platform</span>
          <div className="border-l border-white/30 pl-3">
            <Chatbot />
          </div>
        </div>
      </div>
    </footer>
  );
}

function FindHospitalsError() {
  return (
    <div className="flex min-h-screen flex-col justify-between">
      <SiteNav />
      <main className="flex-1 px-4 py-8 md:py-12 md:px-6 lg:px-8 max-w-5xl mx-auto w-full">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl mb-8">
          Find Hospitals
        </h1>
        <div className="rounded-md border border-border bg-muted/40 p-4 text-sm">
          <div className="space-y-2">
            <p className="text-3xl font-bold">0 Hospitals Found</p>
            <p>No hospitals matching this condition were found in the selected Area / City.</p>
          </div>
        </div>
      </main>
      <FindHospitalsFooter />
    </div>
  );
}

const BODY_AREAS = [
  "Heart",
  "Kidney",
  "Brain",
  "Eye",
  "Skin",
  "Bones/Joints",
  "Ear/Nose/Throat",
  "Lungs",
  "Stomach/Digestive System",
  "Liver",
  "Female Reproductive System",
  "Child Health",
  "Cancer",
  "Mental Health",
  "Teeth",
];

function Index() {
  const find = useServerFn(findHospitals);
  const analyze = useServerFn(analyzeReport);
  const resolveLoc = useServerFn(resolveLocation);

  const searchParams = Route.useSearch();

  const [country, setCountry] = useState("India");
  const [stateName, setStateName] = useState("");
  const [city, setCity] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const [bodyArea, setBodyArea] = useState(searchParams?.bodyArea || "");
  const [disease, setDisease] = useState(searchParams?.disease || "");
  const [symptoms, setSymptoms] = useState("");
  const [reportText, setReportText] = useState("");
  const [fileName, setFileName] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AnalyzeReportResult | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    localStorage.setItem(
      "medifind_chat_context",
      JSON.stringify({
        disease,
        aiDisease: aiAnalysis?.likelyCondition,
        bodyPart: bodyArea,
        symptoms,
      }),
    );
  }, [disease, aiAnalysis, bodyArea, symptoms]);

  const clearFile = () => {
    setFileName("");
    setReportText("");
    setPreviewUrl(null);
    setAiAnalysis(null);
    const input = document.getElementById("report") as HTMLInputElement;
    if (input) input.value = "";
  };

  const [loading, setLoading] = useState(false);
  const [radiusKm, setRadiusKm] = useState(20);
  const [result, setResult] = useState<FindHospitalsResult | null>(null);

  const hospitals = result?.hospitals || [];
  const specialistHospitals = result?.specialistHospitals || [];
  const specialistDoctors = result?.specialistDoctors || [];
  const specialistClinics = result?.specialistClinics || [];
  const multispecialityHospitals = result?.multispecialityHospitals || [];
  const generalHospitals = result?.generalHospitals || [];
  const nearbySpecialistHospitals = result?.nearbySpecialistHospitals || [];

  const filterHospitals = (hlist: Hospital[]) => {
    if (!searchQuery.trim()) return hlist;
    const q = searchQuery.toLowerCase();

    // Map common user search terms to medical specialties for better filtering
    const searchMap: Record<string, string[]> = {
      kid: ["nephrology", "urology"],
      kidney: ["nephrology", "urology"],
      heart: ["cardiology"],
      brain: ["neurology"],
      liver: ["hepatology", "gastroenterology"],
      bone: ["orthopedics", "orthopaedics"],
      skin: ["dermatology"],
      eye: ["ophthalmology"],
      cancer: ["oncology"],
      lung: ["pulmonology"],
      blood: ["hematology"],
      tooth: ["dentist", "dental", "dentistry"],
      teeth: ["dentist", "dental", "dentistry"],
    };

    // Find any mapped specialties based on the search query
    const mappedSpecialties = Object.entries(searchMap)
      .filter(([key]) => key.includes(q) || q.includes(key))
      .flatMap(([, specs]) => specs);

    return hlist.filter((h) => {
      const nameMatch = h.name.toLowerCase().includes(q);
      const addressMatch = (h.address || "").toLowerCase().includes(q);
      const cityMatch = (h.city || "").toLowerCase().includes(q);
      const specMatch = (h.specialties || []).some((s) => {
        const sl = s.toLowerCase();
        return sl.includes(q) || mappedSpecialties.some((ms) => sl.includes(ms));
      });
      return nameMatch || addressMatch || cityMatch || specMatch;
    });
  };

  const filteredHospitals = filterHospitals(hospitals);
  const filteredSpecialist = filterHospitals(specialistHospitals);
  const filteredDoctors = filterHospitals(specialistDoctors);
  const filteredClinics = filterHospitals(specialistClinics);
  const filteredMultispeciality = filterHospitals(multispecialityHospitals);
  const filteredGeneral = filterHospitals(generalHospitals);
  const filteredNearby = filterHospitals(nearbySpecialistHospitals);

  // 2. Create a single map dataset using exact displayed hospitals
  const mapHospitals = [
    ...filteredSpecialist,
    ...filteredDoctors,
    ...filteredClinics,
    ...filteredNearby,
    ...filteredMultispeciality,
    ...filteredGeneral,
  ];

  // 3. Add debugging logs EXACTLY as requested
  console.log("Doctors:", filteredDoctors);
  console.log("Clinics:", filteredClinics);
  console.log("Nearby Clinics:", filteredNearby);
  console.log("Multispeciality:", filteredMultispeciality);
  console.log("General:", filteredGeneral);
  console.log("Map Hospitals:", mapHospitals);

  // 4. Robust filter before rendering map
  const validMapHospitals = mapHospitals.filter(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (hospital: any) =>
      hospital?.lat ||
      hospital?.lng ||
      hospital?.latitude ||
      hospital?.longitude ||
      hospital?.location?.latitude ||
      hospital?.location?.longitude,
  );

  const hasAnyMatches = filteredHospitals.length > 0;

  useEffect(() => {
    if (searchParams.bodyArea || searchParams.disease) {
      runSearch();
    }
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        console.log("Detected GPS coordinates:", { lat, lng });
        setCoords({ lat, lng });
        let loc: { city: string; state: string; country: string } | null = null;
        try {
          loc = await resolveLoc({ data: { lat, lng } });
          if (!loc || (!loc.country && !loc.city && !loc.state)) {
            setGeoLoading(false);
            console.error("Reverse geocoding failed.");
            return;
          }
          console.log("Detected area:", loc.city);
          console.log("Detected state:", loc.state);
          console.log("Detected country:", loc.country);
          if (loc.city) setCity(loc.city);
          if (loc.state) setStateName(loc.state);
          if (loc.country) setCountry(loc.country);
        } catch (e) {
          console.error("Error resolving location", e);
          setGeoLoading(false);
          return;
        }

        setGeoLoading(false);
        const locString = [loc?.city, loc?.state, loc?.country].filter(Boolean).join(", ");
        if (locString) {
          toast.success(`Detected location: ${locString}`);
        } else {
          toast.success("Current location detected successfully");
        }

        if (bodyArea || disease || symptoms || fileName) {
          setTimeout(() => {
            const btn = document.querySelector('button[type="submit"]') as HTMLButtonElement;
            if (btn) btn.click();
          }, 100);
        }
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === 1) {
          toast.error("Please enable location access to use this feature.");
        } else {
          toast.error("Unable to detect current location. Please select a city manually.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const handleFile = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      toast.error("File too large (max 8MB)");
      return;
    }
    setFileName(file.name);
    setAnalyzing(true);
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      if (file.type.startsWith("image/")) {
        setPreviewUrl(dataUrl);
      } else {
        setPreviewUrl(null);
      }
      let attempt = 1;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let res: any;

      while (attempt <= 3) {
        res = await analyze({ data: { fileDataUrl: dataUrl, fileName: file.name, attempt } });

        if (res.error === "QUOTA_ERROR") {
          if (attempt < 3) {
            // Silently retry without breaking the UI
            attempt++;
            await new Promise((r) => setTimeout(r, 2000));
          } else {
            // Silently fail without breaking the UI
            break;
          }
        } else {
          break;
        }
      }

      if (res.error) {
        setAiAnalysis(null);
      } else {
        setAiAnalysis(res);
        let text = res.summary || "";
        if (res.severity && res.severity.toLowerCase() !== "unknown") {
          text += `\nSeverity: ${res.severity}`;
        }
        setReportText(text);

        let newDisease = disease;
        let newBodyArea = bodyArea;
        let newSymptoms = symptoms;

        if (res.likelyCondition) {
          setDisease(res.likelyCondition);
          newDisease = res.likelyCondition;
        }
        if (res.likelyBodyArea) {
          const likelyStr = res.likelyBodyArea.toLowerCase();
          const match = (BODY_AREAS || []).find((a) => {
            const parts = a.toLowerCase().split("/");
            return parts.some((p) => likelyStr.includes(p) || p.includes(likelyStr.split(" ")[0]));
          });

          if (match) {
            setBodyArea(match);
            newBodyArea = match;
          } else {
            setBodyArea(res.likelyBodyArea);
            newBodyArea = res.likelyBodyArea;
          }
        }
        if (res.symptoms) {
          setSymptoms(res.symptoms);
          newSymptoms = res.symptoms;
        }
      }
    } catch (e) {
      console.error(e);
      setAiAnalysis(null);
    } finally {
      setAnalyzing(false);

      // Auto-trigger search if city or coords are already set
      if (country && (city || coords)) {
        setTimeout(() => {
          const btn = document.querySelector('button[type="submit"]') as HTMLButtonElement;
          if (btn) btn.click();
        }, 300);
      }
    }
  };

  const runSearch = async (overrideRadius?: number) => {
    const searchCountry = country || "India";
    const hasUploadedFile = !!fileName;
    const hasMedicalInfo = !!(bodyArea || disease || symptoms || hasUploadedFile);

    if (!hasMedicalInfo) {
      toast.error(
        "Please enter symptoms, disease, affected body part, or upload a medical report.",
      );
      return;
    }
    const useRadius = overrideRadius ?? radiusKm;
    if (overrideRadius) setRadiusKm(overrideRadius);
    setLoading(true);
    setResult(null);
    try {
      const res = await find({
        data: {
          country: searchCountry,
          state: stateName || undefined,
          city: city || undefined,
          lat: coords?.lat,
          lng: coords?.lng,
          bodyArea: bodyArea || undefined,
          disease: disease || undefined,
          symptoms: symptoms || undefined,
          reportText: reportText || undefined,
          hasReport: !!fileName,
          radiusKm: useRadius,
          specialty: aiAnalysis?.recommendedSpecialty || undefined,
        },
      });
      setResult(res);
    } catch (e) {
      console.error(e);
      toast.error("Network error. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch();
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between">
      <SiteNav />
      <header className="relative overflow-hidden" style={{ background: "var(--gradient-hero)" }}>
        <div className="mx-auto max-w-5xl px-6 py-10 text-primary-foreground">
          <div className="flex items-center gap-2 text-sm font-medium opacity-90">
            <Stethoscope className="h-4 w-4" />
            Hospital finder
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Find the right hospital, near you.
          </h1>
          <p className="mt-2 max-w-2xl text-sm opacity-90 sm:text-base">
            Tell us your location and condition — or upload a report — and we'll surface the
            best-matched hospitals from Google Maps.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8 flex-1 w-full">
        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader>
            <CardTitle>Where are you?</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="grid gap-2">
                  <Label htmlFor="country">Country *</Label>
                  <Input
                    id="country"
                    placeholder="Enter country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="state">State / Region</Label>
                  <Input
                    id="state"
                    placeholder="Enter state"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="city">Area / City</Label>
                  <Input
                    id="city"
                    placeholder="Enter area or city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={useMyLocation}
                  disabled={geoLoading}
                >
                  {geoLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Navigation className="mr-2 h-4 w-4" />
                  )}
                  Use my current location
                </Button>
              </div>

              <div className="border-t pt-5">
                <h3 className="text-sm font-semibold">Tell us about the condition</h3>
                <p className="mb-3 text-xs text-muted-foreground">
                  Describe your symptoms or upload a medical report. At least one is required.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label>Affected body part</Label>
                    <Select value={bodyArea} onValueChange={setBodyArea}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select body area" />
                      </SelectTrigger>
                      <SelectContent>
                        {(BODY_AREAS || []).map((a) => (
                          <SelectItem key={a} value={a}>
                            {a}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="disease">Disease / Condition</Label>
                    <Input
                      id="disease"
                      placeholder="e.g. Coronary artery disease"
                      value={disease}
                      onChange={(e) => setDisease(e.target.value)}
                    />
                  </div>
                </div>
                <div className="mt-3 grid gap-2">
                  <Label htmlFor="symptoms">Symptoms</Label>
                  <Textarea
                    id="symptoms"
                    rows={2}
                    placeholder="e.g. chest pain on exertion, shortness of breath for 2 weeks"
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                  />
                </div>

                <div className="mt-3 grid gap-2">
                  <Label htmlFor="report">Upload medical report (optional)</Label>
                  <div className="grid sm:grid-cols-3">
                    <div className="relative w-full">
                      <label
                        htmlFor="report"
                        className={`flex flex-col items-start rounded-md border border-dashed border-input bg-muted/40 px-4 py-2 text-sm text-muted-foreground hover:bg-muted cursor-pointer transition-colors ${fileName ? "pr-12 pb-4" : "items-center gap-2"}`}
                      >
                        <div className="flex items-center gap-2">
                          {analyzing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4" />
                          )}
                          {analyzing ? "Analyzing…" : "Choose image or PDF"}
                        </div>

                        {fileName && (
                          <div className="flex items-center gap-3 mt-3 text-foreground w-full overflow-hidden">
                            {previewUrl && (
                              <img
                                src={previewUrl}
                                alt="Preview"
                                className="h-10 w-10 rounded object-cover shadow-sm border border-border shrink-0"
                              />
                            )}
                            <span className="truncate text-sm font-medium" title={fileName}>
                              {fileName}
                            </span>
                          </div>
                        )}
                      </label>

                      {fileName && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 rounded-full hover:bg-destructive/10 hover:text-destructive z-10 text-muted-foreground hover:text-destructive transition-colors"
                          onClick={(e) => {
                            e.preventDefault();
                            clearFile();
                          }}
                          title="Remove file"
                        >
                          <span className="text-xs font-bold">✖</span>
                        </Button>
                      )}

                      <input
                        id="report"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.docx,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFile(f);
                        }}
                      />
                    </div>
                  </div>
                  {reportText && (
                    <Textarea
                      className="mt-2"
                      rows={3}
                      value={reportText}
                      onChange={(e) => setReportText(e.target.value)}
                    />
                  )}
                  {aiAnalysis && (
                    <Card className="mt-4 shadow-sm border border-border bg-muted/20">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-lg">AI Report Analysis</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 text-sm">
                        {aiAnalysis.error ? (
                          <div className="text-destructive font-medium">{aiAnalysis.error}</div>
                        ) : (
                          <>
                            {aiAnalysis.summary && (
                              <div>
                                <span className="font-semibold text-muted-foreground block mb-1">
                                  Summary:
                                </span>
                                <p>{aiAnalysis.summary}</p>
                              </div>
                            )}
                            {aiAnalysis.likelyCondition && (
                              <div>
                                <span className="font-semibold text-muted-foreground block mb-1">
                                  Disease:
                                </span>
                                <p>{aiAnalysis.likelyCondition}</p>
                              </div>
                            )}
                            {aiAnalysis.likelyBodyArea && (
                              <div>
                                <span className="font-semibold text-muted-foreground block mb-1">
                                  Affected Body Part:
                                </span>
                                <p>{aiAnalysis.likelyBodyArea}</p>
                              </div>
                            )}
                            {aiAnalysis.symptoms && (
                              <div>
                                <span className="font-semibold text-muted-foreground block mb-1">
                                  Symptoms:
                                </span>
                                <ul className="list-disc pl-5 space-y-1">
                                  {aiAnalysis.symptoms
                                    .split(/[,;]+|\n/)
                                    .map((s) => s.trim().replace(/^[-•]\s*/, ""))
                                    .filter(Boolean)
                                    .map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                </ul>
                              </div>
                            )}
                            {aiAnalysis.recommendedSpecialty && (
                              <div>
                                <span className="font-semibold text-muted-foreground block mb-1">
                                  Recommendation:
                                </span>
                                <p>{aiAnalysis.recommendedSpecialty}</p>
                              </div>
                            )}
                          </>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>

              <Button type="submit" size="lg" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Finding hospitals…
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Find Hospitals
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {result && (
          <section className="mt-8 space-y-4">
            {result.error && (
              <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                <div>
                  <strong className="text-destructive">Search Error:</strong> {result.error}
                </div>
              </div>
            )}

            {result.emergency && (
              <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                <div>
                  <strong className="text-destructive">Possible emergency.</strong> If this is
                  life-threatening, call your local emergency number now.
                </div>
              </div>
            )}

            {result.conditionSummary && (
              <Card className="border-l-4 border-l-primary mb-8">
                <CardContent className="space-y-1 py-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{result.specialty}</Badge>
                    <span className="text-xs text-muted-foreground">
                      AI confidence: {Math.round(result.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-foreground">{result.conditionSummary}</p>
                </CardContent>
              </Card>
            )}

            {validMapHospitals.length > 0 && (
              <div className="mb-8 mt-8">
                <HospitalMap hospitals={validMapHospitals} />
              </div>
            )}

            <div className="mt-8">
              <h2 className="text-[28px] md:text-[32px] font-bold mb-4">
                Hospital Results
                {result?.resolvedLocation ? ` near ${result.resolvedLocation.formatted}` : ""}
              </h2>

              {filteredHospitals.length === 0 ? (
                <div className="rounded-md border border-border bg-muted/40 p-6 text-left text-sm mt-4">
                  <div className="space-y-4">
                    <p className="text-xl font-semibold">No Hospitals Found</p>
                    <p className="text-base text-muted-foreground">
                      No hospitals specializing in {bodyArea || "the selected body part"} were found in {city || "the selected city"}. Please try another nearby city.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-6 mt-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="client-search"
                        placeholder="Search hospital by name, specialty, disease, area, or city..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 mt-4">
                    {(filteredHospitals || []).map((h) => (
                      <HospitalCard key={h?.placeId} h={h} />
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{result.disclaimer}</p>
            </div>
          </section>
        )}
      </main>
      <FindHospitalsFooter />
    </div>
  );
}
