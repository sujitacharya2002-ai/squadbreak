import type { CricketRole } from '../data/cricketConfig.ts';

/**
 * Verified, structured Cricket Trivia source data (International & IPL).
 * Server-only module — never imported by frontend code.
 *
 * All tournament winners, captains, hosts, Player of the Tournament awards,
 * and IPL season awards (2008–2026) are verified records.
 * Optional player attributes (battingHand, bowlingCategory) are populated ONLY
 * when verified; undefined values are skipped by question generators.
 */

export type BattingHand = 'Right' | 'Left';
export type BowlingCategory = 'Pace' | 'Spin';
export type CricketEra = 'Legend' | 'Modern';

export interface IntlTriviaPlayer {
  id: string;
  name: string;
  aliases?: string[];
  country: string;
  isAsian: boolean;
  isAssociate: boolean;
  role: CricketRole;
  battingHand?: BattingHand;
  bowlingCategory?: BowlingCategory;
  era: CricketEra;
  /** Verified ICC senior global trophies won (ODI WC, T20 WC, CT, WTC). */
  odiWcWinner?: boolean;
  t20WcWinner?: boolean;
  ctWinner?: boolean;
  wtcWinner?: boolean;
  iccWinningCaptain?: boolean;
  iccPottWinner?: boolean;
}

export interface IplTriviaPlayer {
  id: string;
  name: string;
  aliases?: string[];
  country: string;
  isIndian: boolean;
  /** Primary / iconic franchise for this player (always verified). */
  iconicTeam: string;
  /**
   * Verified list of IPL franchises the player has represented.
   * Franchise comparison questions only fire when the other player is NOT in the same team.
   */
  isOneClubIcon?: boolean;
  role: CricketRole;
  battingHand?: BattingHand;
  bowlingCategory?: BowlingCategory;
  era: CricketEra;
  orangeCapYears?: number[];
  purpleCapYears?: number[];
  mvpYears?: number[];
  emergingYears?: number[];
  iplWinningCaptain?: boolean;
  iplTitleWinner?: boolean;
}

export interface OdiWorldCupRecord {
  year: number;
  host: string;
  winner: string;
  winningCaptain: string;
  runnerUp: string;
  runnerUpCaptain: string;
  playerOfTournament?: string;
  playerOfTournamentTeam?: string;
}

export interface T20WorldCupRecord {
  year: number;
  host: string;
  winner: string;
  winningCaptain: string;
  runnerUp: string;
  playerOfTournament: string;
  playerOfTournamentTeam: string;
}

export interface ChampionsTrophyRecord {
  year: number;
  host: string;
  winners: string[];
  winningCaptains: string[];
  runnerUp?: string;
}

export interface WtcFinalRecord {
  cycle: string;
  year: number;
  venue: string;
  winner: string;
  winningCaptain: string;
  runnerUp: string;
  runnerUpCaptain: string;
}

export interface IplSeasonRecord {
  year: number;
  winner: string;
  winningCaptain: string;
  runnerUp: string;
  runnerUpCaptain?: string;
  orangeCapPlayer: string;
  orangeCapTeam: string;
  orangeCapRuns: number;
  purpleCapPlayer: string;
  purpleCapTeam: string;
  purpleCapWickets: number;
  mvpPlayer: string;
  emergingPlayer?: string;
  emergingTeam?: string;
}

export interface IplFranchiseMeta {
  name: string;
  shortCode: string;
  city: string;
  homeGround: string;
  debutYear: number;
  titles: number[];
  aliases: string[];
}

export const INTL_COUNTRY_ALIASES: Record<string, string[]> = {
  India: ['ind', 'team india', 'men in blue'],
  Australia: ['aus', 'aussies'],
  England: ['eng', 'england and wales'],
  Pakistan: ['pak'],
  'South Africa': ['sa', 'rsa', 'proteas'],
  'New Zealand': ['nz', 'black caps', 'blackcaps'],
  'Sri Lanka': ['sl'],
  'West Indies': ['wi', 'windies'],
  Bangladesh: ['ban', 'tigers'],
  Afghanistan: ['afg'],
  Zimbabwe: ['zim'],
  Ireland: ['ire'],
  Netherlands: ['ned', 'holland'],
  Scotland: ['sco'],
  Namibia: ['nam'],
  Nepal: ['nep'],
  Oman: ['oma'],
  'United States of America': ['usa', 'us', 'united states', 'america'],
  'United Arab Emirates': ['uae', 'emirates'],
  Canada: ['can'],
  Uganda: ['uga'],
  'Papua New Guinea': ['png'],
  'Hong Kong, China': ['hong kong', 'hk'],
  Kenya: ['ken'],
  Bermuda: ['ber'],
  Malaysia: ['mas'],
  Singapore: ['sgp', 'sin'],
  Jersey: ['jer'],
  Italy: ['ita'],
  Kuwait: ['kuw'],
};

export const IPL_FRANCHISES: readonly IplFranchiseMeta[] = [
  {
    name: 'Chennai Super Kings',
    shortCode: 'CSK',
    city: 'Chennai',
    homeGround: 'M. A. Chidambaram Stadium',
    debutYear: 2008,
    titles: [2010, 2011, 2018, 2021, 2023],
    aliases: ['csk', 'chennai', 'super kings'],
  },
  {
    name: 'Mumbai Indians',
    shortCode: 'MI',
    city: 'Mumbai',
    homeGround: 'Wankhede Stadium',
    debutYear: 2008,
    titles: [2013, 2015, 2017, 2019, 2020],
    aliases: ['mi', 'mumbai'],
  },
  {
    name: 'Kolkata Knight Riders',
    shortCode: 'KKR',
    city: 'Kolkata',
    homeGround: 'Eden Gardens',
    debutYear: 2008,
    titles: [2012, 2014, 2024],
    aliases: ['kkr', 'kolkata', 'knight riders'],
  },
  {
    name: 'Royal Challengers Bengaluru',
    shortCode: 'RCB',
    city: 'Bengaluru',
    homeGround: 'M. Chinnaswamy Stadium',
    debutYear: 2008,
    titles: [2025, 2026],
    aliases: ['rcb', 'royal challengers bangalore', 'bangalore', 'bengaluru', 'royal challengers'],
  },
  {
    name: 'Rajasthan Royals',
    shortCode: 'RR',
    city: 'Jaipur',
    homeGround: 'Sawai Mansingh Stadium',
    debutYear: 2008,
    titles: [2008],
    aliases: ['rr', 'rajasthan', 'royals'],
  },
  {
    name: 'Sunrisers Hyderabad',
    shortCode: 'SRH',
    city: 'Hyderabad',
    homeGround: 'Rajiv Gandhi International Cricket Stadium',
    debutYear: 2013,
    titles: [2016],
    aliases: ['srh', 'sunrisers', 'hyderabad'],
  },
  {
    name: 'Gujarat Titans',
    shortCode: 'GT',
    city: 'Ahmedabad',
    homeGround: 'Narendra Modi Stadium',
    debutYear: 2022,
    titles: [2022],
    aliases: ['gt', 'gujarat', 'titans'],
  },
  {
    name: 'Delhi Capitals',
    shortCode: 'DC',
    city: 'New Delhi',
    homeGround: 'Arun Jaitley Stadium',
    debutYear: 2008,
    titles: [],
    aliases: ['dc', 'delhi', 'delhi daredevils', 'dd', 'capitals'],
  },
  {
    name: 'Punjab Kings',
    shortCode: 'PBKS',
    city: 'Mohali',
    homeGround: 'Maharaja Yadavindra Singh International Cricket Stadium',
    debutYear: 2008,
    titles: [],
    aliases: ['pbks', 'kxip', 'kings xi punjab', 'punjab'],
  },
  {
    name: 'Lucknow Super Giants',
    shortCode: 'LSG',
    city: 'Lucknow',
    homeGround: 'Ekana Cricket Stadium',
    debutYear: 2022,
    titles: [],
    aliases: ['lsg', 'lucknow', 'super giants'],
  },
  {
    name: 'Deccan Chargers',
    shortCode: 'DEC',
    city: 'Hyderabad',
    homeGround: 'Rajiv Gandhi International Cricket Stadium',
    debutYear: 2008,
    titles: [2009],
    aliases: ['deccan', 'chargers', 'dch'],
  },
] as const;

export const IPL_TEAM_ALIASES: Record<string, string[]> = {
  'Chennai Super Kings': ['csk', 'chennai', 'super kings'],
  'Mumbai Indians': ['mi', 'mumbai'],
  'Kolkata Knight Riders': ['kkr', 'kolkata', 'knight riders'],
  'Royal Challengers Bengaluru': [
    'rcb',
    'royal challengers bangalore',
    'bangalore',
    'bengaluru',
    'royal challengers',
  ],
  'Rajasthan Royals': ['rr', 'rajasthan', 'royals'],
  'Sunrisers Hyderabad': ['srh', 'sunrisers', 'hyderabad'],
  'Gujarat Titans': ['gt', 'gujarat', 'titans'],
  'Delhi Capitals': ['dc', 'delhi', 'delhi daredevils', 'dd', 'capitals'],
  'Punjab Kings': ['pbks', 'kxip', 'kings xi punjab', 'punjab'],
  'Lucknow Super Giants': ['lsg', 'lucknow', 'super giants'],
  'Deccan Chargers': ['deccan', 'chargers', 'dch'],
  'Rising Pune Supergiant': ['rps', 'rpsg', 'rising pune supergiants', 'pune'],
};

/**
 * Verified ICC Men's ODI World Cup Finals (1975–2023).
 */
export const ODI_WORLD_CUPS: readonly OdiWorldCupRecord[] = [
  { year: 1975, host: 'England', winner: 'West Indies', winningCaptain: 'Clive Lloyd', runnerUp: 'Australia', runnerUpCaptain: 'Ian Chappell' },
  { year: 1979, host: 'England', winner: 'West Indies', winningCaptain: 'Clive Lloyd', runnerUp: 'England', runnerUpCaptain: 'Mike Brearley' },
  { year: 1983, host: 'England and Wales', winner: 'India', winningCaptain: 'Kapil Dev', runnerUp: 'West Indies', runnerUpCaptain: 'Clive Lloyd' },
  { year: 1987, host: 'India and Pakistan', winner: 'Australia', winningCaptain: 'Allan Border', runnerUp: 'England', runnerUpCaptain: 'Mike Gatting' },
  { year: 1992, host: 'Australia and New Zealand', winner: 'Pakistan', winningCaptain: 'Imran Khan', runnerUp: 'England', runnerUpCaptain: 'Graham Gooch', playerOfTournament: 'Martin Crowe', playerOfTournamentTeam: 'New Zealand' },
  { year: 1996, host: 'India, Pakistan, and Sri Lanka', winner: 'Sri Lanka', winningCaptain: 'Arjuna Ranatunga', runnerUp: 'Australia', runnerUpCaptain: 'Mark Taylor', playerOfTournament: 'Sanath Jayasuriya', playerOfTournamentTeam: 'Sri Lanka' },
  { year: 1999, host: 'England', winner: 'Australia', winningCaptain: 'Steve Waugh', runnerUp: 'Pakistan', runnerUpCaptain: 'Wasim Akram', playerOfTournament: 'Lance Klusener', playerOfTournamentTeam: 'South Africa' },
  { year: 2003, host: 'South Africa, Zimbabwe, and Kenya', winner: 'Australia', winningCaptain: 'Ricky Ponting', runnerUp: 'India', runnerUpCaptain: 'Sourav Ganguly', playerOfTournament: 'Sachin Tendulkar', playerOfTournamentTeam: 'India' },
  { year: 2007, host: 'West Indies', winner: 'Australia', winningCaptain: 'Ricky Ponting', runnerUp: 'Sri Lanka', runnerUpCaptain: 'Mahela Jayawardene', playerOfTournament: 'Glenn McGrath', playerOfTournamentTeam: 'Australia' },
  { year: 2011, host: 'India, Sri Lanka, and Bangladesh', winner: 'India', winningCaptain: 'MS Dhoni', runnerUp: 'Sri Lanka', runnerUpCaptain: 'Kumar Sangakkara', playerOfTournament: 'Yuvraj Singh', playerOfTournamentTeam: 'India' },
  { year: 2015, host: 'Australia and New Zealand', winner: 'Australia', winningCaptain: 'Michael Clarke', runnerUp: 'New Zealand', runnerUpCaptain: 'Brendon McCullum', playerOfTournament: 'Mitchell Starc', playerOfTournamentTeam: 'Australia' },
  { year: 2019, host: 'England and Wales', winner: 'England', winningCaptain: 'Eoin Morgan', runnerUp: 'New Zealand', runnerUpCaptain: 'Kane Williamson', playerOfTournament: 'Kane Williamson', playerOfTournamentTeam: 'New Zealand' },
  { year: 2023, host: 'India', winner: 'Australia', winningCaptain: 'Pat Cummins', runnerUp: 'India', runnerUpCaptain: 'Rohit Sharma', playerOfTournament: 'Virat Kohli', playerOfTournamentTeam: 'India' },
] as const;

/**
 * Verified ICC Men's T20 World Cup Finals (2007–2026).
 */
export const T20_WORLD_CUPS: readonly T20WorldCupRecord[] = [
  { year: 2007, host: 'South Africa', winner: 'India', winningCaptain: 'MS Dhoni', runnerUp: 'Pakistan', playerOfTournament: 'Shahid Afridi', playerOfTournamentTeam: 'Pakistan' },
  { year: 2009, host: 'England', winner: 'Pakistan', winningCaptain: 'Younis Khan', runnerUp: 'Sri Lanka', playerOfTournament: 'Tillakaratne Dilshan', playerOfTournamentTeam: 'Sri Lanka' },
  { year: 2010, host: 'West Indies', winner: 'England', winningCaptain: 'Paul Collingwood', runnerUp: 'Australia', playerOfTournament: 'Kevin Pietersen', playerOfTournamentTeam: 'England' },
  { year: 2012, host: 'Sri Lanka', winner: 'West Indies', winningCaptain: 'Daren Sammy', runnerUp: 'Sri Lanka', playerOfTournament: 'Shane Watson', playerOfTournamentTeam: 'Australia' },
  { year: 2014, host: 'Bangladesh', winner: 'Sri Lanka', winningCaptain: 'Lasith Malinga', runnerUp: 'India', playerOfTournament: 'Virat Kohli', playerOfTournamentTeam: 'India' },
  { year: 2016, host: 'India', winner: 'West Indies', winningCaptain: 'Daren Sammy', runnerUp: 'England', playerOfTournament: 'Virat Kohli', playerOfTournamentTeam: 'India' },
  { year: 2021, host: 'Oman and UAE', winner: 'Australia', winningCaptain: 'Aaron Finch', runnerUp: 'New Zealand', playerOfTournament: 'David Warner', playerOfTournamentTeam: 'Australia' },
  { year: 2022, host: 'Australia', winner: 'England', winningCaptain: 'Jos Buttler', runnerUp: 'Pakistan', playerOfTournament: 'Sam Curran', playerOfTournamentTeam: 'England' },
  { year: 2024, host: 'West Indies and USA', winner: 'India', winningCaptain: 'Rohit Sharma', runnerUp: 'South Africa', playerOfTournament: 'Jasprit Bumrah', playerOfTournamentTeam: 'India' },
  { year: 2026, host: 'India and Sri Lanka', winner: 'India', winningCaptain: 'Suryakumar Yadav', runnerUp: 'New Zealand', playerOfTournament: 'Sanju Samson', playerOfTournamentTeam: 'India' },
] as const;

/**
 * Verified ICC Champions Trophy Finals (1998–2025).
 */
export const CHAMPIONS_TROPHIES: readonly ChampionsTrophyRecord[] = [
  { year: 1998, host: 'Bangladesh', winners: ['South Africa'], winningCaptains: ['Hansie Cronje'], runnerUp: 'West Indies' },
  { year: 2000, host: 'Kenya', winners: ['New Zealand'], winningCaptains: ['Stephen Fleming'], runnerUp: 'India' },
  { year: 2002, host: 'Sri Lanka', winners: ['India', 'Sri Lanka'], winningCaptains: ['Sourav Ganguly', 'Sanath Jayasuriya'] },
  { year: 2004, host: 'England', winners: ['West Indies'], winningCaptains: ['Brian Lara'], runnerUp: 'England' },
  { year: 2006, host: 'India', winners: ['Australia'], winningCaptains: ['Ricky Ponting'], runnerUp: 'West Indies' },
  { year: 2009, host: 'South Africa', winners: ['Australia'], winningCaptains: ['Ricky Ponting'], runnerUp: 'New Zealand' },
  { year: 2013, host: 'England and Wales', winners: ['India'], winningCaptains: ['MS Dhoni'], runnerUp: 'England' },
  { year: 2017, host: 'England and Wales', winners: ['Pakistan'], winningCaptains: ['Sarfaraz Ahmed'], runnerUp: 'India' },
  { year: 2025, host: 'Pakistan and UAE', winners: ['India'], winningCaptains: ['Rohit Sharma'], runnerUp: 'New Zealand' },
] as const;

/**
 * Verified ICC World Test Championship Finals (2021–2025).
 */
export const WTC_FINALS: readonly WtcFinalRecord[] = [
  { cycle: '2019–21', year: 2021, venue: 'The Rose Bowl, Southampton', winner: 'New Zealand', winningCaptain: 'Kane Williamson', runnerUp: 'India', runnerUpCaptain: 'Virat Kohli' },
  { cycle: '2021–23', year: 2023, venue: 'The Oval, London', winner: 'Australia', winningCaptain: 'Pat Cummins', runnerUp: 'India', runnerUpCaptain: 'Rohit Sharma' },
  { cycle: '2023–25', year: 2025, venue: "Lord's, London", winner: 'South Africa', winningCaptain: 'Temba Bavuma', runnerUp: 'Australia', runnerUpCaptain: 'Pat Cummins' },
] as const;

/**
 * Verified IPL Season Records (2008–2026).
 */
export const IPL_SEASONS: readonly IplSeasonRecord[] = [
  { year: 2008, winner: 'Rajasthan Royals', winningCaptain: 'Shane Warne', runnerUp: 'Chennai Super Kings', runnerUpCaptain: 'MS Dhoni', orangeCapPlayer: 'Shaun Marsh', orangeCapTeam: 'Punjab Kings', orangeCapRuns: 616, purpleCapPlayer: 'Sohail Tanvir', purpleCapTeam: 'Rajasthan Royals', purpleCapWickets: 22, mvpPlayer: 'Shane Watson' },
  { year: 2009, winner: 'Deccan Chargers', winningCaptain: 'Adam Gilchrist', runnerUp: 'Royal Challengers Bengaluru', runnerUpCaptain: 'Anil Kumble', orangeCapPlayer: 'Matthew Hayden', orangeCapTeam: 'Chennai Super Kings', orangeCapRuns: 572, purpleCapPlayer: 'RP Singh', purpleCapTeam: 'Deccan Chargers', purpleCapWickets: 23, mvpPlayer: 'Adam Gilchrist' },
  { year: 2010, winner: 'Chennai Super Kings', winningCaptain: 'MS Dhoni', runnerUp: 'Mumbai Indians', runnerUpCaptain: 'Sachin Tendulkar', orangeCapPlayer: 'Sachin Tendulkar', orangeCapTeam: 'Mumbai Indians', orangeCapRuns: 618, purpleCapPlayer: 'Pragyan Ojha', purpleCapTeam: 'Deccan Chargers', purpleCapWickets: 21, mvpPlayer: 'Sachin Tendulkar' },
  { year: 2011, winner: 'Chennai Super Kings', winningCaptain: 'MS Dhoni', runnerUp: 'Royal Challengers Bengaluru', runnerUpCaptain: 'Daniel Vettori', orangeCapPlayer: 'Chris Gayle', orangeCapTeam: 'Royal Challengers Bengaluru', orangeCapRuns: 608, purpleCapPlayer: 'Lasith Malinga', purpleCapTeam: 'Mumbai Indians', purpleCapWickets: 28, mvpPlayer: 'Chris Gayle' },
  { year: 2012, winner: 'Kolkata Knight Riders', winningCaptain: 'Gautam Gambhir', runnerUp: 'Chennai Super Kings', runnerUpCaptain: 'MS Dhoni', orangeCapPlayer: 'Chris Gayle', orangeCapTeam: 'Royal Challengers Bengaluru', orangeCapRuns: 733, purpleCapPlayer: 'Morne Morkel', purpleCapTeam: 'Delhi Capitals', purpleCapWickets: 25, mvpPlayer: 'Sunil Narine' },
  { year: 2013, winner: 'Mumbai Indians', winningCaptain: 'Rohit Sharma', runnerUp: 'Chennai Super Kings', runnerUpCaptain: 'MS Dhoni', orangeCapPlayer: 'Michael Hussey', orangeCapTeam: 'Chennai Super Kings', orangeCapRuns: 733, purpleCapPlayer: 'Dwayne Bravo', purpleCapTeam: 'Chennai Super Kings', purpleCapWickets: 32, mvpPlayer: 'Shane Watson' },
  { year: 2014, winner: 'Kolkata Knight Riders', winningCaptain: 'Gautam Gambhir', runnerUp: 'Punjab Kings', runnerUpCaptain: 'George Bailey', orangeCapPlayer: 'Robin Uthappa', orangeCapTeam: 'Kolkata Knight Riders', orangeCapRuns: 660, purpleCapPlayer: 'Mohit Sharma', purpleCapTeam: 'Chennai Super Kings', purpleCapWickets: 23, mvpPlayer: 'Glenn Maxwell' },
  { year: 2015, winner: 'Mumbai Indians', winningCaptain: 'Rohit Sharma', runnerUp: 'Chennai Super Kings', runnerUpCaptain: 'MS Dhoni', orangeCapPlayer: 'David Warner', orangeCapTeam: 'Sunrisers Hyderabad', orangeCapRuns: 562, purpleCapPlayer: 'Dwayne Bravo', purpleCapTeam: 'Chennai Super Kings', purpleCapWickets: 26, mvpPlayer: 'Andre Russell' },
  { year: 2016, winner: 'Sunrisers Hyderabad', winningCaptain: 'David Warner', runnerUp: 'Royal Challengers Bengaluru', runnerUpCaptain: 'Virat Kohli', orangeCapPlayer: 'Virat Kohli', orangeCapTeam: 'Royal Challengers Bengaluru', orangeCapRuns: 973, purpleCapPlayer: 'Bhuvneshwar Kumar', purpleCapTeam: 'Sunrisers Hyderabad', purpleCapWickets: 23, mvpPlayer: 'Virat Kohli' },
  { year: 2017, winner: 'Mumbai Indians', winningCaptain: 'Rohit Sharma', runnerUp: 'Rising Pune Supergiant', runnerUpCaptain: 'Steve Smith', orangeCapPlayer: 'David Warner', orangeCapTeam: 'Sunrisers Hyderabad', orangeCapRuns: 641, purpleCapPlayer: 'Bhuvneshwar Kumar', purpleCapTeam: 'Sunrisers Hyderabad', purpleCapWickets: 26, mvpPlayer: 'Ben Stokes' },
  { year: 2018, winner: 'Chennai Super Kings', winningCaptain: 'MS Dhoni', runnerUp: 'Sunrisers Hyderabad', runnerUpCaptain: 'Kane Williamson', orangeCapPlayer: 'Kane Williamson', orangeCapTeam: 'Sunrisers Hyderabad', orangeCapRuns: 735, purpleCapPlayer: 'Andrew Tye', purpleCapTeam: 'Punjab Kings', purpleCapWickets: 24, mvpPlayer: 'Sunil Narine' },
  { year: 2019, winner: 'Mumbai Indians', winningCaptain: 'Rohit Sharma', runnerUp: 'Chennai Super Kings', runnerUpCaptain: 'MS Dhoni', orangeCapPlayer: 'David Warner', orangeCapTeam: 'Sunrisers Hyderabad', orangeCapRuns: 692, purpleCapPlayer: 'Imran Tahir', purpleCapTeam: 'Chennai Super Kings', purpleCapWickets: 26, mvpPlayer: 'Andre Russell' },
  { year: 2020, winner: 'Mumbai Indians', winningCaptain: 'Rohit Sharma', runnerUp: 'Delhi Capitals', runnerUpCaptain: 'Shreyas Iyer', orangeCapPlayer: 'KL Rahul', orangeCapTeam: 'Punjab Kings', orangeCapRuns: 670, purpleCapPlayer: 'Kagiso Rabada', purpleCapTeam: 'Delhi Capitals', purpleCapWickets: 30, mvpPlayer: 'Jofra Archer' },
  { year: 2021, winner: 'Chennai Super Kings', winningCaptain: 'MS Dhoni', runnerUp: 'Kolkata Knight Riders', runnerUpCaptain: 'Eoin Morgan', orangeCapPlayer: 'Ruturaj Gaikwad', orangeCapTeam: 'Chennai Super Kings', orangeCapRuns: 635, purpleCapPlayer: 'Harshal Patel', purpleCapTeam: 'Royal Challengers Bengaluru', purpleCapWickets: 32, mvpPlayer: 'Harshal Patel' },
  { year: 2022, winner: 'Gujarat Titans', winningCaptain: 'Hardik Pandya', runnerUp: 'Rajasthan Royals', runnerUpCaptain: 'Sanju Samson', orangeCapPlayer: 'Jos Buttler', orangeCapTeam: 'Rajasthan Royals', orangeCapRuns: 863, purpleCapPlayer: 'Yuzvendra Chahal', purpleCapTeam: 'Rajasthan Royals', purpleCapWickets: 27, mvpPlayer: 'Jos Buttler', emergingPlayer: 'Umran Malik', emergingTeam: 'Sunrisers Hyderabad' },
  { year: 2023, winner: 'Chennai Super Kings', winningCaptain: 'MS Dhoni', runnerUp: 'Gujarat Titans', runnerUpCaptain: 'Hardik Pandya', orangeCapPlayer: 'Shubman Gill', orangeCapTeam: 'Gujarat Titans', orangeCapRuns: 890, purpleCapPlayer: 'Mohammed Shami', purpleCapTeam: 'Gujarat Titans', purpleCapWickets: 28, mvpPlayer: 'Shubman Gill', emergingPlayer: 'Yashasvi Jaiswal', emergingTeam: 'Rajasthan Royals' },
  { year: 2024, winner: 'Kolkata Knight Riders', winningCaptain: 'Shreyas Iyer', runnerUp: 'Sunrisers Hyderabad', runnerUpCaptain: 'Pat Cummins', orangeCapPlayer: 'Virat Kohli', orangeCapTeam: 'Royal Challengers Bengaluru', orangeCapRuns: 741, purpleCapPlayer: 'Harshal Patel', purpleCapTeam: 'Punjab Kings', purpleCapWickets: 24, mvpPlayer: 'Sunil Narine', emergingPlayer: 'Nitish Kumar Reddy', emergingTeam: 'Sunrisers Hyderabad' },
  { year: 2025, winner: 'Royal Challengers Bengaluru', winningCaptain: 'Rajat Patidar', runnerUp: 'Punjab Kings', runnerUpCaptain: 'Shreyas Iyer', orangeCapPlayer: 'Sai Sudharsan', orangeCapTeam: 'Gujarat Titans', orangeCapRuns: 759, purpleCapPlayer: 'Prasidh Krishna', purpleCapTeam: 'Gujarat Titans', purpleCapWickets: 25, mvpPlayer: 'Suryakumar Yadav', emergingPlayer: 'Sai Sudharsan', emergingTeam: 'Gujarat Titans' },
  { year: 2026, winner: 'Royal Challengers Bengaluru', winningCaptain: 'Rajat Patidar', runnerUp: 'Gujarat Titans', runnerUpCaptain: 'Shubman Gill', orangeCapPlayer: 'Vaibhav Sooryavanshi', orangeCapTeam: 'Rajasthan Royals', orangeCapRuns: 776, purpleCapPlayer: 'Kagiso Rabada', purpleCapTeam: 'Gujarat Titans', purpleCapWickets: 29, mvpPlayer: 'Vaibhav Sooryavanshi', emergingPlayer: 'Vaibhav Sooryavanshi', emergingTeam: 'Rajasthan Royals' },
] as const;

/**
 * Verified International Cricket player pool spanning all 12 ICC Full Members
 * and 18 Associate nations (30 distinct countries total).
 */
export const INTL_TRIVIA_PLAYERS: readonly IntlTriviaPlayer[] = [
  // India (Full Member, Asian)
  { id: 'in-1', name: 'Sachin Tendulkar', aliases: ['tendulkar', 'sachin', 'little master'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true, ctWinner: true, iccPottWinner: true },
  { id: 'in-2', name: 'Virat Kohli', aliases: ['kohli', 'king kohli'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', odiWcWinner: true, t20WcWinner: true, ctWinner: true, iccPottWinner: true },
  { id: 'in-3', name: 'Rohit Sharma', aliases: ['rohit', 'hitman'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', t20WcWinner: true, ctWinner: true, iccWinningCaptain: true },
  { id: 'in-4', name: 'MS Dhoni', aliases: ['dhoni', 'mahi', 'mahendra singh dhoni'], country: 'India', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Legend', odiWcWinner: true, t20WcWinner: true, ctWinner: true, iccWinningCaptain: true },
  { id: 'in-5', name: 'Jasprit Bumrah', aliases: ['bumrah'], country: 'India', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', t20WcWinner: true, iccPottWinner: true },
  { id: 'in-6', name: 'Ravindra Jadeja', aliases: ['jadeja', 'jaddu'], country: 'India', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', t20WcWinner: true, ctWinner: true },
  { id: 'in-7', name: 'Ravichandran Ashwin', aliases: ['ashwin', 'r ashwin'], country: 'India', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', odiWcWinner: true, ctWinner: true },
  { id: 'in-8', name: 'Yuvraj Singh', aliases: ['yuvraj', 'yuvi'], country: 'India', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Legend', odiWcWinner: true, t20WcWinner: true, iccPottWinner: true },
  { id: 'in-9', name: 'Kapil Dev', aliases: ['kapil'], country: 'India', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', odiWcWinner: true, iccWinningCaptain: true },
  { id: 'in-10', name: 'Sunil Gavaskar', aliases: ['gavaskar', 'sunny gavaskar'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true },
  { id: 'in-11', name: 'Rahul Dravid', aliases: ['dravid', 'the wall'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'in-12', name: 'Sourav Ganguly', aliases: ['ganguly', 'dada'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', ctWinner: true, iccWinningCaptain: true },
  { id: 'in-13', name: 'Anil Kumble', aliases: ['kumble', 'jumbo'], country: 'India', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend' },
  { id: 'in-14', name: 'Zaheer Khan', aliases: ['zaheer'], country: 'India', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', odiWcWinner: true, ctWinner: true },
  { id: 'in-15', name: 'Hardik Pandya', aliases: ['hardik'], country: 'India', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', t20WcWinner: true, ctWinner: true },
  { id: 'in-16', name: 'Suryakumar Yadav', aliases: ['sky', 'suryakumar'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', t20WcWinner: true, iccWinningCaptain: true },
  { id: 'in-17', name: 'Rishabh Pant', aliases: ['pant'], country: 'India', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Left', era: 'Modern', t20WcWinner: true, ctWinner: true },
  { id: 'in-18', name: 'Mohammed Shami', aliases: ['shami'], country: 'India', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', ctWinner: true },
  { id: 'in-19', name: 'Shubman Gill', aliases: ['gill'], country: 'India', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', ctWinner: true },
  { id: 'in-20', name: 'Sanju Samson', aliases: ['samson'], country: 'India', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern', t20WcWinner: true, iccPottWinner: true },
  { id: 'in-21', name: 'Arshdeep Singh', aliases: ['arshdeep'], country: 'India', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', t20WcWinner: true, ctWinner: true },

  // Australia (Full Member, Non-Asian)
  { id: 'au-1', name: 'Don Bradman', aliases: ['bradman', 'the don', 'donald bradman'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'au-2', name: 'Ricky Ponting', aliases: ['ponting', 'punter'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true, ctWinner: true, iccWinningCaptain: true },
  { id: 'au-3', name: 'Shane Warne', aliases: ['warne', 'warnie'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', odiWcWinner: true },
  { id: 'au-4', name: 'Glenn McGrath', aliases: ['mcgrath', 'pigeon'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', odiWcWinner: true, ctWinner: true, iccPottWinner: true },
  { id: 'au-5', name: 'Adam Gilchrist', aliases: ['gilchrist', 'gilly'], country: 'Australia', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Left', era: 'Legend', odiWcWinner: true, ctWinner: true },
  { id: 'au-6', name: 'Steve Waugh', aliases: ['steve waugh'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true, iccWinningCaptain: true },
  { id: 'au-7', name: 'Matthew Hayden', aliases: ['hayden', 'haydos'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', odiWcWinner: true, ctWinner: true },
  { id: 'au-8', name: 'Pat Cummins', aliases: ['cummins'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', odiWcWinner: true, t20WcWinner: true, wtcWinner: true, iccWinningCaptain: true },
  { id: 'au-9', name: 'Mitchell Starc', aliases: ['starc'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', odiWcWinner: true, t20WcWinner: true, wtcWinner: true, iccPottWinner: true },
  { id: 'au-10', name: 'Steve Smith', aliases: ['smith', 'steven smith'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', odiWcWinner: true, t20WcWinner: true, wtcWinner: true },
  { id: 'au-11', name: 'David Warner', aliases: ['warner'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Modern', odiWcWinner: true, t20WcWinner: true, wtcWinner: true, iccPottWinner: true },
  { id: 'au-12', name: 'Travis Head', aliases: ['head'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Modern', odiWcWinner: true, wtcWinner: true },
  { id: 'au-13', name: 'Glenn Maxwell', aliases: ['maxwell', 'maxi'], country: 'Australia', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', odiWcWinner: true, t20WcWinner: true },
  { id: 'au-14', name: 'Josh Hazlewood', aliases: ['hazlewood'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', odiWcWinner: true, t20WcWinner: true, wtcWinner: true },
  { id: 'au-15', name: 'Nathan Lyon', aliases: ['lyon', 'garry'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', wtcWinner: true },
  { id: 'au-16', name: 'Brett Lee', aliases: ['brett lee', 'binga'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', odiWcWinner: true, ctWinner: true },
  { id: 'au-17', name: 'Michael Clarke', aliases: ['clarke', 'pup'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true, ctWinner: true, iccWinningCaptain: true },
  { id: 'au-18', name: 'Allan Border', aliases: ['border'], country: 'Australia', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', odiWcWinner: true, iccWinningCaptain: true },

  // England (Full Member, Non-Asian)
  { id: 'en-1', name: 'Ben Stokes', aliases: ['stokes'], country: 'England', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', odiWcWinner: true, t20WcWinner: true },
  { id: 'en-2', name: 'Joe Root', aliases: ['root'], country: 'England', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', odiWcWinner: true },
  { id: 'en-3', name: 'Jos Buttler', aliases: ['buttler'], country: 'England', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern', odiWcWinner: true, t20WcWinner: true, iccWinningCaptain: true },
  { id: 'en-4', name: 'James Anderson', aliases: ['anderson', 'jimmy anderson'], country: 'England', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'en-5', name: 'Stuart Broad', aliases: ['broad'], country: 'England', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend', t20WcWinner: true },
  { id: 'en-6', name: 'Eoin Morgan', aliases: ['morgan'], country: 'England', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', odiWcWinner: true, t20WcWinner: true, iccWinningCaptain: true },
  { id: 'en-7', name: 'Kevin Pietersen', aliases: ['pietersen', 'kp'], country: 'England', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', t20WcWinner: true, iccPottWinner: true },
  { id: 'en-8', name: 'Alastair Cook', aliases: ['cook'], country: 'England', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend' },
  { id: 'en-9', name: 'Andrew Flintoff', aliases: ['flintoff', 'freddie'], country: 'England', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'en-10', name: 'Ian Botham', aliases: ['botham', 'beefy'], country: 'England', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'en-11', name: 'Jofra Archer', aliases: ['archer'], country: 'England', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', odiWcWinner: true },
  { id: 'en-12', name: 'Adil Rashid', aliases: ['adil rashid'], country: 'England', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', odiWcWinner: true, t20WcWinner: true },
  { id: 'en-13', name: 'Sam Curran', aliases: ['curran'], country: 'England', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', t20WcWinner: true, iccPottWinner: true },
  { id: 'en-14', name: 'Jonny Bairstow', aliases: ['bairstow'], country: 'England', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern', odiWcWinner: true },
  { id: 'en-15', name: 'Harry Brook', aliases: ['brook'], country: 'England', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', t20WcWinner: true },
  { id: 'en-16', name: 'Moeen Ali', aliases: ['moeen'], country: 'England', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', odiWcWinner: true, t20WcWinner: true },

  // Pakistan (Full Member, Asian)
  { id: 'pk-1', name: 'Wasim Akram', aliases: ['wasim', 'akram'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend', odiWcWinner: true },
  { id: 'pk-2', name: 'Imran Khan', aliases: ['imran'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', odiWcWinner: true, iccWinningCaptain: true },
  { id: 'pk-3', name: 'Waqar Younis', aliases: ['waqar'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'pk-4', name: 'Shoaib Akhtar', aliases: ['akhtar', 'rawalpindi express'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'pk-5', name: 'Shahid Afridi', aliases: ['boom boom'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', t20WcWinner: true, iccPottWinner: true },
  { id: 'pk-6', name: 'Inzamam-ul-Haq', aliases: ['inzamam', 'inzi'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true },
  { id: 'pk-7', name: 'Younis Khan', aliases: ['younis'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', t20WcWinner: true, iccWinningCaptain: true },
  { id: 'pk-8', name: 'Babar Azam', aliases: ['babar'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', ctWinner: true },
  { id: 'pk-9', name: 'Shaheen Afridi', aliases: ['shaheen'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'pk-10', name: 'Mohammad Rizwan', aliases: ['rizwan'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'pk-11', name: 'Sarfaraz Ahmed', aliases: ['sarfaraz'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern', ctWinner: true, iccWinningCaptain: true },
  { id: 'pk-12', name: 'Fakhar Zaman', aliases: ['fakhar'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Modern', ctWinner: true },
  { id: 'pk-13', name: 'Shadab Khan', aliases: ['shadab'], country: 'Pakistan', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', ctWinner: true },

  // South Africa (Full Member, Non-Asian)
  { id: 'sa-1', name: 'Jacques Kallis', aliases: ['kallis'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', ctWinner: true },
  { id: 'sa-2', name: 'AB de Villiers', aliases: ['de villiers', 'abd', 'mr 360'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'sa-3', name: 'Dale Steyn', aliases: ['steyn', 'steyn gun'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'sa-4', name: 'Hashim Amla', aliases: ['amla'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'sa-5', name: 'Graeme Smith', aliases: ['graeme smith'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend' },
  { id: 'sa-6', name: 'Kagiso Rabada', aliases: ['rabada', 'kg'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', wtcWinner: true },
  { id: 'sa-7', name: 'Quinton de Kock', aliases: ['de kock', 'qdk'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Left', era: 'Modern' },
  { id: 'sa-8', name: 'Temba Bavuma', aliases: ['bavuma'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', wtcWinner: true, iccWinningCaptain: true },
  { id: 'sa-9', name: 'Aiden Markram', aliases: ['markram'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', wtcWinner: true },
  { id: 'sa-10', name: 'Keshav Maharaj', aliases: ['maharaj'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', wtcWinner: true },
  { id: 'sa-11', name: 'Heinrich Klaasen', aliases: ['klaasen'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'sa-12', name: 'Lance Klusener', aliases: ['klusener', 'zulu'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend', iccPottWinner: true },
  { id: 'sa-13', name: 'David Miller', aliases: ['miller', 'killer miller'], country: 'South Africa', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Modern' },

  // New Zealand (Full Member, Non-Asian)
  { id: 'nz-1', name: 'Kane Williamson', aliases: ['williamson'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern', wtcWinner: true, iccWinningCaptain: true, iccPottWinner: true },
  { id: 'nz-2', name: 'Trent Boult', aliases: ['boult'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', wtcWinner: true },
  { id: 'nz-3', name: 'Tim Southee', aliases: ['southee'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', wtcWinner: true },
  { id: 'nz-4', name: 'Brendon McCullum', aliases: ['mccullum', 'baz'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Legend' },
  { id: 'nz-5', name: 'Ross Taylor', aliases: ['ross taylor'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', wtcWinner: true },
  { id: 'nz-6', name: 'Daniel Vettori', aliases: ['vettori'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Legend' },
  { id: 'nz-7', name: 'Richard Hadlee', aliases: ['hadlee', 'sir richard hadlee'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'nz-8', name: 'Martin Crowe', aliases: ['crowe'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', iccPottWinner: true },
  { id: 'nz-9', name: 'Mitchell Santner', aliases: ['santner'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'nz-10', name: 'Rachin Ravindra', aliases: ['rachin'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'nz-11', name: 'Stephen Fleming', aliases: ['fleming'], country: 'New Zealand', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', ctWinner: true, iccWinningCaptain: true },

  // Sri Lanka (Full Member, Asian)
  { id: 'sl-1', name: 'Muttiah Muralitharan', aliases: ['muralitharan', 'murali'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', odiWcWinner: true, ctWinner: true },
  { id: 'sl-2', name: 'Kumar Sangakkara', aliases: ['sangakkara', 'sanga'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Left', era: 'Legend', t20WcWinner: true, ctWinner: true },
  { id: 'sl-3', name: 'Mahela Jayawardene', aliases: ['jayawardene', 'mahela'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', t20WcWinner: true, ctWinner: true },
  { id: 'sl-4', name: 'Sanath Jayasuriya', aliases: ['jayasuriya'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Legend', odiWcWinner: true, ctWinner: true, iccWinningCaptain: true, iccPottWinner: true },
  { id: 'sl-5', name: 'Lasith Malinga', aliases: ['malinga', 'slinga'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', t20WcWinner: true, iccWinningCaptain: true },
  { id: 'sl-6', name: 'Tillakaratne Dilshan', aliases: ['dilshan'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', t20WcWinner: true, ctWinner: true, iccPottWinner: true },
  { id: 'sl-7', name: 'Arjuna Ranatunga', aliases: ['ranatunga'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', odiWcWinner: true, iccWinningCaptain: true },
  { id: 'sl-8', name: 'Wanindu Hasaranga', aliases: ['hasaranga'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'sl-9', name: 'Matheesha Pathirana', aliases: ['pathirana'], country: 'Sri Lanka', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },

  // West Indies (Full Member, Non-Asian)
  { id: 'wi-1', name: 'Brian Lara', aliases: ['lara'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', ctWinner: true, iccWinningCaptain: true },
  { id: 'wi-2', name: 'Viv Richards', aliases: ['richards', 'king viv', 'vivian richards'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Legend', odiWcWinner: true },
  { id: 'wi-3', name: 'Chris Gayle', aliases: ['gayle', 'universe boss'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', t20WcWinner: true, ctWinner: true },
  { id: 'wi-4', name: 'Clive Lloyd', aliases: ['lloyd'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Legend', odiWcWinner: true, iccWinningCaptain: true },
  { id: 'wi-5', name: 'Daren Sammy', aliases: ['sammy', 'darren sammy'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', t20WcWinner: true, iccWinningCaptain: true },
  { id: 'wi-6', name: 'Curtly Ambrose', aliases: ['ambrose'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'wi-7', name: 'Garfield Sobers', aliases: ['sobers', 'gary sobers'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', era: 'Legend' },
  { id: 'wi-8', name: 'Sunil Narine', aliases: ['narine'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', t20WcWinner: true },
  { id: 'wi-9', name: 'Andre Russell', aliases: ['russell', 'dre russ'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', t20WcWinner: true },
  { id: 'wi-10', name: 'Nicholas Pooran', aliases: ['pooran', 'nicky p'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Left', era: 'Modern' },
  { id: 'wi-11', name: 'Dwayne Bravo', aliases: ['bravo', 'dj bravo'], country: 'West Indies', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', t20WcWinner: true, ctWinner: true },

  // Bangladesh (Full Member, Asian)
  { id: 'bd-1', name: 'Shakib Al Hasan', aliases: ['shakib'], country: 'Bangladesh', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'bd-2', name: 'Tamim Iqbal', aliases: ['tamim'], country: 'Bangladesh', isAsian: true, isAssociate: false, role: 'BAT', battingHand: 'Left', era: 'Modern' },
  { id: 'bd-3', name: 'Mushfiqur Rahim', aliases: ['mushfiqur'], country: 'Bangladesh', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'bd-4', name: 'Mustafizur Rahman', aliases: ['mustafizur', 'fizz'], country: 'Bangladesh', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'bd-5', name: 'Litton Das', aliases: ['litton'], country: 'Bangladesh', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern' },

  // Afghanistan (Full Member, Asian)
  { id: 'af-1', name: 'Rashid Khan', aliases: ['rashid'], country: 'Afghanistan', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'af-2', name: 'Mohammad Nabi', aliases: ['nabi'], country: 'Afghanistan', isAsian: true, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'af-3', name: 'Rahmanullah Gurbaz', aliases: ['gurbaz'], country: 'Afghanistan', isAsian: true, isAssociate: false, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'af-4', name: 'Mujeeb Ur Rahman', aliases: ['mujeeb'], country: 'Afghanistan', isAsian: true, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },

  // Zimbabwe (Full Member, Non-Asian)
  { id: 'zw-1', name: 'Sikandar Raza', aliases: ['raza'], country: 'Zimbabwe', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'zw-2', name: 'Andy Flower', aliases: ['andy flower'], country: 'Zimbabwe', isAsian: false, isAssociate: false, role: 'WK', battingHand: 'Left', era: 'Legend' },
  { id: 'zw-3', name: 'Heath Streak', aliases: ['streak'], country: 'Zimbabwe', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'zw-4', name: 'Blessing Muzarabani', aliases: ['muzarabani'], country: 'Zimbabwe', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },

  // Ireland (Full Member, Non-Asian)
  { id: 'ie-1', name: 'Paul Stirling', aliases: ['stirling'], country: 'Ireland', isAsian: false, isAssociate: false, role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'ie-2', name: 'Kevin O Brien', aliases: ['kevin o brien', "kevin o'brien"], country: 'Ireland', isAsian: false, isAssociate: false, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'ie-3', name: 'Josh Little', aliases: ['josh little'], country: 'Ireland', isAsian: false, isAssociate: false, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },

  // 18 ICC Associate Nations (Verified roster matching catalog)
  { id: 'nl-1', name: 'Bas de Leede', aliases: ['de leede'], country: 'Netherlands', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'nl-2', name: 'Ryan ten Doeschate', aliases: ['ten doeschate', 'tendo'], country: 'Netherlands', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'nl-3', name: 'Scott Edwards', aliases: ['scott edwards'], country: 'Netherlands', isAsian: false, isAssociate: true, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'sc-1', name: 'Richie Berrington', aliases: ['berrington'], country: 'Scotland', isAsian: false, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'sc-2', name: 'Kyle Coetzer', aliases: ['coetzer'], country: 'Scotland', isAsian: false, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'na-1', name: 'Gerhard Erasmus', aliases: ['erasmus'], country: 'Namibia', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'na-2', name: 'David Wiese', aliases: ['wiese'], country: 'Namibia', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'us-1', name: 'Monank Patel', aliases: ['monank'], country: 'United States of America', isAsian: false, isAssociate: true, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'us-2', name: 'Saurabh Netravalkar', aliases: ['netravalkar'], country: 'United States of America', isAsian: false, isAssociate: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'np-1', name: 'Sandeep Lamichhane', aliases: ['lamichhane'], country: 'Nepal', isAsian: true, isAssociate: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'np-2', name: 'Rohit Paudel', aliases: ['paudel'], country: 'Nepal', isAsian: true, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'om-1', name: 'Zeeshan Maqsood', aliases: ['maqsood'], country: 'Oman', isAsian: true, isAssociate: true, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ae-1', name: 'Muhammad Waseem', aliases: ['waseem'], country: 'United Arab Emirates', isAsian: true, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'ca-1', name: 'Saad Bin Zafar', aliases: ['saad bin zafar'], country: 'Canada', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ug-1', name: 'Brian Masaba', aliases: ['masaba'], country: 'Uganda', isAsian: false, isAssociate: true, role: 'ALL', era: 'Modern' },
  { id: 'pg-1', name: 'Assad Vala', aliases: ['vala'], country: 'Papua New Guinea', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'hk-1', name: 'Nizakat Khan', aliases: ['nizakat'], country: 'Hong Kong, China', isAsian: true, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'ke-1', name: 'Collins Obuya', aliases: ['obuya'], country: 'Kenya', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend' },
  { id: 'ke-2', name: 'Steve Tikolo', aliases: ['tikolo'], country: 'Kenya', isAsian: false, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'bm-1', name: 'Delray Rawlins', aliases: ['rawlins'], country: 'Bermuda', isAsian: false, isAssociate: true, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'my-1', name: 'Virandeep Singh', aliases: ['virandeep'], country: 'Malaysia', isAsian: true, isAssociate: true, role: 'ALL', era: 'Modern' },
  { id: 'sg-1', name: 'Surendran Chandramohan', aliases: ['chandramohan'], country: 'Singapore', isAsian: true, isAssociate: true, role: 'BAT', era: 'Modern' },
  { id: 'je-1', name: 'Charles Perchard', aliases: ['perchard'], country: 'Jersey', isAsian: false, isAssociate: true, role: 'BOWL', era: 'Modern' },
  { id: 'it-1', name: 'Wayne Madsen', aliases: ['madsen'], country: 'Italy', isAsian: false, isAssociate: true, role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'kw-1', name: 'Ravija Sandaruwan', aliases: ['sandaruwan'], country: 'Kuwait', isAsian: true, isAssociate: true, role: 'BAT', era: 'Modern' },
] as const;

/**
 * Verified IPL player pool covering all 10 active franchises + iconic champions.
 */
export const IPL_TRIVIA_PLAYERS: readonly IplTriviaPlayer[] = [
  // Chennai Super Kings
  { id: 'ipl-csk-1', name: 'MS Dhoni', aliases: ['dhoni', 'mahi', 'thala'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'WK', battingHand: 'Right', era: 'Legend', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-csk-2', name: 'Suresh Raina', aliases: ['raina', 'chinna thala', 'mr ipl'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'BAT', battingHand: 'Left', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-csk-3', name: 'Ravindra Jadeja', aliases: ['jadeja', 'jaddu'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-csk-4', name: 'Ruturaj Gaikwad', aliases: ['gaikwad', 'ruturaj'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', isOneClubIcon: true, role: 'BAT', battingHand: 'Right', era: 'Modern', orangeCapYears: [2021], iplTitleWinner: true },
  { id: 'ipl-csk-5', name: 'Dwayne Bravo', aliases: ['bravo', 'dj bravo'], country: 'West Indies', isIndian: false, iconicTeam: 'Chennai Super Kings', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', purpleCapYears: [2013, 2015], iplTitleWinner: true },
  { id: 'ipl-csk-6', name: 'Michael Hussey', aliases: ['hussey', 'mr cricket'], country: 'Australia', isIndian: false, iconicTeam: 'Chennai Super Kings', role: 'BAT', battingHand: 'Left', era: 'Legend', orangeCapYears: [2013], iplTitleWinner: true },
  { id: 'ipl-csk-7', name: 'Matthew Hayden', aliases: ['hayden'], country: 'Australia', isIndian: false, iconicTeam: 'Chennai Super Kings', role: 'BAT', battingHand: 'Left', era: 'Legend', orangeCapYears: [2009], iplTitleWinner: true },
  { id: 'ipl-csk-8', name: 'Imran Tahir', aliases: ['tahir'], country: 'South Africa', isIndian: false, iconicTeam: 'Chennai Super Kings', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', purpleCapYears: [2019], iplTitleWinner: true },
  { id: 'ipl-csk-9', name: 'Mohit Sharma', aliases: ['mohit sharma'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2014] },
  { id: 'ipl-csk-10', name: 'Matheesha Pathirana', aliases: ['pathirana'], country: 'Sri Lanka', isIndian: false, iconicTeam: 'Chennai Super Kings', isOneClubIcon: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-csk-11', name: 'Ravichandran Ashwin', aliases: ['ashwin', 'r ashwin'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-csk-12', name: 'Devon Conway', aliases: ['conway'], country: 'New Zealand', isIndian: false, iconicTeam: 'Chennai Super Kings', role: 'BAT', battingHand: 'Left', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-csk-13', name: 'Shivam Dube', aliases: ['dube'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },

  // Mumbai Indians
  { id: 'ipl-mi-1', name: 'Rohit Sharma', aliases: ['rohit', 'hitman'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', role: 'BAT', battingHand: 'Right', era: 'Modern', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-mi-2', name: 'Sachin Tendulkar', aliases: ['tendulkar', 'sachin'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', isOneClubIcon: true, role: 'BAT', battingHand: 'Right', era: 'Legend', orangeCapYears: [2010], mvpYears: [2010], iplTitleWinner: true },
  { id: 'ipl-mi-3', name: 'Jasprit Bumrah', aliases: ['bumrah'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', isOneClubIcon: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-mi-4', name: 'Kieron Pollard', aliases: ['pollard'], country: 'West Indies', isIndian: false, iconicTeam: 'Mumbai Indians', isOneClubIcon: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-mi-5', name: 'Lasith Malinga', aliases: ['malinga'], country: 'Sri Lanka', isIndian: false, iconicTeam: 'Mumbai Indians', isOneClubIcon: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', purpleCapYears: [2011], iplTitleWinner: true },
  { id: 'ipl-mi-6', name: 'Suryakumar Yadav', aliases: ['sky', 'suryakumar'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', role: 'BAT', battingHand: 'Right', era: 'Modern', mvpYears: [2025], iplTitleWinner: true },
  { id: 'ipl-mi-7', name: 'Hardik Pandya', aliases: ['hardik'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-mi-8', name: 'Tilak Varma', aliases: ['tilak'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', isOneClubIcon: true, role: 'BAT', battingHand: 'Left', era: 'Modern' },
  { id: 'ipl-mi-9', name: 'Trent Boult', aliases: ['boult'], country: 'New Zealand', isIndian: false, iconicTeam: 'Mumbai Indians', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-mi-10', name: 'Ishan Kishan', aliases: ['ishan kishan'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', role: 'WK', battingHand: 'Left', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-mi-11', name: 'Harbhajan Singh', aliases: ['harbhajan', 'bhajji'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-mi-12', name: 'Krunal Pandya', aliases: ['krunal'], country: 'India', isIndian: true, iconicTeam: 'Mumbai Indians', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', iplTitleWinner: true },

  // Royal Challengers Bengaluru
  { id: 'ipl-rcb-1', name: 'Virat Kohli', aliases: ['kohli', 'king kohli'], country: 'India', isIndian: true, iconicTeam: 'Royal Challengers Bengaluru', isOneClubIcon: true, role: 'BAT', battingHand: 'Right', era: 'Modern', orangeCapYears: [2016, 2024], mvpYears: [2016], iplTitleWinner: true },
  { id: 'ipl-rcb-2', name: 'AB de Villiers', aliases: ['de villiers', 'abd'], country: 'South Africa', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'ipl-rcb-3', name: 'Chris Gayle', aliases: ['gayle', 'universe boss'], country: 'West Indies', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'BAT', battingHand: 'Left', era: 'Legend', orangeCapYears: [2011, 2012], mvpYears: [2011] },
  { id: 'ipl-rcb-4', name: 'Rajat Patidar', aliases: ['patidar'], country: 'India', isIndian: true, iconicTeam: 'Royal Challengers Bengaluru', isOneClubIcon: true, role: 'BAT', battingHand: 'Right', era: 'Modern', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-rcb-5', name: 'Anil Kumble', aliases: ['kumble'], country: 'India', isIndian: true, iconicTeam: 'Royal Challengers Bengaluru', isOneClubIcon: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend' },
  { id: 'ipl-rcb-6', name: 'Daniel Vettori', aliases: ['vettori'], country: 'New Zealand', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Legend' },
  { id: 'ipl-rcb-7', name: 'Harshal Patel', aliases: ['harshal', 'purple patel'], country: 'India', isIndian: true, iconicTeam: 'Royal Challengers Bengaluru', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2021, 2024], mvpYears: [2021] },
  { id: 'ipl-rcb-8', name: 'Glenn Maxwell', aliases: ['maxwell'], country: 'Australia', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', mvpYears: [2014] },
  { id: 'ipl-rcb-9', name: 'Josh Hazlewood', aliases: ['hazlewood'], country: 'Australia', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-rcb-10', name: 'Faf du Plessis', aliases: ['du plessis', 'faf'], country: 'South Africa', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'BAT', battingHand: 'Right', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-rcb-11', name: 'Devdutt Padikkal', aliases: ['padikkal'], country: 'India', isIndian: true, iconicTeam: 'Royal Challengers Bengaluru', role: 'BAT', battingHand: 'Left', era: 'Modern' },

  // Kolkata Knight Riders
  { id: 'ipl-kkr-1', name: 'Gautam Gambhir', aliases: ['gambhir', 'gauti'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', role: 'BAT', battingHand: 'Left', era: 'Legend', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-kkr-2', name: 'Sunil Narine', aliases: ['narine'], country: 'West Indies', isIndian: false, iconicTeam: 'Kolkata Knight Riders', isOneClubIcon: true, role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', mvpYears: [2012, 2018, 2024], iplTitleWinner: true },
  { id: 'ipl-kkr-3', name: 'Andre Russell', aliases: ['russell', 'dre russ'], country: 'West Indies', isIndian: false, iconicTeam: 'Kolkata Knight Riders', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', mvpYears: [2015, 2019], iplTitleWinner: true },
  { id: 'ipl-kkr-4', name: 'Robin Uthappa', aliases: ['uthappa'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', role: 'WK', battingHand: 'Right', era: 'Legend', orangeCapYears: [2014], iplTitleWinner: true },
  { id: 'ipl-kkr-5', name: 'Shreyas Iyer', aliases: ['shreyas'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', role: 'BAT', battingHand: 'Right', era: 'Modern', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-kkr-6', name: 'Rinku Singh', aliases: ['rinku'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', isOneClubIcon: true, role: 'BAT', battingHand: 'Left', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-kkr-7', name: 'Varun Chakravarthy', aliases: ['chakravarthy', 'varun'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', isOneClubIcon: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-kkr-8', name: 'Eoin Morgan', aliases: ['morgan'], country: 'England', isIndian: false, iconicTeam: 'Kolkata Knight Riders', role: 'BAT', battingHand: 'Left', era: 'Legend' },
  { id: 'ipl-kkr-9', name: 'Venkatesh Iyer', aliases: ['venkatesh'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-kkr-10', name: 'Mitchell Starc', aliases: ['starc'], country: 'Australia', isIndian: false, iconicTeam: 'Kolkata Knight Riders', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-kkr-11', name: 'Yusuf Pathan', aliases: ['yusuf pathan'], country: 'India', isIndian: true, iconicTeam: 'Kolkata Knight Riders', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', iplTitleWinner: true },

  // Sunrisers Hyderabad & Deccan Chargers
  { id: 'ipl-srh-1', name: 'David Warner', aliases: ['warner'], country: 'Australia', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'BAT', battingHand: 'Left', era: 'Legend', orangeCapYears: [2015, 2017, 2019], iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-srh-2', name: 'Bhuvneshwar Kumar', aliases: ['bhuvneshwar', 'bhuvi'], country: 'India', isIndian: true, iconicTeam: 'Sunrisers Hyderabad', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2016, 2017], iplTitleWinner: true },
  { id: 'ipl-srh-3', name: 'Kane Williamson', aliases: ['williamson'], country: 'New Zealand', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'BAT', battingHand: 'Right', era: 'Modern', orangeCapYears: [2018] },
  { id: 'ipl-srh-4', name: 'Heinrich Klaasen', aliases: ['klaasen'], country: 'South Africa', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'ipl-srh-5', name: 'Pat Cummins', aliases: ['cummins'], country: 'Australia', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'ipl-srh-6', name: 'Travis Head', aliases: ['head'], country: 'Australia', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'BAT', battingHand: 'Left', era: 'Modern' },
  { id: 'ipl-srh-7', name: 'Abhishek Sharma', aliases: ['abhishek'], country: 'India', isIndian: true, iconicTeam: 'Sunrisers Hyderabad', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ipl-srh-8', name: 'Nitish Kumar Reddy', aliases: ['nitish reddy'], country: 'India', isIndian: true, iconicTeam: 'Sunrisers Hyderabad', isOneClubIcon: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', emergingYears: [2024] },
  { id: 'ipl-srh-9', name: 'Umran Malik', aliases: ['umran'], country: 'India', isIndian: true, iconicTeam: 'Sunrisers Hyderabad', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', emergingYears: [2022] },
  { id: 'ipl-srh-10', name: 'Adam Gilchrist', aliases: ['gilchrist', 'gilly'], country: 'Australia', isIndian: false, iconicTeam: 'Deccan Chargers', role: 'WK', battingHand: 'Left', era: 'Legend', mvpYears: [2009], iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-srh-11', name: 'RP Singh', aliases: ['rp singh', 'rudra pratap singh'], country: 'India', isIndian: true, iconicTeam: 'Deccan Chargers', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', purpleCapYears: [2009], iplTitleWinner: true },
  { id: 'ipl-srh-12', name: 'Pragyan Ojha', aliases: ['ojha'], country: 'India', isIndian: true, iconicTeam: 'Deccan Chargers', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Legend', purpleCapYears: [2010], iplTitleWinner: true },
  { id: 'ipl-srh-13', name: 'Shikhar Dhawan', aliases: ['dhawan', 'gabbar'], country: 'India', isIndian: true, iconicTeam: 'Sunrisers Hyderabad', role: 'BAT', battingHand: 'Left', era: 'Legend', iplTitleWinner: true },

  // Rajasthan Royals
  { id: 'ipl-rr-1', name: 'Shane Warne', aliases: ['warne'], country: 'Australia', isIndian: false, iconicTeam: 'Rajasthan Royals', isOneClubIcon: true, role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend', iplWinningCaptain: true, iplTitleWinner: true },
  { id: 'ipl-rr-2', name: 'Shane Watson', aliases: ['watson'], country: 'Australia', isIndian: false, iconicTeam: 'Rajasthan Royals', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', mvpYears: [2008, 2013], iplTitleWinner: true },
  { id: 'ipl-rr-3', name: 'Sohail Tanvir', aliases: ['tanvir'], country: 'Pakistan', isIndian: false, iconicTeam: 'Rajasthan Royals', isOneClubIcon: true, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend', purpleCapYears: [2008], iplTitleWinner: true },
  { id: 'ipl-rr-4', name: 'Sanju Samson', aliases: ['samson'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'ipl-rr-5', name: 'Yashasvi Jaiswal', aliases: ['jaiswal'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', isOneClubIcon: true, role: 'BAT', battingHand: 'Left', era: 'Modern', emergingYears: [2023] },
  { id: 'ipl-rr-6', name: 'Jos Buttler', aliases: ['buttler'], country: 'England', isIndian: false, iconicTeam: 'Rajasthan Royals', role: 'WK', battingHand: 'Right', era: 'Modern', orangeCapYears: [2022], mvpYears: [2022] },
  { id: 'ipl-rr-7', name: 'Yuzvendra Chahal', aliases: ['chahal', 'yuzi'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', purpleCapYears: [2022] },
  { id: 'ipl-rr-8', name: 'Jofra Archer', aliases: ['archer'], country: 'England', isIndian: false, iconicTeam: 'Rajasthan Royals', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', mvpYears: [2020] },
  { id: 'ipl-rr-9', name: 'Vaibhav Sooryavanshi', aliases: ['sooryavanshi', 'suryavanshi'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', isOneClubIcon: true, role: 'BAT', battingHand: 'Left', era: 'Modern', orangeCapYears: [2026], mvpYears: [2026], emergingYears: [2026] },
  { id: 'ipl-rr-10', name: 'Rahul Dravid', aliases: ['dravid'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'ipl-rr-11', name: 'Riyan Parag', aliases: ['parag'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', isOneClubIcon: true, role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },

  // Gujarat Titans
  { id: 'ipl-gt-1', name: 'Shubman Gill', aliases: ['gill'], country: 'India', isIndian: true, iconicTeam: 'Gujarat Titans', role: 'BAT', battingHand: 'Right', era: 'Modern', orangeCapYears: [2023], mvpYears: [2023], iplTitleWinner: true },
  { id: 'ipl-gt-2', name: 'Rashid Khan', aliases: ['rashid'], country: 'Afghanistan', isIndian: false, iconicTeam: 'Gujarat Titans', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-gt-3', name: 'Mohammed Shami', aliases: ['shami'], country: 'India', isIndian: true, iconicTeam: 'Gujarat Titans', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2023], iplTitleWinner: true },
  { id: 'ipl-gt-4', name: 'Sai Sudharsan', aliases: ['sudharsan'], country: 'India', isIndian: true, iconicTeam: 'Gujarat Titans', isOneClubIcon: true, role: 'BAT', battingHand: 'Left', era: 'Modern', orangeCapYears: [2025], emergingYears: [2025], iplTitleWinner: true },
  { id: 'ipl-gt-5', name: 'Prasidh Krishna', aliases: ['prasidh'], country: 'India', isIndian: true, iconicTeam: 'Gujarat Titans', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2025] },
  { id: 'ipl-gt-6', name: 'Mohammed Siraj', aliases: ['siraj', 'miyan'], country: 'India', isIndian: true, iconicTeam: 'Gujarat Titans', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'ipl-gt-7', name: 'David Miller', aliases: ['miller'], country: 'South Africa', isIndian: false, iconicTeam: 'Gujarat Titans', role: 'BAT', battingHand: 'Left', era: 'Modern', iplTitleWinner: true },

  // Delhi Capitals
  { id: 'ipl-dc-1', name: 'Kagiso Rabada', aliases: ['rabada'], country: 'South Africa', isIndian: false, iconicTeam: 'Delhi Capitals', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2020, 2026] },
  { id: 'ipl-dc-2', name: 'Morne Morkel', aliases: ['morkel'], country: 'South Africa', isIndian: false, iconicTeam: 'Delhi Capitals', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Legend', purpleCapYears: [2012] },
  { id: 'ipl-dc-3', name: 'Virender Sehwag', aliases: ['sehwag', 'viru'], country: 'India', isIndian: true, iconicTeam: 'Delhi Capitals', role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'ipl-dc-4', name: 'Axar Patel', aliases: ['axar', 'bapu'], country: 'India', isIndian: true, iconicTeam: 'Delhi Capitals', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ipl-dc-5', name: 'Kuldeep Yadav', aliases: ['kuldeep'], country: 'India', isIndian: true, iconicTeam: 'Delhi Capitals', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ipl-dc-6', name: 'KL Rahul', aliases: ['kl rahul'], country: 'India', isIndian: true, iconicTeam: 'Delhi Capitals', role: 'WK', battingHand: 'Right', era: 'Modern', orangeCapYears: [2020] },
  { id: 'ipl-dc-7', name: 'Amit Mishra', aliases: ['amit mishra'], country: 'India', isIndian: true, iconicTeam: 'Delhi Capitals', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Legend' },
  { id: 'ipl-dc-8', name: 'Tristan Stubbs', aliases: ['stubbs'], country: 'South Africa', isIndian: false, iconicTeam: 'Delhi Capitals', role: 'BAT', battingHand: 'Right', era: 'Modern' },

  // Punjab Kings
  { id: 'ipl-pbks-1', name: 'Shaun Marsh', aliases: ['shaun marsh'], country: 'Australia', isIndian: false, iconicTeam: 'Punjab Kings', isOneClubIcon: true, role: 'BAT', battingHand: 'Left', era: 'Legend', orangeCapYears: [2008] },
  { id: 'ipl-pbks-2', name: 'Andrew Tye', aliases: ['andrew tye', 'aj tye'], country: 'Australia', isIndian: false, iconicTeam: 'Punjab Kings', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', purpleCapYears: [2018] },
  { id: 'ipl-pbks-3', name: 'Arshdeep Singh', aliases: ['arshdeep'], country: 'India', isIndian: true, iconicTeam: 'Punjab Kings', isOneClubIcon: true, role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'ipl-pbks-4', name: 'Yuvraj Singh', aliases: ['yuvraj', 'yuvi'], country: 'India', isIndian: true, iconicTeam: 'Punjab Kings', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-pbks-5', name: 'George Bailey', aliases: ['george bailey'], country: 'Australia', isIndian: false, iconicTeam: 'Punjab Kings', role: 'BAT', battingHand: 'Right', era: 'Legend' },
  { id: 'ipl-pbks-6', name: 'Sam Curran', aliases: ['curran'], country: 'England', isIndian: false, iconicTeam: 'Punjab Kings', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'ipl-pbks-7', name: 'Liam Livingstone', aliases: ['livingstone'], country: 'England', isIndian: false, iconicTeam: 'Punjab Kings', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },

  // Lucknow Super Giants
  { id: 'ipl-lsg-1', name: 'Rishabh Pant', aliases: ['pant'], country: 'India', isIndian: true, iconicTeam: 'Lucknow Super Giants', role: 'WK', battingHand: 'Left', era: 'Modern' },
  { id: 'ipl-lsg-2', name: 'Nicholas Pooran', aliases: ['pooran'], country: 'West Indies', isIndian: false, iconicTeam: 'Lucknow Super Giants', role: 'WK', battingHand: 'Left', era: 'Modern' },
  { id: 'ipl-lsg-3', name: 'Marcus Stoinis', aliases: ['stoinis'], country: 'Australia', isIndian: false, iconicTeam: 'Lucknow Super Giants', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'ipl-lsg-4', name: 'Ravi Bishnoi', aliases: ['bishnoi'], country: 'India', isIndian: true, iconicTeam: 'Lucknow Super Giants', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ipl-lsg-5', name: 'Quinton de Kock', aliases: ['de kock', 'qdk'], country: 'South Africa', isIndian: false, iconicTeam: 'Lucknow Super Giants', role: 'WK', battingHand: 'Left', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-lsg-6', name: 'Ayush Badoni', aliases: ['badoni'], country: 'India', isIndian: true, iconicTeam: 'Lucknow Super Giants', isOneClubIcon: true, role: 'BAT', battingHand: 'Right', era: 'Modern' },

  // Additional verified IPL legends & modern stars
  { id: 'ipl-x-1', name: 'Ben Stokes', aliases: ['stokes'], country: 'England', isIndian: false, iconicTeam: 'Rising Pune Supergiant', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', mvpYears: [2017] },
  { id: 'ipl-x-2', name: 'Steve Smith', aliases: ['smith'], country: 'Australia', isIndian: false, iconicTeam: 'Rising Pune Supergiant', role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'ipl-x-3', name: 'Ajinkya Rahane', aliases: ['rahane', 'jinx'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', role: 'BAT', battingHand: 'Right', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-x-4', name: 'Dinesh Karthik', aliases: ['dk', 'karthik'], country: 'India', isIndian: true, iconicTeam: 'Royal Challengers Bengaluru', role: 'WK', battingHand: 'Right', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-x-5', name: 'Zaheer Khan', aliases: ['zaheer'], country: 'India', isIndian: true, iconicTeam: 'Delhi Capitals', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend' },
  { id: 'ipl-x-6', name: 'Ashish Nehra', aliases: ['nehra'], country: 'India', isIndian: true, iconicTeam: 'Sunrisers Hyderabad', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-x-7', name: 'Brendon McCullum', aliases: ['mccullum', 'baz'], country: 'New Zealand', isIndian: false, iconicTeam: 'Kolkata Knight Riders', role: 'WK', battingHand: 'Right', era: 'Legend' },
  { id: 'ipl-x-8', name: 'Jacques Kallis', aliases: ['kallis'], country: 'South Africa', isIndian: false, iconicTeam: 'Kolkata Knight Riders', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Legend', iplTitleWinner: true },
  { id: 'ipl-x-9', name: 'Shakib Al Hasan', aliases: ['shakib'], country: 'Bangladesh', isIndian: false, iconicTeam: 'Kolkata Knight Riders', role: 'ALL', battingHand: 'Left', bowlingCategory: 'Spin', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-x-10', name: 'Wanindu Hasaranga', aliases: ['hasaranga'], country: 'Sri Lanka', isIndian: false, iconicTeam: 'Royal Challengers Bengaluru', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ipl-x-11', name: 'Deepak Chahar', aliases: ['deepak chahar'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-x-12', name: 'Shardul Thakur', aliases: ['shardul', 'lord shardul'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-x-13', name: 'Aiden Markram', aliases: ['markram'], country: 'South Africa', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'BAT', battingHand: 'Right', era: 'Modern' },
  { id: 'ipl-x-14', name: 'Mitchell Marsh', aliases: ['mitchell marsh'], country: 'Australia', isIndian: false, iconicTeam: 'Delhi Capitals', role: 'ALL', battingHand: 'Right', bowlingCategory: 'Pace', era: 'Modern' },
  { id: 'ipl-x-15', name: 'Jitesh Sharma', aliases: ['jitesh'], country: 'India', isIndian: true, iconicTeam: 'Punjab Kings', role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'ipl-x-16', name: 'Dhruv Jurel', aliases: ['jurel'], country: 'India', isIndian: true, iconicTeam: 'Rajasthan Royals', isOneClubIcon: true, role: 'WK', battingHand: 'Right', era: 'Modern' },
  { id: 'ipl-x-17', name: 'Tushar Deshpande', aliases: ['deshpande'], country: 'India', isIndian: true, iconicTeam: 'Chennai Super Kings', role: 'BOWL', battingHand: 'Left', bowlingCategory: 'Pace', era: 'Modern', iplTitleWinner: true },
  { id: 'ipl-x-18', name: 'Noor Ahmad', aliases: ['noor ahmad'], country: 'Afghanistan', isIndian: false, iconicTeam: 'Gujarat Titans', role: 'BOWL', battingHand: 'Right', bowlingCategory: 'Spin', era: 'Modern' },
  { id: 'ipl-x-19', name: 'Shimron Hetmyer', aliases: ['hetmyer'], country: 'West Indies', isIndian: false, iconicTeam: 'Rajasthan Royals', role: 'BAT', battingHand: 'Left', era: 'Modern' },
  { id: 'ipl-x-20', name: 'Glenn Phillips', aliases: ['glenn phillips'], country: 'New Zealand', isIndian: false, iconicTeam: 'Sunrisers Hyderabad', role: 'BAT', battingHand: 'Right', era: 'Modern' },
] as const;
