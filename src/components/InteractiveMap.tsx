import React, { useEffect, useState, useRef } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { City, District, VehicleType, Driver, interpolateLatLng } from '../data';
import { MapPin, Navigation, Compass, Landmark } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Marker styles
const PULSE_ANIMATION = `
@keyframes pulse {
  0% { transform: scale(0.9); opacity: 0.6; }
  50% { transform: scale(1.2); opacity: 1; }
  100% { transform: scale(0.9); opacity: 0.6; }
}
.marker-pulse {
  animation: pulse 2s infinite ease-in-out;
}
`;

// Helper component to render directions on the Google Map
function GoogleRouteDisplay({
  origin,
  destination,
  vehicleType,
  driverPosition,
  rideStatus,
  onRouteCalculated
}: {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  vehicleType: 'taxi' | 'tuktuk';
  driverPosition: google.maps.LatLngLiteral | null;
  rideStatus: 'idle' | 'searching' | 'matched' | 'arrived' | 'ongoing' | 'completed';
  onRouteCalculated?: (distanceKm: number, durationMins: number) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!routesLib || !map || !origin || !destination) return;

    // Clear previous polylines
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    routesLib.Route.computeRoutes({
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
    .then(({ routes }) => {
      if (routes?.[0]) {
        const route = routes[0];
        const newPolylines = route.createPolylines();
        
        // Color polyline: yellow for taxi, green/teal for tuk-tuk
        newPolylines.forEach(p => {
          p.setOptions({
            strokeColor: vehicleType === 'taxi' ? '#FBBF24' : '#0D9488',
            strokeOpacity: 0.8,
            strokeWeight: 6,
          });
          p.setMap(map);
        });
        
        polylinesRef.current = newPolylines;

        const distanceKm = (route.distanceMeters || 0) / 1000;
        const durationMins = Math.ceil((route.durationMillis || 0) / 60000);

        if (onRouteCalculated) {
          onRouteCalculated(distanceKm, durationMins);
        }

        if (route.viewport) {
          map.fitBounds(route.viewport);
        }
      }
    })
    .catch(err => {
      console.error("Error computing Google Routes: ", err);
    });

    return () => {
      polylinesRef.current.forEach(p => p.setMap(null));
    };
  }, [routesLib, map, origin, destination, vehicleType]);

  return null;
}

interface InteractiveMapProps {
  apiKey: string;
  useGoogleMap: boolean;
  selectedCity: City;
  pickup: District | null;
  dropoff: District | null;
  vehicleType: 'taxi' | 'tuktuk';
  rideStatus: 'idle' | 'searching' | 'matched' | 'arrived' | 'ongoing' | 'completed';
  driverPos: { lat: number; lng: number } | null;
  driver: Driver | null;
  onRouteCalculated: (distanceKm: number, durationMins: number) => void;
}

export default function InteractiveMap({
  apiKey,
  useGoogleMap,
  selectedCity,
  pickup,
  dropoff,
  vehicleType,
  rideStatus,
  driverPos,
  driver,
  onRouteCalculated
}: InteractiveMapProps) {
  
  // Local state for interactive SVG vector map when Google Map is disabled
  const [svgAnimPercent, setSvgAnimPercent] = useState(0);

  // Trigger smooth progress animation on SVG path
  useEffect(() => {
    let animFrame: number;
    if (rideStatus === 'matched' || rideStatus === 'ongoing') {
      const step = () => {
        setSvgAnimPercent(prev => {
          if (prev >= 100) return 0; // Loop or stay
          return prev + 0.15;
        });
        animFrame = requestAnimationFrame(step);
      };
      animFrame = requestAnimationFrame(step);
    } else {
      setSvgAnimPercent(0);
    }
    return () => cancelAnimationFrame(animFrame);
  }, [rideStatus]);

  // If using Google Maps & has a valid key
  if (useGoogleMap && apiKey) {
    return (
      <div id="google-map-container" className="relative w-full h-full rounded-2xl overflow-hidden border border-gray-100 shadow-inner min-h-[350px] md:min-h-[500px]">
        <style dangerouslySetInnerHTML={{ __html: PULSE_ANIMATION }} />
        <APIProvider apiKey={apiKey} version="weekly">
          <Map
            defaultCenter={selectedCity.center}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            center={pickup ? { lat: pickup.lat, lng: pickup.lng } : selectedCity.center}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
            gestureHandling="greedy"
            disableDefaultUI={false}
          >
            {/* Pickup Marker */}
            {pickup && (
              <AdvancedMarker position={{ lat: pickup.lat, lng: pickup.lng }} title={`نقطة الانطلاق: ${pickup.nameAr}`}>
                <div className="flex flex-col items-center">
                  <div className="bg-emerald-600 text-white p-2 rounded-full shadow-lg flex items-center justify-center border-2 border-white marker-pulse">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <span className="bg-white/90 backdrop-blur-xs text-[11px] font-bold px-2 py-0.5 rounded-sm mt-1 shadow-xs border border-emerald-100 text-emerald-800 font-sans">
                    {pickup.nameAr}
                  </span>
                </div>
              </AdvancedMarker>
            )}

            {/* Dropoff Marker */}
            {dropoff && (
              <AdvancedMarker position={{ lat: dropoff.lat, lng: dropoff.lng }} title={`الوجهة: ${dropoff.nameAr}`}>
                <div className="flex flex-col items-center">
                  <div className="bg-rose-600 text-white p-2 rounded-full shadow-lg flex items-center justify-center border-2 border-white">
                    <Navigation className="w-5 h-5 rotate-45" />
                  </div>
                  <span className="bg-white/90 backdrop-blur-xs text-[11px] font-bold px-2 py-0.5 rounded-sm mt-1 shadow-xs border border-rose-100 text-rose-800 font-sans">
                    {dropoff.nameAr}
                  </span>
                </div>
              </AdvancedMarker>
            )}

            {/* Live Driver Tracking Marker */}
            {driverPos && (rideStatus === 'matched' || rideStatus === 'arrived' || rideStatus === 'ongoing') && (
              <AdvancedMarker position={driverPos} title={driver?.nameAr || "الكابتن"}>
                <div className="flex flex-col items-center">
                  <div className={`w-12 h-12 rounded-full shadow-xl flex items-center justify-center border-3 border-white ${
                    vehicleType === 'taxi' ? 'bg-amber-400 text-gray-900' : 'bg-teal-600 text-white'
                  } relative animate-bounce`}>
                    <span className="text-2xl">{vehicleType === 'taxi' ? '🚕' : '🛺'}</span>
                    <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-sky-500"></span>
                    </span>
                  </div>
                  <span className="bg-gray-900/95 text-white text-[10px] px-2 py-0.5 rounded-md mt-1 shadow-md font-sans font-medium">
                    {driver?.nameAr || 'الكابتن'}
                  </span>
                </div>
              </AdvancedMarker>
            )}

            {/* Dynamic Directions Display */}
            {pickup && dropoff && (
              <GoogleRouteDisplay
                origin={{ lat: pickup.lat, lng: pickup.lng }}
                destination={{ lat: dropoff.lat, lng: dropoff.lng }}
                vehicleType={vehicleType}
                driverPosition={driverPos}
                rideStatus={rideStatus}
                onRouteCalculated={onRouteCalculated}
              />
            )}
          </Map>
        </APIProvider>

        {/* Float Map Badge info */}
        <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-gray-200/50 shadow-md text-xs font-sans text-gray-700 font-bold flex items-center gap-1.5 z-10">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          خريطة جوجل مفعّلة
        </div>
      </div>
    );
  }

  // Fallback Mode: Custom stylized Interactive Vector SVG map of Iraq's cities
  return (
    <div id="vector-map-container" className="relative w-full h-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl min-h-[350px] md:min-h-[500px] flex flex-col justify-between p-4">
      <style dangerouslySetInnerHTML={{ __html: PULSE_ANIMATION }} />
      
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
        backgroundImage: `radial-gradient(#38bdf8 1px, transparent 1px), linear-gradient(to right, #1e293b 1px, transparent 1px), linear-gradient(to bottom, #1e293b 1px, transparent 1px)`,
        backgroundSize: '24px 24px, 48px 48px, 48px 48px'
      }} />

      {/* Header Info */}
      <div className="relative z-10 flex justify-between items-center bg-slate-900/80 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-800/60 shadow-lg">
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-amber-400 animate-spin-slow" />
          <div>
            <div className="text-[11px] text-gray-400">نظام محاكاة الخرائط العراقي الكفوء</div>
            <div className="text-sm font-bold text-white flex items-center gap-1 font-sans">
              مدينة {selectedCity.nameAr} <span className="text-xs text-amber-400">({selectedCity.nameEn})</span>
            </div>
          </div>
        </div>
        <span className="bg-amber-500/15 border border-amber-500/30 text-amber-400 px-2 py-0.5 rounded-md text-[10px] font-bold">
          وضع المحاكاة التفاعلية
        </span>
      </div>

      {/* SVG Canvas Map Display */}
      <div className="relative flex-1 w-full my-4 flex items-center justify-center min-h-[250px]">
        <svg className="w-full h-full max-h-[380px]" viewBox="0 0 500 300" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Simulated Rivers (e.g., Tigris / Euphrates or Shatt Al-Arab) */}
          <path d="M -50,150 Q 150,80 250,160 T 550,120" stroke="#0284c7" strokeWidth="12" strokeLinecap="round" className="opacity-40" />
          <path d="M -50,150 Q 150,80 250,160 T 550,120" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" strokeDasharray="6,4" className="opacity-60" />

          {/* Grid of Main Streets in Iraq */}
          <line x1="0" y1="100" x2="500" y2="100" stroke="#334155" strokeWidth="2" strokeDasharray="3,3" />
          <line x1="0" y1="200" x2="500" y2="200" stroke="#334155" strokeWidth="2" />
          <line x1="150" y1="0" x2="150" y2="300" stroke="#334155" strokeWidth="2" />
          <line x1="350" y1="0" x2="350" y2="300" stroke="#334155" strokeWidth="2" strokeDasharray="3,3" />

          {/* Iraqi Landmarks in background based on City */}
          {selectedCity.nameEn === 'Baghdad' && (
            <>
              {/* Monument / Bridge */}
              <g transform="translate(250,130)" className="opacity-30">
                <path d="M -20,10 A 20,20 0 0,1 20,10" stroke="#fbbf24" strokeWidth="2" fill="none" />
                <rect x="-3" y="10" width="6" height="15" fill="#64748b" />
                <text x="0" y="-5" fill="#cbd5e1" fontSize="9" textAnchor="middle" className="font-sans">نصب الحرية</text>
              </g>
              <g transform="translate(100,50)" className="opacity-25">
                <circle cx="0" cy="0" r="12" fill="#0d9488" />
                <path d="M -15,0 L 15,0" stroke="#0d9488" strokeWidth="3" />
                <text x="0" y="20" fill="#cbd5e1" fontSize="9" textAnchor="middle" className="font-sans">قبة نصب الشهيد</text>
              </g>
            </>
          )}

          {selectedCity.nameEn === 'Erbil' && (
            <g transform="translate(250,110)" className="opacity-35">
              <circle cx="0" cy="0" r="28" stroke="#f59e0b" strokeWidth="3" strokeDasharray="4,2" fill="#1e293b" />
              <circle cx="0" cy="0" r="22" stroke="#d97706" strokeWidth="1" fill="none" />
              <text x="0" y="4" fill="#fbbf24" fontSize="10" fontWeight="bold" textAnchor="middle" className="font-sans">قلعة أربيل</text>
            </g>
          )}

          {selectedCity.nameEn === 'Basra' && (
            <g transform="translate(250,150)" className="opacity-30">
              {/* Shatt Al Arab bridge design */}
              <path d="M-60,10 L60,10 M-40,10 L0,-15 L40,10" stroke="#fbbf24" strokeWidth="2" fill="none" />
              <text x="0" y="25" fill="#cbd5e1" fontSize="9" textAnchor="middle" className="font-sans">جسر شط العرب</text>
            </g>
          )}

          {/* Render All Districts as small neon dots on the simulated map */}
          {selectedCity.districts.map((district, idx) => {
            // Map lat-lng into 500x300 space
            // Lat is roughly 32-36 in Iraq, Lng is roughly 43-47
            // Normalize them locally to have a good spacing layout
            const latMin = Math.min(...selectedCity.districts.map(d => d.lat));
            const latMax = Math.max(...selectedCity.districts.map(d => d.lat));
            const lngMin = Math.min(...selectedCity.districts.map(d => d.lng));
            const lngMax = Math.max(...selectedCity.districts.map(d => d.lng));

            const latRange = latMax - latMin || 1;
            const lngRange = lngMax - lngMin || 1;

            // X-coord corresponds to Lng (width 100 to 400)
            const x = 80 + ((district.lng - lngMin) / lngRange) * 340;
            // Y-coord corresponds to Lat (height 60 to 240, inverted because SVG Y starts at top)
            const y = 240 - ((district.lat - latMin) / latRange) * 180;

            const isPickup = pickup?.nameAr === district.nameAr;
            const isDropoff = dropoff?.nameAr === district.nameAr;

            return (
              <g key={district.nameAr}>
                <circle
                  cx={x}
                  cy={y}
                  r={isPickup || isDropoff ? 6 : 4}
                  fill={isPickup ? "#10b981" : isDropoff ? "#f43f5e" : "#475569"}
                  className={isPickup || isDropoff ? "marker-pulse" : ""}
                />
                <text
                  x={x}
                  y={y - 10}
                  fill={isPickup ? "#34d399" : isDropoff ? "#fb7185" : "#94a3b8"}
                  fontSize="8"
                  fontWeight={isPickup || isDropoff ? "bold" : "normal"}
                  textAnchor="middle"
                  className="font-sans select-none"
                >
                  {district.nameAr}
                </text>
              </g>
            );
          })}

          {/* Draw Route Line if both selected */}
          {pickup && dropoff && (() => {
            const latMin = Math.min(...selectedCity.districts.map(d => d.lat));
            const latMax = Math.max(...selectedCity.districts.map(d => d.lat));
            const lngMin = Math.min(...selectedCity.districts.map(d => d.lng));
            const lngMax = Math.max(...selectedCity.districts.map(d => d.lng));
            const latRange = latMax - latMin || 1;
            const lngRange = lngMax - lngMin || 1;

            const pX = 80 + ((pickup.lng - lngMin) / lngRange) * 340;
            const pY = 240 - ((pickup.lat - latMin) / latRange) * 180;

            const dX = 80 + ((dropoff.lng - lngMin) / lngRange) * 340;
            const dY = 240 - ((dropoff.lat - latMin) / latRange) * 180;

            // Curved path for the ride
            const midX = (pX + dX) / 2 + 30;
            const midY = (pY + dY) / 2 - 30;
            const pathD = `M ${pX},${pY} Q ${midX},${midY} ${dX},${dY}`;

            // Get animated driver coordinates along path
            let driverCurrentX = pX;
            let driverCurrentY = pY;

            // Simplified linear/bezier coordinate interpolation for the driver icon
            if (rideStatus === 'matched' || rideStatus === 'arrived') {
              // Driver heading to Pickup. Let's make it originate from a random point
              const startSimX = pX - 60;
              const startSimY = pY + 40;
              const fraction = Math.min(1, svgAnimPercent / 50); // Speed to pickup is faster
              driverCurrentX = startSimX + (pX - startSimX) * fraction;
              driverCurrentY = startSimY + (pY - startSimY) * fraction;
            } else if (rideStatus === 'ongoing') {
              // Ride is active: pickup to dropoff
              const t = svgAnimPercent / 100; // 0 to 1
              // Quadratic bezier interpolation: (1-t)^2 * P0 + 2(1-t)t * P1 + t^2 * P2
              driverCurrentX = (1 - t) * (1 - t) * pX + 2 * (1 - t) * t * midX + t * t * dX;
              driverCurrentY = (1 - t) * (1 - t) * pY + 2 * (1 - t) * t * midY + t * t * dY;
            } else if (rideStatus === 'completed') {
              driverCurrentX = dX;
              driverCurrentY = dY;
            }

            return (
              <g>
                {/* Underlay glow path */}
                <path
                  d={pathD}
                  stroke={vehicleType === 'taxi' ? "#fbbf24" : "#0d9488"}
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="opacity-20"
                />
                {/* Dashed active route line */}
                <path
                  d={pathD}
                  stroke={vehicleType === 'taxi' ? "#f59e0b" : "#14b8a6"}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="6,4"
                  className="opacity-90"
                />

                {/* Animated Ride Vehicle Marker */}
                {(rideStatus === 'matched' || rideStatus === 'arrived' || rideStatus === 'ongoing') && (
                  <g transform={`translate(${driverCurrentX}, ${driverCurrentY})`}>
                    <circle cx="0" cy="0" r="14" fill="#0f172a" stroke={vehicleType === 'taxi' ? "#fbbf24" : "#14b8a6"} strokeWidth="2" className="filter drop-shadow-lg" />
                    <text x="0" y="5" fontSize="13" textAnchor="middle" className="select-none cursor-default">
                      {vehicleType === 'taxi' ? '🚕' : '🛺'}
                    </text>
                    {/* Pulsing signal halo */}
                    <circle cx="0" cy="0" r="20" stroke={vehicleType === 'taxi' ? "#fbbf24" : "#14b8a6"} strokeWidth="1" strokeDasharray="3,2" className="animate-ping opacity-60" />
                  </g>
                )}
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Footer Info / Status Indicators */}
      <div className="relative z-10 grid grid-cols-3 gap-2 bg-slate-900/90 border border-slate-800/80 p-2.5 rounded-xl text-[11px]">
        <div className="flex flex-col items-center justify-center text-center border-r border-slate-800/80">
          <span className="text-emerald-400 font-sans font-bold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            الانطلاق
          </span>
          <span className="text-white font-medium truncate max-w-[90px]">
            {pickup ? pickup.nameAr : "غير محدد"}
          </span>
        </div>
        <div className="flex flex-col items-center justify-center text-center border-r border-slate-800/80">
          <span className="text-rose-400 font-sans font-bold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
            الوجهة
          </span>
          <span className="text-white font-medium truncate max-w-[90px]">
            {dropoff ? dropoff.nameAr : "غير محدد"}
          </span>
        </div>
        <div className="flex flex-col items-center justify-center text-center">
          <span className="text-amber-400 font-sans font-bold">الفئة المختارة</span>
          <span className="text-white font-bold flex items-center gap-0.5 font-sans">
            {vehicleType === 'taxi' ? '🚕 تاكسي' : '🛺 تكتك'}
          </span>
        </div>
      </div>
    </div>
  );
}
