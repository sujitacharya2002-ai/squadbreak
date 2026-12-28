/**
 * Countries of the current NBA players. The NBA 2K API sends no country, so a player who is not
 * listed here has none and the card shows no flag.
 *
 * Sources: the NBA's lists of international players on opening-night rosters (2026-27, then 2025-26)
 * and the nationalities on RealGM's 2026-27 team rosters.
 */
const PLAYERS_BY_COUNTRY: Record<string, readonly string[]> = {
  Australia: [
    'Alex Toohey', 'Ben Simmons', 'Dante Exum', 'Dyson Daniels', 'Jock Landale', 'Joe Ingles', 'Johnny Furphy',
    'Josh Giddey', 'Josh Green', 'Lachlan Olbrich', 'Luke Travers', 'Rocco Zikarsky', 'Tyrese Proctor',
  ],
  Austria: [
    'Jakob Poeltl',
  ],
  Bahamas: [
    'Buddy Hield', 'Deandre Ayton', 'VJ Edgecombe',
  ],
  Belgium: [
    'Ajay Mitchell', 'Toumani Camara',
  ],
  'Bosnia and Herzegovina': [
    'Jusuf Nurkic',
  ],
  Brazil: [
    'Gui Santos',
  ],
  Cameroon: [
    'Christian Koloko', 'Joel Embiid', 'Pascal Siakam', 'Yves Missi',
  ],
  Canada: [
    'AJ Lawson', 'Andrew Nembhard', 'Andrew Wiggins', 'Bennedict Mathurin', 'Brandon Clarke', 'Caleb Houstan',
    'Dillon Brooks', 'Dwight Powell', 'Emanuel Miller', 'Jackson Rowe', 'Jahmyl Telfort', 'Jamal Murray',
    'Kelly Olynyk', 'Leonard Miller', 'Luguentz Dort', 'Nickeil Alexander-Walker', 'Olivier-Maxence Prosper',
    'RJ Barrett', 'Ryan Nembhard', 'Shaedon Sharpe', 'Shai Gilgeous-Alexander', 'Trey Lyles', 'Will Riley',
    'Zach Edey',
  ],
  China: [
    'Yang Hansen',
  ],
  Croatia: [
    'Dario Saric', 'Ivica Zubac', 'Karlo Matkovic', 'Mario Hezonja',
  ],
  'Czech Republic': [
    'Vit Krejci',
  ],
  'DR Congo': [
    'Bismack Biyombo', 'Jonathan Kuminga', 'Oscar Tshiebwe',
  ],
  'Dominican Republic': [
    'Al Horford', 'David Jones Garcia',
  ],
  Estonia: [
    'Henri Veesaar',
  ],
  Finland: [
    'Lauri Markkanen',
  ],
  France: [
    'Alex Sarr', 'Alexandre Sarr', 'Bilal Coulibaly', 'Guerschon Yabusele', 'Joan Beringer', 'Maxime Raynaud',
    'Mohamed Diawara', 'Moussa Diabate', 'Nicolas Batum', 'Noa Essengue', 'Noah Penda', 'Nolan Traore',
    'Ousmane Dieng', 'Pacome Dadiet', 'Rayan Rupert', 'Rudy Gobert', 'Sidy Cissoko', 'Tidjane Salaun',
    'Victor Wembanyama', 'Zaccharie Risacher',
  ],
  Georgia: [
    'Goga Bitadze', 'Sandro Mamukelashvili',
  ],
  Germany: [
    'Ariel Hukporti', 'Dennis Schroder', 'Franz Wagner', 'Hannes Steinbach', 'Isaiah Hartenstein',
    'Maxi Kleber', 'Moritz Wagner', 'Tristan da Silva',
  ],
  Greece: [
    'Alex Antetokounmpo', 'Giannis Antetokounmpo', 'Thanasis Antetokounmpo',
  ],
  Guinea: [
    'Moussa Cisse',
  ],
  Israel: [
    'Ben Saraf', 'Deni Avdija',
  ],
  Italy: [
    'Simone Fontecchio',
  ],
  Jamaica: [
    'Nick Richards',
  ],
  Japan: [
    'Rui Hachimura',
  ],
  Latvia: [
    'Kristaps Porzingis',
  ],
  Lithuania: [
    'Domantas Sabonis', 'Jonas Valanciunas', 'Kasparas Jakucionis',
  ],
  Mali: [
    "N'Faly Dante",
  ],
  Mexico: [
    'Karim Lopez',
  ],
  Montenegro: [
    'Nikola Vucevic',
  ],
  Netherlands: [
    'Malevy Leons', 'Quinten Post', 'Tristan Enaruna',
  ],
  'New Zealand': [
    'Steven Adams',
  ],
  Nicaragua: [
    'Norchad Omier',
  ],
  Nigeria: [
    'Adem Bona', 'Charles Bassey', 'Felix Okpara', 'Josh Okogie', 'Precious Achiuwa', 'Ugonna Onyenso',
  ],
  Portugal: [
    'Neemias Queta',
  ],
  Russia: [
    'Egor Demin', 'Vladislav Goldin',
  ],
  Senegal: [
    'Eli Ndiaye', 'Khalifa Diop', 'Mouhamed Gueye', 'Tacko Fall',
  ],
  Serbia: [
    'Bogdan Bogdanovic', 'Bogoljub Markovic', 'Nikola Djurisic', 'Nikola Jokic', 'Nikola Jovic', 'Nikola Topic',
    'Tristan Vukcevic',
  ],
  Slovenia: [
    'Luka Doncic',
  ],
  'South Sudan': [
    'Duop Reath', 'Khaman Maluach',
  ],
  Spain: [
    'Aday Mara', 'Baba Miller', 'Hugo Gonzalez', 'Santi Aldama', 'Sergio De Larrea',
  ],
  'St. Lucia': [
    'Chris Boucher',
  ],
  Sweden: [
    'Bobi Klintman', 'Pelle Larsson',
  ],
  Switzerland: [
    'Clint Capela', 'Kyshawn George', 'Yanic Konan Niederhauser',
  ],
  Turkey: [
    'Alperen Sengun', 'Tarik Biberovic',
  ],
  Ukraine: [
    'Max Shulga', 'Svi Mykhailiuk', 'Sviatoslav Mykhailiuk',
  ],
  'United Kingdom': [
    'Amari Williams', 'Jeremy Sochan', 'OG Anunoby', 'Tobi Lawal', 'Tosan Evbuomwan',
  ],
  USA: [
    'A.J. Dybantsa', 'A.J. Green', 'A.J. Johnson', 'Aaron Gordon', 'Aaron Nesmith', 'Aaron Wiggins',
    'Ace Bailey', 'Adou Thiero', 'Alex Caruso', 'Alex Karaban', 'Alex Morales', 'Alijah Martin', 'Allen Graves',
    'Alpha Diallo', 'Amen Thompson', 'Andre Drummond', 'Anfernee Simons', 'Anthony Black', 'Anthony Davis',
    'Anthony Edwards', 'Anthony Gill', 'Arthur Kaluma', 'Asa Newell', 'Ausar Thompson', 'Austin Reaves',
    'Ayo Dosunmu', 'Bam Adebayo', 'Baylor Scheierman', 'Ben Sheppard', 'Bennett Stirtz', 'Blake Wesley',
    'Bobby Portis', 'Bones Hyland', 'Braden Smith', 'Bradley Beal', 'Branden Carlson', 'Brandin Podziemski',
    'Brandon Ingram', 'Brandon Miller', 'Brandon Williams', 'Brayden Burries', 'Brice Sensabaugh',
    'Bronny James', 'Brook Lopez', 'Brooks Barnhizer', 'Bruce Thornton', 'Bryce Hopkins', 'Bryce McGowens',
    'Bub Carrington', 'C.J. McCollum', 'Cade Cunningham', 'Caleb Love', 'Caleb Martin', 'Caleb Wilson',
    'Cam Christie', 'Cam Spencer', 'Cam Thomas', 'Cam Whitmore', 'Cameron Boozer', 'Cameron Carr',
    'Cameron Christie', 'Cameron Johnson', 'Caris LeVert', 'Carlton Carrington', 'Carson Cooper',
    'Carter Bryant', 'Cason Wallace', 'Cedric Coward', 'Chaney Johnson', 'Chaz Lanier', 'Chet Holmgren',
    'Chris Cenac Jr.', 'Chris Manon', 'Chris Youngblood', 'Christian Anderson Jr.', 'Christian Braun',
    'Coby White', 'Cody Williams', 'Colin Castleton', 'Collin Gillespie', 'Collin Murray-Boyles',
    'Collin Sexton', 'Cooper Flagg', 'Corey Kispert', 'Cormac Ryan', 'Craig Porter Jr.', 'DaRon Holmes II',
    'Daeqwon Plowden', 'Dailyn Swain', 'Dalton Knecht', 'Damian Lillard', 'Daniel Gafford', 'Daniss Jenkins',
    'Danny Wolf', 'Darius Acuff Jr.', 'Darius Garland', 'Darryn Peterson', 'Davion Mitchell', "Day'Ron Sharpe",
    "De'Aaron Fox", "De'Andre Hunter", "De'Anthony Melton", 'DeAndre Jordan', 'DeMar DeRozan', 'Dean Wade',
    'Dejounte Murray', 'Dereck Lively II', 'Derik Queen', 'Derrick Jones', 'Derrick White', 'Desmond Bane',
    'Devin Booker', 'Devin Carter', 'Devin Vassell', 'Dillon Mitchell', 'Dominick Barlow', 'Donovan Clingan',
    'Donovan Mitchell', 'Donte DiVincenzo', 'Dorian Finney-Smith', 'Drake Powell', 'Draymond Green',
    'Drew Timme', 'Dru Smith', 'Duncan Robinson', 'Dylan Cardwell', 'Dylan Harper', 'E.J. Harkless',
    'Ebuka Okorie', 'Elijah Harkless', 'Emanuel Sharp', 'Ernest Udeh Jr.', 'Evan Mobley', 'Fred VanVleet',
    'G.G. Jackson', 'Gabe Vincent', 'Gary Payton II', 'Gary Trent Jr.', 'Georges Niang', 'Gradey Dick',
    'Graham Ike', 'Grant Nelson', 'Grant Williams', 'Grayson Allen', 'Harrison Barnes', 'Harrison Ingram',
    'Herb Jones', 'Herbert Jones', 'Immanuel Quickley', 'Isaac Jones', 'Isaac Okoro', 'Isaiah Collier',
    'Isaiah Crawford', 'Isaiah Evans', 'Isaiah Jackson', 'Isaiah Joe', 'Isaiah Stewart II', 'Izaiyah Nelson',
    'Ja Morant', "Ja'Kobe Walter", "Ja'Kobi Gillespie", 'Jabari Smith Jr.', 'Jabari Walker', 'Jaden Akins',
    'Jaden Bradley', 'Jaden Hardy', 'Jaden McDaniels', "Jae'sean Tate", 'Jahmai Mashack', 'Jaime Jaquez Jr.',
    'Jake LaRavia', 'Jalen Brunson', 'Jalen Duren', 'Jalen Green', 'Jalen Johnson', 'Jalen Pickett',
    'Jalen Slawson', 'Jalen Smith', 'Jalen Suggs', 'Jalen Williams', 'Jalen Wilson', 'Jamal Cain',
    'Jamal Shead', 'Jamaree Bouyea', 'James Harden', 'James Huff', 'James Wiseman', 'Jamir Watkins',
    'Jamison Battle', 'Jarace Walker', 'Jared McCain', 'Jaren Jackson Jr.', 'Jarkel Joiner', 'Jaron Pierre Jr.',
    'Jarred Vanderbilt', 'Jarrett Allen', 'Jase Richardson', 'Javon Small', 'Javonte Green', 'Jaxson Hayes',
    'Jay Huff', 'Jayden Quaintance', 'Jaylen Brown', 'Jaylen Clark', 'Jaylen Wells', 'Jaylin Sellers',
    'Jaylin Williams', 'Jaylon Tyson', 'Jayson Kent', 'Jayson Tatum', 'Jerami Grant', 'Jeremiah Fears',
    'Jericho Sims', 'Jett Howard', 'Jevon Carter', 'Jimmy Butler III', 'John Collins', 'John Tonje',
    'John Ukomadu', 'Johni Broome', 'Jonas Aidoo', 'Jonathan Isaac', 'Jonathan Mogbo', 'Jordan Clarkson',
    'Jordan Goodwin', 'Jordan Hawkins', 'Jordan McLaughlin', 'Jordan Miller', 'Jordan Poole', 'Jordan Walsh',
    'Jose Alvarado', 'Josh Dix', 'Josh Hart', 'Josh Minott', 'Joshua Jefferson', 'Jrue Holiday',
    'Julian Champagnie', 'Julian Phillips', 'Julian Reese', 'Julian Strawther', 'Julius Randle',
    'Justin Champagnie', 'Justin Edwards', 'Kam Jones', 'Karl-Anthony Towns', 'Kawhi Leonard', 'Keaton Wagler',
    'Keegan Murray', "Kel'el Ware", 'Keldon Johnson', 'Kelly Oubre Jr.', 'Kenrich Williams',
    'Kentavious Caldwell-Pope', 'Keon Ellis', 'Keshad Johnson', 'Kevin Durant', 'Kevin Huerter',
    'Kevin Porter Jr.', 'Kevon Looney', 'Keyonte George', 'Khris Middleton', 'Kingston Flemings',
    'Klay Thompson', 'Koa Peat', 'Kobe Brown', 'Kobe Bufkin', 'Kobe Sanders', 'Kon Knueppel', 'Kris Dunn',
    'Kris Murray', 'Kylan Boswell', 'Kyle Anderson', 'Kyle Filipowski', 'Kyle Kuzma', 'Kyrie Irving',
    'L.J. Cryer', 'LaMelo Ball', 'Labaron Philon Jr.', 'Landry Shamet', 'Larry Nance Jr.', 'Lawson Lovering',
    'LeBron James', 'Leaky Black', 'Liam McNeeley', 'Luka Garza', 'Luke Kennard', 'Luke Kornet',
    'Malachi Smith', 'Malik Dia', 'Malik Monk', 'Maliq Brown', 'Marcus Sasser', 'Marcus Smart', 'Mark Williams',
    'Marvin Bagley III', 'Matas Buzelis', 'Matisse Thybulle', 'Max Christie', 'Max Strus', 'Meleek Thomas',
    'Micah Peavy', 'Micah Potter', 'Michael Ajayi', 'Michael Porter Jr.', 'Mikal Bridges', 'Mike Conley',
    'Mikel Brown Jr.', 'Miles Bridges', 'Miles McBride', 'Mitchell Robinson', 'Mo Bamba', 'Mohamed Bamba',
    'Morez Johnson Jr.', 'Moses Moody', 'Myles Turner', 'Myron Gardner', "Nae'qwan Tomlin", 'Naji Marshall',
    'Nate Ament', 'Nate Bittle', 'Naz Reid', 'Nick Martinelli', 'Nicolas Claxton', 'Nique Clifford',
    'Noah Clowney', 'Norman Powell', 'Obi Toppin', 'Onyeka Okongwu', 'Oso Ighodaro', 'P.J. Hall',
    'P.J. Washington', 'Paolo Banchero', 'Pat Connaughton', 'Pat Spencer', 'Patrick Williams', 'Paul George',
    'Paul Reed Jr.', 'Payton Pritchard', 'Pete Nance', 'Peyton Watson', 'Quadir Copeland', 'Quentin Grimes',
    'Quenton Jackson', 'Rafael Castro', 'Rasheer Fleming', 'RayJ Dennis', 'Reed Sheppard', 'Richie Saunders',
    'Riley Minix', 'Robert Williams III', 'Ron Harper Jr.', 'Ron Holland', "Royce O'Neale", 'Ryan Conwell',
    'Ryan Dunn', 'Ryan Kalkbrenner', 'Ryan Rollins', 'Saddiq Bey', 'Sam Hauser', 'Sam Merrill',
    'Scoot Henderson', 'Scottie Barnes', 'Scotty Pippen Jr.', 'Sean Pedulla', 'Sion James', 'Spencer Jones',
    'Stephen Curry', 'Stephon Castle', 'T.J. McConnell', 'Tari Eason', 'Tarris Reed Jr.', 'Taurean Prince',
    'Taylor Hendricks', 'Terance Mann', 'Terrence Shannon Jr.', 'Thomas Bryant', 'Thomas Sorber',
    'Tim Hardaway Jr.', 'Tobe Awaka', 'Tobias Harris', 'Tolu Smith', 'Trae Young', 'Trayce Jackson-Davis',
    'Tre Donaldson', 'Tre Johnson', 'Tre Jones', 'Tre Mann', 'Trendon Watford', 'Trevon Brazile',
    'Trey Murphy III', 'Ty Jerome', 'Tyler Bilodeau', 'Tyler Herro', 'Tyler Kolek', 'Tyler Nickel',
    'Tyreke Key', 'Tyrese Haliburton', 'Tyrese Maxey', 'Tyus Jones', 'Walker Kessler', 'Walter Clayton Jr.',
    'Wendell Carter Jr.', 'Will Richard', 'Wyatt Fricks', 'Yaxel Lendeborg', 'Zach Collins', 'Zach LaVine',
    'Zack Austin', 'Zeke Nnaji', 'Ziaire Williams', 'Zion Williamson', 'Zuby Ejiofor', 'Zyon Pullin',
  ],
};

/** Sources spell names differently, so accents, punctuation and suffixes such as "Jr." do not count. */
function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .replace(/\s(jr|sr|ii|iii|iv)$/, '')
    .replace(/\s/g, '');
}

const COUNTRY_BY_PLAYER = new Map(
  Object.entries(PLAYERS_BY_COUNTRY).flatMap(([country, names]) => names.map((name) => [nameKey(name), country] as const))
);

/** The player's country, or an empty string when it is not known. */
export function getNbaNationality(name: string): string {
  return COUNTRY_BY_PLAYER.get(nameKey(name)) ?? '';
}
