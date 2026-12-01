import { useState, useEffect } from "react";

import type { BloodRequest } from "@/lib/blood-bank.functions";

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

type CoordinationMapProps = {
  request: BloodRequest;
  matchingDonorsByHospital: MatchingDonorHospital[];
  onNotifyDonor?: (hospitalId: string) => void;
  onContactHospital?: (hospitalId: string, method: "Notification" | "SMS") => void;
};

export function CoordinationMap({
  request,
  matchingDonorsByHospital,
  onNotifyDonor,
  onContactHospital,
}: CoordinationMapProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [MapComponent, setMapComponent] = useState<any>(null);

  useEffect(() => {
    let isMounted = true;
    import("./coordination-map-inner").then((m) => {
      if (isMounted) setMapComponent(() => m.CoordinationMapInner);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  if (!MapComponent) {
    return <div className="h-[450px] w-full animate-pulse bg-muted rounded-2xl border" />;
  }

  return (
    <MapComponent
      request={request}
      matchingDonorsByHospital={matchingDonorsByHospital}
      onNotifyDonor={onNotifyDonor}
      onContactHospital={onContactHospital}
    />
  );
}
