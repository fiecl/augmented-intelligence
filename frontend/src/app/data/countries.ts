/**
 * Country lookup keyed by the ISO 3166-1 numeric code (as a string).
 * These numeric codes are what world-atlas's countries-110m.json uses on each feature.
 *
 * Each entry carries: canonical display name, a list of acceptable aliases, and a region.
 * Regions: WORLD matches everything; EUROPE / ASIA / AFRICA / AMERICAS / OCEANIA filter.
 */
export type GeoRegion = 'WORLD' | 'EUROPE' | 'ASIA' | 'AFRICA' | 'AMERICAS' | 'OCEANIA';

export interface CountryMeta {
  id: string;            // ISO numeric code as string, e.g. "840" for USA
  name: string;
  aliases: string[];
  region: Exclude<GeoRegion, 'WORLD'>;
}

export const COUNTRIES: CountryMeta[] = [
  // ===== Europe =====
  { id: '008', name: 'Albania',                  aliases: [],                                            region: 'EUROPE' },
  { id: '020', name: 'Andorra',                  aliases: [],                                            region: 'EUROPE' },
  { id: '040', name: 'Austria',                  aliases: [],                                            region: 'EUROPE' },
  { id: '112', name: 'Belarus',                  aliases: [],                                            region: 'EUROPE' },
  { id: '056', name: 'Belgium',                  aliases: [],                                            region: 'EUROPE' },
  { id: '070', name: 'Bosnia and Herzegovina',   aliases: ['bosnia'],                                    region: 'EUROPE' },
  { id: '100', name: 'Bulgaria',                 aliases: [],                                            region: 'EUROPE' },
  { id: '191', name: 'Croatia',                  aliases: [],                                            region: 'EUROPE' },
  { id: '196', name: 'Cyprus',                   aliases: [],                                            region: 'EUROPE' },
  { id: '203', name: 'Czechia',                  aliases: ['czech republic'],                            region: 'EUROPE' },
  { id: '208', name: 'Denmark',                  aliases: [],                                            region: 'EUROPE' },
  { id: '233', name: 'Estonia',                  aliases: [],                                            region: 'EUROPE' },
  { id: '246', name: 'Finland',                  aliases: [],                                            region: 'EUROPE' },
  { id: '250', name: 'France',                   aliases: [],                                            region: 'EUROPE' },
  { id: '276', name: 'Germany',                  aliases: ['deutschland'],                               region: 'EUROPE' },
  { id: '300', name: 'Greece',                   aliases: [],                                            region: 'EUROPE' },
  { id: '348', name: 'Hungary',                  aliases: [],                                            region: 'EUROPE' },
  { id: '352', name: 'Iceland',                  aliases: [],                                            region: 'EUROPE' },
  { id: '372', name: 'Ireland',                  aliases: [],                                            region: 'EUROPE' },
  { id: '380', name: 'Italy',                    aliases: [],                                            region: 'EUROPE' },
  { id: '428', name: 'Latvia',                   aliases: [],                                            region: 'EUROPE' },
  { id: '440', name: 'Lithuania',                aliases: [],                                            region: 'EUROPE' },
  { id: '442', name: 'Luxembourg',               aliases: [],                                            region: 'EUROPE' },
  { id: '470', name: 'Malta',                    aliases: [],                                            region: 'EUROPE' },
  { id: '498', name: 'Moldova',                  aliases: [],                                            region: 'EUROPE' },
  { id: '499', name: 'Montenegro',               aliases: [],                                            region: 'EUROPE' },
  { id: '528', name: 'Netherlands',              aliases: ['holland', 'the netherlands'],                region: 'EUROPE' },
  { id: '578', name: 'Norway',                   aliases: [],                                            region: 'EUROPE' },
  { id: '616', name: 'Poland',                   aliases: [],                                            region: 'EUROPE' },
  { id: '620', name: 'Portugal',                 aliases: [],                                            region: 'EUROPE' },
  { id: '642', name: 'Romania',                  aliases: [],                                            region: 'EUROPE' },
  { id: '643', name: 'Russia',                   aliases: ['russian federation'],                        region: 'EUROPE' },
  { id: '688', name: 'Serbia',                   aliases: [],                                            region: 'EUROPE' },
  { id: '703', name: 'Slovakia',                 aliases: [],                                            region: 'EUROPE' },
  { id: '705', name: 'Slovenia',                 aliases: [],                                            region: 'EUROPE' },
  { id: '724', name: 'Spain',                    aliases: ['españa', 'espana'],                          region: 'EUROPE' },
  { id: '752', name: 'Sweden',                   aliases: [],                                            region: 'EUROPE' },
  { id: '756', name: 'Switzerland',              aliases: [],                                            region: 'EUROPE' },
  { id: '792', name: 'Turkey',                   aliases: ['türkiye', 'turkiye'],                        region: 'EUROPE' },
  { id: '804', name: 'Ukraine',                  aliases: [],                                            region: 'EUROPE' },
  { id: '826', name: 'United Kingdom',           aliases: ['uk', 'britain', 'great britain', 'england'], region: 'EUROPE' },
  { id: '438', name: 'Liechtenstein',            aliases: [],                                            region: 'EUROPE' },
  { id: '492', name: 'Monaco',                   aliases: [],                                            region: 'EUROPE' },
  { id: '336', name: 'Vatican City',             aliases: ['holy see', 'vatican'],                       region: 'EUROPE' },
  { id: '674', name: 'San Marino',               aliases: [],                                            region: 'EUROPE' },
  { id: '807', name: 'North Macedonia',          aliases: ['macedonia'],                                 region: 'EUROPE' },

  // ===== Asia =====
  { id: '004', name: 'Afghanistan',              aliases: [],                                            region: 'ASIA' },
  { id: '051', name: 'Armenia',                  aliases: [],                                            region: 'ASIA' },
  { id: '031', name: 'Azerbaijan',               aliases: [],                                            region: 'ASIA' },
  { id: '048', name: 'Bahrain',                  aliases: [],                                            region: 'ASIA' },
  { id: '050', name: 'Bangladesh',               aliases: [],                                            region: 'ASIA' },
  { id: '064', name: 'Bhutan',                   aliases: [],                                            region: 'ASIA' },
  { id: '096', name: 'Brunei',                   aliases: ['brunei darussalam'],                         region: 'ASIA' },
  { id: '116', name: 'Cambodia',                 aliases: [],                                            region: 'ASIA' },
  { id: '156', name: 'China',                    aliases: ['peoples republic of china', 'prc'],          region: 'ASIA' },
  { id: '268', name: 'Georgia',                  aliases: [],                                            region: 'ASIA' },
  { id: '356', name: 'India',                    aliases: [],                                            region: 'ASIA' },
  { id: '360', name: 'Indonesia',                aliases: [],                                            region: 'ASIA' },
  { id: '364', name: 'Iran',                     aliases: [],                                            region: 'ASIA' },
  { id: '368', name: 'Iraq',                     aliases: [],                                            region: 'ASIA' },
  { id: '376', name: 'Israel',                   aliases: [],                                            region: 'ASIA' },
  { id: '392', name: 'Japan',                    aliases: ['nippon', 'nihon'],                           region: 'ASIA' },
  { id: '400', name: 'Jordan',                   aliases: [],                                            region: 'ASIA' },
  { id: '398', name: 'Kazakhstan',               aliases: [],                                            region: 'ASIA' },
  { id: '408', name: 'North Korea',              aliases: ['dprk', 'democratic people republic of korea'], region: 'ASIA' },
  { id: '410', name: 'South Korea',              aliases: ['korea', 'republic of korea', 'rok'],          region: 'ASIA' },
  { id: '414', name: 'Kuwait',                   aliases: [],                                            region: 'ASIA' },
  { id: '417', name: 'Kyrgyzstan',               aliases: [],                                            region: 'ASIA' },
  { id: '418', name: 'Laos',                     aliases: [],                                            region: 'ASIA' },
  { id: '422', name: 'Lebanon',                  aliases: [],                                            region: 'ASIA' },
  { id: '458', name: 'Malaysia',                 aliases: [],                                            region: 'ASIA' },
  { id: '462', name: 'Maldives',                 aliases: [],                                            region: 'ASIA' },
  { id: '496', name: 'Mongolia',                 aliases: [],                                            region: 'ASIA' },
  { id: '104', name: 'Myanmar',                  aliases: ['burma'],                                     region: 'ASIA' },
  { id: '524', name: 'Nepal',                    aliases: [],                                            region: 'ASIA' },
  { id: '512', name: 'Oman',                     aliases: [],                                            region: 'ASIA' },
  { id: '586', name: 'Pakistan',                 aliases: [],                                            region: 'ASIA' },
  { id: '275', name: 'Palestine',                aliases: ['palestinian territories', 'west bank'],      region: 'ASIA' },
  { id: '608', name: 'Philippines',              aliases: ['pilipinas'],                                 region: 'ASIA' },
  { id: '634', name: 'Qatar',                    aliases: [],                                            region: 'ASIA' },
  { id: '682', name: 'Saudi Arabia',             aliases: ['ksa'],                                       region: 'ASIA' },
  { id: '702', name: 'Singapore',                aliases: [],                                            region: 'ASIA' },
  { id: '144', name: 'Sri Lanka',                aliases: [],                                            region: 'ASIA' },
  { id: '760', name: 'Syria',                    aliases: ['syrian arab republic'],                      region: 'ASIA' },
  { id: '158', name: 'Taiwan',                   aliases: ['republic of china', 'roc'],                  region: 'ASIA' },
  { id: '762', name: 'Tajikistan',               aliases: [],                                            region: 'ASIA' },
  { id: '764', name: 'Thailand',                 aliases: [],                                            region: 'ASIA' },
  { id: '626', name: 'Timor-Leste',              aliases: ['east timor'],                                region: 'ASIA' },
  { id: '795', name: 'Turkmenistan',             aliases: [],                                            region: 'ASIA' },
  { id: '784', name: 'United Arab Emirates',     aliases: ['uae', 'emirates'],                           region: 'ASIA' },
  { id: '860', name: 'Uzbekistan',               aliases: [],                                            region: 'ASIA' },
  { id: '704', name: 'Vietnam',                  aliases: ['viet nam'],                                  region: 'ASIA' },
  { id: '887', name: 'Yemen',                    aliases: [],                                            region: 'ASIA' },

  // ===== Africa =====
  { id: '012', name: 'Algeria',                  aliases: [],                                            region: 'AFRICA' },
  { id: '024', name: 'Angola',                   aliases: [],                                            region: 'AFRICA' },
  { id: '204', name: 'Benin',                    aliases: [],                                            region: 'AFRICA' },
  { id: '072', name: 'Botswana',                 aliases: [],                                            region: 'AFRICA' },
  { id: '854', name: 'Burkina Faso',             aliases: [],                                            region: 'AFRICA' },
  { id: '132', name: 'Cape Verde',               aliases: ['cabo verde'],                                region: 'AFRICA' },
  { id: '174', name: 'Comoros',                  aliases: ['the comoros'],                               region: 'AFRICA' },
  { id: '262', name: 'Djibouti',                 aliases: [],                                            region: 'AFRICA' },
  { id: '678', name: 'São Tomé and Príncipe',    aliases: ['sao tome', 'sao tome and principe'],         region: 'AFRICA' },
  { id: '690', name: 'Seychelles',               aliases: [],                                            region: 'AFRICA' },
  { id: '108', name: 'Burundi',                  aliases: [],                                            region: 'AFRICA' },
  { id: '120', name: 'Cameroon',                 aliases: [],                                            region: 'AFRICA' },
  { id: '140', name: 'Central African Republic', aliases: ['car'],                                       region: 'AFRICA' },
  { id: '148', name: 'Chad',                     aliases: [],                                            region: 'AFRICA' },
  { id: '178', name: 'Republic of the Congo',    aliases: ['congo', 'congo-brazzaville'],                region: 'AFRICA' },
  { id: '180', name: 'Democratic Republic of the Congo', aliases: ['dr congo', 'drc', 'congo-kinshasa', 'zaire'], region: 'AFRICA' },
  { id: '384', name: "Côte d'Ivoire",            aliases: ['ivory coast', 'cote divoire'],               region: 'AFRICA' },
  { id: '818', name: 'Egypt',                    aliases: [],                                            region: 'AFRICA' },
  { id: '226', name: 'Equatorial Guinea',        aliases: [],                                            region: 'AFRICA' },
  { id: '232', name: 'Eritrea',                  aliases: [],                                            region: 'AFRICA' },
  { id: '748', name: 'Eswatini',                 aliases: ['swaziland'],                                 region: 'AFRICA' },
  { id: '231', name: 'Ethiopia',                 aliases: [],                                            region: 'AFRICA' },
  { id: '266', name: 'Gabon',                    aliases: [],                                            region: 'AFRICA' },
  { id: '270', name: 'Gambia',                   aliases: ['the gambia'],                                region: 'AFRICA' },
  { id: '288', name: 'Ghana',                    aliases: [],                                            region: 'AFRICA' },
  { id: '324', name: 'Guinea',                   aliases: [],                                            region: 'AFRICA' },
  { id: '624', name: 'Guinea-Bissau',            aliases: [],                                            region: 'AFRICA' },
  { id: '404', name: 'Kenya',                    aliases: [],                                            region: 'AFRICA' },
  { id: '426', name: 'Lesotho',                  aliases: [],                                            region: 'AFRICA' },
  { id: '430', name: 'Liberia',                  aliases: [],                                            region: 'AFRICA' },
  { id: '434', name: 'Libya',                    aliases: [],                                            region: 'AFRICA' },
  { id: '450', name: 'Madagascar',               aliases: [],                                            region: 'AFRICA' },
  { id: '454', name: 'Malawi',                   aliases: [],                                            region: 'AFRICA' },
  { id: '466', name: 'Mali',                     aliases: [],                                            region: 'AFRICA' },
  { id: '478', name: 'Mauritania',               aliases: [],                                            region: 'AFRICA' },
  { id: '480', name: 'Mauritius',                aliases: [],                                            region: 'AFRICA' },
  { id: '504', name: 'Morocco',                  aliases: [],                                            region: 'AFRICA' },
  { id: '508', name: 'Mozambique',               aliases: [],                                            region: 'AFRICA' },
  { id: '516', name: 'Namibia',                  aliases: [],                                            region: 'AFRICA' },
  { id: '562', name: 'Niger',                    aliases: [],                                            region: 'AFRICA' },
  { id: '566', name: 'Nigeria',                  aliases: [],                                            region: 'AFRICA' },
  { id: '646', name: 'Rwanda',                   aliases: [],                                            region: 'AFRICA' },
  { id: '686', name: 'Senegal',                  aliases: [],                                            region: 'AFRICA' },
  { id: '694', name: 'Sierra Leone',             aliases: [],                                            region: 'AFRICA' },
  { id: '706', name: 'Somalia',                  aliases: [],                                            region: 'AFRICA' },
  { id: '710', name: 'South Africa',             aliases: ['rsa'],                                       region: 'AFRICA' },
  { id: '728', name: 'South Sudan',              aliases: [],                                            region: 'AFRICA' },
  { id: '729', name: 'Sudan',                    aliases: [],                                            region: 'AFRICA' },
  { id: '834', name: 'Tanzania',                 aliases: [],                                            region: 'AFRICA' },
  { id: '768', name: 'Togo',                     aliases: [],                                            region: 'AFRICA' },
  { id: '788', name: 'Tunisia',                  aliases: [],                                            region: 'AFRICA' },
  { id: '800', name: 'Uganda',                   aliases: [],                                            region: 'AFRICA' },
  { id: '894', name: 'Zambia',                   aliases: [],                                            region: 'AFRICA' },
  { id: '716', name: 'Zimbabwe',                 aliases: [],                                            region: 'AFRICA' },

  // ===== Americas =====
  { id: '032', name: 'Argentina',                aliases: [],                                            region: 'AMERICAS' },
  { id: '028', name: 'Antigua and Barbuda',      aliases: ['antigua'],                                   region: 'AMERICAS' },
  { id: '044', name: 'Bahamas',                  aliases: ['the bahamas'],                               region: 'AMERICAS' },
  { id: '052', name: 'Barbados',                 aliases: [],                                            region: 'AMERICAS' },
  { id: '212', name: 'Dominica',                 aliases: [],                                            region: 'AMERICAS' },
  { id: '308', name: 'Grenada',                  aliases: [],                                            region: 'AMERICAS' },
  { id: '659', name: 'Saint Kitts and Nevis',    aliases: ['st kitts', 'st. kitts and nevis'],           region: 'AMERICAS' },
  { id: '662', name: 'Saint Lucia',              aliases: ['st lucia', 'st. lucia'],                     region: 'AMERICAS' },
  { id: '670', name: 'Saint Vincent and the Grenadines', aliases: ['st vincent', 'st. vincent', 'saint vincent'], region: 'AMERICAS' },
  { id: '084', name: 'Belize',                   aliases: [],                                            region: 'AMERICAS' },
  { id: '068', name: 'Bolivia',                  aliases: [],                                            region: 'AMERICAS' },
  { id: '076', name: 'Brazil',                   aliases: ['brasil'],                                    region: 'AMERICAS' },
  { id: '124', name: 'Canada',                   aliases: [],                                            region: 'AMERICAS' },
  { id: '152', name: 'Chile',                    aliases: [],                                            region: 'AMERICAS' },
  { id: '170', name: 'Colombia',                 aliases: [],                                            region: 'AMERICAS' },
  { id: '188', name: 'Costa Rica',               aliases: [],                                            region: 'AMERICAS' },
  { id: '192', name: 'Cuba',                     aliases: [],                                            region: 'AMERICAS' },
  { id: '214', name: 'Dominican Republic',       aliases: [],                                            region: 'AMERICAS' },
  { id: '218', name: 'Ecuador',                  aliases: [],                                            region: 'AMERICAS' },
  { id: '222', name: 'El Salvador',              aliases: [],                                            region: 'AMERICAS' },
  { id: '320', name: 'Guatemala',                aliases: [],                                            region: 'AMERICAS' },
  { id: '328', name: 'Guyana',                   aliases: [],                                            region: 'AMERICAS' },
  { id: '332', name: 'Haiti',                    aliases: [],                                            region: 'AMERICAS' },
  { id: '340', name: 'Honduras',                 aliases: [],                                            region: 'AMERICAS' },
  { id: '388', name: 'Jamaica',                  aliases: [],                                            region: 'AMERICAS' },
  { id: '484', name: 'Mexico',                   aliases: ['méxico'],                                    region: 'AMERICAS' },
  { id: '558', name: 'Nicaragua',                aliases: [],                                            region: 'AMERICAS' },
  { id: '591', name: 'Panama',                   aliases: [],                                            region: 'AMERICAS' },
  { id: '600', name: 'Paraguay',                 aliases: [],                                            region: 'AMERICAS' },
  { id: '604', name: 'Peru',                     aliases: [],                                            region: 'AMERICAS' },
  { id: '630', name: 'Puerto Rico',              aliases: [],                                            region: 'AMERICAS' },
  { id: '740', name: 'Suriname',                 aliases: [],                                            region: 'AMERICAS' },
  { id: '780', name: 'Trinidad and Tobago',      aliases: [],                                            region: 'AMERICAS' },
  { id: '840', name: 'United States',            aliases: ['usa', 'us', 'united states of america', 'america'], region: 'AMERICAS' },
  { id: '858', name: 'Uruguay',                  aliases: [],                                            region: 'AMERICAS' },
  { id: '862', name: 'Venezuela',                aliases: [],                                            region: 'AMERICAS' },

  // ===== Oceania =====
  { id: '036', name: 'Australia',                aliases: [],                                            region: 'OCEANIA' },
  { id: '242', name: 'Fiji',                     aliases: [],                                            region: 'OCEANIA' },
  { id: '296', name: 'Kiribati',                 aliases: [],                                            region: 'OCEANIA' },
  { id: '584', name: 'Marshall Islands',         aliases: [],                                            region: 'OCEANIA' },
  { id: '583', name: 'Micronesia',               aliases: ['federated states of micronesia', 'fsm'],     region: 'OCEANIA' },
  { id: '520', name: 'Nauru',                    aliases: [],                                            region: 'OCEANIA' },
  { id: '554', name: 'New Zealand',              aliases: ['nz', 'aotearoa'],                            region: 'OCEANIA' },
  { id: '585', name: 'Palau',                    aliases: [],                                            region: 'OCEANIA' },
  { id: '882', name: 'Samoa',                    aliases: ['western samoa'],                             region: 'OCEANIA' },
  { id: '776', name: 'Tonga',                    aliases: [],                                            region: 'OCEANIA' },
  { id: '798', name: 'Tuvalu',                   aliases: [],                                            region: 'OCEANIA' },
  { id: '598', name: 'Papua New Guinea',         aliases: ['png'],                                       region: 'OCEANIA' },
  { id: '090', name: 'Solomon Islands',          aliases: [],                                            region: 'OCEANIA' },
  { id: '548', name: 'Vanuatu',                  aliases: [],                                            region: 'OCEANIA' },
];

/** Build a quick map from ISO numeric id → CountryMeta */
export const COUNTRY_BY_ID: Record<string, CountryMeta> =
  COUNTRIES.reduce((acc, c) => { acc[c.id] = c; return acc; }, {} as Record<string, CountryMeta>);

/** Return countries for a given region (WORLD returns all). */
export function countriesForRegion(region: GeoRegion): CountryMeta[] {
  if (region === 'WORLD') return COUNTRIES;
  return COUNTRIES.filter(c => c.region === region);
}

/**
 * Fuzzy name match. Returns true if the input matches the country's name or any alias,
 * ignoring case, accents, punctuation, and incidental whitespace.
 */
export function matchesCountry(input: string, country: CountryMeta): boolean {
  const norm = normalize(input);
  if (!norm) return false;
  const haystack = [country.name, ...country.aliases].map(normalize);
  return haystack.some(n => n === norm);
}

/** Strip accents, lowercase, remove punctuation/spaces, remove leading "the ". */
function normalize(s: string): string {
  return (s ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9]+/g, '');
}
