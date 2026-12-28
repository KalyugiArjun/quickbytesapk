import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'quickbite_lang';

export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिंदी', short: 'हिं' },
  { code: 'mr', label: 'मराठी', short: 'मरा' },
  { code: 'bn', label: 'বাংলা', short: 'বাং' },
  { code: 'bho', label: 'भोजपुरी', short: 'भो' }
];

const TRANSLATIONS = {
  en: {
    deliverTo: 'Deliver to',
    searchPlaceholder: 'Search street food or stalls...',
    whatCraving: 'What are you craving?',
    dealsForYou: 'Deals for you',
    vendorsNearYou: 'Vendors Near You',
    viewCart: 'View Cart',
    retryGps: 'Retry GPS',
    selectArea: 'Select Area',
    home: 'Home',
    cart: 'Cart',
    saved: 'Saved',
    orders: 'Orders',
    account: 'Account',
    dashboard: 'Dashboard',
    menu: 'Menu',
    earnings: 'Earnings',
    kitchen: 'Kitchen',
    vendorStudio: 'Vendor Studio',
    liveStallControl: 'LIVE STALL CONTROL',
    editStall: 'Edit Stall',
    offers: 'Offers',
    reviews: 'Reviews',
    stallSetup: 'Stall Setup',
    netRevenue: 'Net Revenue',
    totalOrders: 'Total Orders',
    livePreview: 'HomePage Live Preview',
    customize: 'Customize',
    open: 'OPEN',
    closed: 'CLOSED',
    addToCart: 'Add to cart',
    checkout: 'Checkout',
    chooseLang: 'Language'
  },
  hi: {
    deliverTo: 'डिलीवर पता',
    searchPlaceholder: 'स्ट्रीट फूड या ठेला खोजें...',
    whatCraving: 'आज क्या खाने का मन है?',
    dealsForYou: 'आपके लिए खास ऑफर्स',
    vendorsNearYou: 'आपके पास के ठेले',
    viewCart: 'कार्ट देखें',
    retryGps: 'GPS फिर से करें',
    selectArea: 'एरिया चुनें',
    home: 'होम',
    cart: 'कार्ट',
    saved: 'सेव्ड',
    orders: 'ऑर्डर',
    account: 'अकाउंट',
    dashboard: 'डैशबोर्ड',
    menu: 'मेन्यू',
    earnings: 'कमाई',
    kitchen: 'स्टॉल',
    vendorStudio: 'वेंडर स्टूडियो',
    liveStallControl: 'लाइव स्टॉल कंट्रोल',
    editStall: 'स्टॉल एडिट करें',
    offers: 'ऑफर्स',
    reviews: 'रिव्यू',
    stallSetup: 'स्टॉल सेटअप',
    netRevenue: 'कुल कमाई',
    totalOrders: 'कुल ऑर्डर',
    livePreview: 'होमपेज लाइव प्रीव्यू',
    customize: 'कस्टमाइज़',
    open: 'खुला है',
    closed: 'बंद है',
    addToCart: 'कार्ट में जोड़ें',
    checkout: 'चेकआउट',
    chooseLang: 'भाषा'
  },
  mr: {
    deliverTo: 'डिलिव्हरी पत्ता',
    searchPlaceholder: 'स्ट्रीट फूड किंवा स्टॉल शोधा...',
    whatCraving: 'आज काय खावेसे वाटते?',
    dealsForYou: 'तुमच्यासाठी खास ऑफर्स',
    vendorsNearYou: 'तुमच्या जवळचे स्टॉल्स',
    viewCart: 'कार्ट पहा',
    retryGps: 'GPS पुन्हा करा',
    selectArea: 'भाग निवडा',
    home: 'होम',
    cart: 'कार्ट',
    saved: 'सेव्ह',
    orders: 'ऑर्डर्स',
    account: 'खाते',
    dashboard: 'डॅशबोर्ड',
    menu: 'मेनू',
    earnings: 'उत्पन्न',
    kitchen: 'स्टॉल',
    vendorStudio: 'व्हेंडर स्टुडिओ',
    liveStallControl: 'लाईव्ह स्टॉल कंट्रोल',
    editStall: 'स्टॉल बदला',
    offers: 'ऑफर्स',
    reviews: 'रिव्ह्यूज',
    stallSetup: 'स्टॉल सेटअप',
    netRevenue: 'निव्वळ उत्पन्न',
    totalOrders: 'एकूण ऑर्डर्स',
    livePreview: 'होमपेज लाईव्ह प्रीव्ह्यू',
    customize: 'बदल करा',
    open: 'उघडे',
    closed: 'बंद',
    addToCart: 'कार्टमध्ये जोडा',
    checkout: 'चेकआउट',
    chooseLang: 'भाषा'
  },
  bn: {
    deliverTo: 'ডেলিভারি ঠিকানা',
    searchPlaceholder: 'স্ট্রিট ফুড বা দোকান খুঁজুন...',
    whatCraving: 'আজ কী খেতে ইচ্ছে করছে?',
    dealsForYou: 'আপনার জন্য অফার',
    vendorsNearYou: 'আপনার কাছের দোকান',
    viewCart: 'কার্ট দেখুন',
    retryGps: 'GPS আবার চেষ্টা',
    selectArea: 'এলাকা বাছুন',
    home: 'হোম',
    cart: 'কার্ট',
    saved: 'সেভড',
    orders: 'অর্ডার',
    account: 'অ্যাকাউন্ট',
    dashboard: 'ড্যাশবোর্ড',
    menu: 'মেনু',
    earnings: 'আয়',
    kitchen: 'স্টল',
    vendorStudio: 'ভেন্ডর স্টুডিও',
    liveStallControl: 'লাইভ স্টল কন্ট্রোল',
    editStall: 'স্টল এডিট',
    offers: 'অফার',
    reviews: 'রিভিউ',
    stallSetup: 'স্টল সেটআপ',
    netRevenue: 'মোট আয়',
    totalOrders: 'মোট অর্ডার',
    livePreview: 'হোমপেজ লাইভ প্রিভিউ',
    customize: 'কাস্টমাইজ',
    open: 'খোলা',
    closed: 'বন্ধ',
    addToCart: 'কার্টে যোগ করুন',
    checkout: 'চেকআউট',
    chooseLang: 'ভাষা'
  },
  bho: {
    deliverTo: 'कहाँ भेजीं',
    searchPlaceholder: 'स्ट्रीट फूड भा ठेला खोजीं...',
    whatCraving: 'आज का खाये के मन बा?',
    dealsForYou: 'रउआ खातिर ऑफर',
    vendorsNearYou: 'रउआ लगे के ठेला',
    viewCart: 'कार्ट देखीं',
    retryGps: 'GPS फिर से',
    selectArea: 'इलाका चुनीं',
    home: 'होम',
    cart: 'कार्ट',
    saved: 'सेव',
    orders: 'ऑर्डर',
    account: 'खाता',
    dashboard: 'डैशबोर्ड',
    menu: 'मेन्यू',
    earnings: 'कमाई',
    kitchen: 'ठेला',
    vendorStudio: 'वेंडर स्टूडियो',
    liveStallControl: 'लाइव ठेला कंट्रोल',
    editStall: 'ठेला सुधारीं',
    offers: 'ऑफर',
    reviews: 'रिव्यू',
    stallSetup: 'ठेला सेटअप',
    netRevenue: 'कुल कमाई',
    totalOrders: 'कुल ऑर्डर',
    livePreview: 'होमपेज लाइव प्रीव्यू',
    customize: 'बदलीं',
    open: 'खुलल बा',
    closed: 'बंद बा',
    addToCart: 'कार्ट में डालीं',
    checkout: 'ऑर्डर करीं',
    chooseLang: 'भाषा'
  }
};

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return TRANSLATIONS[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'bho' ? 'hi' : lang;
    }
  }, [lang]);

  const setLang = useCallback((code) => {
    if (TRANSLATIONS[code]) {
      setLangState(code);
    }
  }, []);

  const t = useCallback(
    (key, fallback) => {
      return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || fallback || key;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, languages: LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: (key, fallback) => TRANSLATIONS.en[key] || fallback || key,
      languages: LANGUAGES
    };
  }
  return ctx;
};
