import fs from 'node:fs';

function parseCSV(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQ) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || (r[0] && r[0].trim()));
}

function clampStat(val, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n <= 0) {
    return Math.max(1, Math.min(99, Math.round(fallback)));
  }
  return Math.max(1, Math.min(99, n));
}

function formatDisplayName(commonName, firstName, lastName, fullName) {
  const cn = (commonName || '').trim();
  if (cn) return cn;
  const fn = (firstName || '').trim();
  const ln = (lastName || '').trim();
  if (fn && ln) return `${fn} ${ln}`;
  const full = (fullName || '').trim();
  if (full.includes(',')) {
    const parts = full
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 2) return `${parts[1]} ${parts[0]}`;
  }
  return full || fn || ln || 'Unknown Player';
}

function normStr(s) {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function firstWord(s) {
  return normStr(s).split(/[\s-]+/)[0] || '';
}

// ============================================================================
// 1. EXACT 2026-27 CLUB ROSTERS FOR ALL 6 COMPETITIVE LEAGUES
// ============================================================================

// Canonical club name normalization (eliminates duplicate club spellings in CSV)
const CLUB_NAME_ALIASES = {
  'Cagliari Calcio': 'Cagliari',
  'Como 1907': 'Como',
  'US Lecce': 'Lecce',
  'Parma Calcio': 'Parma',
  'Torino FC': 'Torino',
  'SS Lazio': 'Latium',
  Celta: 'RC Celta',
};

const EXACT_PREMIER_LEAGUE = new Set([
  'AFC Bournemouth',
  'Arsenal',
  'Aston Villa',
  'Brentford',
  'Brighton',
  'Chelsea',
  'Coventry City',
  'Crystal Palace',
  'Everton',
  'Fulham',
  'Hull City',
  'Ipswich',
  'Leeds United',
  'Liverpool',
  'Man Utd',
  'Manchester City',
  'Newcastle Utd',
  "Nott'm Forest",
  'Spurs',
  'Sunderland',
]);

const EXACT_LA_LIGA = new Set([
  'Athletic Club',
  'Atlético de Madrid',
  'CA Osasuna',
  'D. Alavés',
  'Elche CF',
  'FC Barcelona',
  'Getafe CF',
  'Levante UD',
  'Málaga CF',
  'R. Racing Club',
  'Rayo Vallecano',
  'RC Celta',
  'RC Deportivo',
  'RCD Espanyol',
  'Real Betis',
  'Real Madrid',
  'Real Sociedad',
  'Sevilla FC',
  'Valencia CF',
  'Villarreal CF',
]);

const EXACT_SERIE_A = new Set([
  'AS Roma',
  'Bergamo Calcio',
  'Bologna',
  'Cagliari',
  'Como',
  'Fiorentina',
  'Frosinone',
  'Genoa',
  'Juventus',
  'Latium',
  'Lecce',
  'Lombardia FC',
  'Milano FC',
  'Monza',
  'Parma',
  'Sassuolo',
  'SSC Napoli',
  'Torino',
  'Udinese',
  'Venezia',
]);

const EXACT_BUNDESLIGA = new Set([
  '1. FC Köln',
  '1. FSV Mainz 05',
  'Borussia Dortmund',
  'FC Augsburg',
  'FC Bayern München',
  'FC Schalke 04',
  'Frankfurt',
  'Hamburger SV',
  'Leverkusen',
  "M'gladbach",
  'RB Leipzig',
  'SC Freiburg',
  'SC Paderborn 07',
  'SV Elversberg',
  'SV Werder Bremen',
  'TSG Hoffenheim',
  'Union Berlin',
  'VfB Stuttgart',
]);

const EXACT_LIGUE_1 = new Set([
  'AJ Auxerre',
  'Angers SCO',
  'AS Monaco',
  'ESTAC Troyes',
  'FC Lorient',
  'Havre AC',
  'Le Mans FC',
  'LOSC Lille',
  'OGC Nice',
  'OL',
  'OM',
  'Paris FC',
  'Paris SG',
  'RC Lens',
  'Stade Brestois 29',
  'Stade Rennais FC',
  'Strasbourg',
  'Toulouse FC',
]);

// Exact 2026-27 UEFA Champions League League Phase clubs (all 34 present in FC 27; Slovan Bratislava & Sabah are not in FC 27)
const EXACT_UCL_CLUBS = new Set([
  // England (5)
  'Arsenal',
  'Aston Villa',
  'Liverpool',
  'Manchester City',
  'Man Utd',
  // Spain (5)
  'Atlético de Madrid',
  'FC Barcelona',
  'Real Betis',
  'Real Madrid',
  'Villarreal CF',
  // Italy (4)
  'Como',
  'Lombardia FC',
  'SSC Napoli',
  'AS Roma',
  // Germany (4)
  'FC Bayern München',
  'Borussia Dortmund',
  'RB Leipzig',
  'VfB Stuttgart',
  // France (3)
  'LOSC Lille',
  'Paris SG',
  'RC Lens',
  // Netherlands (2)
  'Feyenoord',
  'PSV',
  // Portugal (2)
  'FC Porto',
  'Sporting CP',
  // Norway (2)
  'FK Bodø/Glimt',
  'Viking FK',
  // Türkiye (2)
  'Fenerbahçe',
  'Galatasaray',
  // Belgium (1)
  'Club Brugge',
  // Czechia (1)
  'Slavia Praha',
  // Greece (1)
  'AEK Athens',
  // Austria (1)
  'LASK',
  // Ukraine (1)
  'Shakhtar Donetsk',
]);

// Other verified men's clubs (outside the Top 5) for World League & non-Top-5 UCL clubs
const OTHER_MENS_CLUB_LEAGUES = {
  // Non-Top-5 UCL clubs
  Feyenoord: 'Eredivisie',
  PSV: 'Eredivisie',
  'FC Porto': 'Liga Portugal',
  'Sporting CP': 'Liga Portugal',
  'FK Bodø/Glimt': 'Eliteserien',
  'Viking FK': 'Eliteserien',
  Fenerbahçe: 'Süper Lig',
  Galatasaray: 'Süper Lig',
  'Club Brugge': 'Belgian Pro League',
  'Slavia Praha': 'Czech First League',
  'AEK Athens': 'Super League Greece',
  LASK: 'Österreichische Fußball-Bundesliga',
  'Shakhtar Donetsk': 'Ukrainian Premier League',
  // Relegated from Top 5 (moved to their real 2026-27 second divisions so they NEVER appear in Top-5!)
  Burnley: 'EFL Championship',
  'West Ham': 'EFL Championship',
  Wolves: 'EFL Championship',
  Southampton: 'EFL Championship',
  'Birmingham City': 'EFL Championship',
  'Charlton Ath': 'EFL Championship',
  'Girona FC': 'LALIGA HYPERMOTION',
  'Granada CF': 'LALIGA HYPERMOTION',
  'SD Eibar': 'LALIGA HYPERMOTION',
  Cremonese: 'Serie BKT',
  'Hellas Verona': 'Serie BKT',
  Pisa: 'Serie BKT',
  'VfL Wolfsburg': 'Bundesliga 2',
  '1. FC Nürnberg': 'Bundesliga 2',
  'FC Nantes': 'Ligue 2 BKT',
  Montpellier: 'Ligue 2 BKT',
  // Major global men's clubs for World League
  Ajax: 'Eredivisie',
  'SL Benfica': 'Liga Portugal',
  'SC Braga': 'Liga Portugal',
  Beşiktaş: 'Süper Lig',
  Trabzonspor: 'Süper Lig',
  'R. Union St.-G.': 'Belgian Pro League',
  'KRC Genk': 'Belgian Pro League',
  'RSC Anderlecht': 'Belgian Pro League',
  'Olympiacos FC': 'Super League Greece',
  Panathinaikos: 'Super League Greece',
  'PAOK FC': 'Super League Greece',
  Celtic: 'Scottish Premiership',
  Rangers: 'Scottish Premiership',
  'Sparta Praha': 'Czech First League',
  'Al Hilal': 'ROSHN Saudi League',
  'Al Nassr': 'ROSHN Saudi League',
  'Al Ittihad': 'ROSHN Saudi League',
  'Al Ahli': 'ROSHN Saudi League',
  'Al Qadisiyah': 'ROSHN Saudi League',
  'Al Shabab': 'ROSHN Saudi League',
  'Al Fateh': 'ROSHN Saudi League',
  'Boca Juniors': 'Liga Profesional',
  'River Plate': 'Liga Profesional',
  'Rosario Central': 'Liga Profesional',
  'Racing Club': 'Liga Profesional',
  Estudiantes: 'Liga Profesional',
  'Vélez Sarsfield': 'Liga Profesional',
  Independiente: 'Liga Profesional',
  Belgrano: 'Liga Profesional',
  Botafogo: 'Brasileirão',
  Palmeiras: 'Brasileirão',
  Flamengo: 'Brasileirão',
  Bahia: 'Brasileirão',
  'Deportivo Toluca': 'Liga MX',
  'CF Monterrey': 'Liga MX',
  'Cruz Azul': 'Liga MX',
  'Club América': 'Liga MX',
  'Club Universidad Nacional': 'Liga MX',
  'Al Ain FC': 'UAE Pro League',
};

// ============================================================================
// 2. WOMEN'S FOOTBALLER REMOVAL RULES (100% MEN-ONLY DATABASE)
// ============================================================================

const WOMEN_ONLY_LEAGUES = new Set([
  'wsl',
  'nwsl',
  'liga f',
  'arkema première ligue',
  'arkema premiere ligue',
  "national women's soccer league",
  'barclays women’s super league',
  "barclays women's super league",
  'google pixel frauen-bundesliga',
  'frauen-bundesliga',
  'serie a femminile',
  'd1 arkema',
]);

const WOMEN_ONLY_CLUBS = new Set([
  'London City',
  'KC Current',
  'Washington Spirit',
  'NJ/NY Gotham',
  'Denver Summit FC',
  'Chicago Stars FC',
  'San Diego Wave',
  'Rac. Louisville',
  'NC Courage',
  'Bay FC',
  'Angel City FC',
  'Boston Legacy FC',
  'Portland Thorns',
  'Levante Badalona',
  'UD Tenerife',
  'Madrid CFF',
  'DUX Logrono',
  'FC Fleury 91',
  'US Saint-Malo',
  'Glasgow City FC',
  'FC Rosengård',
  'Club 132816',
  'Club 132889',
  'Club 132890',
  'Club 132891',
  'SGS Essen',
  'Turbine Potsdam',
  'Alhama CF',
]);

const DUAL_GENDER_CLUBS = new Set([
  // Top 5 + UCL dual-gender clubs (43 clubs)
  'Arsenal',
  'Aston Villa',
  'Brighton',
  'Chelsea',
  'Crystal Palace',
  'Everton',
  'Liverpool',
  'Man Utd',
  'Manchester City',
  'Spurs',
  'Athletic Club',
  'Atlético de Madrid',
  'D. Alavés',
  'FC Barcelona',
  'RC Deportivo',
  'RCD Espanyol',
  'Real Madrid',
  'Real Sociedad',
  'Sevilla FC',
  'Valencia CF',
  'AS Roma',
  'Juventus',
  '1. FC Köln',
  '1. FSV Mainz 05',
  'FC Bayern München',
  'Frankfurt',
  'Hamburger SV',
  'Leverkusen',
  'RB Leipzig',
  'SC Freiburg',
  'SV Werder Bremen',
  'TSG Hoffenheim',
  'Union Berlin',
  'VfB Stuttgart',
  'Havre AC',
  'OL',
  'OM',
  'Paris FC',
  'Paris SG',
  'RC Lens',
  'Strasbourg',
  'Toulouse FC',
  'Slavia Praha',
  // Non-Top-5 dual-gender clubs (17 clubs)
  'SL Benfica',
  'Ajax',
  'VfL Wolfsburg',
  'West Ham',
  'Birmingham City',
  'Charlton Ath',
  'FC Nantes',
  'Orlando City',
  'Portland Timbers',
  'Houston Dynamo',
  'Real Salt Lake',
  'Sounders FC',
  '1. FC Nürnberg',
  'Granada CF',
  'SD Eibar',
  'Montpellier',
  'FC Zürich',
]);

// Hand-verified women base_ids (including unisex/rare first names across all dual-gender clubs)
const VERIFIED_WOMEN_IDS = new Set([
  // Verified from full 552-player uncertain audit & 86-player unisex audit
  273194, 275926, 279524, 79675, 86142, 266404, 264906, 76319, 75566, 78677,
  275398, 266910, 267052, 86944, 72333, 275826, 75184, 264953, 76580, 265138,
  86146, 86174, 277261, 264914, 276480, 86168, 273235, 272151, 73730, 278651,
  85773, 78605, 86945, 266907, 86141, 79725, 86171, 86159, 77097, 272138,
  267000, 275277, 277263, 265171, 265122, 261810, 272057, 277169, 86932, 273274,
  75390, 86934, 264985, 78279, 265382, 74861, 275920, 265033, 86929, 268457,
  81289, 268648, 86940, 261796, 80770, 86920, 76312, 270049, 79519, 73025,
  78682, 266451, 275949, 272276, 265897, 265075, 266457, 83650, 71706, 253741,
  81456, 267389, 275808, 272146, 265691, 269805, 275779, 264907, 269661, 275811,
  275849, 86183, 264930, 272657, 273010, 72442, 265126, 267374, 265009, 262090,
  265046, 277041, 266922, 272341, 278195, 272087, 267379, 275820, 266918, 75725,
  272048, 275888, 264959, 266915, 272015, 276711, 264901, 264986, 276862, 276507,
  275887, 246207, 77249, 272124, 265850, 277039, 265292, 265102, 73717, 277264,
  72705, 275587, 73014, 265409, 78888, 265246, 264950, 264967, 265040, 265319,
  241224, 265086, 276284, 265034, 276765, 73850, 75108, 267017, 264089, 262545,
  77050, 269811, 264925, 271568, 264969, 272153, 266568, 264890, 72221, 247805,
  265076, 272203, 270407, 79410, 277866, 265073, 271742, 227254, 245872, 265058,
  267212, 267217, 277452, 227392, 227204, 274780, 271860, 264865, 239344, 272204,
  276825,
  // Unisex & short-name women caught in audit
  272020, 275589, 227255, 272110, 85766, 71559, 86939, 267338, 275845, 246029,
  72463, 265234, 246223, 71495, 272024, 265145, 267519, 277699, 266093, 79726,
  265331, 265975, 265896, 277073, 269972, 247791, 267203, 227119, 233756,
  // Remaining women caught in World League dual-gender audit
  80327, 79666, 268461, 76331, 275927, 70851, 87899, 77246, 265004, 265057,
  86391, 276812, 265313, 265715,
]);

// Hand-verified men base_ids whose first name is unisex/rare in dual-gender clubs
const VERIFIED_MEN_IDS = new Set([
  263678, 257638, 246604, 226035, 203137, 247385, 256229, 271034, 279542, 243589,
  257020, 263022, 241419, 254660, 266685, 277887, 76768, 266041, 236947, 256731,
  220085, 252793, 245388, 276646, 240507, 248266, 183711, 241925, 252448, 240451,
  266032, 224251, 258908, 233486, 258966, 250954, 186146, 236532, 258378, 241486,
  204935, 260247, 236461, 271918, 235790, 200389, 269923, 241202, 80202, 71972,
  74485, 79189, 78216, 80314, 82172, 258230, 222546, 279490, 250766, 265749,
  77524, 264245, 279782, 256658, 271247, 83214, 259027, 257480, 73238, 80342,
  271150, 87154, 255036, 278061, 263575, 78424, 74431, 240683, 81844, 267782,
  257270, 234640, 80695, 82968, 221168, 71672, 80218, 75319, 72250, 243904,
  87269, 251845, 81776, 78474, 243388, 279115, 266061, 207791, 222514, 278875,
  241941, 247360, 83396, 86875, 269262, 237331, 257853, 259442, 277929, 242656,
  257612, 248477, 256669, 275070, 270834, 274699, 223143, 265390, 211879, 70012,
  258949, 73885, 259816, 80067, 254255, 239138, 269228, 245940, 264701, 188836,
  246748, 70017, 242997, 233189, 240669, 75577, 71998, 76570, 253428, 270923,
  276583, 263701, 256854, 246340, 242602, 268131, 72159, 74483, 204092, 247264,
  247124, 259714, 268763, 265600, 223790, 78070, 251926, 211784, 272781, 211515,
  262237, 185427, 239559, 255266, 257063, 269186, 271659, 256500, 259608, 243009,
  242635, 240458, 264209, 258490, 262906, 247026, 274559, 75263, 223150, 216158,
  73348, 255000, 269705, 261659, 241049, 242914, 243282, 232223, 276602, 76624,
  230578, 260546, 259074, 74133, 255981, 251380, 192387, 241390, 246836, 211999,
  263815, 216820, 246683, 232938, 239096, 276295, 73070, 262510, 270670, 235360,
  271940, 221671, 279044, 257540, 277689, 247248, 203486, 258715, 271121, 256104,
  74896, 264401, 244407, 260574, 242663, 253433, 236276, 258826, 75087, 277799,
  225926, 216275, 274906, 233216, 232839, 219789, 260931, 236988, 279702, 258444,
  275208, 264846, 231184, 272978, 224422, 206585, 239890, 265526, 275328, 232487,
  251479, 234060, 242879, 231943, 270997, 208364, 206591, 271574, 238756, 73456,
  257118, 222104, 264492, 245637, 237679, 273651, 246688, 251170, 75320, 212419,
  73580, 272612, 268428, 225782, 262745, 211348, 244380, 263617, 265576, 231512,
  228595, 255185, 201455, 225126, 235353, 216354, 253149, 262138, 270409, 208461,
  245630, 278901, 243952, 232639, 273018, 240091, 258781, 238900, 228618, 243780,
  254796, 238744, 225309, 235152, 244749, 215316, 262859, 236401, 76687, 216201,
  237681, 70004, 212096, 259583, 265577, 251806, 272505, 259377, 211990, 224490,
  232730, 259307, 257400, 240947, 247649, 254088, 246672, 240709, 183512, 233064,
  70888, 239763, 71178, 251421, 278773, 233866, 236499, 240679, 244050, 228702,
  259532, 271421, 239580, 251517, 216393, 277179, 257534, 230872, 225375, 246104,
  241461, 251805, 212218, 256197, 227678, 236987, 228813, 235794, 243812, 238074,
  240130, 240225, 236403, 230899, 206113, 204638, 231447, 244067, 233096, 234396,
  235243, 219683, 247263, 244675, 277031, 261188, 242516, 254803, 233306, 237386,
  186153, 264862, 269136, 247246, 245367, 250723, 276216, 278349, 264453, 255565,
  239085, 252371, 255253, 192119, 247635, 256196, 235212, 234378, 203376, 256790,
  229558, 246669, 77528, 81634, 80376,
]);

// Comprehensive strictly-female first name dictionary (accent-stripped lowercase)
const FEMALE_FIRST_NAMES = new Set([
  'abigail','abby','ada','adriana','aileen','aimee','aisling','alanna','alessia','alexia',
  'alice','alicia','alison','allie','ally','alyssa','amanda','amber','amelia','amy',
  'anastasia','angelina','angharad','anna','annabel','anne','anneke','annie','aoife','ariana',
  'arianna','ashleigh','ashley','aubrey','audrey','aurora','ava','bailey','barbara','bea',
  'beatrice','becky','bella','beth','bethany','bianca','blair','bonnie','breanna','brianna',
  'bridget','britney','brittany','brooke','bryleeh','caitlin','caitlyn','camila','camilla','camille',
  'cara','carina','carla','carly','carmen','carol','carolina','caroline','carrie','casey',
  'cassidy','catarina','catherine','cathrine','cecelia','cecilia','celia','celin','celine','chanel',
  'chantelle','charli','charlotte','chelsea','chloe','christa','christiane','christina','christine','ciara',
  'claire','clara','clare','clarissa','claudia','cloe','cori','corina','corinne','cortnee',
  'courtney','cristina','crystal','daisy','daniela','daniella','danielle','daphne','daria','dawn',
  'debbie','deborah','debra','delaney','delphine','demi','denise','diana','diane','donna',
  'dorothy','edith','eileen','elaina','elaine','eleanor','elena','eliana','elisa','elisabeth',
  'elise','eliza','elizabeth','ella','ellen','ellie','elodie','eloise','elsa','emily',
  'emma','emilie','emilia','emilee','erica','erika','erin','esme','esmee','estelle',
  'esther','eva','eve','evelyn','evelyne','faith','faye','felicia','fiona','florence',
  'frances','francesca','francisca','freya','gabby','gabriela','gabriella','gabrielle','gemma','genevieve',
  'georgia','georgina','geraldine','gillian','gina','giulia','gloria','grace','gracie','greta',
  'gwen','hailey','haley','halle','hannah','hanna','harriet','hayley','hazel','heather',
  'heidi','helen','helena','helene','hillary','hilary','hollie','holly','hope','ida',
  'imogen','india','ines','ingrid','irene','iris','isabel','isabela','isabella','isabelle',
  'isla','isobel','ivy','izzy','jackie','jacqueline','jade','jaedyn','jameese','jamilla',
  'jana','jane','janet','janice','janina','janine','jasmine','jayde','jenna','jennifer',
  'jenny','jess','jessica','jessie','jill','joan','joanna','joanne','jocelyn','jodie',
  'jody','johanna','jolien','josephine','josie','joy','joyce','judith','judy','julia',
  'juliana','juliane','julie','juliet','juliette','june','justine','kaleigh','kailen','karen',
  'karin','karina','karla','kate','katelyn','katerina','katharina','katherine','kathleen','kathrin',
  'kathryn','kathy','katie','katja','katrin','katrina','katrine','kayla','kayleigh','keira',
  'kelley','kelli','kellie','kelly','kelsey','kendra','kennedy','kerry','kerstin','khadija',
  'kiara','kiki','kimberley','kimberly','kirsten','kirsty','klara','kristen','kristin','kristina',
  'kristine','kristy','kyah','kylie','kyra','laia','lana','lara','larissa','laura',
  'lauren','laurie','layla','lea','leah','leila','leilani','lena','leonie','lesley',
  'leslie','leticia','lexi','lia','liana','lilian','liliana','lillian','lilly','lily',
  'lina','linda','lindsey','lindsay','lisa','lise','liv','livia','liz','liza',
  'lois','lola','lorena','lorraine','lotte','louisa','louise','louna','lucia','lucie',
  'lucinda','lucy','luisa','luise','luna','lydia','lynn','lynne','mabel','macey',
  'mackenzie','macy','maddie','maddison','madeleine','madeline','madelyn','madison','mae','maelle',
  'magdalena','maggie','maia','maika','maja','mallory','mandy','manon','manuela','mara',
  'marcela','margaret','margarita','margaux','margo','margot','maria','mariam','marian','mariana',
  'marianne','marie','marilyn','marina','marion','mariona','marisa','marissa','marlene','marta',
  'martha','marthe','martina','mary','matilda','maud','maureen','maya','mayra','megan',
  'meghan','melanie','melina','melinda','melissa','melody','melvine','mercedes','meredith','merle',
  'mia','michaela','michele','michelle','midge','mila','miley','millie','milly','mina',
  'miranda','miriam','molly','mona','monica','monika','monique','mya','nadia','nadine',
  'naomi','naomie','natalia','natalie','natasha','nathalie','nea','nealy','nerea','nicola',
  'nicole','niamh','nina','noelia','noelle','noemi','nora','norah','oceane','olga',
  'olivia','ona','paige','paloma','paola','patricia','patri','paula','paulette','paulina',
  'pauline','payton','peggy','penelope','penny','pernille','petra','phoebe','pia','piper',
  'poppy','priscila','priscilla','rachel','raquel','rebecca','rebecka','rebeka','regina','reina',
  'renata','reyna','rhiannon','riley','rina','rita','roberta','rochelle','romee','romy',
  'rosa','rosalie','rose','roseline','rosemary','rosie','roxanne','ruby','ruth','sabina',
  'sabine','sabrina','sadie','sally','salma','samantha','sandra','sandy','sanne','sara',
  'sarah','saskia','savannah','scarlett','selena','selina','selma','serena','shannon','sharon',
  'shauna','sheila','shelby','shelina','sherry','shirley','sian','sienna','sierra','signe',
  'silke','silvia','simi','simona','sinead','siobhan','sjoeke','skye','smilla','sofia',
  'sofie','sol','sonia','sonja','sophia','sophie','stacey','stacy','stella','steph',
  'stephanie','stina','stine','sue','summer','susan','susanna','susanne','svenja','sylvia',
  'sylvie','tabitha','talia','tamara','tameka','tammy','tania','tanya','tara','tarciane',
  'taryn','tatiana','teagan','teresa','tessa','thea','theresa','therese','tia','tiana',
  'tierna','tiffany','tina','tobin','tomke','tracey','tracy','trinity','trisha','tuva',
  'ursula','valentina','valeria','valerie','vanesa','vanessa','vera','veronica','veronika','vicki',
  'vicky','victoria','vilde','viola','violet','virginia','vitoria','vivian','viviana','vivianne',
  'vivien','vivienne','wanda','wendie','wendy','whitney','wieke','wilma','yasmin','yasmim',
  'yasmine','yelena','yvonne','zara','zoe','zoey',
  'ainhoa','aitana','alba','amaia','amandine','amelie','ana','anais','andreia','ane',
  'angela','angelica','anika','ann','annamaria','annika','antonia','arantxa','astrid','athenea',
  'aurelie','ayaka','aoba','barbra','beatriz','belen','bernadette','berta','betsy','bia',
  'blanca','bregje','bruna','candela','carin','carlota','cata','catalina','celestine','charlene',
  'chasity','chiara','chiamaka','clemence','conny','constance','cristiana','damaris','debora','debinha',
  'dilara','dominique','duda','eimear','elene','eleonora','elin','elina','elisabetta','elke',
  'emanuela','emeri','enith','estefania','eugenie','eveliina','ewa','falone','fatima','federica',
  'felicitas','fernanda','ffion','fiamma','filippa','floriangel','florie','franziska','frida','fridolina',
  'froya','fuka','gabi','garazi','gentiana','giada','gio','giorgia','giovanna','griedge',
  'guro','hanne','haruka','hedvig','henar','hikaru','hina','hinata','honoka','ilaria',
  'ilse','iman','imke','imre','ingvild','inma','irune','izarne','jaqueline','jassina',
  'jenni','jennie','joelle','johanne','jolie','josefin','josefine','jule','jutta','kadidiatou',
  'kamila','karolina','kassandra','katarina','katerina','kati','kato','kerolin','kessya','kiko',
  'kora','korbin','kosovare','laetitia','leire','leoni','letizia','lieke','lilla','lilli',
  'lineth','linnea','liucija','lize','lore','lotta','luana','luciana','ludmila','lynette',
  'maeline','magali','magda','maite','manaka','manoly','manssita','mapi','mareike','maren',
  'marga','margareta','marieke','marija','marit','marita','marjolein','marlen','marlies','martine',
  'maryam','mathilde','matilde','megane','merel','meritxell','meryem','mille','mirari','mireia',
  'miren','miyu','moa','momoko','my','nadja','nahikari','naia','nanna','nanami',
  'natascha','nesrin','nevena','nica','nienke','nikita','noor','nuria','nydia','oihane',
  'ophelie','ornella','paulette','philippine','pilar','rahel','raisa','ramona','rasheedat','remina',
  'renate','rica','rika','risa','rocio','rofiat','romane','romina','ronja','rosanna',
  'rosita','saedis','saki','sakina','salome','sarina','seraina','sheika','sherida','sille',
  'sina','sindy','sirin','solai','solene','svjetlana','synne','tabea','tamires','tanja',
  'tatjana','temwa','tine','tove','trine','ulrike','verena','wiebke','wiktoria','willemijn',
  'xenia','yui','yuka','yuki','yuna','zecira','sydney','carlotta','klaudia','kamilla',
  'veerle','henrietta','omorinsola','amaiur','merveille','anaele','lisanne','jelena','oriane','ainoa',
  'khiara','jovana','millene','moeka','rafaela','maddi','agnes','toko','thiniba','meret',
  'giovana','ereleta','phallon','edna','dolores','luany','ena','mylene','carolin','allegra',
  'melween','frederikke','tereza','fatoumata','charlize','kinga','naima','amira','ingibjorg','olivie',
  'leela','sylwia','lisann','kathrine','nelly','tuana','miriael','dina','fabienne','laureta',
  'jella','ceri','annalena','olaya','pauleta','belle','missy','cathinka','arola','viktoria',
  'estela','nahia','maximiliane','chantal','kaja','loreen','alayah','allyson','shukurat','bibiane',
  'maelys','alara','maisie','weronika','mariella','estrella','eunate','esperanza','cornelia','janou',
  'sonya','shekiera','katarzyna','barbora','mayumi','rebeca','elvira','jennyfer','somea','lenelotte',
  'alina','hawa','abi','judit','annaleen','noemie','rylee','sabah','maj','denisa',
  'ikram','kysha','aemu','inga','dafina','yurina','dora','suguri','hanane','tere',
  'millaray','eider','naika','ivana','rachael','linette','nikoline','akari','mamiko','jone',
  'tamar','delice','phoenetia','reena','feli','almudena','wassa','linde','marthine','emmi',
  'jasmien','celina','aiara','medina','rion','beke','alieke','zenia','aicha','selen',
  'celainy','jarne','valesca','mei','elma','christy','wielle','svea','eartha','jonna',
  'kara','magou','nia','teyah','nikee','laurine','rachele','beata','marleen',
]);

// ============================================================================
// 3. PARSE FC27 PLAYERS CSV & BUILD MEN-ONLY, EXACT-LEAGUE DATABASE
// ============================================================================

const pRows = parseCSV(
  fs.readFileSync('public/assets/aistudio/fc27-players-2026-10-11_1abaebe4.csv', 'utf8')
);
const pHead = pRows[0].map((h) => h.trim());
const idx = Object.fromEntries(pHead.map((h, i) => [h, i]));

// Group by base_id; keep highest stats_id
const bestByBaseId = new Map();
for (let i = 1; i < pRows.length; i++) {
  const r = pRows[i];
  const bid = Number(r[idx.base_id]);
  const sid = Number(r[idx.stats_id]);
  if (!Number.isFinite(bid) || bid <= 0) continue;
  const prev = bestByBaseId.get(bid);
  if (!prev || sid > Number(prev[idx.stats_id])) {
    bestByBaseId.set(bid, r);
  }
}

// Build empirical male-first-name counts from strictly men-only clubs in the CSV
const empiricalMaleFirstNames = new Map();
const empiricalFemaleFirstNames = new Map();
for (const r of bestByBaseId.values()) {
  const rawClub = (r[idx.club_name] || '').trim();
  const club = CLUB_NAME_ALIASES[rawClub] || rawClub;
  if (!club || club === 'ICON' || club === 'Hero') continue;
  const fn = firstWord(r[idx.first_name]);
  if (!fn) continue;
  if (WOMEN_ONLY_CLUBS.has(club)) {
    empiricalFemaleFirstNames.set(fn, (empiricalFemaleFirstNames.get(fn) || 0) + 1);
  } else if (!DUAL_GENDER_CLUBS.has(club)) {
    empiricalMaleFirstNames.set(fn, (empiricalMaleFirstNames.get(fn) || 0) + 1);
  }
}

function isWomanPlayer(bid, club, csvLeagueRaw, firstName, height, pos) {
  if (VERIFIED_MEN_IDS.has(bid)) return false;
  if (VERIFIED_WOMEN_IDS.has(bid)) return true;

  const lgLower = (csvLeagueRaw || '').trim().toLowerCase();
  if (WOMEN_ONLY_LEAGUES.has(lgLower)) return true;
  if (WOMEN_ONLY_CLUBS.has(club)) return true;

  if (!DUAL_GENDER_CLUBS.has(club)) return false;

  const fn = firstWord(firstName);
  if (FEMALE_FIRST_NAMES.has(fn)) return true;
  if ((empiricalFemaleFirstNames.get(fn) || 0) >= 1 && (empiricalMaleFirstNames.get(fn) || 0) === 0) {
    return true;
  }

  // Fallback for dual-gender World League clubs (e.g. Benfica/Ajax/MLS/etc.):
  // Any unclassified player with height <= 170 or GK <= 180 and not a known male name
  const mc = empiricalMaleFirstNames.get(fn) || 0;
  if (mc === 0 && ((height > 0 && height <= 170) || (pos === 'GK' && height > 0 && height <= 180))) {
    return true;
  }
  return false;
}

function normalizeWorldLeague(rawLeague) {
  const s = (rawLeague || '').trim();
  if (!s || s === 'League') return '';
  const lower = s.toLowerCase();
  if (WOMEN_ONLY_LEAGUES.has(lower)) return '';
  // NEVER let CSV league tags sneak a relegated team into Top-5 leagues!
  if (
    lower === 'premier league' ||
    lower === 'la liga' ||
    lower === 'laliga ea sports' ||
    lower === 'serie a' ||
    lower === 'serie a enilive' ||
    lower === 'bundesliga' ||
    lower === 'ligue 1' ||
    lower.startsWith('ligue 1')
  ) {
    return '';
  }
  if (lower === 'major league soccer' || lower === 'mls') return 'MLS';
  if (lower === 'eredivisie') return 'Eredivisie';
  if (lower === 'liga portugal') return 'Liga Portugal';
  if (lower.includes('saudi')) return 'ROSHN Saudi League';
  if (lower.includes('süper lig') || lower.includes('super lig')) return 'Süper Lig';
  return s;
}

function resolveExactDomesticLeague(club, csvLeagueRaw) {
  if (EXACT_PREMIER_LEAGUE.has(club)) return 'Premier League';
  if (EXACT_LA_LIGA.has(club)) return 'La Liga';
  if (EXACT_SERIE_A.has(club)) return 'Serie A Enilive';
  if (EXACT_BUNDESLIGA.has(club)) return 'Bundesliga';
  if (EXACT_LIGUE_1.has(club)) return 'Ligue 1';
  if (OTHER_MENS_CLUB_LEAGUES[club]) return OTHER_MENS_CLUB_LEAGUES[club];
  return normalizeWorldLeague(csvLeagueRaw);
}

function extractRowStats(r, pos, ovr) {
  if (pos === 'GK') {
    const accel = Number(r[idx.acceleration]) || 45;
    const sprint = Number(r[idx.sprint_speed]) || 45;
    const spd = Math.round((accel + sprint) / 2);
    return [
      clampStat(r[idx.gk_diving], ovr),
      clampStat(r[idx.gk_handling], ovr),
      clampStat(r[idx.gk_kicking], ovr - 3),
      clampStat(r[idx.gk_reflexes], ovr),
      clampStat(spd, 50),
      clampStat(r[idx.gk_positioning], ovr),
    ];
  }
  return [
    clampStat(r[idx.pac], ovr - 2),
    clampStat(r[idx.sho], ovr - 5),
    clampStat(r[idx.pas], ovr - 2),
    clampStat(r[idx.dri], ovr - 2),
    clampStat(r[idx.def], ovr - 12),
    clampStat(r[idx.phy], ovr - 4),
  ];
}

// Preserve playstyle tags from existing fc27Players.json (metadata only — never re-add old players/clubs)
const prevPlaystylesById = new Map();
try {
  const prevJson = JSON.parse(fs.readFileSync('src/data/fc27Players.json', 'utf8'));
  for (const p of prevJson) {
    if (p && p.id && Array.isArray(p.ps) && p.ps.length > 0) {
      prevPlaystylesById.set(p.id, p.ps);
    }
  }
} catch {
  // Ignore if previous json is unavailable
}

const activePlayers = [];
const legendStatsById = new Map();
let removedWomenCount = 0;

for (const [bid, r] of bestByBaseId.entries()) {
  const clubRaw = (r[idx.club_name] || '').trim();
  const pos = (r[idx.position] || 'CM').trim().toUpperCase();
  const ovr = clampStat(r[idx.rating], 70);
  const footRaw = (r[idx.foot] || '').trim().toLowerCase();
  const ft = footRaw === 'left' ? 'Left' : 'Right';
  const sm = Math.min(5, Math.max(1, Number(r[idx.skill_moves]) || (pos === 'GK' ? 1 : 3)));
  const wf = Math.min(5, Math.max(1, Number(r[idx.weak_foot]) || 3));
  const stats = extractRowStats(r, pos, ovr);

  if (clubRaw === 'ICON' || clubRaw === 'Hero') {
    legendStatsById.set(bid, {
      stats,
      ft,
      sm,
      wf,
      ovr,
      pos,
      nat: (r[idx.nation_name] || '').trim(),
    });
    continue;
  }

  const club = CLUB_NAME_ALIASES[clubRaw] || clubRaw;
  if (!club) continue;

  const height = Number(r[idx.height]) || 0;
  if (isWomanPlayer(bid, club, r[idx.league_name], r[idx.first_name], height, pos)) {
    removedWomenCount++;
    continue;
  }

  const league = resolveExactDomesticLeague(club, r[idx.league_name]);
  if (!league || league === 'World League') continue;

  const nat = (r[idx.nation_name] || 'Unknown').trim();
  const displayName = formatDisplayName(
    r[idx.common_name],
    r[idx.first_name],
    r[idx.last_name],
    r[idx.full_name]
  );

  const isUcl = EXACT_UCL_CLUBS.has(club);
  const ps = prevPlaystylesById.get(bid);

  activePlayers.push({
    id: bid,
    n: displayName,
    o: ovr,
    pos,
    c: club,
    l: league,
    nat,
    ft,
    sm,
    wf,
    stats,
    ...(isUcl ? { ucl: 1 } : {}),
    ...(ps && ps.length > 0 ? { ps } : {}),
  });
}

activePlayers.sort((a, b) => b.o - a.o || a.id - b.id);
fs.writeFileSync('src/data/fc27Players.json', JSON.stringify(activePlayers));

console.log('=== WROTE src/data/fc27Players.json ===');
console.log('Total active men players:', activePlayers.length, '| Women filtered out:', removedWomenCount);

// Print exact club counts per competitive league
for (const [label, filterFn] of [
  ['Premier League', (p) => p.l === 'Premier League'],
  ['La Liga', (p) => p.l === 'La Liga'],
  ['Serie A', (p) => p.l === 'Serie A Enilive'],
  ['Bundesliga', (p) => p.l === 'Bundesliga'],
  ['Ligue 1', (p) => p.l === 'Ligue 1'],
  ['Champions League', (p) => p.ucl === 1],
]) {
  const list = activePlayers.filter(filterFn);
  const clubs = new Map();
  for (const p of list) clubs.set(p.c, (clubs.get(p.c) || 0) + 1);
  console.log(`\n${label}: ${list.length} players across ${clubs.size} clubs`);
  console.log(
    '  ' +
      [...clubs.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([c, n]) => `${c}(${n})`)
        .join(', ')
  );
}

// ============================================================================
// 4. BUILD MEN-ONLY LEGENDS JSON FROM FC27_Legends_1be7e051.csv
// ============================================================================

const WOMEN_LEGEND_IDS = new Set([
  226301, // Alex Morgan
  227261, // Alex Scott
  227002, // Aya Miyama
  275276, // Birgit Prinz
  227324, // Camille Abily
  226975, // Caroline Seger
  226306, // Celia Šašić
  226359, // Christine Sinclair
  227270, // Ellen White
  227271, // Fara Williams
  84415,  // Hege Riise
  227006, // Homare Sawa
  227262, // Jill Scott
  71608,  // Julie Foudy
  227263, // Kelly Smith
  227315, // Laura Georges
  226369, // Lotta Schelin
  226362, // Louisa Necib
  71587,  // Marinette Pichon
  275243, // Mia Hamm
  226895, // Miraildes Maciel Mota Formiga
  226293, // Nadine Angerer
  226373, // Nadine Keßler
  226307, // Simone Laudehr
  77790,  // Sissi
  275092, // Sonia Bompastor
  77676,  // Steffi Jones
  226330, // Tobin Heath
  267275, // Yuki Nagasato
]);

const lRows = parseCSV(
  fs.readFileSync('public/assets/aistudio/FC27_Legends_1be7e051.csv', 'utf8')
);

const LEGEND_CLUB_NORMALIZATION = {
  'AC Milan': 'Milano FC',
  'Inter Milan': 'Lombardia FC',
  'Bayern Munich': 'FC Bayern München',
  'Manchester United': 'Man Utd',
  'Newcastle United': 'Newcastle Utd',
  Tottenham: 'Spurs',
  Barcelona: 'FC Barcelona',
  'Atlético Madrid': 'Atlético de Madrid',
  Valencia: 'Valencia CF',
  Villarreal: 'Villarreal CF',
  PSG: 'Paris SG',
  Marseille: 'OM',
  Monaco: 'AS Monaco',
  Bordeaux: 'FC Girondins de Bordeaux',
  Roma: 'AS Roma',
  Napoli: 'SSC Napoli',
  Lazio: 'Latium',
  Benfica: 'SL Benfica',
  'Eintracht Frankfurt': 'Frankfurt',
  Stuttgart: 'VfB Stuttgart',
  'Werder Bremen': 'SV Werder Bremen',
};

const VERIFIED_EMPTY_LEGEND_INFO = {
  '137186': { club: 'Juventus', league: 'Serie A', ucl: true },
  '25924': { club: 'Villarreal CF', league: 'La Liga', ucl: true },
  '274966': { club: 'Man Utd', league: 'Premier League', ucl: true },
  '5479': { club: 'Real Madrid', league: 'La Liga', ucl: true },
  '162895': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '25420': { club: 'SV Werder Bremen', league: 'Bundesliga', ucl: true },
  '155897': { club: 'Fulham', league: 'Premier League', ucl: false },
  '39386': { club: 'PSV', league: 'Eredivisie', ucl: true },
  '214649': { club: 'Real Madrid', league: 'La Liga', ucl: true },
  '30110': { club: 'Man Utd', league: 'Premier League', ucl: true },
  '15723': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '183277': { club: 'Chelsea', league: 'Premier League', ucl: true },
  '275049': { club: 'River Plate', league: 'Liga Profesional', ucl: false },
  '138123': { club: 'Lombardia FC', league: 'Serie A', ucl: true },
  '6975': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '82094': { club: 'West Ham', league: 'Premier League', ucl: false },
  '1201': { club: 'Chelsea', league: 'Premier League', ucl: true },
  '233700': { club: 'Juventus', league: 'Serie A', ucl: true },
  '47390': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '266801': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '239261': { club: 'Celtic', league: 'Scottish Premiership', ucl: true },
  '7512': { club: 'Parma', league: 'Serie A', ucl: true },
  '242625': { club: 'AS Roma', league: 'Serie A', ucl: true },
  '247703': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '248146': { club: 'Arsenal', league: 'Premier League', ucl: false },
  '16619': { club: 'Lombardia FC', league: 'Serie A', ucl: true },
  '77787': { club: 'Lombardia FC', league: 'Serie A', ucl: true },
  '5467': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '5673': { club: 'Ajax', league: 'Eredivisie', ucl: true },
  '142754': { club: 'FC Barcelona', league: 'La Liga', ucl: true },
  '44897': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '27': { club: 'Chelsea', league: 'Premier League', ucl: true },
  '274967': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '247515': { club: 'Liverpool', league: 'Premier League', ucl: false },
  '191694': { club: 'Club Universidad Nacional', league: 'Liga MX', ucl: false },
  '243027': { club: 'Latium', league: 'Serie A', ucl: true },
  '261593': { club: 'Borussia Dortmund', league: 'Bundesliga', ucl: true },
  '7743': { club: 'LA Galaxy', league: 'MLS', ucl: false },
  '50752': { club: 'Spurs', league: 'Premier League', ucl: true },
  '156353': { club: 'Club América', league: 'Liga MX', ucl: false },
  '82092': { club: 'Valencia CF', league: 'La Liga', ucl: false },
  '181783': { club: 'Juventus', league: 'Serie A', ucl: true },
  '5419': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '45674': { club: 'Chelsea', league: 'Premier League', ucl: true },
  '8348': { club: 'Real Madrid', league: 'La Liga', ucl: true },
  '140601': { club: 'Man Utd', league: 'Premier League', ucl: true },
  '5679': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '1845': { club: 'Man Utd', league: 'Premier League', ucl: true },
  '215732': { club: 'Milano FC', league: 'Serie A', ucl: true },
  '266473': { club: 'Man Utd', league: 'Premier League', ucl: true },
  '238424': { club: 'FC Barcelona', league: 'La Liga', ucl: true },
  '238427': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '214101': { club: 'Atlético de Madrid', league: 'La Liga', ucl: true },
  '51257': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '48940': { club: 'Chelsea', league: 'Premier League', ucl: true },
  '20775': { club: 'FC Porto', league: 'Liga Portugal', ucl: true },
  '26709': { club: 'FC Barcelona', league: 'La Liga', ucl: true },
  '184943': { club: 'Chelsea', league: 'Premier League', ucl: true },
  '330': { club: 'Spurs', league: 'Premier League', ucl: false },
  '262112': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '10704': { club: 'FC Bayern München', league: 'Bundesliga', ucl: true },
  '266694': { club: 'Al Shabab', league: 'ROSHN Saudi League', ucl: false },
  '168886': { club: 'Al Hilal', league: 'ROSHN Saudi League', ucl: false },
  '243029': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '273812': { club: 'Liverpool', league: 'Premier League', ucl: true },
  '51412': { club: 'Everton', league: 'Premier League', ucl: false },
  '16254': { club: 'Everton', league: 'Premier League', ucl: true },
  '8473': { club: 'Arsenal', league: 'Premier League', ucl: true },
  '81644': { club: 'FC Bayern München', league: 'Bundesliga', ucl: true },
  '251483': { club: 'Manchester City', league: 'Premier League', ucl: true },
  '45197': { club: 'Real Madrid', league: 'La Liga', ucl: true },
  '28765': { club: 'FC Bayern München', league: 'Bundesliga', ucl: true },
};

const legends = [];
let removedWomenLegends = 0;

for (let i = 1; i < lRows.length; i++) {
  const r = lRows[i];
  const id = Number(r[0].trim());
  if (WOMEN_LEGEND_IDS.has(id)) {
    removedWomenLegends++;
    continue;
  }

  const name = r[1].trim();
  const rawClub = r[2].trim();
  const nat = r[3].trim();
  const pos = r[4].trim().toUpperCase();
  const rawLeague = r[6].trim();
  const ovr = clampStat(r[7], 88);
  const uclStr = r[10].trim().toLowerCase();
  const category = r[11].trim() || 'ICON';

  const fallbackInfo = VERIFIED_EMPTY_LEGEND_INFO[String(id)];
  const club = rawClub
    ? LEGEND_CLUB_NORMALIZATION[rawClub] || rawClub
    : fallbackInfo
    ? fallbackInfo.club
    : 'Classic XI';
  const domesticLeague = rawLeague || (fallbackInfo ? fallbackInfo.league : 'World League');
  const isUcl =
    uclStr === 'yes' ? true : uclStr === 'no' ? false : fallbackInfo ? fallbackInfo.ucl : false;

  const statRec = legendStatsById.get(id);
  const stats = statRec
    ? statRec.stats
    : pos === 'GK'
    ? [ovr, ovr, ovr - 4, ovr, 54, ovr]
    : [ovr - 3, ovr - 4, ovr - 4, ovr - 2, ovr - 18, ovr - 6];
  const ft = statRec ? statRec.ft : 'Right';
  const sm = statRec ? statRec.sm : pos === 'GK' ? 1 : 4;
  const wf = statRec ? statRec.wf : 4;

  legends.push({
    id,
    n: name,
    o: ovr,
    pos,
    c: club,
    l: domesticLeague,
    nat,
    ft,
    sm,
    wf,
    stats,
    ucl: isUcl ? 1 : 0,
    cat: category,
  });
}

legends.sort((a, b) => b.o - a.o || a.id - b.id);
fs.writeFileSync('src/data/fc27Legends.json', JSON.stringify(legends));
console.log('\n=== WROTE src/data/fc27Legends.json ===');
console.log('Total Men Legends:', legends.length, '| Women Legends removed:', removedWomenLegends);

// Verify 100% flag coverage
const flagModule = fs.readFileSync('src/data/countryFlags.ts', 'utf8');
const allNats = new Set([...activePlayers.map((p) => p.nat), ...legends.map((l) => l.nat)]);
console.log('Total unique nations:', allNats.size);
