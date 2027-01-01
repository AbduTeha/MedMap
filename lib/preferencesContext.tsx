import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

export type AppLanguage = 'en' | 'am'
export type AppTheme = 'light' | 'dark'

const TRANSLATIONS = {
  en: {
    skipToContent: 'Skip to main content',
    brandSubtitle: 'Medicine availability finder',
    navFind: 'Find Medicines',
    navHelp: 'Help & FAQ',
    navPharmacyPortal: 'Pharmacy Portal',
    navPharmacyDash: 'Pharmacy Dashboard',
    navAdmin: 'Admin',
    navAdminConsole: 'Admin Console',
    navCustomerSignIn: 'Customer Sign In',
    navRegister: 'Register',
    navSignOut: 'Sign out',
    navLight: 'Light',
    navDark: 'Dark',
    searchPlaceholder: 'Search by brand or generic name (e.g. Amoxicillin, Paracetamol)...',
    useGps: 'Use my GPS',
    usingGps: 'Using GPS',
    pinOnMap: 'Pin on map',
    cancelPinning: 'Cancel pinning',
    viewList: 'List',
    viewMap: 'Map',
    verifiedListings: 'Verified pharmacy listings',
    verifiedNetwork: 'Verified Pharmacy Network',
    heroTitle: 'Check medicine availability before you travel',
    heroSubtitle: 'Search by brand or generic name to see verified pharmacies, reported stock levels, prices, and update times.',
    approvedPharmacies: 'Approved pharmacies',
    catalogMedicines: 'Catalog medicines',
    all: 'All',
    inStock: 'In Stock',
    lowStock: 'Low Stock',
    outOfStock: 'Out of Stock',
    notConfirmed: 'Not Confirmed',
    totalVerified: 'Total Verified',
    allAreas: 'All Areas',
    sortNearest: 'Sort: Nearest',
    sortPrice: 'Sort: Lowest Price',
    sortName: 'Sort: Pharmacy Name (A–Z)',
    sourceGps: 'Your GPS',
    sourceMap: 'Pinned spot',
    sourceDefault: 'City center',
    disclaimer: 'MedMap reports pharmacy stock availability only and does not provide medical advice, diagnosis, or drug substitutions.',
    checkingInventory: 'Checking verified pharmacy inventories...',
    noMatchFilters: 'No pharmacies match these filters',
    tryChangingFilters: 'Try changing the availability filter or area selection.',
    openNow: 'Open now',
    closed: 'Closed',
    notListedYet: 'Not listed by this pharmacy yet',
    callToConfirm: 'call to confirm',
    price: 'Price',
    notListed: 'Not listed',
    reportedQty: 'Reported qty',
    directions: 'Directions',
    reportInaccurate: 'Report inaccurate info',
    savedFavorites: 'Saved Favorites',
    recentSearches: 'Recent Searches',
    clear: 'Clear',
    quickLookups: 'Quick medicine lookups',
    quickLookupsDesc: 'Choose a common medicine below or type any brand or generic name above.',
    noMedicineFound: 'No medicine found with this name. Check the spelling or try another name.',
    didYouMean: 'Did you mean (verified catalog matches)?',
    save: 'Save',
    saved: 'Saved',
    rxRequired: 'Rx Required',
    verified: 'Verified',
    mapHintTitle: 'Addis Ababa',
    mapHintDesc: 'Search a medicine to view verified pharmacy locations',
    welcomeBack: 'Welcome back',
    signIn: 'Sign In',
    emailAddress: 'Email address',
    password: 'Password',
    forgotPassword: 'Forgot password?',
    createAccount: 'Create Account',
    helpTitle: 'How MedMap Works',
    helpSubtitle: 'MedMap helps you check reported medicine availability at verified pharmacies before you travel.',
    helpSearchTitle: 'Searching for a medicine',
    helpStatusesTitle: 'Understanding stock statuses',
    helpReportTitle: 'Reporting inaccurate information',
    helpPharmacyTitle: 'For Pharmacies',
    helpRxTitle: 'What does "Rx" mean?',
    helpSafetyTitle: 'Medical Information Notice',
  },
  am: {
    skipToContent: 'ወደ ዋናው ይዘት ይሂዱ',
    brandSubtitle: 'የመድኃኒት መገኛ መፈለጊያ',
    navFind: 'መድኃኒት ፈልግ',
    navHelp: 'እርዳታ እና ጥያቄዎች',
    navPharmacyPortal: 'የፋርማሲ መግቢያ',
    navPharmacyDash: 'የፋርማሲ ዳሽቦርድ',
    navAdmin: 'አስተዳዳሪ',
    navAdminConsole: 'የአስተዳዳሪ ገጽ',
    navCustomerSignIn: 'ይግቡ',
    navRegister: 'ይመዝገቡ',
    navSignOut: 'ውጣ',
    navLight: 'ብርሃን',
    navDark: 'ጨለማ',
    searchPlaceholder: 'በብራንድ ወይም በጄኔሪክ ስም ይፈልጉ (ለምሳሌ አሞክሲሲሊን፣ ፓራሲታሞል)...',
    useGps: 'የእኔን GPS ተጠቀም',
    usingGps: 'GPS በስራ ላይ',
    pinOnMap: 'በካርታ ላይ ምረጥ',
    cancelPinning: 'መምረጥ ሰርዝ',
    viewList: 'ዝርዝር',
    viewMap: 'ካርታ',
    verifiedListings: 'የተረጋገጡ ፋርማሲዎች',
    verifiedNetwork: 'የተረጋገጡ ፋርማሲዎች አውታረ መረብ',
    heroTitle: 'ከመሄድዎ በፊት የመድኃኒት መኖርን ያረጋግጡ',
    heroSubtitle: 'የተረጋገጡ ፋርማሲዎችን፣ የመድኃኒት ክምችት፣ ዋጋ እና የተዘመነበትን ጊዜ ለማየት በብራንድ ወይም በጄኔሪክ ስም ይፈልጉ።',
    approvedPharmacies: 'የጸደቁ ፋርማሲዎች',
    catalogMedicines: 'የተመዘገቡ መድኃኒቶች',
    all: 'ሁሉም',
    inStock: 'በክምችት አለ',
    lowStock: 'አነስተኛ ክምችት',
    outOfStock: 'አልቋል',
    notConfirmed: 'ያልተረጋገጠ',
    totalVerified: 'ጠቅላላ የተረጋገጡ',
    allAreas: 'ሁሉም አካባቢዎች',
    sortNearest: 'ደርድር: ቅርብ',
    sortPrice: 'ደርድር: ዝቅተኛ ዋጋ',
    sortName: 'ደርድር: የፋርማሲ ስም',
    sourceGps: 'የእርስዎ GPS',
    sourceMap: 'የተመረጠ ቦታ',
    sourceDefault: 'የከተማ ማዕከል',
    disclaimer: 'MedMap የመድኃኒት ክምችት መረጃን ብቻ ያሳያል፤ የህክምና ምክር፣ ምርመራ ወይም የመድኃኒት ምትክ አይሰጥም።',
    checkingInventory: 'የተረጋገጡ ፋርማሲዎችን ክምችት በመፈተሽ ላይ...',
    noMatchFilters: 'ከእነዚህ ማጣሪያዎች ጋር የሚዛመድ ፋርማሲ የለም',
    tryChangingFilters: 'የሁኔታ ወይም የአካባቢ ማጣሪያውን ለመቀየር ይሞክሩ።',
    openNow: 'አሁን ክፍት ነው',
    closed: 'ዝግ ነው',
    notListedYet: 'በዚህ ፋርማሲ ገና አልተዘረዘረም',
    callToConfirm: 'ለማረጋገጥ ይደውሉ',
    price: 'ዋጋ',
    notListed: 'አልተገለጸም',
    reportedQty: 'የተዘገበ ብዛት',
    directions: 'አቅጣጫ',
    reportInaccurate: 'የተሳሳተ መረጃ ሪፖርት አድርግ',
    savedFavorites: 'የተቀመጡ ተወዳጆች',
    recentSearches: 'የቅርብ ጊዜ ፍለጋዎች',
    clear: 'አጽዳ',
    quickLookups: 'ፈጣን የመድኃኒት ፍለጋ',
    quickLookupsDesc: 'ከታች ያለውን መድኃኒት ይምረጡ ወይም ከላይ ስሙን ይጻፉ።',
    noMedicineFound: 'በዚህ ስም መድኃኒት አልተገኘም። አጻጻፉን ያረጋግጡ ወይም ሌላ ስም ይሞክሩ።',
    didYouMean: 'ምናልባት ይህንን ማለትዎ ነው?',
    save: 'አስቀምጥ',
    saved: 'ተቀምጧል',
    rxRequired: 'በሐኪም ትዕዛዝ',
    verified: 'የተረጋገጠ',
    mapHintTitle: 'አዲስ አበባ',
    mapHintDesc: 'የተረጋገጡ ፋርማሲዎችን ለማየት መድኃኒት ይፈልጉ',
    welcomeBack: 'እንኳን በደህና ተመለሱ',
    signIn: 'ግባ',
    emailAddress: 'ኢሜይል አድራሻ',
    password: 'የይለፍ ቃል',
    forgotPassword: 'የይለፍ ቃል ረሱ?',
    createAccount: 'መለያ ፍጠር',
    helpTitle: 'MedMap እንዴት እንደሚሰራ',
    helpSubtitle: 'MedMap ከመሄድዎ በፊት በተረጋገጡ ፋርማሲዎች የመድኃኒት መኖርን እንዲያረጋግጡ ይረዳዎታል።',
    helpSearchTitle: 'መድኃኒት መፈለግ',
    helpStatusesTitle: 'የክምችት ሁኔታዎችን መረዳት',
    helpReportTitle: 'የተሳሳተ መረጃ ሪፖርት ማድረግ',
    helpPharmacyTitle: 'ለፋርማሲዎች',
    helpRxTitle: '"Rx" ማለት ምን ማለት ነው?',
    helpSafetyTitle: 'የህክምና መረጃ ማሳሰቢያ',
  },
} as const

export type TranslationKey = keyof typeof TRANSLATIONS.en

interface PreferencesContextValue {
  lang: AppLanguage
  theme: AppTheme
  setLang: (lang: AppLanguage) => void
  setTheme: (theme: AppTheme) => void
  toggleTheme: () => void
  t: (key: TranslationKey) => string
}

const PreferencesContext = createContext<PreferencesContextValue>({
  lang: 'en',
  theme: 'light',
  setLang: () => {},
  setTheme: () => {},
  toggleTheme: () => {},
  t: key => TRANSLATIONS.en[key],
})

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>('en')
  const [theme, setThemeState] = useState<AppTheme>('light')

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('medmap_lang')
      if (savedLang === 'en' || savedLang === 'am') {
        setLangState(savedLang)
        document.documentElement.lang = savedLang
      }
      const savedTheme = localStorage.getItem('medmap_theme')
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setThemeState(savedTheme)
        document.documentElement.classList.toggle('dark', savedTheme === 'dark')
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next)
    document.documentElement.lang = next
    try {
      localStorage.setItem('medmap_lang', next)
    } catch {
      // Ignore storage errors
    }
  }, [])

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next)
    document.documentElement.classList.toggle('dark', next === 'dark')
    try {
      localStorage.setItem('medmap_theme', next)
    } catch {
      // Ignore storage errors
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }, [theme, setTheme])

  const t = useCallback((key: TranslationKey) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key], [lang])

  return (
    <PreferencesContext.Provider value={{ lang, theme, setLang, setTheme, toggleTheme, t }}>
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  return useContext(PreferencesContext)
}
