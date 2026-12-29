import type { LeagueName, PlayerCard, Position } from './gddData';

/**
 * Verified Football Player Metadata Registry (Zero Fabrication)
 *
 * Only verified dates of birth, verified tournament winner lists,
 * verified historical clubs for teammate detection, normalized clubs/nations,
 * and genuine retired Legend icons are stored here.
 * Players without verified data retain `null` / `false` (reported honestly).
 */

export type ContinentKey = 'EUROPE' | 'AMERICAS' | 'AFRICA' | 'ASIA' | 'OCEANIA' | 'UNKNOWN';
export type CardRarityKey = 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';

export const REFERENCE_DATE_ISO = '2026-12-15';

export function normalizeClubName(club: string | undefined | null): string {
  if (!club) return '';
  return club
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

const NATIONALITY_ALIAS_MAP: Record<string, string> = {
  holland: 'Netherlands',
  'korea republic': 'South Korea',
  'china pr': 'China',
  czechia: 'Czech Republic',
  'republic of ireland': 'Ireland',
  'cape verde islands': 'Cape Verde',
  'bosnia herzegovina': 'Bosnia and Herzegovina',
  car: 'Central African Republic',
  'fyr macedonia': 'North Macedonia',
  'guinea bissau': 'Guinea-Bissau',
  luxemburg: 'Luxembourg',
  'palestinian authority': 'Palestine',
  'st kitts nevis': 'St. Kitts and Nevis',
  'st lucia': 'Saint Lucia',
  'trinidad & tobago': 'Trinidad and Tobago',
  'netherlands antilles': 'Curaçao',
  aland: 'Åland',
  'aland islands': 'Åland',
  'åland islands': 'Åland',
  'the faroe islands': 'Faroe Islands',
};

export function normalizeNationalityName(nationality: string | undefined | null): string {
  if (!nationality) return '';
  const trimmed = nationality.trim();
  const lower = trimmed.toLowerCase();
  return NATIONALITY_ALIAS_MAP[lower] ?? trimmed;
}

export function normalizeNationalityKey(nationality: string | undefined | null): string {
  return normalizeNationalityName(nationality).toLowerCase();
}

const EUROPE_NATIONS = new Set<string>([
  'åland', 'aland', 'åland islands', 'aland islands',
  'albania', 'andorra', 'armenia', 'austria', 'azerbaijan', 'belarus', 'belgium',
  'bosnia and herzegovina', 'bosnia herzegovina', 'bulgaria', 'croatia', 'cyprus', 'czech republic', 'czechia',
  'denmark', 'england', 'estonia', 'faroe islands', 'the faroe islands', 'finland', 'france', 'fyr macedonia', 'georgia',
  'germany', 'greece', 'greenland', 'holland', 'netherlands', 'hungary', 'iceland', 'ireland',
  'republic of ireland', 'israel', 'italy', 'kazakhstan', 'kosovo', 'latvia',
  'liechtenstein', 'lithuania', 'luxembourg', 'luxemburg', 'malta', 'moldova', 'montenegro',
  'north macedonia', 'northern ireland', 'norway', 'poland', 'portugal', 'romania',
  'russia', 'scotland', 'serbia', 'slovakia', 'slovenia', 'spain', 'sweden',
  'switzerland', 'turkey', 'türkiye', 'ukraine', 'wales',
]);

// 5 sovereign Nordic countries + 3 autonomous territories (Vikings power card)
const NORDIC_NATIONS = new Set<string>([
  'denmark',
  'finland',
  'iceland',
  'norway',
  'sweden',
  'åland',
  'aland',
  'åland islands',
  'aland islands',
  'faroe islands',
  'the faroe islands',
  'greenland',
]);

export function isNordicNationality(nationality: string | undefined | null): boolean {
  const key = normalizeNationalityKey(nationality);
  return Boolean(key && NORDIC_NATIONS.has(key));
}

// Includes North America, Central America, Caribbean & South America per specification
const AMERICAS_NATIONS = new Set<string>([
  'argentina', 'bolivia', 'brazil', 'canada', 'chile', 'colombia', 'costa rica',
  'cuba', 'curaçao', 'curacao', 'dominican republic', 'ecuador', 'el salvador',
  'grenada', 'guatemala', 'guyana', 'haiti', 'honduras', 'jamaica', 'mexico',
  'netherlands antilles', 'nicaragua', 'panama', 'paraguay', 'peru', 'puerto rico', 'st. kitts and nevis',
  'st kitts nevis', 'st. lucia', 'st lucia', 'saint lucia', 'suriname', 'trinidad and tobago', 'trinidad & tobago', 'united states',
  'usa', 'uruguay', 'venezuela', 'antigua and barbuda', 'barbados', 'bermuda',
]);

const AFRICA_NATIONS = new Set<string>([
  'algeria', 'angola', 'benin', 'botswana', 'burkina faso', 'burundi', 'cameroon',
  'cape verde', 'cape verde islands', 'car', 'central african republic', 'chad', 'comoros',
  'congo', 'congo dr', 'dr congo', "côte d'ivoire", "cote d'ivoire", 'ivory coast',
  'egypt', 'equatorial guinea', 'eritrea', 'eswatini', 'ethiopia', 'gabon', 'gambia',
  'ghana', 'guinea', 'guinea bissau', 'guinea-bissau', 'kenya', 'lesotho', 'liberia', 'libya',
  'madagascar', 'malawi', 'mali', 'mauritania', 'mauritius', 'morocco', 'mozambique',
  'namibia', 'niger', 'nigeria', 'rwanda', 'senegal', 'sierra leone', 'somalia',
  'south africa', 'south sudan', 'sudan', 'tanzania', 'togo', 'tunisia', 'uganda',
  'zambia', 'zimbabwe',
]);

// AFC / Asia (+ Australia competes in AFC football confederation and matches existing codebase)
const ASIA_NATIONS = new Set<string>([
  'afghanistan', 'australia', 'bahrain', 'bangladesh', 'china', 'china pr',
  'chinese taipei', 'hong kong', 'india', 'indonesia', 'iran', 'iraq', 'japan',
  'jordan', 'korea dpr', 'korea republic', 'south korea', 'kuwait', 'kyrgyzstan',
  'lebanon', 'malaysia', 'north korea', 'oman', 'pakistan', 'palestine', 'palestinian authority',
  'philippines', 'qatar', 'saudi arabia', 'singapore', 'syria', 'tajikistan',
  'thailand', 'turkmenistan', 'united arab emirates', 'uzbekistan', 'vietnam', 'yemen',
]);

const OCEANIA_NATIONS = new Set<string>([
  'new zealand', 'fiji', 'papua new guinea', 'solomon islands', 'tahiti', 'new caledonia',
]);

export function getPlayerContinent(nationality: string | undefined | null): ContinentKey {
  const key = normalizeNationalityKey(nationality);
  if (!key) return 'UNKNOWN';
  if (EUROPE_NATIONS.has(key)) return 'EUROPE';
  if (AMERICAS_NATIONS.has(key)) return 'AMERICAS';
  if (AFRICA_NATIONS.has(key)) return 'AFRICA';
  if (ASIA_NATIONS.has(key)) return 'ASIA';
  if (OCEANIA_NATIONS.has(key)) return 'OCEANIA';
  return 'UNKNOWN';
}

export function calculateAgeFromDob(dobIso: string, refIso: string = REFERENCE_DATE_ISO): number | null {
  const mDob = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso);
  const mRef = /^(\d{4})-(\d{2})-(\d{2})$/.exec(refIso);
  if (!mDob || !mRef) return null;
  const by = Number(mDob[1]);
  const bm = Number(mDob[2]);
  const bd = Number(mDob[3]);
  const ry = Number(mRef[1]);
  const rm = Number(mRef[2]);
  const rd = Number(mRef[3]);
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return age;
}

/**
 * Verified Under-23 & Notable Dates of Birth (ea-<id> or ath-leg-<id>)
 * Reference evaluation date: 2026-12-15 (so DOB > 2003-12-15 => age < 23).
 * Retired Legends are explicitly mapped to retired icon age >= 35 (never U23).
 */
export const VERIFIED_PLAYER_DOB: Record<string, string> = {
  // Active verified young players (born 2004-2008 => age < 23 on 2026-12-15)
  'ea-277643': '2007-07-13', // Lamine Yamal (19)
  'ea-278046': '2007-01-22', // Pau Cubarsí (19)
  'ea-264240': '2004-08-05', // Gavi (22)
  'ea-271421': '2005-06-03', // Désiré Doué (21)
  'ea-272834': '2004-09-27', // João Neves (22)
  'ea-270673': '2006-03-08', // Warren Zaïre-Emery (20)
  'ea-264309': '2005-02-25', // Arda Güler (21)
  'ea-277954': '2005-05-04', // Kenan Yıldız (21)
  'ea-269136': '2005-04-19', // Kobbie Mainoo (21)
  'ea-269087': '2005-11-13', // Leny Yoro (21)
  'ea-278349': '2005-04-14', // Dean Huijsen (21)
  'ea-76687': '2007-04-24',  // Estêvão (19)
  'ea-272505': '2006-07-21', // Endrick (20)
  'ea-277846': '2004-09-08', // Nico Paz (22)
  'ea-272926': '2006-02-02', // Lucas Bergvall (20)
  'ea-278773': '2006-09-26', // Myles Lewis-Skelly (20)
  'ea-271807': '2007-03-21', // Ethan Nwaneri (19)
  'ea-268438': '2004-07-01', // Alejandro Garnacho (22)
  'ea-270208': '2006-03-12', // Archie Gray (20)
  'ea-270964': '2005-09-23', // Jobe Bellingham (21)
  'ea-279044': '2007-04-30', // Geovany Quenda (19)
  'ea-276528': '2006-01-02', // Claudio Echeverri (20)
  'ea-272500': '2004-01-03', // Carlos Baleba (22)
  'ea-275298': '2004-05-03', // Aleksandar Pavlović (22)
  'ea-277031': '2004-02-29', // Abdukodir Khusanov (22)
  'ea-277427': '2005-03-21', // Nico O'Reilly (21)
  'ea-270465': '2004-12-08', // Badredine Bouanani (22)
  'ea-276602': '2006-05-09', // Assan Ouédraogo (20)
  'ea-76624': '2006-01-12',  // Vitor Reis (20)
  'ea-80376': '2008-08-29',  // Rio Ngumoha (18)
  'ea-259608': '2004-10-19', // Evan Ferguson (22)
  'ea-278172': '2006-12-29', // Ethan Mbappé (19)
  'ea-278813': '2006-01-04', // Marc Guiu (20)
  'ea-279202': '2008-03-10', // Francesco Camarda (18)
  'ea-278523': '2005-08-15', // Rodri Mendoza (21)
  'ea-277561': '2006-05-01', // Samuel Amo-Ameyaw (20)
  'ea-74485': '2006-11-11',  // Jeff Ekhator (20)
  'ea-72179': '2005-01-31',  // Lorenzo Torriani (21)
  'ea-277252': '2005-03-04', // Samuel Dahl (21)
  'ea-74566': '2004-01-16',  // Samuel Mbangula (22)
  'ea-83748': '2008-04-02',  // Samuele Inácio (18)
  'ea-272317': '2006-02-07', // David Martínez (20)
  'ea-268837': '2005-09-12', // Rodrigo Ribeiro (21)
  'ea-275208': '2002-10-17', // Guéla Doué (24 — NOT U23)
  'ea-277179': '2003-05-11', // Fermín (23 — NOT U23)
  'ea-255981': '2002-08-21', // Zion Suzuki (24 — NOT U23)
  'ea-252371': '2003-06-29', // Jude Bellingham (23 — NOT U23)
  'ea-256630': '2003-05-03', // Florian Wirtz (23 — NOT U23)
  'ea-256790': '2003-02-26', // Jamal Musiala (23 — NOT U23)
  'ea-231747': '1998-12-20', // Kylian Mbappé
  'ea-239085': '2000-07-21', // Erling Haaland
  'ea-158023': '1987-06-24', // Lionel Messi
};

/**
 * Verified FIFA World Cup Winners (strictly senior squad World Cup champions)
 */
export const VERIFIED_WORLD_CUP_WINNERS = new Set<string>([
  // Active Argentina 2022
  'ea-158023', // Lionel Messi
  'ea-246191', // Julián Alvarez
  'ea-247090', // Enzo Fernández
  'ea-202811', // Emiliano Martínez
  'ea-239837', // Alexis Mac Allister
  'ea-212616', // Rodrigo De Paul
  'ea-232488', // Cristian Romero
  'ea-239301', // Lisandro Martínez
  'ea-231478', // Lautaro Martínez
  'ea-211110', // Paulo Dybala
  'ea-211256', // Nicolás Tagliafico
  'ea-215316', // Gerónimo Rulli
  // Active France 2018
  'ea-231747', // Kylian Mbappé
  'ea-231443', // Ousmane Dembélé
  'ea-194765', // Antoine Griezmann
  'ea-226851', // Benjamin Pavard
  'ea-219683', // Corentin Tolisso
  'ea-204970', // Florian Thauvin
  'ea-178509', // Olivier Giroud
  'ea-167948', // Hugo Lloris
  // Active Germany 2014
  'ea-167495', // Manuel Neuer (retired international June 2026)
  'ea-189596', // Thomas Müller (retired international July 2024)
  'ea-207862', // Matthias Ginter
  'ea-192318', // Mario Götze
  // Recently retired international World Cup champions (club-active)
  'ea-183898', // Ángel Di María (Argentina 2022)
  'ea-192366', // Nicolás Otamendi (Argentina 2022)
  'ath-leg-wc-messi',     // Lionel Messi (Argentina 2022, retired Aug 2026)
  'ath-leg-wc-griezmann', // Antoine Griezmann (France 2018, retired Sep 2024)
  'ath-leg-wc-muller',    // Thomas Müller (Germany 2014, retired Jul 2024)
  'ath-leg-wc-lloris',    // Hugo Lloris (France 2018, retired Jan 2023)
  'ath-leg-wc-dimaria',   // Ángel Di María (Argentina 2022, retired Jul 2024)
  'ath-leg-wc-otamendi',  // Nicolás Otamendi (Argentina 2022, retired Jul 2026)
  'ath-leg-wc-neuer',     // Manuel Neuer (Germany 2014, retired Jun 2026)
  'ath-leg-wc-giroud',    // Olivier Giroud (France 2018, retired Jul 2024)
  // Retired Legends (World Cup Champions)
  'ath-leg-sa-maradona',   // Diego Maradona (1986)
  'ath-leg-beckenbauer',   // Franz Beckenbauer (1974)
  'ath-leg-beckenbauer-ucl',
  'ath-leg-gmuller',       // Gerd Müller (1974)
  'ath-leg-maier',         // Sepp Maier (1974)
  'ath-leg-matthaus',      // Lothar Matthäus (1990)
  'ath-leg-lahm',          // Philipp Lahm (2014)
  'ath-leg-schweinsteiger',// Bastian Schweinsteiger (2014)
  'ath-leg-klose',         // Miroslav Klose (2014)
  'ath-leg-zidane',        // Zinedine Zidane (1998)
  'ath-leg-henry',         // Thierry Henry (1998)
  'ath-leg-henry-ucl',
  'ath-leg-vieira',        // Patrick Vieira (1998)
  'ath-leg-barthez',       // Fabien Barthez (1998)
  'ath-leg-thuram',        // Lilian Thuram (1998)
  'ath-leg-desailly',      // Marcel Desailly (1998)
  'ath-leg-blanc',         // Laurent Blanc (1998)
  'ath-leg-sa-buffon',     // Gianluigi Buffon (2006)
  'ath-leg-buffon',
  'ath-leg-sa-cannavaro',  // Fabio Cannavaro (2006)
  'ath-leg-sa-nesta',      // Alessandro Nesta (2006)
  'ath-leg-nesta',
  'ath-leg-sa-pirlo',      // Andrea Pirlo (2006)
  'ath-leg-sa-totti',      // Francesco Totti (2006)
  'ath-leg-sa-delpiero',   // Alessandro Del Piero (2006)
  'ath-leg-delpiero',
  'ath-leg-casillas',      // Iker Casillas (2010)
  'ath-leg-casillas-ucl',
  'ath-leg-puyol',         // Carles Puyol (2010)
  'ath-leg-xavi',          // Xavi Hernández (2010)
  'ath-leg-xavi-ucl',
  'ath-leg-iniesta',       // Andrés Iniesta (2010)
  'ath-leg-dsilva',        // David Silva (2010)
  'ath-leg-villa',         // David Villa (2010)
  'ath-leg-ftorres',       // Fernando Torres (2010)
  'ath-leg-sa-r9',         // Ronaldo Nazário (1994, 2002)
  'ath-leg-ronaldinho',    // Ronaldinho (2002)
  'ath-leg-ronaldinho-psg',
  'ath-leg-ronaldinho-ucl',
  'ath-leg-rcarlos',       // Roberto Carlos (2002)
  'ath-leg-rcarlos-ucl',
  'ath-leg-cafu',          // Cafu (1994, 2002)
  'ath-leg-sa-kaka',       // Kaká (2002)
  'ath-leg-dida',          // Dida (2002)
  'ath-leg-pele',          // Pelé (1958, 1962, 1970)
  'ath-leg-romario',       // Romário (1994)
]);

/**
 * Verified UEFA Euro Championship Winners (Euro trophy winners ONLY — NOT UCL!)
 */
export const VERIFIED_EURO_WINNERS = new Set<string>([
  // Spain 2024
  'ea-231866', // Rodri
  'ea-251854', // Pedri
  'ea-277643', // Lamine Yamal
  'ea-226271', // Fabián Ruiz
  'ea-239231', // Cucurella
  'ea-220901', // David Raya
  'ea-210035', // Grimaldo
  'ea-230869', // Unai Simón
  'ea-212218', // Aymeric Laporte
  'ea-244260', // Dani Olmo
  'ea-230142', // Oyarzabal
  'ea-241461', // Ferran Torres
  'ea-248148', // Zubimendi
  'ea-256516', // Nico Williams
  'ea-225193', // Mikel Merino
  'ea-257279', // Álex Baena
  'ea-201153', // Morata
  'ea-248550', // Dani Vivian
  // Italy 2020
  'ea-230621', // Gianluigi Donnarumma
  'ea-224232', // Nicolò Barella
  'ea-237383', // Alessandro Bastoni
  'ea-222077', // Manuel Locatelli
  'ea-210935', // Domenico Berardi
  'ea-217870', // Giovanni Di Lorenzo
  'ea-225116', // Alex Meret
  'ea-202884', // Leonardo Spinazzola
  'ea-235805', // Federico Chiesa
  'ea-192387', // Ciro Immobile
  'ea-208596', // Andrea Belotti
  'ea-210736', // Emerson Palmieri
  // Retired Euro Champions
  'ath-leg-schmeichel',    // Peter Schmeichel (1992)
  'ath-leg-kahn',          // Oliver Kahn (1996)
  'ath-leg-zidane',        // Zinedine Zidane (2000)
  'ath-leg-henry',         // Thierry Henry (2000)
  'ath-leg-henry-ucl',
  'ath-leg-vieira',        // Patrick Vieira (2000)
  'ath-leg-barthez',       // Fabien Barthez (2000)
  'ath-leg-thuram',        // Lilian Thuram (2000)
  'ath-leg-desailly',      // Marcel Desailly (2000)
  'ath-leg-blanc',         // Laurent Blanc (2000)
  'ath-leg-vanbasten',     // Marco van Basten (1988)
  'ath-leg-gullit',        // Ruud Gullit (1988)
  'ath-leg-matthaus',      // Lothar Matthäus (1980)
  'ath-leg-rummenigge',    // Karl-Heinz Rummenigge (1980)
  'ath-leg-casillas',      // Iker Casillas (2008, 2012)
  'ath-leg-casillas-ucl',
  'ath-leg-puyol',         // Carles Puyol (2008)
  'ath-leg-xavi',          // Xavi (2008, 2012)
  'ath-leg-xavi-ucl',
  'ath-leg-iniesta',       // Iniesta (2008, 2012)
  'ath-leg-dsilva',        // David Silva (2008, 2012)
  'ath-leg-villa',         // David Villa (2008)
  'ath-leg-ftorres',       // Fernando Torres (2008, 2012)
]);

/**
 * Verified UEFA Champions League / European Cup Winners (actual trophy winners ONLY)
 */
export const VERIFIED_UCL_WINNERS = new Set<string>([
  // PSG 2025
  'ea-231443', // Ousmane Dembélé
  'ea-255253', // Vitinha
  'ea-252145', // Nuno Mendes
  'ea-272834', // João Neves
  'ea-207865', // Marquinhos
  'ea-230621', // Gianluigi Donnarumma
  'ea-226271', // Fabián Ruiz
  'ea-235212', // Achraf Hakimi
  'ea-256196', // Willian Pacho
  'ea-247635', // Khvicha Kvaratskhelia
  'ea-271421', // Désiré Doué
  'ea-264652', // Bradley Barcola
  'ea-270673', // Warren Zaïre-Emery
  // Real Madrid 2022 / 2024 & earlier
  'ea-192119', // Thibaut Courtois
  'ea-238794', // Vini Jr.
  'ea-252371', // Jude Bellingham
  'ea-239053', // Federico Valverde
  'ea-240130', // Éder Militão
  'ea-241637', // Aurélien Tchouaméni
  'ea-243812', // Rodrygo
  'ea-205452', // Antonio Rüdiger
  'ea-248243', // Eduardo Camavinga
  'ea-228618', // Ferland Mendy
  'ea-264309', // Arda Güler
  'ea-177003', // Luka Modrić
  'ea-200145', // Casemiro
  'ea-197781', // Isco
  'ea-208618', // Lucas Vázquez
  // Man City 2023
  'ea-239085', // Erling Haaland
  'ea-231866', // Rodri
  'ea-192985', // Kevin De Bruyne
  'ea-239818', // Rúben Dias
  'ea-218667', // Bernardo Silva
  'ea-237692', // Phil Foden
  'ea-203574', // John Stones
  'ea-229237', // Manuel Akanji
  'ea-206517', // Jack Grealish
  'ea-246191', // Julián Alvarez
  'ea-257534', // Cole Palmer
  // Bayern 2020
  'ea-212622', // Joshua Kimmich
  'ea-206113', // Serge Gnabry
  'ea-167495', // Manuel Neuer
  'ea-189596', // Thomas Müller
  'ea-234396', // Alphonso Davies
  'ea-226851', // Benjamin Pavard
  'ea-219683', // Corentin Tolisso
  // Liverpool 2019
  'ea-203376', // Virgil van Dijk
  'ea-212831', // Alisson
  'ea-216267', // Andrew Robertson
  'ea-225100', // Joe Gomez
  'ea-183711', // Jordan Henderson
  'ea-231281', // Trent Alexander-Arnold
  'ea-240913', // Caoimhín Kelleher
  // Chelsea 2021
  'ea-238074', // Reece James
  'ea-235790', // Kai Havertz
  'ea-212188', // Timo Werner
  'ea-206585', // Kepa
  // Barcelona 2015
  'ea-158023', // Lionel Messi
  'ea-192448', // Marc-André ter Stegen
  // Retired UCL / European Cup Legends
  'ath-leg-cech', 'ath-leg-schmeichel', 'ath-leg-vandersar',
  'ath-leg-ferdinand', 'ath-leg-terry', 'ath-leg-acole', 'ath-leg-vidic', 'ath-leg-gneville', 'ath-leg-carragher',
  'ath-leg-gerrard', 'ath-leg-gerrard-ucl', 'ath-leg-lampard', 'ath-leg-scholes', 'ath-leg-keane', 'ath-leg-makelele-epl', 'ath-leg-makalele',
  'ath-leg-henry', 'ath-leg-henry-ucl', 'ath-leg-rooney', 'ath-leg-drogba', 'ath-leg-bale', 'ath-leg-dalglish',
  'ath-leg-casillas', 'ath-leg-casillas-ucl', 'ath-leg-valdes', 'ath-leg-puyol', 'ath-leg-hierro', 'ath-leg-rcarlos', 'ath-leg-rcarlos-ucl',
  'ath-leg-xavi', 'ath-leg-xavi-ucl', 'ath-leg-iniesta', 'ath-leg-figo', 'ath-leg-ronaldinho', 'ath-leg-ronaldinho-ucl', 'ath-leg-ronaldinho-psg',
  'ath-leg-raul', 'ath-leg-ftorres', 'ath-leg-desailly',
  'ath-leg-kahn', 'ath-leg-maier', 'ath-leg-beckenbauer', 'ath-leg-beckenbauer-ucl', 'ath-leg-lahm', 'ath-leg-schweinsteiger',
  'ath-leg-ribery', 'ath-leg-gmuller', 'ath-leg-rummenigge', 'ath-leg-robben',
  'ath-leg-sa-juliocesar', 'ath-leg-sa-maldini', 'ath-leg-maldini', 'ath-leg-sa-nesta', 'ath-leg-nesta', 'ath-leg-sa-zanetti',
  'ath-leg-sa-pirlo', 'ath-leg-sa-kaka', 'ath-leg-sa-delpiero', 'ath-leg-delpiero',
  'ath-leg-dida', 'ath-leg-cafu', 'ath-leg-zidane', 'ath-leg-seedorf', 'ath-leg-vanbasten', 'ath-leg-cruyff', 'ath-leg-eusebio', 'ath-leg-gullit',
  'ath-leg-park', 'ath-leg-kewell', 'ath-leg-etoo', 'ath-leg-essien', 'ath-leg-kanu', 'ath-leg-marquez', 'ath-leg-cordoba',
]);

/**
 * Verified historical clubs per athlete for "Special Player Teammate" check.
 * Exact overlapping career club intervals / confirmed shared senior club history
 * (current `card.club` is always checked first; historical clubs supplement cross-club legends/stars).
 */
export const VERIFIED_HISTORICAL_CLUBS: Record<string, string[]> = {
  'ea-158023': ['FC Barcelona', 'Paris SG', 'Inter Miami CF'], // Messi
  'ea-231747': ['AS Monaco', 'Paris SG', 'Real Madrid'],      // Mbappé
  'ea-231443': ['Borussia Dortmund', 'FC Barcelona', 'Paris SG'], // Dembélé
  'ea-239085': ['Borussia Dortmund', 'Manchester City'],        // Haaland
  'ea-252371': ['Borussia Dortmund', 'Real Madrid'],            // Bellingham
  'ea-202126': ['Spurs', 'FC Bayern München'],                  // Kane
  'ea-231866': ['Villarreal CF', 'Atlético de Madrid', 'Manchester City', 'FC Barcelona'],
  'ea-192985': ['Chelsea', 'VfL Wolfsburg', 'Manchester City', 'SSC Napoli'],
  'ea-230621': ['Milano FC', 'Paris SG', 'Manchester City'],    // Donnarumma
  'ea-212831': ['AS Roma', 'Liverpool'],
  'ea-203376': ['Southampton', 'Liverpool'],
  'ea-177003': ['Spurs', 'Real Madrid', 'Milano FC'],           // Modrić
  'ea-194765': ['Real Sociedad', 'Atlético de Madrid', 'FC Barcelona', 'Orlando City'],
  'ea-200145': ['Real Madrid', 'Man Utd', 'Inter Miami CF'],
  'ea-231281': ['Liverpool', 'Real Madrid'],
  'ea-246191': ['Manchester City', 'Atlético de Madrid'],
  'ea-218667': ['AS Monaco', 'SL Benfica', 'Manchester City', 'Real Madrid'],
  'ea-210514': ['Valencia CF', 'Lombardia FC', 'Juventus', 'Manchester City', 'FC Bayern München', 'FC Barcelona'],
  'ea-248243': ['Stade Rennais FC', 'Real Madrid'],
  'ea-235212': ['Real Madrid', 'Borussia Dortmund', 'Lombardia FC', 'Paris SG'],
  'ea-241651': ['Coventry City', 'Sporting CP', 'Arsenal'],
  'ea-233731': ['Real Sociedad', 'Newcastle Utd', 'Liverpool'],
  'ea-256630': ['Leverkusen', 'Liverpool'],
  'ea-257534': ['Manchester City', 'Chelsea'],
  'ath-leg-henry': ['AS Monaco', 'Juventus', 'Arsenal', 'FC Barcelona', 'Red Bulls'],
  'ath-leg-zidane': ['Juventus', 'Real Madrid'],
  'ath-leg-ronaldinho': ['Paris SG', 'FC Barcelona', 'Milano FC'],
  'ath-leg-sa-r9': ['PSV', 'FC Barcelona', 'Lombardia FC', 'Real Madrid', 'Milano FC'],
  'ath-leg-sa-pirlo': ['Lombardia FC', 'Milano FC', 'Juventus', 'New York City FC'],
  'ath-leg-sa-kaka': ['Milano FC', 'Real Madrid', 'Orlando City'],
  'ath-leg-ibra': ['Ajax', 'Juventus', 'Lombardia FC', 'FC Barcelona', 'Milano FC', 'Paris SG', 'Man Utd', 'LA Galaxy'],
  'ath-leg-makelele-epl': ['Real Madrid', 'Chelsea', 'Paris SG'],
  'ath-leg-makalele': ['Real Madrid', 'Chelsea', 'Paris SG'],
  'ath-leg-park': ['PSV', 'Man Utd'],
  'ath-leg-etoo': ['Real Madrid', 'FC Barcelona', 'Lombardia FC', 'Chelsea'],
};

function makeExtendedLegend(
  variantId: string,
  athleteId: string,
  name: string,
  nationality: string,
  club: string,
  position: Position,
  fc27Position: string,
  fifaRating: number,
  playstyles: string[],
  stats: [number, number, number, number, number, number]
): PlayerCard {
  return {
    variantId,
    athleteId,
    name,
    nationality,
    league: 'World Cup',
    domesticLeague: 'World Cup',
    club,
    position,
    fc27Position,
    fifaRating,
    tier: 'LEGEND',
    points: 10,
    preferredFoot: 'Right',
    skillMoves: position === 'GK' ? 1 : 4,
    weakFoot: 4,
    playstyles,
    stats,
    isChampionsLeague: true,
    isLeagueWinnerClub: false,
    era: 'League Legend',
    statTag: playstyles[0] ?? 'League Legend',
  };
}

/**
 * Genuine retired Legends expanding continental coverage (Asia, Africa, Americas)
 * without fabricating active players as Legends.
 */
export const EXTENDED_WORLD_LEGENDS: PlayerCard[] = [
  // Asian Retired Icons (AFC)
  makeExtendedLegend('leg-ext-park', 'ath-leg-park', 'Park Ji-sung', 'Korea Republic', 'Man Utd', 'MID', 'CM', 90, ['Relentless+'], [86, 80, 86, 86, 82, 92]),
  makeExtendedLegend('leg-ext-cha', 'ath-leg-cha', 'Cha Bum-kun', 'Korea Republic', 'Frankfurt', 'ATK', 'ST', 91, ['Rapid+'], [93, 91, 80, 88, 45, 86]),
  makeExtendedLegend('leg-ext-nakata', 'ath-leg-nakata', 'Hidetoshi Nakata', 'Japan', 'AS Roma', 'MID', 'CAM', 90, ['Incisive Pass+'], [83, 84, 92, 90, 62, 78]),
  makeExtendedLegend('leg-ext-kagawa', 'ath-leg-kagawa', 'Shinji Kagawa', 'Japan', 'Borussia Dortmund', 'MID', 'CAM', 89, ['Technical+'], [84, 81, 88, 92, 48, 66]),
  makeExtendedLegend('leg-ext-nakamura', 'ath-leg-nakamura', 'Shunsuke Nakamura', 'Japan', 'RCD Espanyol', 'MID', 'CAM', 88, ['Dead Ball+'], [78, 86, 94, 88, 46, 65]),
  makeExtendedLegend('leg-ext-cahill', 'ath-leg-cahill', 'Tim Cahill', 'Australia', 'Everton', 'MID', 'CAM', 89, ['Power Header+'], [79, 88, 81, 83, 66, 89]),
  makeExtendedLegend('leg-ext-kewell', 'ath-leg-kewell', 'Harry Kewell', 'Australia', 'Liverpool', 'ATK', 'LW', 89, ['Whipped Pass+'], [89, 86, 85, 89, 44, 74]),
  // African Retired Icons (CAF)
  makeExtendedLegend('leg-ext-etoo', 'ath-leg-etoo', "Samuel Eto'o", 'Cameroon', 'FC Barcelona', 'ATK', 'ST', 94, ['Quick Step+'], [95, 93, 81, 91, 42, 81]),
  makeExtendedLegend('leg-ext-weah', 'ath-leg-weah', 'George Weah', 'Liberia', 'Milano FC', 'ATK', 'ST', 94, ['Rapid+'], [94, 92, 82, 92, 46, 89]),
  makeExtendedLegend('leg-ext-essien', 'ath-leg-essien', 'Michael Essien', 'Ghana', 'Chelsea', 'MID', 'CDM', 92, ['Bruiser+'], [84, 82, 86, 84, 91, 94]),
  makeExtendedLegend('leg-ext-okocha', 'ath-leg-okocha', 'Jay-Jay Okocha', 'Nigeria', 'Paris SG', 'MID', 'CAM', 91, ['Trickster+'], [88, 84, 89, 96, 40, 72]),
  makeExtendedLegend('leg-ext-kanu', 'ath-leg-kanu', 'Nwankwo Kanu', 'Nigeria', 'Arsenal', 'ATK', 'ST', 90, ['First Touch+'], [81, 88, 83, 91, 41, 82]),
  makeExtendedLegend('leg-ext-ktoure', 'ath-leg-ktoure', 'Kolo Touré', "Côte d'Ivoire", 'Arsenal', 'DEF', 'CB', 90, ['Anticipate+'], [85, 58, 76, 75, 91, 90]),
  // American Retired Icons
  makeExtendedLegend('leg-ext-donovan', 'ath-leg-donovan', 'Landon Donovan', 'United States', 'LA Galaxy', 'ATK', 'RM', 90, ['Quick Step+'], [91, 87, 86, 89, 46, 76]),
  makeExtendedLegend('leg-ext-dempsey', 'ath-leg-dempsey', 'Clint Dempsey', 'United States', 'Fulham', 'ATK', 'CAM', 90, ['Power Header+'], [82, 89, 83, 86, 52, 85]),
  makeExtendedLegend('leg-ext-marquez', 'ath-leg-marquez', 'Rafael Márquez', 'Mexico', 'FC Barcelona', 'DEF', 'CB', 91, ['Long Ball Pass+'], [78, 74, 86, 80, 92, 88]),
  makeExtendedLegend('leg-ext-cordoba', 'ath-leg-cordoba', 'Iván Córdoba', 'Colombia', 'Lombardia FC', 'DEF', 'CB', 91, ['Aerial Fortress+'], [88, 56, 74, 76, 93, 89]),
  makeExtendedLegend('leg-ext-batistuta', 'ath-leg-batistuta', 'Gabriel Batistuta', 'Argentina', 'Fiorentina', 'ATK', 'ST', 94, ['Power Shot+'], [86, 96, 79, 86, 42, 91]),
  makeExtendedLegend('leg-ext-riquelme', 'ath-leg-riquelme', 'Juan Román Riquelme', 'Argentina', 'Villarreal CF', 'MID', 'CAM', 93, ['Incisive Pass+'], [72, 87, 96, 95, 38, 69]),
  makeExtendedLegend('leg-ext-forlan', 'ath-leg-forlan', 'Diego Forlán', 'Uruguay', 'Atlético de Madrid', 'ATK', 'ST', 93, ['Power Shot+'], [87, 94, 85, 89, 44, 82]),
  makeExtendedLegend('leg-ext-pele', 'ath-leg-pele', 'Pelé', 'Brazil', 'World Cup', 'ATK', 'CF', 98, ['Trickster+'], [95, 96, 93, 97, 56, 84]),
  makeExtendedLegend('leg-ext-romario', 'ath-leg-romario', 'Romário', 'Brazil', 'FC Barcelona', 'ATK', 'ST', 95, ['Low Driven Shot+'], [92, 96, 82, 95, 36, 72]),
];

/**
 * All 48 qualified nations for the 2026 FIFA World Cup (normalized lowercase keys
 * plus FC27 dataset nationality labels such as "Netherlands Antilles" for Curaçao).
 */
export const WORLD_CUP_2026_NATION_KEYS = new Set<string>([
  // Hosts + Concacaf (6)
  'canada', 'mexico', 'united states', 'usa', 'panama', 'haiti', 'curaçao', 'curacao', 'netherlands antilles',
  // UEFA (16)
  'england', 'france', 'germany', 'spain', 'portugal', 'netherlands', 'holland', 'belgium', 'croatia',
  'switzerland', 'norway', 'scotland', 'austria', 'czech republic', 'czechia',
  'bosnia and herzegovina', 'bosnia herzegovina', 'sweden', 'turkey', 'türkiye',
  // CAF (10)
  'morocco', 'egypt', 'algeria', 'ghana', 'ivory coast', "côte d'ivoire", "cote d'ivoire",
  'tunisia', 'senegal', 'south africa', 'dr congo', 'congo dr', 'cape verde', 'cape verde islands',
  // AFC (9)
  'japan', 'south korea', 'korea republic', 'iran', 'australia', 'saudi arabia', 'qatar', 'iraq', 'uzbekistan', 'jordan',
  // CONMEBOL (6)
  'argentina', 'brazil', 'colombia', 'uruguay', 'ecuador', 'paraguay',
  // OFC (1)
  'new zealand',
]);

export function isWorldCup2026Nation(nationality: string | undefined | null): boolean {
  if (!nationality) return false;
  const raw = nationality.trim().toLowerCase();
  return WORLD_CUP_2026_NATION_KEYS.has(raw) || WORLD_CUP_2026_NATION_KEYS.has(normalizeNationalityKey(nationality));
}

/**
 * Verified EA FC27 player IDs for players named to official 2026 FIFA World Cup
 * 26-man squads (658 matched players across 46 nations represented in fc27Players.json).
 * Retired-from-international World Cup winners (Di María, Otamendi, Neuer, Giroud)
 * are excluded via RETIRED_INTL_WC_WINNER_EA_IDS so they appear only as WC Legends.
 */
export const WORLD_CUP_2026_SQUAD_EA_IDS = new Set<number>([
  // Algeria (16)
  242641, 240753, 275029, 201143, 224196, 264697, 234906, 70726, 213296, 270670, 253157, 73348, 279877, 248477, 276314, 258230,
  // Argentina (22)
  231478, 246191, 247090, 202811, 277846, 231521, 214979, 232488, 236506, 239301, 253396, 207439, 215316, 226226, 236804, 240690, 242835, 263370, 211256, 245371, 231340, 233084,
  // Australia (7)
  199005, 260521, 246006, 268913, 267599, 266245, 80236,
  // Austria (18)
  225375, 204923, 257876, 231366, 237985, 233195, 239701, 259356, 223671, 228336, 254566, 265576, 199439, 261264, 263041, 216275, 215522, 257877,
  // Belgium (25)
  192119, 192985, 216393, 246420, 192505, 207421, 254803, 200155, 251470, 257057, 231416, 242664, 239810, 270039, 202371, 212204, 251479, 254262, 257278, 270821, 276048, 177413, 222501, 265774, 71305,
  // Bosnia Herzegovina (9)
  238900, 180930, 207993, 257345, 262027, 269823, 244204, 233053, 272596,
  // Brazil (18)
  232580, 238794, 233419, 207865, 212831, 239580, 247851, 240243, 247257, 209499, 210257, 275771, 80170, 251566, 83494, 272505, 74866, 273106,
  // Canada (14)
  234396, 243630, 256107, 73070, 246800, 226777, 264207, 243009, 274536, 240925, 275238, 260398, 271108, 255956,
  // Cape Verde Islands (3)
  243923, 276909, 73853,
  // Colombia (14)
  241084, 237646, 245158, 237034, 262881, 245810, 213991, 214026, 220523, 229541, 231207, 238230, 273827, 204259,
  // Croatia (19)
  177003, 251517, 188335, 181458, 207410, 216354, 275192, 241095, 250955, 223273, 262842, 241671, 276278, 259750, 256325, 258775, 257889, 225263, 238370,
  // Czech Republic (20)
  234236, 244470, 247050, 253727, 252064, 73456, 242948, 245209, 258936, 236792, 246618, 251116, 255687, 276646, 244793, 274906, 221909, 267594, 269509, 199323,
  // DR Congo (6)
  234824, 269230, 229880, 223150, 231485, 274447,
  // Ecuador (12)
  256196, 256079, 256197, 237942, 261222, 268611, 274559, 220295, 242755, 264205, 272569, 271417,
  // Egypt (6)
  209331, 256675, 220380, 245870, 269164, 86106,
  // England (26)
  202126, 252371, 234378, 246669, 204935, 241159, 227678, 235794, 238074, 254243, 260247, 212228, 221697, 277427, 203574, 231677, 233306, 242964, 269136, 230918, 243702, 254796, 198032, 263063, 183711, 273651,
  // France (26)
  231747, 231443, 247827, 243715, 215698, 229558, 251570, 271421, 210008, 228093, 241486, 264652, 237678, 241637, 215914, 270673, 232656, 244067, 204883, 220814, 236461, 250723, 264862, 271918, 200458, 259307,
  // Germany (25)
  212622, 213331, 247819, 256790, 256630, 244176, 246863, 193698, 229476, 205452, 236703, 250959, 275298, 209658, 235790, 254117, 256261, 269701, 222492, 223885, 225309, 254022, 190765, 252448, 78063,
  // Ghana (16)
  241236, 216201, 209989, 235662, 267680, 209620, 247124, 256035, 257946, 268763, 273948, 73638, 197756, 235744, 274516, 276634,
  // Haiti (4)
  247335, 228591, 235456, 260943,
  // Iran (1)
  241788,
  // Ivory Coast (17)
  78012, 236403, 226110, 246875, 254088, 235173, 252802, 258444, 259565, 275208, 258575, 216320, 260407, 260779, 257204, 256731, 74735,
  // Japan (19)
  232639, 237681, 232730, 232487, 246321, 246826, 252162, 255185, 232905, 232938, 233152, 236764, 242914, 255981, 242916, 247264, 76570, 245622, 74879,
  // Jordan (1)
  259191,
  // Korea Republic (9)
  237086, 243780, 228010, 248712, 264194, 226380, 260397, 237424, 261062,
  // Mexico (13)
  234579, 204838, 224574, 245152, 226045, 233260, 235844, 246608, 257784, 84061, 221293, 263701, 246289,
  // Morocco (22)
  235212, 259480, 209981, 264432, 236401, 243586, 244749, 278901, 224158, 255125, 257504, 264348, 275353, 262745, 275048, 231633, 268728, 279702, 258490, 70017, 235890, 273666,
  // Netherlands (23)
  203376, 228702, 246104, 231447, 233096, 242516, 258498, 258908, 263798, 264453, 208461, 208920, 236920, 239380, 248793, 251806, 235663, 240679, 241187, 251810, 251954, 272978, 211738,
  // Netherlands Antilles / Curaçao (1)
  241171,
  // New Zealand (3)
  192123, 254142, 277552,
  // Norway (24)
  239085, 222665, 216549, 229891, 231913, 260952, 222227, 228092, 262863, 224258, 238756, 233848, 238516, 242725, 277295, 248342, 185427, 243481, 262135, 222475, 256435, 257568, 259185, 247611,
  // Panama (2)
  237841, 243544,
  // Paraguay (8)
  240359, 226376, 255434, 269278, 226286, 219932, 75260, 278020,
  // Portugal (26)
  255253, 212198, 252145, 272834, 239818, 234577, 224293, 20801, 218667, 210514, 241721, 242444, 244778, 253124, 210385, 238616, 224411, 256903, 257179, 261050, 234574, 255566, 266096, 273906, 227928, 212442,
  // Saudi Arabia (16)
  210602, 246688, 220075, 241197, 242506, 254685, 253440, 210923, 228783, 237721, 241938, 272303, 211173, 248836, 256331, 263182,
  // Scotland (14)
  237238, 210881, 216267, 213884, 216218, 226093, 226491, 242280, 248808, 212516, 257896, 266815, 234072, 76784,
  // Senegal (19)
  201024, 208722, 261188, 225859, 234642, 235353, 275138, 259197, 259868, 250858, 264293, 275507, 235633, 252293, 220820, 259190, 225293, 237179, 76411,
  // South Africa (2)
  241173, 82509,
  // Spain (26)
  231866, 251854, 277643, 220901, 226271, 239231, 259532, 278046, 210035, 226161, 230869, 245037, 212218, 230142, 241461, 244260, 248148, 256516, 225193, 243576, 257279, 264240, 266039, 224179, 76042, 259377,
  // Sweden (20)
  233731, 241651, 257400, 257470, 259716, 260697, 220821, 236822, 272926, 221660, 228946, 214658, 243646, 246656, 264191, 272712, 255459, 252316, 270919, 260972,
  // Switzerland (22)
  235073, 199503, 229237, 229261, 276694, 221491, 238581, 222357, 242530, 257980, 229752, 257186, 259306, 232839, 193352, 236898, 262642, 270846, 216158, 233885, 233139, 266685,
  // Tunisia (5)
  211999, 225126, 245410, 252711, 258171,
  // Türkiye (26)
  208128, 277954, 264309, 243245, 226300, 235152, 238160, 263205, 224490, 229905, 239892, 258580, 239890, 275328, 260466, 243647, 259754, 225403, 232119, 235407, 264001, 190113, 207790, 243526, 263021, 278587,
  // United States (18)
  227796, 229348, 238744, 247463, 250954, 232999, 251804, 256853, 226579, 241496, 251223, 247361, 242195, 235755, 238743, 243133, 245541, 267920,
  // Uruguay (14)
  239053, 216460, 251377, 254817, 253163, 227535, 182494, 240716, 253306, 237658, 253385, 253257, 253283, 259259,
  // Uzbekistan (1)
  277031,
]);

export function isWorldCup2026SquadPlayer(eaPlayerId: number | undefined | null): boolean {
  if (typeof eaPlayerId !== 'number') return false;
  return WORLD_CUP_2026_SQUAD_EA_IDS.has(eaPlayerId);
}

/**
 * Active-club players in fc27Players.json who have won a FIFA World Cup AND
 * officially retired from international football (moved from the WC 2026 player deck
 * into the World Cup Legends deck).
 */
export const RETIRED_INTL_WC_WINNER_EA_IDS = new Set<number>([
  183898, // Ángel Di María (Argentina 2022 · retired intl Jul 2024)
  192366, // Nicolás Otamendi (Argentina 2022 · retired intl Jul 2026)
  167495, // Manuel Neuer (Germany 2014 · retired intl Jun 2026)
  178509, // Olivier Giroud (France 2018 · retired intl Jul 2024)
]);

/**
 * Verified retired-from-international FIFA World Cup champions promoted into the
 * World Cup Legends pool (not present as active cards in fc27Legends.json).
 */
export const WORLD_CUP_RETIRED_INTL_CHAMPIONS: PlayerCard[] = [
  makeExtendedLegend('leg-wc-messi', 'ath-leg-wc-messi', 'Lionel Messi', 'Argentina', 'Inter Miami CF', 'ATK', 'RW', 95, ['Finesse Shot+', 'Incisive Pass+'], [86, 93, 94, 96, 36, 68]),
  makeExtendedLegend('leg-wc-griezmann', 'ath-leg-wc-griezmann', 'Antoine Griezmann', 'France', 'Atlético de Madrid', 'MID', 'CAM', 90, ['Incisive Pass+'], [82, 87, 89, 89, 60, 74]),
  makeExtendedLegend('leg-wc-muller', 'ath-leg-wc-muller', 'Thomas Müller', 'Germany', 'FC Bayern München', 'MID', 'CAM', 90, ['First Touch+'], [78, 86, 86, 84, 58, 76]),
  makeExtendedLegend('leg-wc-lloris', 'ath-leg-wc-lloris', 'Hugo Lloris', 'France', 'Spurs', 'GK', 'GK', 89, ['Far Reach+'], [89, 88, 74, 91, 52, 86]),
  makeExtendedLegend('leg-wc-dimaria', 'ath-leg-wc-dimaria', 'Ángel Di María', 'Argentina', 'Rosario Central', 'ATK', 'RW', 89, ['Whipped Pass+'], [84, 83, 88, 90, 48, 66]),
  makeExtendedLegend('leg-wc-otamendi', 'ath-leg-wc-otamendi', 'Nicolás Otamendi', 'Argentina', 'River Plate', 'DEF', 'CB', 88, ['Anticipate+'], [70, 56, 68, 64, 88, 86]),
  makeExtendedLegend('leg-wc-neuer', 'ath-leg-wc-neuer', 'Manuel Neuer', 'Germany', 'FC Bayern München', 'GK', 'GK', 91, ['Footwork+'], [88, 90, 91, 89, 52, 89]),
  makeExtendedLegend('leg-wc-giroud', 'ath-leg-wc-giroud', 'Olivier Giroud', 'France', 'LOSC Lille', 'ATK', 'ST', 87, ['Power Header+'], [58, 87, 74, 72, 46, 88]),
  makeExtendedLegend('leg-wc-dida', 'ath-leg-dida', 'Dida', 'Brazil', 'Milano FC', 'GK', 'GK', 90, ['Far Reach+'], [90, 88, 76, 92, 50, 88]),
];

export function isLegendCard(card: PlayerCard): boolean {
  return card.tier === 'LEGEND' || card.points === 10 || card.era === 'League Legend';
}

export function getCardRarityKey(card: PlayerCard): CardRarityKey {
  if (isLegendCard(card)) return 'LEGEND';
  if (card.points === 7) return 'ELITE';
  if (card.points === 5) return 'GOLD';
  if (card.points === 3) return 'SILVER';
  if (card.points === 1 || card.points === 2) return 'BRONZE';
  if (card.tier === 'GOLDEN') return 'GOLD';
  if (card.tier === 'SILVER') return 'SILVER';
  return 'BRONZE';
}

/**
 * Single Player exact point scoring:
 * Bronze = 1 pt, Silver = 3 pts, Gold = 5 pts, Elite = 7 pts, Legend = 10 pts.
 * The designated Special Player has no 30-point value and serves strictly as a teammate anchor.
 */
export function getSinglePlayerCardBasePoints(
  card: PlayerCard,
  _specialAthleteId?: string
): number {
  const rarity = getCardRarityKey(card);
  switch (rarity) {
    case 'LEGEND':
      return 10;
    case 'ELITE':
      return 7;
    case 'GOLD':
      return 5;
    case 'SILVER':
      return 3;
    case 'BRONZE':
    default:
      return 1;
  }
}

export function getPlayerAge(card: PlayerCard): number | null {
  if (isLegendCard(card)) {
    // Retired icons are guaranteed >= 35 (card-era retired legend)
    return 40;
  }
  const dob = VERIFIED_PLAYER_DOB[card.athleteId];
  if (!dob) return null;
  return calculateAgeFromDob(dob, REFERENCE_DATE_ISO);
}

export function isPlayerUnder23(card: PlayerCard): boolean {
  if (isLegendCard(card)) return false;
  const age = getPlayerAge(card);
  return age !== null && age < 23;
}

const VERIFIED_WC_LEGEND_NAMES = new Set<string>([
  'pelé', 'diego maradona', 'diego armando maradona', 'garrincha', 'jairzinho', 'rivellino', 'carlos alberto',
  'ronaldo', 'ronaldo nazário', 'ronaldinho', 'roberto carlos', 'cafu', 'kaká', 'rivaldo', 'romário', 'dida',
  'lúcio', 'dunga', 'gilberto silva',
  'franz beckenbauer', 'gerd müller', 'sepp maier', 'lothar matthäus', 'philipp lahm', 'bastian schweinsteiger',
  'miroslav klose', 'jürgen kohler', 'andreas brehme', 'rudi völler', 'uli hoeneß', 'toni kroos',
  'thomas müller', 'manuel neuer',
  'zinedine zidane', 'thierry henry', 'patrick vieira', 'fabien barthez', 'bernard lama', 'lilian thuram',
  'marcel desailly', 'laurent blanc', 'bixente lizarazu', 'emmanuel petit', 'robert pirès', 'david trezeguet',
  'raphael varane', 'raphaël varane', 'blaise matuidi', 'antoine griezmann', 'hugo lloris', 'olivier giroud',
  'gianluigi buffon', 'fabio cannavaro', 'alessandro nesta', 'andrea pirlo', 'francesco totti', 'alessandro del piero',
  'gennaro gattuso', 'gianluca zambrotta', 'andrea barzagli', 'daniele de rossi', 'filippo inzaghi', 'dino zoff', 'franco baresi',
  'iker casillas', 'casillas', 'carles puyol', 'xavi', 'xavi hernández', 'iniesta', 'andrés iniesta',
  'david silva', 'david villa', 'fernando torres', 'xabi alonso', 'cesc fàbregas', 'capdevila',
  'bobby charlton', 'bobby moore', 'geoff hurst', 'mario kempes',
  'lionel messi', 'ángel di maría', 'nicolás otamendi',
  'mia hamm', 'alex morgan', 'julie foudy', 'tobin heath', 'birgit prinz', 'nadine angerer', 'steffi jones',
  'simone laudehr', 'homare sawa', 'aya miyama', 'yuki nagasato', 'hege riise',
]);

const VERIFIED_EURO_LEGEND_NAMES = new Set<string>([
  'peter schmeichel', 'oliver kahn', 'zinedine zidane', 'thierry henry', 'patrick vieira', 'fabien barthez',
  'lilian thuram', 'marcel desailly', 'laurent blanc', 'bixente lizarazu', 'robert pirès', 'david trezeguet',
  'michel platini', 'marco van basten', 'ruud gullit', 'frank rijkaard', 'ronald koeman',
  'lothar matthäus', 'karl-heinz rummenigge', 'franz beckenbauer', 'gerd müller', 'sepp maier', 'matthias sammer',
  'jürgen kohler', 'oliver bierhoff', 'uli hoeneß',
  'iker casillas', 'casillas', 'carles puyol', 'xavi', 'xavi hernández', 'iniesta', 'andrés iniesta',
  'david silva', 'david villa', 'fernando torres', 'xabi alonso', 'cesc fàbregas', 'capdevila',
  'giorgio chiellini', 'dino zoff', 'ellen white', 'jill scott', 'birgit prinz', 'nadine angerer',
  'celia šašić', 'nadine keßler', 'simone laudehr', 'steffi jones', 'hege riise',
]);

const VERIFIED_UCL_LEGEND_NAMES = new Set<string>([
  'petr čech', 'peter schmeichel', 'edwin van der sar', 'rio ferdinand', 'john terry', 'ashley cole',
  'nemanja vidić', 'gary neville', 'jamie carragher', 'steven gerrard', 'frank lampard', 'paul scholes',
  'roy keane', 'claude makélélé', 'david beckham', 'ryan giggs', 'thierry henry', 'wayne rooney',
  'didier drogba', 'gareth bale', 'kenny dalglish', 'ian rush', 'carlos tévez', 'park ji sung', 'park ji-sung',
  'ole gunnar solskjær', 'jerzy dudek', 'john arne riise', 'harry kewell', 'steve mcmanaman', 'xabi alonso',
  'michaël essien', 'michael essien', 'ramires', 'ricardo carvalho', 'paulo futre',
  'iker casillas', 'casillas', 'víctor valdés', 'carles puyol', 'fernando hierro', 'roberto carlos',
  'ronald koeman', 'xavi', 'xavi hernández', 'iniesta', 'andrés iniesta', 'luís figo', 'zinedine zidane',
  'ronaldinho', 'raúl', 'raúl gonzález', 'david villa', 'fernando torres', 'samuel eto\'o', 'samuel eto’o',
  'míchel salgado', 'javier mascherano', 'rafael márquez', 'patrick kluivert', 'davor šuker', 'toni kroos',
  'marcelo', 'marcel desailly', 'oliver kahn', 'sepp maier', 'franz beckenbauer', 'philipp lahm',
  'jürgen kohler', 'lúcio', 'bastian schweinsteiger', 'franck ribéry', 'gerd müller', 'karl-heinz rummenigge',
  'arjen robben', 'uli hoeneß', 'claudio pizarro', 'mario mandžukić', 'matthias sammer',
  'júlio césar', 'paolo maldini', 'alessandro nesta', 'javier zanetti', 'andrea pirlo', 'kaká',
  'alessandro del piero', 'dida', 'cafu', 'clarence seedorf', 'marco van basten', 'johan cruyff',
  'eusébio', 'ruud gullit', 'franco baresi', 'frank rijkaard', 'gennaro gattuso', 'filippo inzaghi',
  'andriy shevchenko', 'esteban cambiasso', 'iván córdoba', 'wesley sneijder', 'diego milito', 'maicon',
  'gianluca vialli', 'jari litmanen', 'henrik larsson', 'ferenc puskás', 'bobby charlton', 'george best',
  'alex scott', 'camille abily', 'laura georges', 'louisa necib', 'lotta schelin', 'sonia bompastor',
  'birgit prinz', 'nadine angerer', 'nadine keßler', 'celia šašić', 'simone laudehr', 'steffi jones',
]);

function normalizeLegendMetaName(name: string): string {
  return name.trim().toLowerCase().replace(/[’‘`´]/g, "'");
}

export function isVerifiedWorldCupWinner(card: PlayerCard): boolean {
  if (VERIFIED_WORLD_CUP_WINNERS.has(card.athleteId)) return true;
  if (isLegendCard(card)) {
    return VERIFIED_WC_LEGEND_NAMES.has(normalizeLegendMetaName(card.name));
  }
  return false;
}

export function isVerifiedEuroWinner(card: PlayerCard): boolean {
  if (VERIFIED_EURO_WINNERS.has(card.athleteId)) return true;
  if (isLegendCard(card)) {
    return VERIFIED_EURO_LEGEND_NAMES.has(normalizeLegendMetaName(card.name));
  }
  return false;
}

export function isVerifiedUclWinner(card: PlayerCard): boolean {
  if (VERIFIED_UCL_WINNERS.has(card.athleteId)) return true;
  if (isLegendCard(card)) {
    return VERIFIED_UCL_LEGEND_NAMES.has(normalizeLegendMetaName(card.name));
  }
  return false;
}

export function getPlayerAllClubsNormalized(card: PlayerCard): Set<string> {
  const clubs = new Set<string>();
  const current = normalizeClubName(card.club);
  if (current) clubs.add(current);
  const hist = VERIFIED_HISTORICAL_CLUBS[card.athleteId];
  if (hist) {
    for (const h of hist) {
      const n = normalizeClubName(h);
      if (n) clubs.add(n);
    }
  }
  return clubs;
}

export function isWorldCupLeague(league: string | undefined | null): boolean {
  return league === 'World Cup';
}

export function getHotTeammateGroupKey(card: PlayerCard | undefined | null): string {
  if (!card) return '';
  return isWorldCupLeague(card.league)
    ? normalizeNationalityKey(card.nationality)
    : normalizeClubName(card.club);
}

export function getHotTeammateGroupLabel(card: PlayerCard | undefined | null): string {
  if (!card) return '';
  return isWorldCupLeague(card.league)
    ? normalizeNationalityName(card.nationality) || card.nationality
    : card.club;
}

export function getHotTeammateGroupNoun(card: PlayerCard | undefined | null): 'country' | 'club' {
  return isWorldCupLeague(card?.league) ? 'country' : 'club';
}

/**
 * Hot Player Teammate Definition:
 * - In World Cup mode: plays for the same country as the designated Hot Player.
 * - In all other Soccer leagues: assigned club matches the designated Hot Player's club.
 * Legendary players also count as teammates if their country (World Cup) or club matches.
 * The Hot Player themselves is never a playable card or teammate.
 */
export function isHotPlayerTeammate(
  card: PlayerCard,
  hotCard: PlayerCard | undefined | null
): boolean {
  if (!hotCard) return false;
  if (card.athleteId === hotCard.athleteId) return false;
  if (card.name.trim().toLowerCase() === hotCard.name.trim().toLowerCase()) return false;
  if (isWorldCupLeague(hotCard.league)) {
    const hotNat = normalizeNationalityKey(hotCard.nationality);
    if (!hotNat) return false;
    return normalizeNationalityKey(card.nationality) === hotNat;
  }
  const hotClub = normalizeClubName(hotCard.club);
  if (!hotClub) return false;
  return normalizeClubName(card.club) === hotClub;
}

export const isSpecialPlayerTeammate = isHotPlayerTeammate;

export interface PlayerMetadataAuditReport {
  totalCatalogPlayers: number;
  totalLegends: number;
  missingAgeCount: number;
  verifiedU23Count: number;
  verifiedWorldCupWinnerCount: number;
  verifiedEuroWinnerCount: number;
  verifiedUclWinnerCount: number;
  continentCounts: Record<ContinentKey, number>;
  clubsWithoutLegendsCount: number;
  clubsWithoutLegendsSample: string[];
}

export function getPlayerMetadataReport(
  catalog: PlayerCard[],
  legends: PlayerCard[]
): PlayerMetadataAuditReport {
  let missingAgeCount = 0;
  let verifiedU23Count = 0;
  let verifiedWorldCupWinnerCount = 0;
  let verifiedEuroWinnerCount = 0;
  let verifiedUclWinnerCount = 0;
  const continentCounts: Record<ContinentKey, number> = {
    EUROPE: 0,
    AMERICAS: 0,
    AFRICA: 0,
    ASIA: 0,
    OCEANIA: 0,
    UNKNOWN: 0,
  };

  const legendClubs = new Set(legends.map((l) => normalizeClubName(l.club)).filter(Boolean));
  const allClubs = new Set<string>();

  for (const p of catalog) {
    const c = normalizeClubName(p.club);
    if (c) allClubs.add(c);
    const cont = getPlayerContinent(p.nationality);
    continentCounts[cont] += 1;
    const age = getPlayerAge(p);
    if (age === null) missingAgeCount += 1;
    else if (age < 23) verifiedU23Count += 1;
    if (isVerifiedWorldCupWinner(p)) verifiedWorldCupWinnerCount += 1;
    if (isVerifiedEuroWinner(p)) verifiedEuroWinnerCount += 1;
    if (isVerifiedUclWinner(p)) verifiedUclWinnerCount += 1;
  }

  const clubsWithoutLegends = Array.from(allClubs).filter((c) => !legendClubs.has(c));

  return {
    totalCatalogPlayers: catalog.length,
    totalLegends: legends.length,
    missingAgeCount,
    verifiedU23Count,
    verifiedWorldCupWinnerCount,
    verifiedEuroWinnerCount,
    verifiedUclWinnerCount,
    continentCounts,
    clubsWithoutLegendsCount: clubsWithoutLegends.length,
    clubsWithoutLegendsSample: clubsWithoutLegends.slice(0, 20),
  };
}

function normalizeLegendDedupName(name: string): string {
  return name.trim().toLowerCase().replace(/[’‘`´]/g, "'");
}

export function getAllAvailableLegendsWithExtended(baseLegends: PlayerCard[]): PlayerCard[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const merged: PlayerCard[] = [];

  for (const base of baseLegends) {
    const normName = normalizeLegendDedupName(base.name);
    if (seenIds.has(base.athleteId) || seenNames.has(normName)) continue;
    seenIds.add(base.athleteId);
    seenNames.add(normName);
    merged.push(base);
  }

  for (const ext of EXTENDED_WORLD_LEGENDS) {
    const normName = normalizeLegendDedupName(ext.name);
    if (seenIds.has(ext.athleteId) || seenNames.has(normName)) continue;
    seenIds.add(ext.athleteId);
    seenNames.add(normName);
    merged.push(ext);
  }

  return merged;
}

export function filterLeagueLegendsWithExtended(
  league: LeagueName,
  baseLegends: PlayerCard[]
): PlayerCard[] {
  if (league === 'Champions League') {
    return getAllAvailableLegendsWithExtended(baseLegends);
  }
  return baseLegends;
}
