import { useState, useEffect } from "react";
import type { Hospital } from "@/lib/hospitals.functions";

export function HospitalMap({ hospitals }: { hospitals: Hospital[] }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [MapComponent, setMapComponent] = useState<any>(null);

  useEffect(() => {
    let isMounted = true;
    import("./hospital-map-inner").then((m) => {
      if (isMounted) setMapComponent(() => m.HospitalMapInner);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  if (!MapComponent) {
    return <div className="h-[500px] w-full animate-pulse bg-muted rounded-lg" />;
  }

  return <MapComponent hospitals={hospitals} />;
}
