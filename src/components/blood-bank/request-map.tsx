import { useState, useEffect } from "react";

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

type RequestMapProps = {
  bloodGroup: string;
  requestingHospitalId?: string;
  requestingHospitalName?: string;
  requestingHospitalLat?: number;
  requestingHospitalLng?: number;
  donorHospitals: DonorHospital[];
  selectedHospitalId?: string;
  onSelectHospital: (hospital: DonorHospital) => void;
};

export function RequestMap(props: RequestMapProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [MapComponent, setMapComponent] = useState<any>(null);

  useEffect(() => {
    let isMounted = true;
    import("./request-map-inner").then((m) => {
      if (isMounted) setMapComponent(() => m.RequestMapInner);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  if (!MapComponent) {
    return (
      <div className="h-[480px] w-full animate-pulse bg-muted rounded-2xl border flex items-center justify-center text-muted-foreground text-sm">
        Loading map…
      </div>
    );
  }

  return <MapComponent {...props} />;
}
