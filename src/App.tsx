import React, { useState, useEffect, useRef } from 'react';
import {
  IRAQI_CITIES,
  VEHICLE_TYPES,
  PROMO_CODES,
  SIMULATED_DRIVERS,
  calculateDistance,
  interpolateLatLng,
  City,
  District,
  VehicleType,
  PromoCode,
  Driver
} from './data';
import InteractiveMap from './components/InteractiveMap';
import {
  MapPin,
  Navigation,
  Car,
  Star,
  Tag,
  Check,
  Loader,
  AlertCircle,
  X,
  Send,
  Phone,
  Settings,
  Compass,
  Gift,
  Coins,
  MessageCircle,
  ChevronRight,
  Sparkles,
  Map as MapIcon,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Get API Key from Environment
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';

const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY' && API_KEY !== '';

interface ChatMessage {
  sender: 'user' | 'driver';
  text: string;
  time: string;
}

export default function App() {
  // Application Mode Settings
  const [bypassSplash, setBypassSplash] = useState(false);
  const [useGoogleMap, setUseGoogleMap] = useState(hasValidKey);

  // Booking States
  const [selectedCity, setSelectedCity] = useState<City>(IRAQI_CITIES[0]);
  const [pickup, setPickup] = useState<District | null>(IRAQI_CITIES[0].districts[0]);
  const [dropoff, setDropoff] = useState<District | null>(IRAQI_CITIES[0].districts[1]);
  const [vehicleType, setVehicleType] = useState<'taxi' | 'tuktuk'>('taxi');

  // Pricing & Distance States
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [durationMins, setDurationMins] = useState<number>(0);

  // Promo Code States
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoSuccessMsg, setPromoSuccessMsg] = useState('');

  // Ride Status State
  // idle: choosing route, searching: searching driver, matched: driver heading to user,
  // arrived: driver waiting, ongoing: ride in progress, completed: rating screen
  const [rideStatus, setRideStatus] = useState<'idle' | 'searching' | 'matched' | 'arrived' | 'ongoing' | 'completed'>('idle');
  
  // Simulated Driver Details
  const [driver, setDriver] = useState<Driver | null>(null);
  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number } | null>(null);
  const [simPercent, setSimPercent] = useState(0); // 0 to 100% of driver animation progress
  const [etaText, setEtaText] = useState('3 دقائق');

  // Chat/Messaging system with Driver
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // Rating and Feedback States
  const [userStars, setUserStars] = useState(5);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [selectedReviewTag, setSelectedReviewTag] = useState<string>('');

  // Update pickup/dropoff default districts when City changes
  const handleCityChange = (city: City) => {
    setSelectedCity(city);
    setPickup(city.districts[0] || null);
    setDropoff(city.districts[1] || null);
    setRideStatus('idle');
    setDriver(null);
    setDriverPos(null);
  };

  // Recalculate distance and duration when pickup/dropoff changes
  useEffect(() => {
    if (pickup && dropoff) {
      const dist = calculateDistance(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng);
      setDistanceKm(dist);
      // Average speeds: Taxi 40km/h, Tuk-tuk 25km/h in Iraqi traffic
      const speed = vehicleType === 'taxi' ? 40 : 25;
      const calculatedDuration = Math.max(3, Math.ceil((dist / speed) * 60 + 5)); // add base 5 mins for Baghdad traffic
      setDurationMins(calculatedDuration);
    } else {
      setDistanceKm(0);
      setDurationMins(0);
    }
  }, [pickup, dropoff, vehicleType]);

  // Callback from Google Maps routing to use real Google route values if available
  const handleGoogleRouteCalculated = (realDist: number, realDuration: number) => {
    setDistanceKm(Number(realDist.toFixed(1)));
    setDurationMins(realDuration);
  };

  // Pricing Calculations
  const activeVehicleConfig = VEHICLE_TYPES.find(v => v.id === vehicleType) || VEHICLE_TYPES[0];
  const baseFare = activeVehicleConfig.baseFare;
  const distanceFare = Math.round(distanceKm * activeVehicleConfig.perKmRate);
  const subtotalFare = baseFare + distanceFare;

  // Calculate discount value
  let discountAmount = 0;
  if (appliedPromo) {
    if (appliedPromo.discountType === 'fixed') {
      discountAmount = appliedPromo.discountValue;
    } else if (appliedPromo.discountType === 'percentage') {
      discountAmount = Math.round((subtotalFare * appliedPromo.discountValue) / 100);
      if (appliedPromo.maxDiscount) {
        discountAmount = Math.min(discountAmount, appliedPromo.maxDiscount);
      }
    }
  }
  const finalFare = Math.max(0, subtotalFare - discountAmount);

  // Apply Promo Code
  const handleApplyPromo = (code: string) => {
    setPromoError('');
    setPromoSuccessMsg('');
    const found = PROMO_CODES.find(p => p.code.toUpperCase() === code.trim().toUpperCase());
    if (!found) {
      setPromoError('الرمز الترويجي غير صالح. حاول مرة أخرى!');
      return;
    }
    setAppliedPromo(found);
    setPromoSuccessMsg(`تم تطبيق الكود بنجاح! خصم بقيمة ${found.discountType === 'fixed' ? found.discountValue.toLocaleString('ar-IQ') + ' د.ع' : found.discountValue + '%'}`);
    setPromoInput('');
  };

  // Start simulated driver tracking sequence
  const startRideBooking = () => {
    if (!pickup || !dropoff) return;
    setRideStatus('searching');
    setSimPercent(0);

    // Initial chat messages
    setChatMessages([
      { sender: 'driver', text: 'السلام عليكم عيوني، تم استلام طلبك وجاري التوجه إليك.', time: 'الآن' }
    ]);

    // Step 1: Search for driver for 2.5 seconds
    setTimeout(() => {
      // Pick a random driver suited to vehicleType
      const possibleDrivers = SIMULATED_DRIVERS.filter(d => 
        vehicleType === 'tuktuk' ? d.vehicleModelAr.includes('تكتك') : !d.vehicleModelAr.includes('تكتك')
      );
      const selectedDriver = possibleDrivers[Math.floor(Math.random() * possibleDrivers.length)] || SIMULATED_DRIVERS[0];
      setDriver(selectedDriver);
      setRideStatus('matched');

      // Set initial driver position slightly offset from pickup
      setDriverPos({
        lat: pickup.lat + 0.006,
        lng: pickup.lng - 0.005
      });
    }, 2500);
  };

  // Simulated Driver Movement Engine
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (rideStatus === 'matched' && driverPos && pickup) {
      // Driver moves towards pickup
      let currentStep = 0;
      const totalSteps = 25;

      const driverStartPos = {
        lat: pickup.lat + 0.006,
        lng: pickup.lng - 0.005
      };

      interval = setInterval(() => {
        currentStep += 1;
        const fraction = currentStep / totalSteps;
        const nextPos = interpolateLatLng(driverStartPos, pickup, fraction);
        setDriverPos(nextPos);
        
        // Dynamic ETA message
        const remainingMinutes = Math.ceil(3 * (1 - fraction));
        setEtaText(remainingMinutes > 0 ? `${remainingMinutes} دقيقة` : 'أقل من دقيقة');

        if (currentStep >= totalSteps) {
          clearInterval(interval);
          setRideStatus('arrived');
          setEtaText('وصل السائق!');
          // Add driver chat message
          setChatMessages(prev => [
            ...prev,
            { sender: 'driver', text: 'حبيبي الغالي أنا بالانتظار بنقطة الانطلاق، وموجود التبريد إذا حاب تشغله ❄️', time: 'الآن' }
          ]);
        }
      }, 400);
    } else if (rideStatus === 'ongoing' && pickup && dropoff) {
      // Ride starts: driver moves from pickup to dropoff
      let currentStep = 0;
      const totalSteps = 45;

      interval = setInterval(() => {
        currentStep += 1;
        const fraction = currentStep / totalSteps;
        const nextPos = interpolateLatLng(pickup, dropoff, fraction);
        setDriverPos(nextPos);
        setSimPercent(Math.round(fraction * 100));

        // Dynamic ETA
        const remainingMinutes = Math.ceil(durationMins * (1 - fraction));
        setEtaText(remainingMinutes > 0 ? `${remainingMinutes} دقيقة` : 'وصلنا تقريباً');

        if (currentStep >= totalSteps) {
          clearInterval(interval);
          setRideStatus('completed');
          setRatingSubmitted(false);
          setUserStars(5);
          setSelectedReviewTag('');
        }
      }, 400);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [rideStatus]);

  // Start Trip manually when passenger boards
  const handleStartTrip = () => {
    setRideStatus('ongoing');
    setSimPercent(0);
    setChatMessages(prev => [
      ...prev,
      { sender: 'driver', text: 'على بركة الله توكلنا، انطلقت الرحلة. طريق السلامة إن شاء الله.', time: 'الآن' }
    ]);
  };

  // Predefined Chat Replies with humorous/warm Iraqi dialect
  const handleSendPredefinedMessage = (msgText: string, replyText: string) => {
    const timeNow = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
    setChatMessages(prev => [
      ...prev,
      { sender: 'user', text: msgText, time: timeNow }
    ]);

    setTimeout(() => {
      setChatMessages(prev => [
        ...prev,
        { sender: 'driver', text: replyText, time: timeNow }
      ]);
    }, 1500);
  };

  // Custom User typed message handler
  const handleSendCustomMessage = () => {
    if (!chatInput.trim()) return;
    const timeNow = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
    const userMsg = chatInput;
    setChatMessages(prev => [
      ...prev,
      { sender: 'user', text: userMsg, time: timeNow }
    ]);
    setChatInput('');

    // Generate smart Iraqi driver response
    setTimeout(() => {
      const driverReplies = [
        "تدلل عيوني صار، ثواني وأكون يمك لا تشيل هم.",
        "يا هلا بيك عيني، مسافة الطريق وجاي.",
        "أهلاً بيك يا طيب، سيارتي صفراء واضحة جداً قرب موقعك.",
        "تدلل قلبي، الكروة سهلة والرحلة ممتازة إن شاء الله."
      ];
      const randomReply = driverReplies[Math.floor(Math.random() * driverReplies.length)];
      setChatMessages(prev => [
        ...prev,
        { sender: 'driver', text: randomReply, time: timeNow }
      ]);
    }, 1500);
  };

  // Iraqi rating tags
  const reviewTags = vehicleType === 'taxi' 
    ? ["مكيف ثلج ❄️", "سياقة هادئة 😌", "أخلاق عالية 🤝", "سيارة نظيفة ✨"] 
    : ["تكتك سريع ⚡️", "صاحب غيرة وكفو 💪", "موسيقى حلوة 🎵", "تخلص من الازدحام 🛺"];

  // Google Maps Splash Screen requirement check
  // If API Key is missing and we haven't bypassed it, show the required screen
  if (!hasValidKey && !bypassSplash) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans text-right" dir="rtl">
        <style dangerouslySetInnerHTML={{ __html: `body { background-color: #020617; }` }} />
        <div className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
          {/* Neon background decorations */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl"></div>

          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-amber-500/10 text-amber-400 mb-4 border border-amber-500/20 text-5xl">
              🚕
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight font-sans">كروة العراق للتاكسي والتكتك</h1>
            <p className="text-gray-400 text-sm mt-2">يرجى تهيئة مفتاح خرائط جوجل لتشغيل ميزات التتبع الكاملة</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-6 mb-6">
            <h2 className="text-amber-400 font-bold text-lg mb-3 flex items-center gap-2 font-sans">
              <Settings className="w-5 h-5 animate-spin-slow text-amber-500" />
              خطوات تفعيل خرائط جوجل (Google Maps API Key):
            </h2>
            <ul className="space-y-4 text-gray-300 text-sm">
              <li className="flex items-start gap-2">
                <span className="bg-amber-500/20 text-amber-400 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold font-mono mt-0.5">1</span>
                <div>
                  احصل على مفتاح مجاني من منصة جوجل للخرائط عبر الرابط التالي:
                  <a href="https://console.cloud.google.com/google/maps-apis/start?utm_campaign=gmp-code-assist-ais" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline block mt-1 font-mono">
                    console.cloud.google.com/...
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-amber-500/20 text-amber-400 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold font-mono mt-0.5">2</span>
                <div>
                  عند ظهور نافذة <b>"Enter your environment variable to continue"</b> المنبثقة، الصق مفتاح الـ API الخاص بك واضغط على زر <b>Enter</b>.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-amber-500/20 text-amber-400 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold font-mono mt-0.5">3</span>
                <div>
                  <b>يدوياً:</b> افتح الإعدادات (أيقونة الترس ⚙️ في الزاوية العلوية اليمنى) ← اختر <b>Secrets</b> ← اكتب الاسم <code>GOOGLE_MAPS_PLATFORM_KEY</code> ثم اضغط Enter ← الصق المفتاح واضغط Enter مرة أخرى.
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="bg-emerald-500/10 text-emerald-400 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold font-mono mt-0.5">4</span>
                <div className="text-emerald-400">
                  سيعيد التطبيق البناء التلقائي فور إدخال المفتاح مباشرة. لا داعي لتحديث الصفحة يدوياً.
                </div>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <button
              id="bypass-splash-btn"
              onClick={() => setBypassSplash(true)}
              className="w-full bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold py-4 px-6 rounded-xl transition duration-200 cursor-pointer text-center text-base shadow-lg shadow-amber-500/10 hover:shadow-amber-500/20 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5 text-slate-900" />
              المتابعة بالوضع التجريبي العراقي (خرائط محاكاة تفاعلية) 🛺🧪
            </button>
            <p className="text-xs text-gray-500 text-center">
              * ملاحظة: يتيح لك وضع المحاكاة تجربة التطبيق بالكامل وحساب الكروة بالدينار وتتبع حركة السائق على خريطة متطورة مصممة خصيصاً لمدن العراق حتى لو لم تملك مفتاح خرائط حالياً.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col" dir="rtl">
      
      {/* Dynamic Floating Toast for Promos */}
      <AnimatePresence>
        {promoSuccessMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-4 right-4 md:left-auto md:right-4 bg-emerald-600 text-white px-6 py-4 rounded-xl shadow-2xl border border-emerald-500 z-50 flex items-center justify-between gap-4 max-w-md"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-700 rounded-lg">
                <Check className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold">{promoSuccessMsg}</p>
            </div>
            <button onClick={() => setPromoSuccessMsg('')} className="text-white hover:text-emerald-100">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header */}
      <header id="main-header" className="bg-white border-b border-gray-200 sticky top-0 z-40 px-4 py-3 md:py-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-3xl md:text-4xl">🚕</span>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-1.5 font-sans">
                كروة العراق
                <span className="text-xs bg-amber-500/10 text-amber-700 px-2.5 py-1 rounded-full border border-amber-500/20 font-bold">
                  تاكسي وتكتك 🛺
                </span>
              </h1>
              <p className="text-[10px] md:text-xs text-gray-500">حساب الأجرة العادلة والتتبع المباشر بالدينار العراقي 🇮🇶</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Maps Source Toggle */}
            {hasValidKey && (
              <div className="hidden sm:flex items-center bg-gray-100 p-1 rounded-lg border border-gray-200 text-xs">
                <button
                  onClick={() => setUseGoogleMap(true)}
                  className={`px-3 py-1.5 rounded-md font-bold transition-all duration-200 ${
                    useGoogleMap ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  خرائط جوجل
                </button>
                <button
                  onClick={() => setUseGoogleMap(false)}
                  className={`px-3 py-1.5 rounded-md font-bold transition-all duration-200 ${
                    !useGoogleMap ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  خريطة المحاكاة
                </button>
              </div>
            )}
            
            <div className="bg-emerald-50 text-emerald-800 border border-emerald-100 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1">
              <Coins className="w-4 h-4 text-emerald-600" />
              دينار عراقي (IQD)
            </div>
          </div>
        </div>
      </header>

      {/* Main Grid Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Left Side: Booking / Status Module */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          <AnimatePresence mode="wait">
            {/* STATE 1: IDLE - Ride Configuration */}
            {rideStatus === 'idle' && (
              <motion.div
                key="config-view"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex flex-col gap-5"
              >
                <div>
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Compass className="w-5 h-5 text-amber-500" />
                    احسب الكروة واحجز الآن
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">اختر المحافظة ونقطة الانطلاق والوجهة لحساب تسعيرة الكروة الحقيقية بالعراق.</p>
                </div>

                {/* 1. City Selector */}
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-2">المحافظة النشطة:</label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-2">
                    {IRAQI_CITIES.map(city => (
                      <button
                        key={city.nameEn}
                        onClick={() => handleCityChange(city)}
                        className={`py-2 px-1 rounded-xl text-xs font-bold border transition duration-150 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          selectedCity.nameEn === city.nameEn
                            ? 'bg-amber-500/10 border-amber-500 text-amber-900 shadow-xs'
                            : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <span className="text-lg">
                          {city.nameEn === 'Baghdad' ? '🏰' : city.nameEn === 'Erbil' ? '🏔️' : '🌴'}
                        </span>
                        {city.nameAr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Route Selectors */}
                <div className="grid grid-cols-1 gap-4 bg-slate-50 p-4 rounded-xl border border-gray-200/60 relative">
                  <div className="absolute right-7 top-[34px] bottom-[34px] w-0.5 border-r-2 border-dashed border-gray-300 pointer-events-none"></div>
                  
                  {/* From Selector */}
                  <div className="flex items-start gap-3 relative z-10">
                    <div className="bg-emerald-100 text-emerald-800 p-1.5 rounded-lg shrink-0 mt-1">
                      <MapPin className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-gray-500 mb-1">من وين (موقع الانطلاق):</label>
                      <select
                        value={pickup?.nameAr || ''}
                        onChange={(e) => setPickup(selectedCity.districts.find(d => d.nameAr === e.target.value) || null)}
                        className="w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs font-bold text-gray-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        {selectedCity.districts.map(d => (
                          <option key={d.nameAr} value={d.nameAr}>
                            {d.nameAr} - {d.descriptionAr}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* To Selector */}
                  <div className="flex items-start gap-3 relative z-10">
                    <div className="bg-rose-100 text-rose-800 p-1.5 rounded-lg shrink-0 mt-1">
                      <Navigation className="w-4 h-4 text-rose-600 rotate-45" />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-gray-500 mb-1">لوين (وجهة الوصول):</label>
                      <select
                        value={dropoff?.nameAr || ''}
                        onChange={(e) => setDropoff(selectedCity.districts.find(d => d.nameAr === e.target.value) || null)}
                        className="w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs font-bold text-gray-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        {selectedCity.districts.map(d => (
                          <option key={d.nameAr} value={d.nameAr}>
                            {d.nameAr} - {d.descriptionAr}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 3. Vehicle Type Picker (Taxi vs Tuk-Tuk) */}
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-2">اختر فئة التوصيل:</label>
                  <div className="grid grid-cols-2 gap-3">
                    {VEHICLE_TYPES.map(v => (
                      <button
                        key={v.id}
                        onClick={() => setVehicleType(v.id as 'taxi' | 'tuktuk')}
                        className={`relative p-4 rounded-xl border text-right transition duration-150 cursor-pointer flex flex-col gap-1.5 ${
                          vehicleType === v.id
                            ? v.id === 'taxi'
                              ? 'bg-amber-500/10 border-amber-500 text-amber-950 ring-1 ring-amber-500/30'
                              : 'bg-teal-50/20 border-teal-600 text-teal-950 ring-1 ring-teal-600/30'
                            : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-3xl">{v.icon}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            vehicleType === v.id
                              ? v.id === 'taxi' ? 'bg-amber-400 text-amber-950' : 'bg-teal-600 text-white'
                              : 'bg-gray-100 text-gray-500'
                          }`}>
                            {v.etaSimulated}
                          </span>
                        </div>
                        <span className="text-sm font-bold mt-1 block">{v.nameAr}</span>
                        <p className="text-[10px] text-gray-500 leading-normal line-clamp-2">
                          {v.descriptionAr}
                        </p>
                        <div className="border-t border-gray-200/50 mt-2 pt-1.5 flex items-center justify-between text-xs font-bold">
                          <span className="text-gray-500">بداية العداد:</span>
                          <span className={vehicleType === v.id ? v.id === 'taxi' ? 'text-amber-700' : 'text-teal-700' : 'text-gray-800'}>
                            {v.baseFare.toLocaleString('ar-IQ')} د.ع
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Promo Code / Discounts Section */}
                <div className="border-t border-gray-100 pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-gray-700 flex items-center gap-1">
                      <Tag className="w-4 h-4 text-rose-500" />
                      إضافة الخصومات والكوبونات:
                    </label>
                    {appliedPromo && (
                      <button
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoSuccessMsg('');
                        }}
                        className="text-[10px] font-bold text-rose-600 hover:underline flex items-center gap-0.5"
                      >
                        <X className="w-3 h-3" /> حذف الكود
                      </button>
                    )}
                  </div>

                  {/* Promo Input & Apply Button */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="أدخل رمز الخصم (مثال: BAGHDAD50)"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      className="flex-1 bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs font-bold focus:outline-none focus:border-amber-500 text-left font-mono"
                    />
                    <button
                      onClick={() => handleApplyPromo(promoInput)}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-lg text-xs transition duration-150 cursor-pointer"
                    >
                      تطبيق
                    </button>
                  </div>

                  {promoError && (
                    <p className="text-rose-600 text-[10px] font-bold mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {promoError}
                    </p>
                  )}

                  {/* Quick Offers Tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {PROMO_CODES.map(p => (
                      <button
                        key={p.code}
                        onClick={() => handleApplyPromo(p.code)}
                        className={`text-[10px] px-2.5 py-1 rounded-full border flex items-center gap-1 font-bold transition duration-150 cursor-pointer ${
                          appliedPromo?.code === p.code
                            ? 'bg-emerald-500/10 border-emerald-500 text-emerald-800'
                            : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        <Gift className="w-3 h-3 text-rose-500" />
                        {p.code}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Detailed Invoice breakdown & Call Action */}
                <div className="bg-amber-500/5 rounded-xl border border-amber-500/20 p-4 mt-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                    <span>المسافة التقديرية للرحلة:</span>
                    <span className="font-mono text-gray-800 font-bold">{distanceKm} كم</span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                    <span>زمن الرحلة التقريبي:</span>
                    <span className="font-mono text-gray-800 font-bold">{durationMins} دقيقة</span>
                  </div>
                  
                  <hr className="border-gray-200/60" />

                  <div className="space-y-1.5 text-xs text-gray-600 font-medium">
                    <div className="flex justify-between">
                      <span>الأجرة الأساسية (العداد):</span>
                      <span className="font-mono">{baseFare.toLocaleString('ar-IQ')} د.ع</span>
                    </div>
                    <div className="flex justify-between">
                      <span>أجرة المسافة المقطوعة:</span>
                      <span className="font-mono">+{distanceFare.toLocaleString('ar-IQ')} د.ع</span>
                    </div>
                    {appliedPromo && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>الخصم المطبق ({appliedPromo.code}):</span>
                        <span className="font-mono">-{discountAmount.toLocaleString('ar-IQ')} د.ع</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-dashed border-amber-500/30 pt-2.5 mt-1 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-gray-500 block">صافي الأجرة الإجمالية (الكروة):</span>
                      {appliedPromo && (
                        <span className="text-[10px] text-gray-400 line-through">
                          {(subtotalFare).toLocaleString('ar-IQ')} د.ع
                        </span>
                      )}
                    </div>
                    <span className="text-xl md:text-2xl font-black text-amber-950 font-sans tracking-tight">
                      {finalFare.toLocaleString('ar-IQ')} <span className="text-xs font-bold">د.ع</span>
                    </span>
                  </div>
                </div>

                {/* Request Button */}
                <button
                  id="confirm-ride-btn"
                  onClick={startRideBooking}
                  disabled={!pickup || !dropoff}
                  className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-gray-300 text-white font-extrabold py-3.5 px-6 rounded-xl transition duration-150 cursor-pointer shadow-lg hover:shadow-slate-900/15 text-center text-sm flex items-center justify-center gap-2"
                >
                  تأكيد حجز كروة الـ {vehicleType === 'taxi' ? 'تاكسي 🚕' : 'تكتك 🛺'}
                </button>
              </motion.div>
            )}

            {/* STATE 2: SEARCHING DRIVER */}
            {rideStatus === 'searching' && (
              <motion.div
                key="searching-view"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl border border-gray-200/80 p-8 shadow-sm flex flex-col items-center text-center gap-6"
              >
                <div className="relative flex items-center justify-center w-28 h-28">
                  <div className="absolute inset-0 rounded-full border-4 border-amber-500/10 animate-pulse"></div>
                  <div className="absolute inset-2 rounded-full border-2 border-amber-500/30 animate-spin-slow"></div>
                  <Loader className="w-10 h-10 text-amber-500 animate-spin" />
                </div>

                <div>
                  <h3 className="text-lg font-bold text-gray-900 font-sans">جاري البحث عن كابتن قريب...</h3>
                  <p className="text-xs text-gray-500 mt-2 max-w-xs leading-relaxed">
                    نقوم بالاتصال بأقرب سائق {vehicleType === 'taxi' ? 'تاكسي' : 'تكتك TVS'} في منطقة {pickup?.nameAr} لحساب الكروة العادلة.
                  </p>
                </div>

                <div className="w-full bg-slate-50 border border-gray-200/60 p-4 rounded-xl text-xs text-gray-600 italic leading-relaxed text-right flex items-start gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-800 block not-italic mb-1">هل تعلم؟</span>
                    {vehicleType === 'taxi' 
                      ? "جميع كباتن تاكسي كروة ملتزمون بالأسعار المحددة وتوفير التكييف لراحتك على مدار الرحلة."
                      : "التكتك TVS الهندي هو الحل الأسرع لتفادي ازدحامات بغداد الخانقة في الشوارع الفرعية الضيقة!"}
                  </div>
                </div>

                <button
                  onClick={() => setRideStatus('idle')}
                  className="text-xs text-gray-400 hover:text-rose-600 font-bold transition duration-150"
                >
                  إلغاء الطلب والعودة للخلف
                </button>
              </motion.div>
            )}

            {/* STATE 3 & 4: MATCHED & ARRIVED (Driver Details & Chat) */}
            {(rideStatus === 'matched' || rideStatus === 'arrived' || rideStatus === 'ongoing') && driver && (
              <motion.div
                key="driver-tracking-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex flex-col gap-4"
              >
                {/* Header Driver Status */}
                <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-amber-400 font-bold block uppercase tracking-wider font-mono">حالة الرحلة المباشرة</span>
                    <h4 className="text-sm font-bold mt-1 font-sans">
                      {rideStatus === 'matched' && `الكابتن يقترب منك (يصل خلال ${etaText})`}
                      {rideStatus === 'arrived' && "وصل الكابتن لنقطة الانطلاق! 🟢"}
                      {rideStatus === 'ongoing' && `الرحلة مستمرة (${simPercent}% تم قطعها)`}
                    </h4>
                  </div>
                  <div className="text-2xl">{vehicleType === 'taxi' ? '🚕' : '🛺'}</div>
                </div>

                {/* Driver Profile Details */}
                <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-200/40">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full ${driver.avatarColor} text-white flex items-center justify-center font-black text-lg shadow-sm font-sans`}>
                      {driver.nameAr.charAt(0)}
                    </div>
                    <div>
                      <h5 className="font-bold text-gray-900 text-sm">{driver.nameAr}</h5>
                      <span className="text-[11px] text-gray-500 font-mono font-bold flex items-center gap-1 mt-0.5">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        {driver.rating}
                      </span>
                    </div>
                  </div>
                  <div className="text-left">
                    <span className="bg-amber-400/10 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-amber-400/30 block mb-1">
                      {driver.vehicleModelAr}
                    </span>
                    <span className="text-xs font-bold text-gray-800 block font-sans" dir="ltr">
                      {driver.plateNumberAr}
                    </span>
                  </div>
                </div>

                {/* Active Ride Progress bar for ongoing */}
                {rideStatus === 'ongoing' && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-gray-100">
                    <div className="flex justify-between text-xs font-bold text-gray-600 mb-1.5">
                      <span>المسار متبقي: {Math.max(0, Number((distanceKm * (1 - simPercent / 100)).toFixed(1)))} كم</span>
                      <span>{etaText}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-amber-500 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${simPercent}%` }}
                      ></div>
                    </div>
                  </div>
                )}

                {/* Iraqi driver action buttons */}
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    onClick={() => setChatOpen(!chatOpen)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 px-4 rounded-xl text-xs transition duration-150 cursor-pointer flex items-center justify-center gap-1.5 border border-slate-200"
                  >
                    <MessageCircle className="w-4 h-4 text-slate-600" />
                    مراسلة السائق
                    {chatMessages.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                    )}
                  </button>
                  <a
                    href="tel:07700000000"
                    onClick={(e) => {
                      e.preventDefault();
                      alert(`محاكاة اتصال هاتفي مع الكابتن ${driver.nameAr}... الرقم: 0770XXXXXXX`);
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 px-4 rounded-xl text-xs transition duration-150 cursor-pointer flex items-center justify-center gap-1.5 border border-slate-200"
                  >
                    <Phone className="w-4 h-4 text-slate-600" />
                    اتصال هاتفي
                  </a>
                </div>

                {/* Collapsible Direct Chat Interface */}
                {chatOpen && (
                  <div className="border border-gray-200 rounded-xl p-3 bg-slate-50 flex flex-col gap-2 mt-1">
                    <div className="flex justify-between items-center pb-2 border-b border-gray-200/60 mb-1">
                      <span className="text-xs font-bold text-slate-800">محادثة سريعة مع الكابتن</span>
                      <button onClick={() => setChatOpen(false)} className="text-gray-400 hover:text-gray-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Predefined replies tailored for Iraq */}
                    <div className="flex flex-wrap gap-1 mb-2">
                      <button
                        onClick={() => handleSendPredefinedMessage("أنا واقف عند باب صيدلية الهلال 🏥", "صار غالي، ثواني وأكون يمك لا تتحرك")}
                        className="text-[10px] bg-white border border-gray-200 rounded-lg px-2 py-1 hover:bg-gray-50 text-gray-700 font-bold"
                      >
                        أنا عند صيدلية الهلال
                      </button>
                      <button
                        onClick={() => handleSendPredefinedMessage("حبيبي كابتن شغل تبريد فدوة 🥵", "تدلل عيوني، من عيني الثنين شغلتلك اياه عالي!")}
                        className="text-[10px] bg-white border border-gray-200 rounded-lg px-2 py-1 hover:bg-gray-50 text-gray-700 font-bold"
                      >
                        شغّل التبريد فدوة
                      </button>
                      <button
                        onClick={() => handleSendPredefinedMessage("شلون الطريق يمك؟ ازدحام؟ 🚗🚙", "شوارع بغداد ميتة ازدحام، بس راح ألوف من فروع ضيقة وأجيك بسرعة!")}
                        className="text-[10px] bg-white border border-gray-200 rounded-lg px-2 py-1 hover:bg-gray-50 text-gray-700 font-bold"
                      >
                        أكو ازدحام بالطريق؟
                      </button>
                    </div>

                    {/* Messages Body */}
                    <div className="max-h-[140px] overflow-y-auto space-y-2 py-1">
                      {chatMessages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`flex flex-col max-w-[80%] rounded-lg p-2.5 text-xs ${
                            m.sender === 'user'
                              ? 'bg-slate-900 text-white mr-auto'
                              : 'bg-white border border-gray-200 text-gray-800 ml-auto'
                          }`}
                        >
                          <p className="leading-relaxed font-sans">{m.text}</p>
                          <span className="text-[9px] opacity-75 mt-1 text-left block">{m.time}</span>
                        </div>
                      ))}
                    </div>

                    {/* Chat Input */}
                    <div className="flex gap-1.5 mt-1 pt-2 border-t border-gray-200/50">
                      <input
                        type="text"
                        placeholder="اكتب رسالة للكابتن..."
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendCustomMessage()}
                        className="flex-1 bg-white border border-gray-200 rounded-lg py-1.5 px-3 text-xs font-bold focus:outline-none"
                      />
                      <button
                        onClick={handleSendCustomMessage}
                        className="bg-amber-500 text-slate-950 p-2 rounded-lg hover:bg-amber-600 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 transform rotate-180" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Ride state control button for simulation flow */}
                <div className="border-t border-gray-100 pt-3 mt-1">
                  {rideStatus === 'arrived' ? (
                    <button
                      id="start-trip-btn"
                      onClick={handleStartTrip}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 rounded-xl text-xs transition duration-150 cursor-pointer text-center flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" /> صعدت للسيارة - ابدأ الرحلة الآن 🚦
                    </button>
                  ) : rideStatus === 'matched' ? (
                    <div className="text-center text-xs text-gray-500 py-1 font-bold animate-pulse">
                      * جاري تحريك السائق المباشر باتجاهك على الخريطة...
                    </div>
                  ) : (
                    <div className="text-center text-xs text-gray-500 py-1 font-bold animate-pulse">
                      * السائق متوجه الآن إلى وجهتك: {dropoff?.nameAr}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    if (confirm("هل أنت متأكد من إلغاء الرحلة؟")) {
                      setRideStatus('idle');
                      setDriver(null);
                      setDriverPos(null);
                    }
                  }}
                  className="text-xs text-rose-600 hover:underline font-bold text-center mt-2"
                >
                  إلغاء الرحلة بالكامل
                </button>
              </motion.div>
            )}

            {/* STATE 5: COMPLETED & RATING */}
            {rideStatus === 'completed' && driver && (
              <motion.div
                key="completed-view"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm flex flex-col items-center text-center gap-5"
              >
                <div className="w-16 h-16 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center text-3xl shadow-xs">
                  🎉
                </div>

                <div>
                  <h3 className="text-lg font-bold text-gray-900 font-sans">الحمد لله على السلامة! وصلت وجهتك</h3>
                  <p className="text-xs text-gray-500 mt-1.5">تم إنهاء الرحلة بنجاح. كروتك الإجمالية هي:</p>
                  <span className="text-2xl font-black text-emerald-700 mt-2 block font-sans">
                    {finalFare.toLocaleString('ar-IQ')} د.ع
                  </span>
                </div>

                {/* Rating Card */}
                <div className="w-full bg-slate-50 border border-gray-200/60 p-4 rounded-xl flex flex-col items-center gap-3">
                  <span className="text-xs font-bold text-gray-600">كيف كانت تجربتك مع الكابتن {driver.nameAr}؟</span>
                  
                  {/* Rating Stars */}
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        onClick={() => {
                          if (!ratingSubmitted) setUserStars(star);
                        }}
                        className={`text-2xl transition duration-150 cursor-pointer ${
                          star <= userStars ? 'text-amber-400 scale-110' : 'text-gray-300'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>

                  {/* Iraqi Feedback Tags */}
                  {!ratingSubmitted && (
                    <div className="flex flex-wrap justify-center gap-1.5 mt-1">
                      {reviewTags.map(tag => (
                        <button
                          key={tag}
                          onClick={() => setSelectedReviewTag(tag)}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition duration-150 cursor-pointer ${
                            selectedReviewTag === tag
                              ? 'bg-amber-400/20 border-amber-500 text-amber-900'
                              : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {ratingSubmitted ? (
                    <p className="text-xs text-emerald-600 font-bold mt-1">شكرًا لتقييمك الكريم! كروتك القادمة ستكون أفضل بالتأكيد.</p>
                  ) : (
                    <button
                      onClick={() => setRatingSubmitted(true)}
                      className="mt-2 bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-slate-800 transition duration-150 cursor-pointer"
                    >
                      إرسال التقييم
                    </button>
                  )}
                </div>

                <button
                  onClick={() => {
                    setRideStatus('idle');
                    setDriver(null);
                    setDriverPos(null);
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-3 px-6 rounded-xl text-xs transition duration-150 cursor-pointer"
                >
                  حجز كروة جديدة 🚕✨
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* Static informational box about Iraqi Karwa rates */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm text-xs space-y-2">
            <h4 className="font-bold text-gray-800 flex items-center gap-1">
              <Info className="w-4 h-4 text-amber-500" />
              حول تسعيرة الكروة في العراق:
            </h4>
            <p className="text-gray-500 leading-relaxed">
              تمت برمجة التطبيق بالاعتماد على تسعيرة الكروة الحقيقية السائدة في بغداد وباقي المحافظات:
            </p>
            <ul className="list-disc list-inside space-y-1 text-gray-500 pr-2">
              <li><b>تاكسي صالون مكيف:</b> عداد البداية ٣,٠٠٠ د.ع + ١,٠٠٠ د.ع لكل كيلومتر.</li>
              <li><b>تكتك TVS هندي:</b> عداد البداية ١,٥٠٠ د.ع + ٥٠٠ د.ع لكل كيلومتر.</li>
            </ul>
          </div>

        </div>

        {/* Right Side: Maps Frame and Active Visual Dashboard */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-white p-2 rounded-2xl border border-gray-200/80 shadow-xs flex-1 flex flex-col justify-between items-stretch">
            
            {/* Interactive map display wrapper */}
            <div className="flex-1 relative overflow-hidden rounded-xl">
              <InteractiveMap
                apiKey={API_KEY}
                useGoogleMap={useGoogleMap}
                selectedCity={selectedCity}
                pickup={pickup}
                dropoff={dropoff}
                vehicleType={vehicleType}
                rideStatus={rideStatus}
                driverPos={driverPos}
                driver={driver}
                onRouteCalculated={handleGoogleRouteCalculated}
              />
            </div>

            {/* Quick Map controller bar */}
            <div className="flex justify-between items-center px-2 py-3 border-t border-gray-100 mt-2 text-xs text-gray-500 font-bold">
              <div className="flex items-center gap-1.5">
                <MapIcon className="w-4 h-4 text-slate-500" />
                <span>
                  {useGoogleMap ? "وضع الخرائط: خرائط جوجل الرسمية" : "وضع الخرائط: محاكاة المتجهات التفاعلية لمدن العراق"}
                </span>
              </div>
              
              {hasValidKey && (
                <button
                  onClick={() => setUseGoogleMap(!useGoogleMap)}
                  className="text-[11px] text-amber-600 hover:underline cursor-pointer"
                >
                  تغيير محرك الخريطة 🔄
                </button>
              )}
            </div>

          </div>
        </div>

      </main>

      {/* Elegant Footer */}
      <footer className="bg-slate-900 text-slate-400 py-6 border-t border-slate-800 text-center text-xs mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
          <p>© {new Date().getFullYear()} كروة العراق للتاكسي والتكتك. كافة الحقوق محفوظة.</p>
          <div className="flex gap-4">
            <span className="text-gray-500">مطور بحب وبأعلى دقة لجميع الأجهزة الذكية 📱</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
