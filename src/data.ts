export interface City {
  nameAr: string;
  nameEn: string;
  center: { lat: number; lng: number };
  districts: District[];
}

export interface District {
  nameAr: string;
  nameEn: string;
  lat: number;
  lng: number;
  descriptionAr: string;
}

export interface VehicleType {
  id: 'taxi' | 'tuktuk';
  nameAr: string;
  nameEn: string;
  baseFare: number; // in IQD
  perKmRate: number; // in IQD
  icon: string;
  descriptionAr: string;
  descriptionEn: string;
  etaSimulated: string;
}

export interface PromoCode {
  code: string;
  discountValue: number; // if discountType is 'fixed' (IQD) or 'percentage' (%)
  discountType: 'fixed' | 'percentage';
  maxDiscount?: number; // max discount in IQD for percentage
  descriptionAr: string;
  minFare?: number;
}

export interface Driver {
  id: string;
  nameAr: string;
  rating: number;
  vehicleModelAr: string;
  plateNumberAr: string;
  avatarColor: string;
}

// Iraqi cities and popular districts with real coordinates
export const IRAQI_CITIES: City[] = [
  {
    nameAr: "بغداد",
    nameEn: "Baghdad",
    center: { lat: 33.3128, lng: 44.3615 },
    districts: [
      { nameAr: "المنصور", nameEn: "Al-Mansour", lat: 33.3242, lng: 44.3385, descriptionAr: "شارع الرواد، مول المنصور والمطاعم الراقية" },
      { nameAr: "الكرادة", nameEn: "Al-Karrada", lat: 33.3032, lng: 44.4231, descriptionAr: "شارع الكرادة داخل والمجمعات التجارية" },
      { nameAr: "الجادرية", nameEn: "Al-Jadriyah", lat: 33.2758, lng: 44.3792, descriptionAr: "جامعة بغداد وجسر الجادرية" },
      { nameAr: "الأعظمية", nameEn: "Al-A'dhamiyah", lat: 33.3675, lng: 44.3638, descriptionAr: "ساحة عنتر وجامع الإمام الأعظم" },
      { nameAr: "باب الشرقي", nameEn: "Bab Al-Sharqi", lat: 33.3325, lng: 44.4112, descriptionAr: "ساحة التحرير وحديقة الأمة" },
      { nameAr: "مدينة الصدر", nameEn: "Sadr City", lat: 33.3850, lng: 44.4550, descriptionAr: "المناطق الشعبية النشطة وحركة التك تك الواسعة" },
      { nameAr: "الحارثية", nameEn: "Al-Harthiya", lat: 33.3188, lng: 44.3490, descriptionAr: "شارع الكندي والمراكز الطبية الشهيرة" },
      { nameAr: "الكاظمية", nameEn: "Al-Kadhimiya", lat: 33.3791, lng: 44.3424, descriptionAr: "العتبة الكاظمية المقدسة والأسواق التراثية" }
    ]
  },
  {
    nameAr: "أربيل",
    nameEn: "Erbil",
    center: { lat: 36.1901, lng: 44.0089 },
    districts: [
      { nameAr: "قلعة أربيل والمنطقة التراثية", nameEn: "Erbil Citadel", lat: 36.1912, lng: 44.0094, descriptionAr: "وسط المدينة التاريخي والقيصرية" },
      { nameAr: "عنكاوا", nameEn: "Ankawa", lat: 36.2295, lng: 43.9950, descriptionAr: "المطاعم والمقاهي العصرية شمال أربيل" },
      { nameAr: "پارك سامي عبد الرحمن", nameEn: "Sami Abdulrahman Park", lat: 36.1945, lng: 43.9772, descriptionAr: "أكبر مساحة خضراء ترفيهية" },
      { nameAr: "فاميلي مول وبختياري", nameEn: "Family Mall", lat: 36.1824, lng: 43.9650, descriptionAr: "شارع 100م والمراكز التجارية الحديثة" }
    ]
  },
  {
    nameAr: "البصرة",
    nameEn: "Basra",
    center: { lat: 30.5081, lng: 47.7835 },
    districts: [
      { nameAr: "كورنيش شط العرب", nameEn: "Shatt Al-Arab Corniche", lat: 30.5190, lng: 47.8420, descriptionAr: "الممشى السياحي ومقاهي النهر" },
      { nameAr: "العباسية", nameEn: "Al-Abbasiya", lat: 30.5050, lng: 47.8210, descriptionAr: "وسط البصرة التجاري النابض" },
      { nameAr: "الجبيلة", nameEn: "Al-Jubaila", lat: 30.5280, lng: 47.8080, descriptionAr: "شارع الماركات والأسواق الحيوية" },
      { nameAr: "تايمز سكوير مول", nameEn: "Times Square Mall", lat: 30.5312, lng: 47.7950, descriptionAr: "أكبر مركز تسوق بالبصرة" }
    ]
  },
  {
    nameAr: "الموصل",
    nameEn: "Mosul",
    center: { lat: 36.3489, lng: 43.1577 },
    districts: [
      { nameAr: "الزهور والمجموعة الثقافية", nameEn: "Al-Zuhour", lat: 36.3750, lng: 43.1550, descriptionAr: "جامعة الموصل والمطاعم الراقية بالجانب الأيسر" },
      { nameAr: "الموصل القديمة", nameEn: "Old Mosul", lat: 36.3412, lng: 43.1250, descriptionAr: "المعالم التراثية والأسواق القديمة بالجانب الأيمن" },
      { nameAr: "الغابات السياحية", nameEn: "Mosul Forests", lat: 36.3780, lng: 43.1160, descriptionAr: "المنطقة الترفيهية العائلية المطلة على دجلة" }
    ]
  },
  {
    nameAr: "النجف الأشرف",
    nameEn: "Najaf",
    center: { lat: 32.0264, lng: 44.3432 },
    districts: [
      { nameAr: "البلدة القديمة", nameEn: "Old Najaf", lat: 32.0018, lng: 44.3302, descriptionAr: "حرم الإمام علي عليه السلام والسوق الكبير" },
      { nameAr: "حي العدالة والروان", nameEn: "Al-Rawan Street", lat: 32.0280, lng: 44.3640, descriptionAr: "شارع الروان الحيوي ومحلات التسوق" },
      { nameAr: "جامعة الكوفة", nameEn: "Kufa University", lat: 32.0310, lng: 44.4010, descriptionAr: "منطقة حيوية لطلاب وموظفي الجامعة" }
    ]
  },
  {
    nameAr: "كربلاء المقدسة",
    nameEn: "Karbala",
    center: { lat: 32.6160, lng: 44.0249 },
    districts: [
      { nameAr: "ما بين الحرمين", nameEn: "Bayn Al-Haramayn", lat: 32.6164, lng: 44.0324, descriptionAr: "المنطقة المركزية ومحيط العتبات المقدسة" },
      { nameAr: "حي الحسين والسناتر", nameEn: "Al-Senater Street", lat: 32.6080, lng: 44.0150, descriptionAr: "شارع السناتر التجاري والمجمعات والعيادات" }
    ]
  }
];

export const VEHICLE_TYPES: VehicleType[] = [
  {
    id: 'taxi',
    nameAr: "تاكسي أجرة",
    nameEn: "Standard Taxi",
    baseFare: 3000, // 3,000 IQD base fare
    perKmRate: 1000, // 1,000 IQD per KM
    icon: "🚕",
    descriptionAr: "سيارات صالون حديثة ومكيفة (مثل كيا سيراتو، هيونداي إلنترا)، نظيفة ومريحة، تصلح لجميع المسافات.",
    descriptionEn: "Modern AC sedan taxis (Elantra, Cerato, Sunny) perfect for city commutes and comfortable rides.",
    etaSimulated: "3 - 5 دقيقة"
  },
  {
    id: 'tuktuk',
    nameAr: "تكتك TVS هندي",
    nameEn: "Tuk-Tuk TVS",
    baseFare: 1500, // 1,500 IQD base fare (very cheap and common in Iraq)
    perKmRate: 500,  // 500 IQD per KM
    icon: "🛺",
    descriptionAr: "التكتك ذو الثلاث عجلات (TVS الهندي الأصلي)، مثالي للاختناقات المرورية، شوارع بغداد والأسواق المزدحمة.",
    descriptionEn: "Classic 3-wheeler Tuk-Tuk TVS. Fast and agile, best for dodging Iraqi traffic jam in narrow streets.",
    etaSimulated: "1 - 2 دقيقة"
  }
];

export const PROMO_CODES: PromoCode[] = [
  {
    code: "BAGHDAD50",
    discountValue: 50,
    discountType: "percentage",
    maxDiscount: 3000,
    descriptionAr: "خصم 50% لغاية 3,000 دينار عراقي"
  },
  {
    code: "TUKTUK_FREE",
    discountValue: 1500,
    discountType: "fixed",
    descriptionAr: "خصم مباشر 1,500 دينار عراقي (توصيلة تكتك مجانية للرحلات القصيرة)"
  },
  {
    code: "KARWA2026",
    discountValue: 25,
    discountType: "percentage",
    maxDiscount: 5000,
    descriptionAr: "خصم 25% على أي رحلة لغاية 5,000 دينار عراقي بمناسبة عام 2026"
  },
  {
    code: "HALA",
    discountValue: 2000,
    discountType: "fixed",
    descriptionAr: "خصم 2,000 دينار عراقي ترحيبي لرحلتك الأولى"
  }
];

export const SIMULATED_DRIVERS: Driver[] = [
  {
    id: "drv_1",
    nameAr: "أبو مصطفى العراقي",
    rating: 4.9,
    vehicleModelAr: "سايبا صفراء / هيونداي إلنترا",
    plateNumberAr: "بغداد - 48291 أ",
    avatarColor: "bg-amber-500"
  },
  {
    id: "drv_2",
    nameAr: "كابتن حيدر الربيعي",
    rating: 4.8,
    vehicleModelAr: "كيا سيراتو صفراء مكيفة",
    plateNumberAr: "بغداد - 89430 ب",
    avatarColor: "bg-blue-500"
  },
  {
    id: "drv_3",
    nameAr: "أبو جاسم الأسدي",
    rating: 4.9,
    vehicleModelAr: "تكتك TVS هندي أحمر",
    plateNumberAr: "بغداد - 3028 ر (خصوصي)",
    avatarColor: "bg-red-500"
  },
  {
    id: "drv_4",
    nameAr: "سجاد ابن البصرة",
    rating: 4.7,
    vehicleModelAr: "تكتك TVS هندي أسود ملكي",
    plateNumberAr: "البصرة - 12409 هـ",
    avatarColor: "bg-slate-800"
  },
  {
    id: "drv_5",
    nameAr: "كرار الكربلائي",
    rating: 4.95,
    vehicleModelAr: "تويوتا كورولا صفراء حديثة",
    plateNumberAr: "كربلاء - 77291 د",
    avatarColor: "bg-green-600"
  },
  {
    id: "drv_6",
    nameAr: "عماد الموصلي",
    rating: 4.85,
    vehicleModelAr: "هيونداي سوناتا صفراء مريحة",
    plateNumberAr: "نينوى - 93012 ج",
    avatarColor: "bg-amber-600"
  }
];

// Helper to calculate distance in kilometers between two lat-lng coordinates
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return Number(d.toFixed(2));
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

// Generate point on a path at a given fraction (0 to 1)
export function interpolateLatLng(
  p1: { lat: number; lng: number },
  p2: { lat: number; lng: number },
  fraction: number
): { lat: number; lng: number } {
  return {
    lat: p1.lat + (p2.lat - p1.lat) * fraction,
    lng: p1.lng + (p2.lng - p1.lng) * fraction
  };
}
