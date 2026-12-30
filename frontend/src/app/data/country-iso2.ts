/**
 * ISO 3166-1 numeric → alpha-2 lookup for every country in COUNTRIES[].
 * Alpha-2 codes are what https://flagcdn.com uses for flag images.
 */
export const ISO_NUMERIC_TO_ALPHA2: Record<string, string> = {
  // Asia
  '004': 'af',
  // Europe
  '008': 'al', '020': 'ad', '040': 'at', '056': 'be', '070': 'ba',
  '100': 'bg', '112': 'by', '191': 'hr', '196': 'cy', '203': 'cz',
  '208': 'dk', '233': 'ee', '246': 'fi', '250': 'fr', '268': 'ge',
  '276': 'de', '300': 'gr', '336': 'va', '348': 'hu', '352': 'is',
  '372': 'ie', '380': 'it', '398': 'kz', '417': 'kg', '428': 'lv',
  '438': 'li', '440': 'lt', '442': 'lu', '470': 'mt', '498': 'md',
  '492': 'mc', '499': 'me', '528': 'nl', '578': 'no', '616': 'pl',
  '620': 'pt', '642': 'ro', '643': 'ru', '674': 'sm', '688': 'rs',
  '703': 'sk', '705': 'si', '724': 'es', '752': 'se', '756': 'ch',
  '762': 'tj', '795': 'tm', '792': 'tr', '804': 'ua', '807': 'mk',
  '826': 'gb', '860': 'uz', '051': 'am', '031': 'az', '048': 'bh',
  // Asia
  '050': 'bd', '064': 'bt', '096': 'bn', '104': 'mm', '116': 'kh',
  '144': 'lk', '156': 'cn', '158': 'tw', '196-cy': 'cy', '356': 'in',
  '360': 'id', '364': 'ir', '368': 'iq', '376': 'il', '392': 'jp',
  '400': 'jo', '408': 'kp', '410': 'kr', '414': 'kw', '418': 'la',
  '422': 'lb', '458': 'my', '462': 'mv', '496': 'mn', '512': 'om',
  '524': 'np', '586': 'pk', '604': 'pe', '608': 'ph', '634': 'qa',
  '682': 'sa', '690': 'sc', '702': 'sg', '704': 'vn', '760': 'sy',
  '764': 'th', '784': 'ae', '860-uz': 'uz', '275': 'ps',
  '887': 'ye',
  // Africa
  '012': 'dz', '024': 'ao', '072': 'bw', '108': 'bi', '120': 'cm',
  '132': 'cv', '140': 'cf', '148': 'td', '174': 'km', '178': 'cg',
  '180': 'cd', '204': 'bj', '218': 'ec', '226': 'gq', '231': 'et',
  '232': 'er', '262': 'dj', '266': 'ga', '270': 'gm', '288': 'gh',
  '324': 'gn', '384': 'ci', '404': 'ke', '426': 'ls', '430': 'lr',
  '434': 'ly', '450': 'mg', '454': 'mw', '466': 'ml', '478': 'mr',
  '480': 'mu', '504': 'ma', '508': 'mz', '516': 'na', '562': 'ne',
  '566': 'ng', '646': 'rw', '678': 'st', '686': 'sn', '694': 'sl',
  '706': 'so', '710': 'za', '728': 'ss', '729': 'sd', '748': 'sz',
  '768': 'tg', '788': 'tn', '800': 'ug', '818': 'eg', '834': 'tz',
  '854': 'bf', '894': 'zm', '624': 'gw',
  '716': 'zw',
  // Americas
  '028': 'ag', '032': 'ar', '044': 'bs', '052': 'bb', '060': 'bm',
  '068': 'bo', '076': 'br', '084': 'bz', '124': 'ca', '152': 'cl',
  '170': 'co', '188': 'cr', '192': 'cu', '212': 'dm', '214': 'do',
  '222': 'sv', '308': 'gd', '320': 'gt', '328': 'gy', '332': 'ht',
  '340': 'hn', '388': 'jm', '484': 'mx', '558': 'ni', '591': 'pa',
  '600': 'py', '604-pe': 'pe', '630': 'pr', '659': 'kn', '662': 'lc',
  '670': 'vc', '740': 'sr', '780': 'tt', '858': 'uy', '840': 'us',
  '862': 've',
  // Oceania
  '036': 'au', '242': 'fj', '296': 'ki', '520': 'nr', '584': 'mh', '554': 'nz',
  '540': 'nc', '548': 'vu', '570': 'nu', '580': 'mp', '583': 'fm',
  '585': 'pw', '598': 'pg', '626': 'tl', '706-so': 'so', '772': 'tk',
  '776': 'to', '798': 'tv', '882': 'ws', '090': 'sb',
};

/** Returns the 2-letter ISO alpha-2 (lowercase) for a given numeric ISO code, or null. */
export function iso2For(numericId: string): string | null {
  return ISO_NUMERIC_TO_ALPHA2[numericId] ?? null;
}

/** Returns the flag image URL (flagcdn CDN) for a numeric ISO code. */
/**
 * Per-country flag URL overrides — for countries where flagcdn.com either lacks
 * or uses an outdated version of the flag. Each entry is the canonical,
 * Wikimedia Commons-hosted image of the current (de facto) national flag.
 */
export const FLAG_URL_OVERRIDES: Record<string, string> = {
  // Afghanistan — flagcdn serves the current (post-2021) flag of the Islamic Emirate.
  // We still use a direct override because the Wikimedia URL used earlier had hotlink restrictions.
  // flagcdn w320: proven-loading pastel-CDN entry.
  '004': 'https://flagcdn.com/w320/af.png',
};

export function flagUrlFor(numericId: string, widthPx: number = 320): string | null {
  const override = FLAG_URL_OVERRIDES[numericId];
  if (override) return override;
  const iso2 = iso2For(numericId);
  return iso2 ? `https://flagcdn.com/w${widthPx}/${iso2}.png` : null;
}
