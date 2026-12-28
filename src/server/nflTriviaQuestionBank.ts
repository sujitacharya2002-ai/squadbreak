import type { TriviaAnswerKind, TriviaDifficulty } from '../config/triviaConfig.ts';
import { NFL11_FRANCHISES, NFL11_FRANCHISE_BY_ID } from '../data/nfl11Config.ts';
import { getNfl11ActivePlayers, getNfl11Legends } from '../data/nfl11Database.ts';
import type { Nfl11Player, Nfl11Position } from '../types/nfl11.ts';

/**
 * Server-only NFL Trivia Question Bank.
 * Never imported by frontend code so answers, hints, and pools stay strictly private on the server.
 *
 * Combines:
 *  - Curated, factually verified NFL history (Super Bowl I–LX through Feb 2026, 2024–2025 NFL Honors,
 *    MVPs, all-time records, Hall of Fame legends, iconic moments, franchises & divisions).
 *  - Dynamic, unambiguous questions generated strictly from the active NFL roster database
 *    (team identification, unique team + jersey number, unique team + position, Pro Bowlers,
 *    division & conference checks, and retired NFL Legends).
 */

export interface NflTriviaQuestion {
  id: string;
  league: 'NFL';
  category: string;
  difficulty: TriviaDifficulty;
  answerKind: TriviaAnswerKind;
  prompt: string;
  correctAnswer: string;
  acceptedAliases: string[];
  hint: string;
  explanation: string;
  curated?: boolean;
}

export interface NflTriviaBankStats {
  total: number;
  activePlayersLoaded: number;
  byDifficulty: Record<TriviaDifficulty, number>;
  byAnswerKind: Record<TriviaAnswerKind, number>;
  curatedCount: number;
  categories: Record<string, number>;
}

type RawNflSeed = [
  difficulty: TriviaDifficulty,
  category: string,
  answerKind: TriviaAnswerKind,
  prompt: string,
  correctAnswer: string,
  acceptedAliases: string[],
  hint: string,
  explanation: string,
];

const CURATED_NFL_SEEDS: RawNflSeed[] = [
  // ======================== SUPER BOWL LX & 2025 SEASON (2026) ========================
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise won Super Bowl LX (60) in February 2026 by defeating the New England Patriots 29–13?', 'Seattle Seahawks', ['Seahawks', 'Seattle', 'SEA'], 'This NFC West club previously won its first Lombardi Trophy in Super Bowl XLVIII.', 'The Seattle Seahawks beat the New England Patriots 29–13 to capture Super Bowl LX.'],
  ['EASY', 'Super Bowl MVP', 'PLAYER', 'Which Seattle Seahawks running back won Super Bowl LX MVP after piling up 135 rushing yards and 26 receiving yards?', 'Kenneth Walker III', ['Kenneth Walker', 'Ken Walker', 'Walker'], 'He starred in college at Michigan State before entering the league in 2022.', 'Kenneth Walker III powered Seattle’s offense to claim Super Bowl LX MVP honors.'],
  ['EASY', 'NFL MVP', 'PLAYER', 'Which Los Angeles Rams quarterback won the AP NFL MVP award for the 2025 season?', 'Matthew Stafford', ['Matt Stafford', 'Stafford'], 'He spent the first 12 seasons of his career with the Detroit Lions before winning Super Bowl LVI in LA.', 'Matthew Stafford captured the 2025 AP NFL MVP at NFL Honors in February 2026.'],
  ['MEDIUM', 'NFL Awards', 'PLAYER', 'Which Seattle Seahawks wide receiver won 2025 AP NFL Offensive Player of the Year?', 'Jaxon Smith-Njigba', ['JSN', 'Smith-Njigba'], 'Drafted in the first round out of Ohio State in 2023, he wears jersey number 11.', 'Jaxon Smith-Njigba broke out as the 2025 AP Offensive Player of the Year.'],
  ['EASY', 'NFL Awards', 'PLAYER', 'Which Cleveland Browns defensive end won the 2025 AP NFL Defensive Player of the Year award?', 'Myles Garrett', ['Garrett'], 'The former No. 1 overall pick out of Texas A&M previously won DPOY for the 2023 season as well.', 'Myles Garrett earned his second AP Defensive Player of the Year honor for the 2025 season.'],
  ['MEDIUM', 'NFL Awards', 'PLAYER', 'Which Carolina Panthers wide receiver won 2025 AP NFL Offensive Rookie of the Year?', 'Tetairoa McMillan', ['McMillan', 'T-Mac'], 'He played his college football at Arizona before heading to Charlotte.', 'Tetairoa McMillan claimed the 2025 AP Offensive Rookie of the Year award.'],
  ['HARD', 'NFL Awards', 'PLAYER', 'Which Cleveland Browns linebacker won 2025 AP NFL Defensive Rookie of the Year?', 'Carson Schwesinger', ['Schwesinger'], 'He emerged as a tackling machine after playing college football at UCLA.', 'Carson Schwesinger took home the 2025 AP Defensive Rookie of the Year trophy.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which AFC East franchise lost to the Seattle Seahawks in Super Bowl LX (29–13)?', 'New England Patriots', ['Patriots', 'New England', 'NE', 'Pats'], 'This game was a rematch of Super Bowl XLIX from eleven years earlier.', 'The New England Patriots fell 29–13 to Seattle in Super Bowl LX.'],

  // ======================== SUPER BOWL LIX & 2024 SEASON (2025) ========================
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise won Super Bowl LIX in February 2025, defeating the Kansas City Chiefs 40–22?', 'Philadelphia Eagles', ['Eagles', 'Philadelphia', 'PHI'], 'It was their second Lombardi Trophy, seven years after Super Bowl LII.', 'The Philadelphia Eagles dominated Kansas City 40–22 in New Orleans to win Super Bowl LIX.'],
  ['EASY', 'Super Bowl MVP', 'PLAYER', 'Which quarterback won Super Bowl LIX MVP after accounting for three touchdowns and a Super Bowl QB-record 72 rushing yards?', 'Jalen Hurts', ['Hurts'], 'He also starred in Philadelphia’s Super Bowl LVII appearance two seasons earlier.', 'Jalen Hurts threw for 221 yards and two scores while adding 72 rushing yards in Super Bowl LIX.'],
  ['EASY', 'NFL MVP', 'PLAYER', 'Which Buffalo Bills quarterback won the 2024 AP NFL MVP award?', 'Josh Allen', ['Allen'], 'Drafted seventh overall out of Wyoming in 2018, he wears number 17.', 'Josh Allen earned his first AP NFL MVP honor at NFL Honors in February 2025.'],
  ['EASY', 'NFL Awards', 'PLAYER', 'Which Philadelphia Eagles running back won 2024 AP NFL Offensive Player of the Year?', 'Saquon Barkley', ['Barkley'], 'He joined Philadelphia from the division-rival New York Giants prior to the 2024 season.', 'Saquon Barkley eclipsed 2,000 rushing yards in 2024 to win AP Offensive Player of the Year.'],
  ['MEDIUM', 'NFL Awards', 'PLAYER', 'Which Denver Broncos cornerback won 2024 AP NFL Defensive Player of the Year?', 'Patrick Surtain II', ['Pat Surtain II', 'Pat Surtain', 'Surtain', 'PS2'], 'His father was also a Pro Bowl NFL cornerback for the Dolphins and Chiefs.', 'Patrick Surtain II became the first Broncos player since Randy Gradishar era honors to win DPOY.'],
  ['MEDIUM', 'NFL Awards', 'PLAYER', 'Which Washington Commanders quarterback won 2024 AP NFL Offensive Rookie of the Year?', 'Jayden Daniels', ['Daniels'], 'He won the 2023 Heisman Trophy at LSU before being drafted second overall in 2024.', 'Jayden Daniels led Washington to the NFC Championship Game and won 2024 OROY.'],
  ['HARD', 'NFL Awards', 'PLAYER', 'Which Los Angeles Rams edge rusher won 2024 AP NFL Defensive Rookie of the Year?', 'Jared Verse', ['Verse'], 'Drafted in the first round out of Florida State, he brought relentless power off the edge.', 'Jared Verse claimed the 2024 AP Defensive Rookie of the Year award.'],

  // ======================== MODERN SUPER BOWLS (XLIV–LVIII) ========================
  ['EASY', 'Super Bowl', 'TEAM', 'Which team became the first back-to-back Super Bowl champions in 19 years by winning Super Bowl LVIII in Las Vegas?', 'Kansas City Chiefs', ['Chiefs', 'Kansas City', 'KC'], 'They edged the San Francisco 49ers 25–22 in overtime.', 'The Kansas City Chiefs repeated as champions with a walk-off TD pass to Mecole Hardman.'],
  ['EASY', 'Super Bowl MVP', 'PLAYER', 'Which quarterback won Super Bowl MVP in Super Bowls LIV, LVII, and LVIII?', 'Patrick Mahomes', ['Mahomes'], 'He played college football at Texas Tech before being drafted 10th overall in 2017.', 'Patrick Mahomes became just the third player ever to win three Super Bowl MVPs.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which team defeated the Cincinnati Bengals 23–20 at SoFi Stadium to win Super Bowl LVI?', 'Los Angeles Rams', ['Rams', 'LAR'], 'Aaron Donald sealed the victory by pressuring Joe Burrow on fourth down.', 'The Los Angeles Rams captured Super Bowl LVI on their home turf.'],
  ['MEDIUM', 'Super Bowl MVP', 'PLAYER', 'Which wide receiver won Super Bowl LVI MVP after catching two touchdowns, including the game-winner?', 'Cooper Kupp', ['Kupp'], 'He also won the NFL receiving triple crown in the 2021 regular season.', 'Cooper Kupp capped a historic season by earning Super Bowl LVI MVP honors.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which team won Super Bowl LV in February 2021, becoming the first franchise to win a Super Bowl in its home stadium?', 'Tampa Bay Buccaneers', ['Buccaneers', 'Bucs', 'Tampa Bay', 'TB'], 'Tom Brady threw three touchdown passes in their 31–9 victory over Kansas City.', 'The Buccaneers won Super Bowl LV at Raymond James Stadium in Tampa.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise pulled off the famous "Philly Special" trick play to beat New England 41–33 in Super Bowl LII?', 'Philadelphia Eagles', ['Eagles', 'Philadelphia', 'PHI'], 'Backup quarterback Nick Foles caught a touchdown pass on fourth-and-goal.', 'The Eagles won their first-ever Super Bowl title in Minneapolis in February 2018.'],
  ['MEDIUM', 'Super Bowl MVP', 'PLAYER', 'Which backup quarterback won Super Bowl LII MVP after outdueling Tom Brady in a 41–33 shootout?', 'Nick Foles', ['Foles'], 'He stepped in after Carson Wentz tore his ACL late in the 2017 regular season.', 'Nick Foles threw for 373 yards, three passing TDs, and one receiving TD in Super Bowl LII.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which team overcame a 28–3 third-quarter deficit to beat the Atlanta Falcons 34–28 in overtime in Super Bowl LI?', 'New England Patriots', ['Patriots', 'New England', 'NE', 'Pats'], 'James White scored the game-winning touchdown run in the first-ever Super Bowl OT.', 'The Patriots engineered the largest comeback in Super Bowl history in Houston.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which team defeated the Carolina Panthers 24–10 in Super Bowl 50 behind Von Miller and the "No Fly Zone" defense?', 'Denver Broncos', ['Broncos', 'Denver', 'DEN'], 'It was the final game of Peyton Manning’s Hall of Fame career.', 'The Denver Broncos won their third Super Bowl title in Santa Clara.'],
  ['MEDIUM', 'Super Bowl MVP', 'PLAYER', 'Which edge rusher won Super Bowl 50 MVP with 2.5 sacks and two forced fumbles against Carolina?', 'Von Miller', ['Miller'], 'Drafted second overall out of Texas A&M in 2011, he later won another ring with the Rams.', 'Von Miller dominated Cam Newton and the Panthers to take home Super Bowl 50 MVP.'],
  ['EASY', 'Super Bowl MVP', 'PLAYER', 'Which undrafted rookie cornerback sealed Super Bowl XLIX for New England with a goal-line interception of Russell Wilson?', 'Malcolm Butler', ['Butler'], 'His pick occurred on second-and-goal from the one-yard line against Ricardo Lockette.', 'Malcolm Butler’s goal-line interception preserved New England’s 28–24 win over Seattle.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise defeated the Denver Broncos 43–8 in Super Bowl XLVIII behind the "Legion of Boom" defense?', 'Seattle Seahawks', ['Seahawks', 'Seattle', 'SEA'], 'The game opened with a botched snap sailing past Peyton Manning for a safety.', 'Seattle won its first Super Bowl title in dominant fashion at MetLife Stadium.'],
  ['HARD', 'Super Bowl MVP', 'PLAYER', 'Which Seattle linebacker won Super Bowl XLVIII MVP after returning an interception 69 yards for a touchdown?', 'Malcolm Smith', ['Smith'], 'He also recovered a fumble forced by teammate Byron Maxwell in the win over Denver.', 'Malcolm Smith earned MVP honors for Seattle’s relentless defensive unit in Super Bowl XLVIII.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise edged the San Francisco 49ers 34–31 in Super Bowl XLVII, the famous "Blackout Bowl" in New Orleans?', 'Baltimore Ravens', ['Ravens', 'Baltimore', 'BAL'], 'Two brothers—John and Jim Harbaugh—coached against one another.', 'The Baltimore Ravens won their second Super Bowl behind MVP Joe Flacco.'],
  ['MEDIUM', 'Super Bowl MVP', 'PLAYER', 'Which Baltimore Ravens quarterback threw 11 touchdowns and 0 interceptions in the 2012 postseason to win Super Bowl XLVII MVP?', 'Joe Flacco', ['Flacco'], 'Nicknamed "Joe Cool" that January, he played college football at Delaware.', 'Joe Flacco matched Joe Montana’s record playoff TD-to-INT ratio during Baltimore’s run.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which team ended the New England Patriots’ bid for a 19–0 perfect season by winning Super Bowl XLII 17–14?', 'New York Giants', ['Giants', 'NYG', 'Big Blue', 'G-Men'], 'The game featured David Tyree’s legendary "Helmet Catch".', 'The New York Giants upset undefeated New England in Glendale, Arizona.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which New York Giants wide receiver made the iconic "Helmet Catch" on Eli Manning’s pass in Super Bowl XLII?', 'David Tyree', ['Tyree'], 'He pinned the football against the crown of his helmet while tightly covered by Rodney Harrison.', 'David Tyree’s 32-yard grab kept New York’s game-winning drive alive.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise defeated the Pittsburgh Steelers 31–25 to win Super Bowl XLV behind Aaron Rodgers?', 'Green Bay Packers', ['Packers', 'Green Bay', 'GB'], 'Nick Collins returned a Ben Roethlisberger interception for a touchdown.', 'Green Bay captured its fourth Super Bowl title at Cowboys Stadium in February 2011.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise recovered a bold second-half onside kick ("Ambush") to beat the Colts 31–17 in Super Bowl XLIV?', 'New Orleans Saints', ['Saints', 'New Orleans', 'NO'], 'Tracy Porter sealed the franchise’s first title with a 74-yard pick-six of Peyton Manning.', 'The New Orleans Saints won Super Bowl XLIV in Miami after Hurricane Katrina’s recovery years.'],
  ['HARD', 'Super Bowl MVP', 'PLAYER', 'Which Pittsburgh Steelers wide receiver made a legendary tiptoe corner catch to win Super Bowl XLIII MVP?', 'Santonio Holmes', ['Holmes'], 'He caught Ben Roethlisberger’s 6-yard laser over three Arizona Cardinals defenders.', 'Santonio Holmes’s late touchdown lifted Pittsburgh over Arizona 27–23.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which team defeated the Chicago Bears 29–17 in rainy Super Bowl XLI to give Peyton Manning his first ring?', 'Indianapolis Colts', ['Colts', 'Indianapolis', 'IND'], 'Devin Hester returned the opening kickoff 92 yards for a touchdown—for the losing side.', 'Tony Dungy became the first Black head coach to win a Super Bowl with Indianapolis.'],
  ['HARD', 'Super Bowl MVP', 'PLAYER', 'Which Pittsburgh Steelers wide receiver won Super Bowl XL MVP after catching a touchdown and throwing a trick-play TD pass?', 'Hines Ward', ['Ward'], 'Antwaan Randle El actually threw the gadget touchdown pass to him against Seattle.', 'Hines Ward finished with 123 receiving yards and a score in Detroit.'],

  // ======================== CLASSIC SUPER BOWLS (I–XXXIX) ========================
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise won its first three Super Bowls in a four-year span (XXXVI, XXXVIII, XXXIX) under Bill Belichick?', 'New England Patriots', ['Patriots', 'New England', 'NE', 'Pats'], 'Adam Vinatieri kicked game-winning field goals in XXXVI and XXXVIII.', 'The Patriots launched the longest dynasty in modern NFL history in 2001.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise won Super Bowl XXXV 34–7 behind Ray Lewis and one of the stingiest defenses in NFL history?', 'Baltimore Ravens', ['Ravens', 'Baltimore', 'BAL'], 'They surrendered zero offensive touchdowns to the New York Giants.', 'Baltimore claimed its first Lombardi Trophy in Tampa in January 2001.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which team known as "The Greatest Show on Turf" won Super Bowl XXXIV when Mike Jones made "The Tackle" at the one-yard line?', 'St. Louis Rams', ['Rams', 'Los Angeles Rams', 'LAR', 'STL'], 'Kurt Warner won MVP after throwing for a then-record 414 Super Bowl passing yards.', 'The Rams stopped Kevin Dyson one yard short to defeat the Tennessee Titans 23–16.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise won back-to-back Super Bowls XXXII and XXXIII behind John Elway and Terrell Davis?', 'Denver Broncos', ['Broncos', 'Denver', 'DEN'], 'Elway executed the famous "Helicopter Dive" in the win over Green Bay.', 'Denver broke through for its first two Lombardi Trophies in 1997 and 1998.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise won three Super Bowls in the 1990s (XXVII, XXVIII, XXX) led by Troy Aikman, Emmitt Smith, and Michael Irvin?', 'Dallas Cowboys', ['Cowboys', 'Dallas', 'DAL'], 'Their Hall of Fame offensive trio was famously nicknamed "The Triplets".', 'Dallas captured its third, fourth, and fifth Super Bowls between 1992 and 1995.'],
  ['HARD', 'Super Bowl MVP', 'PLAYER', 'Which Dallas Cowboys cornerback won Super Bowl XXX MVP after intercepting Neil O’Donnell twice?', 'Larry Brown', ['Brown'], 'He remains the only cornerback ever named Super Bowl MVP.', 'Larry Brown returned two picks deep into Steelers territory in Tempe, Arizona.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise won four Super Bowls in the 1980s (XVI, XIX, XXIII, XXIV) and a fifth in XXIX?', 'San Francisco 49ers', ['49ers', 'Niners', 'San Francisco', 'SF'], 'Bill Walsh’s West Coast Offense revolutionized pro football there.', 'The 49ers won all five of their first five Super Bowl appearances.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise became the only team to lose four consecutive Super Bowls (XXV through XXVIII)?', 'Buffalo Bills', ['Bills', 'Buffalo', 'BUF'], 'Scott Norwood’s "Wide Right" kick narrowly missed at the end of Super Bowl XXV.', 'Jim Kelly, Thurman Thomas, and Bruce Smith reached four straight Super Bowls in the early 1990s.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which team won Super Bowl XX 46–10 behind the legendary "46" defense and William "The Refrigerator" Perry?', 'Chicago Bears', ['Bears', 'Chicago', 'CHI'], 'Mike Ditka coached this 15–1 juggernaut featuring Walter Payton.', 'The 1985 Chicago Bears are widely regarded as one of the greatest defenses ever.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise won four Super Bowls in the 1970s (IX, X, XIII, XIV) behind the "Steel Curtain" defense?', 'Pittsburgh Steelers', ['Steelers', 'Pittsburgh', 'PIT'], 'Terry Bradshaw, Franco Harris, Mean Joe Greene, and Jack Lambert anchored the dynasty.', 'Pittsburgh became the first franchise ever to win four Super Bowls.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which franchise completed the only undefeated, untied season in NFL history (17–0) by winning Super Bowl VII?', 'Miami Dolphins', ['Dolphins', 'Miami', 'MIA', 'Fins'], 'Head coach Don Shula guided them to perfection in the 1972 season.', 'The 1972 Miami Dolphins remain the lone team to finish an NFL season undefeated and untied.'],
  ['MEDIUM', 'Super Bowl', 'TEAM', 'Which franchise won the first two Super Bowls (I and II) under legendary head coach Vince Lombardi?', 'Green Bay Packers', ['Packers', 'Green Bay', 'GB'], 'Bart Starr earned MVP honors in both championship games.', 'The Lombardi Trophy is named in honor of Green Bay’s iconic coach.'],
  ['EASY', 'Super Bowl', 'TEAM', 'Which underdog AFL team did Joe Namath famously guarantee would win Super Bowl III?', 'New York Jets', ['Jets', 'NYJ'], 'They stunned Johnny Unitas and the heavily favored Baltimore Colts 16–7.', 'The Jets’ upset validated the AFL ahead of the 1970 NFL-AFL merger.'],
  ['HARD', 'Super Bowl', 'TEAM', 'Which AFL team won Super Bowl IV 23–7 over the Minnesota Vikings, the final game before the NFL-AFL merger?', 'Kansas City Chiefs', ['Chiefs', 'Kansas City', 'KC'], 'Quarterback Len Dawson was named MVP for coach Hank Stram.', 'Kansas City waited 50 years before lifting its second Lombardi Trophy in Super Bowl LIV.'],
  ['HARD', 'Super Bowl MVP', 'PLAYER', 'Which Dallas Cowboys linebacker is the only player from a losing team ever to win Super Bowl MVP (Super Bowl V)?', 'Chuck Howley', ['Howley'], 'He intercepted two passes and recovered a fumble in the 16–13 loss to the Baltimore Colts.', 'Chuck Howley remains the sole Super Bowl MVP awarded to a player on the defeated side.'],
  ['HARD', 'Super Bowl', 'TEAM', 'Which team won Super Bowl XI, XV, and XVIII across Oakland and Los Angeles under John Madden and Tom Flores?', 'Las Vegas Raiders', ['Raiders', 'Oakland Raiders', 'Los Angeles Raiders', 'LV', 'OAK'], 'Their iconic mantra was "Just Win, Baby!"', 'The Raiders won three Super Bowls across two different California cities.'],
  ['HARD', 'Super Bowl', 'TEAM', 'Which franchise defeated the Washington Redskins 38–9 in Super Bowl XVIII behind Marcus Allen’s 74-yard TD run?', 'Los Angeles Raiders', ['Raiders', 'Las Vegas Raiders', 'Oakland Raiders', 'LV', 'OAK'], 'Allen reversed field in a famous zigzag sprint against Washington.', 'Marcus Allen ran for 191 yards to win Super Bowl XVIII MVP.'],
  ['HARD', 'Super Bowl', 'TEAM', 'Which franchise lost four Super Bowls in the 1970s (IV, VIII, IX, XI) without winning one?', 'Minnesota Vikings', ['Vikings', 'Minnesota', 'MIN', 'Vikes'], 'Their ferocious front four was known as the "Purple People Eaters".', 'Minnesota played in four Super Bowls under Hall of Fame coach Bud Grant.'],
  ['HARD', 'Super Bowl', 'TEAM', 'Which franchise won Super Bowls XVII, XXII, and XXVI under Hall of Fame coach Joe Gibbs?', 'Washington Commanders', ['Commanders', 'Washington', 'WAS', 'Redskins'], 'Gibbs uniquely won each title with a different starting quarterback.', 'John Riggins, Doug Williams, and Mark Rypien each piloted Washington to a ring.'],
  ['HARD', 'Super Bowl MVP', 'PLAYER', 'Which quarterback became the first Black quarterback to start and win a Super Bowl, throwing four TDs in one quarter of Super Bowl XXII?', 'Doug Williams', ['Williams'], 'He threw for 340 yards in Washington’s 42–10 rout of the Denver Broncos.', 'Doug Williams set a Super Bowl record with 35 points scored in the second quarter alone.'],
  ['HARD', 'Super Bowl', 'TEAM', 'Which franchise won Super Bowl XXIX 49–26 behind Steve Young’s record six touchdown passes?', 'San Francisco 49ers', ['49ers', 'Niners', 'San Francisco', 'SF'], 'Jerry Rice hauled in three of those touchdown throws against San Diego.', 'San Francisco won its fifth Lombardi Trophy in Miami in January 1995.'],

  // ======================== ALL-TIME RECORDS & MILESTONES ========================
  ['EASY', 'NFL Records', 'PLAYER', 'Which quarterback won a record seven Super Bowl titles across 23 seasons with New England and Tampa Bay?', 'Tom Brady', ['Brady', 'TB12', 'GOAT'], 'He also won five Super Bowl MVPs and three regular-season AP MVPs.', 'Tom Brady retired with seven rings—more than any single NFL franchise.'],
  ['EASY', 'NFL Records', 'PLAYER', 'Which Hall of Fame wide receiver holds the NFL records for career receptions (1,549), receiving yards (22,895), and receiving TDs (197)?', 'Jerry Rice', ['Rice'], 'He starred in the 49ers’ West Coast Offense before late-career stints with the Raiders and Seahawks.', 'Jerry Rice also holds the all-time NFL record with 208 total touchdowns.'],
  ['EASY', 'NFL Records', 'PLAYER', 'Which Hall of Fame running back holds the NFL all-time rushing yards record with 18,355 yards?', 'Emmitt Smith', ['Smith'], 'He spent 13 seasons with the Dallas Cowboys and finished his career in Arizona.', 'Emmitt Smith surpassed Walter Payton’s rushing mark during the 2002 season.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which quarterback won an NFL-record five AP Most Valuable Player awards?', 'Peyton Manning', ['Manning', 'The Sheriff'], 'He earned four MVPs with Indianapolis and a fifth in Denver while throwing 55 TDs in 2013.', 'Peyton Manning also became the first starting QB to win Super Bowls with two different franchises.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which Hall of Fame defensive end holds the official NFL career sacks record with 200?', 'Bruce Smith', ['Smith'], 'He spent 15 dominant seasons anchoring the Buffalo Bills’ defense.', 'Bruce Smith narrowly edged Reggie White (198 sacks) for the all-time mark.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Hall of Fame Minnesota Vikings safety holds the NFL career interceptions record with 81?', 'Paul Krause', ['Krause'], 'He began his career in Washington before playing 12 seasons in Minnesota.', 'Paul Krause’s 81 career picks have stood since he retired after the 1979 season.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which quarterback set the single-season NFL record with 55 passing touchdowns in 2013?', 'Peyton Manning', ['Manning'], 'He broke Tom Brady’s 2007 mark of 50 while also throwing for 5,477 yards.', 'Peyton Manning’s 2013 Denver Broncos scored a record 606 team points.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which wide receiver set the single-season NFL record with 23 receiving touchdowns in 2007?', 'Randy Moss', ['Moss'], 'He caught passes from Tom Brady during New England’s 16–0 regular season.', 'Randy Moss broke Jerry Rice’s 1987 record of 22 touchdown receptions.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which running back set the single-season NFL record with 31 total touchdowns (28 rushing, 3 receiving) in 2006?', 'LaDainian Tomlinson', ['LT', 'Tomlinson'], 'He wore number 21 for the San Diego Chargers and won 2006 AP MVP.', 'LaDainian Tomlinson broke Shaun Alexander’s mark set just one year earlier.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which Detroit Lions wide receiver set the single-season NFL record with 1,964 receiving yards in 2012?', 'Calvin Johnson', ['Megatron', 'Johnson'], 'Nicknamed "Megatron", he caught 122 passes that season from Matthew Stafford.', 'Calvin Johnson eclipsed Jerry Rice’s single-season receiving yardage mark.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which Hall of Fame running back holds the single-season regular-season rushing record with 2,105 yards in 1984?', 'Eric Dickerson', ['Dickerson'], 'Wearing iconic goggles and jersey number 29, he starred for the Los Angeles Rams.', 'Eric Dickerson broke O.J. Simpson’s 2,003-yard mark in his second NFL season.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which kicker holds the NFL record for the longest field goal made in a regular-season game (66 yards)?', 'Justin Tucker', ['Tucker'], 'He banked it off the crossbar against the Detroit Lions in September 2021.', 'Justin Tucker drilled a 66-yard game-winner for Baltimore against Detroit.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which kicker scored the most career points in NFL history (2,673) across stints with New England and Indianapolis?', 'Adam Vinatieri', ['Vinatieri'], 'He won four Super Bowls and kicked the iconic "Tuck Rule" snow game field goals.', 'Adam Vinatieri passed Morten Andersen in 2018 to top the NFL’s all-time scoring chart.'],
  ['EASY', 'NFL Records', 'TEAM', 'Which two NFL franchises are tied for the most Super Bowl championships with six each?', 'Steelers and Patriots', ['Patriots and Steelers', 'Pittsburgh Steelers and New England Patriots', 'New England Patriots and Pittsburgh Steelers'], 'One dominated the 1970s; the other dominated the 2000s and 2010s.', 'The Pittsburgh Steelers and New England Patriots each own six Lombardi Trophies.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which Hall of Fame quarterback threw 48 touchdown passes in 1984—shattering the previous record by 12—and finished his career in Miami?', 'Dan Marino', ['Marino'], 'He never won a Super Bowl despite holding nearly every passing record upon retirement.', 'Dan Marino became the first NFL quarterback ever to throw for 5,000 yards in a single season.'],
  ['EASY', 'NFL Records', 'PLAYER', 'Which Baltimore Ravens quarterback became the first player in NFL history with 4,000+ passing yards and 900+ rushing yards in a season, and won two MVPs (2019, 2023)?', 'Lamar Jackson', ['Jackson'], 'He won the 2016 Heisman Trophy at Louisville before being drafted 32nd overall.', 'Lamar Jackson is a two-time AP NFL MVP (2019 unanimous, 2023).'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which quarterback won four AP NFL MVP awards (2011, 2014, 2020, 2021) playing for Green Bay?', 'Aaron Rodgers', ['Rodgers'], 'He also led the Packers to victory in Super Bowl XLV.', 'Aaron Rodgers trails only Peyton Manning (5) in career AP NFL MVP awards.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which quarterback became the first NFL player ever to top 80,000 career passing yards during his 15 seasons in New Orleans?', 'Drew Brees', ['Brees'], 'He finished with 80,358 passing yards before Tom Brady later passed him.', 'Drew Brees also led the NFL in passing yards seven times.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Hall of Fame tight end caught 1,325 career passes and held the all-time TE receptions and receiving yards records?', 'Tony Gonzalez', ['Gonzalez'], 'He played 12 seasons in Kansas City before finishing with five years in Atlanta.', 'Tony Gonzalez played basketball at Cal before redefining the NFL tight end position.'],
  ['MEDIUM', 'NFL Records', 'PLAYER', 'Which running back set the NFL single-game rushing record with 296 yards against San Diego as a rookie in 2007?', 'Adrian Peterson', ['AP', 'AD', 'Peterson'], 'Nicknamed "All Day", he ran for 2,097 yards in 2012 to win AP NFL MVP.', 'Adrian Peterson set the single-game rushing record against the San Diego Chargers.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Detroit Lions running back retired abruptly at age 30 just 1,457 yards shy of Walter Payton’s all-time rushing record?', 'Barry Sanders', ['Sanders'], 'He won the 1997 co-MVP and ran for over 1,000 yards in all ten of his NFL seasons.', 'Barry Sanders thrilled fans with unmatched stop-start elusiveness in Detroit.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Cleveland Browns legend won three NFL MVPs and retired after only nine seasons while averaging an NFL-record 104.3 rushing yards per game?', 'Jim Brown', ['Brown'], 'He later pursued a prominent acting career in Hollywood.', 'Jim Brown led the NFL in rushing in eight of his nine seasons (1957–1965).'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Chicago Bears legend was nicknamed "Sweetness" and finished with 16,726 rushing yards?', 'Walter Payton', ['Payton'], 'The NFL’s prestigious Man of the Year award is named in his honor.', 'Walter Payton held the NFL career rushing record for 18 years (1984–2002).'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Green Bay Packers quarterback won an unprecedented three consecutive AP NFL MVP awards (1995, 1996, 1997)?', 'Brett Favre', ['Favre'], 'Nicknamed "The Gunslinger", he started 297 straight regular-season games.', 'Brett Favre also led Green Bay to victory in Super Bowl XXXI.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Hall of Fame defensive lineman won three AP Defensive Player of the Year awards with the Houston Texans?', 'J.J. Watt', ['JJ Watt', 'Watt'], 'In 2014 he also caught three touchdown passes as a goal-line tight end.', 'J.J. Watt joined Lawrence Taylor and Aaron Donald as three-time DPOY winners.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Hall of Fame defensive tackle won three AP Defensive Player of the Year awards spending his entire career with the Rams?', 'Aaron Donald', ['Donald'], 'He retired after the 2023 season with 111 sacks strictly from the interior defensive line.', 'Aaron Donald made the AP First-Team All-Pro roster in eight of his ten NFL seasons.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which New York Giants linebacker became the last defensive player to win AP NFL MVP (1986)?', 'Lawrence Taylor', ['LT', 'Taylor'], 'Coached by Bill Parcells, he revolutionized the edge-rushing outside linebacker spot.', 'Lawrence Taylor notched 20.5 sacks in 1986 while leading New York to Super Bowl XXI.'],
  ['HARD', 'NFL Records', 'PLAYER', 'Which Hall of Fame defensive end earned the nickname "The Minister of Defense" while starring for Philadelphia and Green Bay?', 'Reggie White', ['White'], 'He helped bring the Lombardi Trophy back to Green Bay in Super Bowl XXXI.', 'Reggie White tallied 198 official career sacks—second in NFL history behind Bruce Smith.'],

  // ======================== ICONIC NFL MOMENTS & PLAYS ========================
  ['EASY', 'Famous Moments', 'PLAYER', 'Which 49ers wide receiver made "The Catch" from Joe Montana in the 1981 NFC Championship Game against Dallas?', 'Dwight Clark', ['Clark'], 'He leaped at the back of the end zone to haul in a high fade with 51 seconds left.', 'Dwight Clark’s iconic grab launched San Francisco’s 1980s Super Bowl dynasty.'],
  ['EASY', 'Famous Moments', 'PLAYER', 'Which Pittsburgh Steelers running back made the "Immaculate Reception" in a 1972 playoff game against Oakland?', 'Franco Harris', ['Harris'], 'He scooped Terry Bradshaw’s deflected pass off his shoe tops and raced 60 yards for the TD.', 'The Immaculate Reception is widely voted the greatest play in NFL history.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Minnesota Vikings wide receiver caught Case Keenum’s 61-yard walk-off touchdown in the "Minneapolis Miracle"?', 'Stefon Diggs', ['Diggs'], 'He scored as time expired against New Orleans in the January 2018 Divisional Round.', 'Stefon Diggs tossed his helmet in celebration after Marcus Williams missed the tackle.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Seattle Seahawks running back broke nine tackles on a 67-yard "Beast Quake" playoff TD run against New Orleans?', 'Marshawn Lynch', ['Lynch', 'Beast Mode'], 'Fans cheered so loudly at CenturyLink Field that seismographs registered a tremor.', 'Marshawn Lynch’s 2011 Wild Card run ended with his iconic leap into the end zone.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Hall of Fame wide receiver made a legendary one-handed three-finger catch against Dallas on Sunday Night Football in 2014?', 'Odell Beckham Jr.', ['OBJ', 'Odell Beckham', 'Beckham'], 'He made the absurd backward leap as a rookie with the New York Giants.', 'Odell Beckham Jr.’s 43-yard grab became one of the most replayed catches ever.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Green Bay Packers safety invented the iconic "Lambeau Leap" celebration in December 1993?', 'LeRoy Butler', ['Butler'], 'Reggie White pitched him the ball after a forced fumble vs the Los Angeles Raiders.', 'LeRoy Butler hopped into the front-row stands at Lambeau Field, sparking a timeless tradition.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Pittsburgh Steelers linebacker ran back an interception 100 yards for a touchdown just before halftime of Super Bowl XLIII?', 'James Harrison', ['Harrison'], 'He collapsed on the turf in the Arizona end zone after surviving Larry Fitzgerald’s chase.', 'James Harrison’s 100-yard pick-six remains the longest defensive TD in Super Bowl history.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Green Bay wide receiver caught the famous "Hail Mary" from Aaron Rodgers in Detroit in 2015 after a facemask penalty?', 'Richard Rodgers', ['Rodgers'], 'The 61-yard desperation heave occurred with zero seconds left on the clock.', 'Green Bay stunned Detroit 27–23 in the "Miracle in Motown".'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Baltimore Ravens wide receiver caught Joe Flacco’s 70-yard "Mile High Miracle" touchdown pass against Denver in the 2012 playoffs?', 'Jacoby Jones', ['Jones'], 'He also returned a kickoff 108 yards for a touchdown in Super Bowl XLVII weeks later.', 'Jacoby Jones hauled in Flacco’s overtime-forcing bomb in freezing Denver.'],
  ['MEDIUM', 'Famous Moments', 'TEAM', 'Which franchise pulled off the "Music City Miracle" lateral kickoff return against Buffalo in the 1999 Wild Card round?', 'Tennessee Titans', ['Titans', 'Tennessee', 'TEN'], 'Frank Wycheck threw a cross-field lateral to Kevin Dyson for a 75-yard touchdown.', 'Tennessee went on to reach Super Bowl XXXIV that very season.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which New England Patriots cornerback intercepted Jared Goff in the fourth quarter to help seal Super Bowl LIII?', 'Stephon Gilmore', ['Gilmore'], 'He won AP Defensive Player of the Year the following season (2019).', 'Stephon Gilmore’s fourth-quarter pick sealed New England’s 13–3 win over the Rams.'],
  ['MEDIUM', 'Famous Moments', 'TEAM', 'Which franchise hosted the famous 1967 "Ice Bowl" NFL Championship Game played in -15°F weather?', 'Green Bay Packers', ['Packers', 'Green Bay', 'GB'], 'Bart Starr plunged over the goal line on a QB sneak with 13 seconds left to beat Dallas.', 'The Ice Bowl at Lambeau Field remains the coldest game in NFL playoff history.'],

  // ======================== NICKNAMES, LEGENDS & DRAFT ========================
  ['EASY', 'NFL Legends', 'PLAYER', 'Which Hall of Fame cornerback nicknamed "Prime Time" played both NFL football and MLB baseball?', 'Deion Sanders', ['Sanders', 'Prime Time', 'Coach Prime'], 'He won back-to-back Super Bowls with San Francisco (XXIX) and Dallas (XXX).', 'Deion Sanders was inducted into the Pro Football Hall of Fame in 2011.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which lockdown cornerback inspired the phrase "Revis Island" during his prime with the New York Jets?', 'Darrelle Revis', ['Revis'], 'He also won Super Bowl XLIX with the New England Patriots.', 'Darrelle Revis shadowed opponents’ WR1s man-to-man better than almost anyone in history.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Hall of Fame safety won the 1997 Heisman Trophy—the only primarily defensive player ever to win it?', 'Charles Woodson', ['Woodson'], 'He starred in college at Michigan before winning Super Bowl XLV with Green Bay.', 'Charles Woodson earned nine Pro Bowls across stints with the Raiders and Packers.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Hall of Fame Baltimore Ravens linebacker won two Super Bowls and recorded over 2,000 career tackles?', 'Ray Lewis', ['Lewis'], 'He was named Super Bowl XXXV MVP and is famous for his energetic pregame dance.', 'Ray Lewis spent all 17 NFL seasons anchored in the middle of Baltimore’s defense.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Hall of Fame Baltimore Ravens safety holds the NFL record for longest interception return (107 yards)?', 'Ed Reed', ['Reed'], 'Bill Belichick and Peyton Manning both praised his unmatched pre-snap disguises.', 'Ed Reed racked up 64 career regular-season interceptions and nine playoff picks.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Pittsburgh Steelers safety with flowing hair won two Super Bowls and 2010 AP Defensive Player of the Year?', 'Troy Polamalu', ['Polamalu'], 'He famously leaped directly over the line of scrimmage to sack quarterbacks on the snap.', 'Troy Polamalu entered the Pro Football Hall of Fame in 2020.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Hall of Fame safety played for the 49ers, Raiders, and Jets and famously had the tip of his left pinky finger amputated so he could keep playing?', 'Ronnie Lott', ['Lott'], 'He won four Super Bowls with San Francisco in the 1980s.', 'Ronnie Lott’s toughness made him an icon at both cornerback and safety.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Carolina Panthers linebacker won 2013 AP Defensive Player of the Year and earned five straight First-Team All-Pro honors?', 'Luke Kuechly', ['Kuechly'], 'Drafted ninth overall out of Boston College, he retired at age 28 after eight seasons.', 'Luke Kuechly led the NFL in tackles twice and won 2012 DROY.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Chicago Bears middle linebacker spent all 13 NFL seasons in the Windy City and won 2005 Defensive Player of the Year?', 'Brian Urlacher', ['Urlacher'], 'He wore jersey number 54 and led Chicago to Super Bowl XLI.', 'Brian Urlacher entered the Pro Football Hall of Fame in 2018.'],
  ['EASY', 'NFL Legends', 'PLAYER', 'Which flamboyant Patriots tight end nicknamed "Gronk" won four Super Bowls and retired with 92 regular-season receiving TDs?', 'Rob Gronkowski', ['Gronkowski', 'Gronk'], 'He scored twice in Super Bowl LV after reuniting with Tom Brady in Tampa Bay.', 'Rob Gronkowski dominated both as a red-zone receiver and an inline blocker.'],
  ['HARD', 'NFL Legends', 'PLAYER', 'Which former college basketball star played 16 NFL seasons with the Chargers and caught 116 career touchdown passes—an NFL TE record?', 'Antonio Gates', ['Gates'], 'He played hoops at Kent State and never played college football.', 'Antonio Gates became the NFL’s all-time leader in touchdown catches by a tight end.'],
  ['HARD', 'NFL Legends', 'PLAYER', 'Which Hall of Fame tight end won three Super Bowls (two with Denver, one with Baltimore) and finished with 10,060 receiving yards?', 'Shannon Sharpe', ['Sharpe'], 'Drafted in the seventh round out of Savannah State, he wore jersey number 84.', 'Shannon Sharpe was the first tight end ever to surpass 10,000 career receiving yards.'],
  ['MEDIUM', 'NFL Legends', 'PLAYER', 'Which Arizona Cardinals wide receiver spent all 17 NFL seasons in the desert and remarkably finished with more career tackles (41) than dropped passes (29)?', 'Larry Fitzgerald', ['Fitzgerald'], 'He caught a record 7 touchdown passes in the 2008 postseason alone.', 'Larry Fitzgerald ranks second all-time in NFL receptions and receiving yards.'],
  ['HARD', 'NFL Legends', 'PLAYER', 'Which Seattle Seahawks wide receiver retired in 1989 holding every major NFL receiving record (receptions, yards, and TDs)?', 'Steve Largent', ['Largent'], 'He wore jersey number 80 and later served in the U.S. House of Representatives.', 'Steve Largent held those records before Jerry Rice broke them in the 1990s.'],
  ['HARD', 'NFL Legends', 'PLAYER', 'Which flamboyant wide receiver caught 153 career receiving touchdowns across five teams including the 49ers, Eagles, and Cowboys?', 'Terrell Owens', ['TO', 'Owens'], 'He famously celebrated a touchdown on the Dallas star logo at Texas Stadium.', 'Terrell Owens ranks third all-time in NFL receiving yards (15,934) and receiving TDs.'],
  ['EASY', 'NFL Draft', 'PLAYER', 'Which LSU quarterback was drafted first overall by the Cincinnati Bengals in 2020 after winning the Heisman and national title?', 'Joe Burrow', ['Burrow', 'Joe Cool', 'Joey B'], 'Two seasons later he led Cincinnati to Super Bowl LVI.', 'Joe Burrow won Comeback Player of the Year twice (2021 and 2024).'],
  ['MEDIUM', 'NFL Draft', 'PLAYER', 'Which quarterback did the Chicago Bears select first overall in the 2024 NFL Draft?', 'Caleb Williams', ['Williams'], 'He won the 2022 Heisman Trophy while starring at USC.', 'Caleb Williams threw for 3,541 yards with 20 TDs and only 6 INTs as a rookie.'],
  ['MEDIUM', 'NFL Draft', 'PLAYER', 'Which Clemson quarterback was selected first overall by the Jacksonville Jaguars in the 2021 NFL Draft?', 'Trevor Lawrence', ['Lawrence'], 'He lost only two games total in three college seasons with the Tigers.', 'Trevor Lawrence won a national championship as a true freshman before turning pro.'],
  ['MEDIUM', 'NFL Draft', 'PLAYER', 'Which former quarterback was famously selected 199th overall in the sixth round of the 2000 NFL Draft?', 'Tom Brady', ['Brady', 'TB12'], 'Six other quarterbacks were drafted before him that weekend.', 'Tom Brady turned the 199th pick into the greatest career in NFL history.'],
  ['MEDIUM', 'NFL Draft', 'TEAM', 'Which NFL franchise originally drafted Hall of Fame quarterback John Elway before he refused to play for them and forced a trade to Denver?', 'Baltimore Colts', ['Indianapolis Colts', 'Colts'], 'His father warned he would play baseball for the New York Yankees instead.', 'Elway was sent to Denver in a blockbuster 1983 draft-week trade.'],
  ['HARD', 'NFL Draft', 'TEAM', 'Which franchise drafted Eli Manning first overall in 2004 before immediately trading him to the New York Giants for Philip Rivers?', 'San Diego Chargers', ['Chargers', 'Los Angeles Chargers', 'LAC', 'SD'], 'Manning famously wore an awkward Chargers jersey briefly on draft stage.', 'The trade netted San Diego Philip Rivers plus Shawne Merriman and Nate Kaeding.'],
  ['HARD', 'NFL Draft', 'TEAM', 'Which franchise selected quarterback Brett Favre in the second round of the 1991 NFL Draft before trading him to Green Bay?', 'Atlanta Falcons', ['Falcons', 'Atlanta', 'ATL'], 'He threw just four passes as a rookie—none completed to a teammate.', 'Atlanta traded Favre to Green Bay for a 1992 first-round pick.'],
  ['MEDIUM', 'NFL Stadiums', 'TEAM', 'Which NFL franchise plays its home games at Lambeau Field, known as the "Frozen Tundra"?', 'Green Bay Packers', ['Packers', 'Green Bay', 'GB'], 'Opened in 1957, it is the oldest continuously operating stadium in the NFL.', 'Lambeau Field is owned by the city of Green Bay and the community-owned Packers.'],
  ['MEDIUM', 'NFL Stadiums', 'TEAM', 'Which franchise shares the nickname "America’s Team" and plays at AT&T Stadium in Arlington, Texas?', 'Dallas Cowboys', ['Cowboys', 'Dallas', 'DAL'], 'Its colossal suspended video board stretches 160 feet above the turf.', 'AT&T Stadium opened in 2009 as the home of the Dallas Cowboys.'],
  ['MEDIUM', 'NFL Stadiums', 'TEAM', 'Which franchise plays at Arrowhead Stadium, famous for its roaring red sea and Guinness-record crowd noise?', 'Kansas City Chiefs', ['Chiefs', 'Kansas City', 'KC'], 'Fans reached 142.2 decibels there during a Monday Night Football game in 2014.', 'Arrowhead Stadium opened in 1972 and sits next to Kauffman Stadium.'],
  ['EASY', 'NFL Nicknames', 'TEAM', 'Which franchise’s legendary 2010s defensive secondary was nicknamed the "Legion of Boom"?', 'Seattle Seahawks', ['Seahawks', 'Seattle', 'SEA'], 'Richard Sherman, Earl Thomas, and Kam Chancellor led the bruising unit.', 'The Legion of Boom carried Seattle to back-to-back Super Bowls (XLVIII and XLIX).'],
  ['MEDIUM', 'NFL Nicknames', 'TEAM', 'Which franchise’s ferocious 1970s defense was known as the "Steel Curtain"?', 'Pittsburgh Steelers', ['Steelers', 'Pittsburgh', 'PIT'], 'Mean Joe Greene, L.C. Greenwood, and Jack Lambert headlined the group.', 'The Steel Curtain fueled four Super Bowl victories between 1974 and 1979.'],
  ['HARD', 'NFL Nicknames', 'TEAM', 'Which franchise’s iconic 1970s defensive front four was called the "Purple People Eaters"?', 'Minnesota Vikings', ['Vikings', 'Minnesota', 'MIN'], 'Alan Page won AP NFL MVP in 1971 as the centerpiece of that line.', 'Carl Eller, Jim Marshall, Gary Larsen, and Alan Page terrorized NFL backfields.'],
  ['HARD', 'NFL Nicknames', 'TEAM', 'Which franchise’s legendary 1985 team featured the "Monsters of the Midway" moniker and the "Super Bowl Shuffle"?', 'Chicago Bears', ['Bears', 'Chicago', 'CHI'], 'Mike Singletary, Richard Dent, and Dan Hampton starred on defense.', 'The Monsters of the Midway moniker dates back to George Halas’s early NFL era.'],
  ['HARD', 'NFL Nicknames', 'TEAM', 'Which franchise won Super Bowl XXXIV under the electric offensive nickname "The Greatest Show on Turf"?', 'St. Louis Rams', ['Rams', 'Los Angeles Rams', 'LAR', 'STL'], 'Marshall Faulk, Isaac Bruce, Torry Holt, and Kurt Warner lit up scoreboards indoors.', 'They scored over 500 points in three consecutive regular seasons (1999–2001).'],

  // ======================== NFL TRADES & RECENT STARS ========================
  ['EASY', 'NFL Trades', 'TEAM', 'Which franchise traded three first-round picks in 2022 to acquire Tyreek Hill from the Kansas City Chiefs?', 'Miami Dolphins', ['Dolphins', 'Miami', 'MIA', 'Fins'], 'He paired immediately with Jaylen Waddle under coach Mike McDaniel.', 'Miami shipped five draft picks to Kansas City to land the "Cheetah".'],
  ['MEDIUM', 'NFL Trades', 'TEAM', 'Which NFC West franchise acquired Christian McCaffrey from the Carolina Panthers in October 2022?', 'San Francisco 49ers', ['49ers', 'Niners', 'San Francisco', 'SF'], 'He won 2023 AP Offensive Player of the Year during his first full season there.', 'San Francisco sent four draft picks to Carolina for the versatile All-Pro back.'],
  ['MEDIUM', 'NFL Trades', 'PLAYER', 'Which powerhouse running back signed with the Baltimore Ravens in 2024 and rushed for 1,921 yards wearing number 22?', 'Derrick Henry', ['Henry', 'King Henry'], 'Nicknamed "King Henry", he previously won a rushing title and 2020 OPOY with Tennessee.', 'Derrick Henry joined Lamar Jackson in Baltimore’s backfield in 2024.'],
  ['MEDIUM', 'NFL Trades', 'TEAM', 'Which NFC East franchise acquired wide receiver A.J. Brown from Tennessee during the first round of the 2022 NFL Draft?', 'Philadelphia Eagles', ['Eagles', 'Philadelphia', 'PHI'], 'The Tennessee Titans shipped him for the 18th overall pick during round one.', 'A.J. Brown immediately formed a dominant duo with DeVonta Smith and Jalen Hurts.'],
  ['HARD', 'NFL Trades', 'PLAYER', 'Which former Detroit Lions quarterback was swapped for Jared Goff and two first-round picks in the blockbuster 2021 trade?', 'Matthew Stafford', ['Matt Stafford', 'Stafford'], 'He won Super Bowl LVI in his very first season after the swap.', 'The Stafford-for-Goff deal became a rare win-win blockbuster for both clubs.'],
  ['HARD', 'NFL Trades', 'TEAM', 'Which franchise received the historic haul of draft picks from Minnesota in the 1989 Herschel Walker trade?', 'Dallas Cowboys', ['Cowboys', 'Dallas', 'DAL'], 'Jimmy Johnson turned those picks into Emmitt Smith, Darren Woodson, and Russell Maryland.', 'The Herschel Walker trade directly constructed Dallas’s 1990s dynasty.'],
];

const TEAM_ALIAS_MAP: Record<string, string[]> = {
  'arizona cardinals': ['cardinals', 'cards', 'arizona', 'ari'],
  'atlanta falcons': ['falcons', 'atlanta', 'atl', 'dirty birds'],
  'baltimore ravens': ['ravens', 'baltimore', 'bal'],
  'buffalo bills': ['bills', 'buffalo', 'buf'],
  'carolina panthers': ['panthers', 'carolina', 'car'],
  'chicago bears': ['bears', 'chicago', 'chi'],
  'cincinnati bengals': ['bengals', 'cincinnati', 'cincy', 'cin'],
  'cleveland browns': ['browns', 'cleveland', 'cle'],
  'dallas cowboys': ['cowboys', 'dallas', 'dal', 'boys'],
  'denver broncos': ['broncos', 'denver', 'den'],
  'detroit lions': ['lions', 'detroit', 'det'],
  'green bay packers': ['packers', 'green bay', 'gb', 'pack'],
  'houston texans': ['texans', 'houston', 'hou'],
  'indianapolis colts': ['colts', 'indianapolis', 'indy', 'ind', 'baltimore colts'],
  'baltimore colts': ['colts', 'indianapolis colts', 'ind'],
  'jacksonville jaguars': ['jaguars', 'jags', 'jacksonville', 'jax', 'jac'],
  'kansas city chiefs': ['chiefs', 'kansas city', 'kc'],
  'las vegas raiders': ['raiders', 'las vegas', 'vegas', 'oakland raiders', 'los angeles raiders', 'lv', 'oak'],
  'los angeles raiders': ['raiders', 'las vegas raiders', 'oakland raiders', 'lv', 'oak'],
  'los angeles chargers': ['chargers', 'bolts', 'san diego chargers', 'lac', 'sd'],
  'san diego chargers': ['chargers', 'los angeles chargers', 'bolts', 'lac', 'sd'],
  'los angeles rams': ['rams', 'st louis rams', 'lar', 'stl'],
  'st louis rams': ['rams', 'los angeles rams', 'lar', 'stl'],
  'miami dolphins': ['dolphins', 'fins', 'phins', 'miami', 'mia'],
  'minnesota vikings': ['vikings', 'vikes', 'minnesota', 'min'],
  'new england patriots': ['patriots', 'pats', 'new england', 'ne'],
  'new orleans saints': ['saints', 'new orleans', 'no'],
  'new york giants': ['giants', 'ny giants', 'nyg', 'big blue', 'g men'],
  'new york jets': ['jets', 'ny jets', 'nyj'],
  'philadelphia eagles': ['eagles', 'philly', 'philadelphia', 'phi'],
  'pittsburgh steelers': ['steelers', 'pittsburgh', 'pit'],
  'san francisco 49ers': ['49ers', 'niners', 'san francisco', 'sf'],
  'seattle seahawks': ['seahawks', 'hawks', 'seattle', 'sea'],
  'tampa bay buccaneers': ['buccaneers', 'bucs', 'tampa bay', 'tampa', 'tb'],
  'tennessee titans': ['titans', 'tennessee', 'ten'],
  'washington commanders': ['commanders', 'washington', 'was', 'wsh', 'redskins'],
  'afc': ['american football conference'],
  'nfc': ['national football conference'],
};

const PLAYER_NICK_MAP: Record<string, string[]> = {
  'tom brady': ['brady', 'tb12', 'goat'],
  'patrick mahomes': ['mahomes'],
  'josh allen': ['allen'],
  'lamar jackson': ['jackson', 'lamar'],
  'joe burrow': ['burrow', 'joey b'],
  'jalen hurts': ['hurts'],
  'matthew stafford': ['stafford', 'matt stafford'],
  'aaron rodgers': ['rodgers'],
  'peyton manning': ['manning', 'peyton'],
  'drew brees': ['brees'],
  'dan marino': ['marino'],
  'brett favre': ['favre'],
  'jerry rice': ['rice'],
  'randy moss': ['moss'],
  'calvin johnson': ['megatron', 'johnson'],
  'terrell owens': ['to', 'owens'],
  'larry fitzgerald': ['fitzgerald', 'fitz'],
  'jaxon smith njigba': ['jsn', 'smith njigba'],
  'saquon barkley': ['saquon', 'barkley'],
  'derrick henry': ['henry', 'king henry'],
  'kenneth walker iii': ['kenneth walker', 'ken walker', 'walker', 'k9'],
  'christian mccaffrey': ['cmc', 'mccaffrey'],
  'ladainian tomlinson': ['lt', 'tomlinson'],
  'adrian peterson': ['ap', 'ad', 'peterson'],
  'barry sanders': ['barry'],
  'walter payton': ['sweetness', 'payton'],
  'emmitt smith': ['emmitt'],
  'jim brown': ['brown'],
  'rob gronkowski': ['gronk', 'gronkowski'],
  'tony gonzalez': ['gonzalez'],
  'shannon sharpe': ['sharpe'],
  'antonio gates': ['gates'],
  'myles garrett': ['garrett'],
  'j j watt': ['jj watt', 'watt'],
  't j watt': ['tj watt'],
  'aaron donald': ['donald'],
  'lawrence taylor': ['lt', 'taylor'],
  'reggie white': ['white'],
  'bruce smith': ['bruce'],
  'deion sanders': ['prime time', 'coach prime', 'deion'],
  'patrick surtain ii': ['pat surtain ii', 'pat surtain', 'surtain', 'ps2'],
  'odell beckham jr': ['obj', 'odell beckham', 'beckham'],
  'justin jefferson': ['jjeff', 'jettas', 'jefferson'],
  'ja marr chase': ['jamarr chase', 'chase'],
  'ceedee lamb': ['ceedee', 'lamb'],
  'amon ra st brown': ['st brown', 'amon ra'],
  'a j brown': ['aj brown'],
  'cooper kupp': ['kupp'],
  'travis kelce': ['kelce'],
  'george kittle': ['kittle'],
  'marshawn lynch': ['lynch', 'beast mode'],
  'stefon diggs': ['diggs'],
  'devonte smith': ['devonta smith'],
  'micah parsons': ['parsons'],
  'von miller': ['miller'],
  'ray lewis': ['ray'],
  'ed reed': ['reed'],
  'troy polamalu': ['polamalu'],
  'darrelle revis': ['revis'],
  'charles woodson': ['woodson'],
  'luke kuechly': ['kuechly'],
  'brian urlacher': ['urlacher'],
  'adam vinatieri': ['vinatieri'],
  'justin tucker': ['tucker'],
};

const POS_WORDS: Record<Nfl11Position, string> = {
  QB: 'quarterback',
  RB: 'running back',
  WR: 'wide receiver',
  TE: 'tight end',
  DL: 'defensive lineman',
  LB: 'linebacker',
  CB: 'cornerback',
  S: 'safety',
  K: 'kicker',
};

const IGNORED_TOKENS = new Set(['jr', 'junior', 'sr', 'senior', 'ii', 'iii', 'iv', 'v', 'de', 'da', 'st', 'the', 'and', 'of']);

export function normalizeNflTriviaText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function tokenFuzzyMatch(submitted: string, target: string): boolean {
  if (!submitted || !target) return false;
  if (submitted === target) return true;
  if (target.length < 4 || submitted.length < 4) return false;
  const dist = damerauLevenshtein(submitted, target);
  const maxLen = Math.max(submitted.length, target.length);
  const maxAllowed = maxLen <= 5 ? 1 : maxLen <= 10 ? 2 : 3;
  return dist <= maxAllowed;
}

function buildAcceptedNflAnswers(q: NflTriviaQuestion): string[] {
  const set = new Set<string>();
  const add = (raw: string) => {
    const n = normalizeNflTriviaText(raw);
    if (!n) return;
    set.add(n);
    if (q.answerKind === 'TEAM') {
      const aliases = TEAM_ALIAS_MAP[n];
      if (aliases) aliases.forEach((a) => set.add(normalizeNflTriviaText(a)));
      for (const [canon, al] of Object.entries(TEAM_ALIAS_MAP)) {
        const cn = normalizeNflTriviaText(canon);
        const an = al.map(normalizeNflTriviaText);
        if (n === cn || an.includes(n)) {
          set.add(cn);
          an.forEach((a) => set.add(a));
        }
      }
    } else {
      const nicks = PLAYER_NICK_MAP[n];
      if (nicks) nicks.forEach((k) => set.add(normalizeNflTriviaText(k)));
      const parts = n.split(' ').filter(Boolean);
      if (parts.length >= 2) {
        // Strip suffix tokens like Jr / III when extracting last name
        const meaningful = parts.filter((tok) => !IGNORED_TOKENS.has(tok));
        if (meaningful.length >= 2) {
          const last = meaningful[meaningful.length - 1];
          if (last.length >= 4) set.add(last);
          set.add(`${meaningful[0]} ${last}`);
        }
      }
    }
  };
  add(q.correctAnswer);
  q.acceptedAliases.forEach(add);
  return Array.from(set);
}

function hintDoesNotSpoil(hint: string, answer: string): boolean {
  const nh = normalizeNflTriviaText(hint);
  const na = normalizeNflTriviaText(answer);
  if (!nh || !na) return false;
  if (nh.includes(na)) return false;
  const tokens = na.split(' ').filter((t) => t.length >= 4 && !IGNORED_TOKENS.has(t));
  for (const tok of tokens) {
    if (new RegExp(`\\b${tok}\\b`).test(nh)) return false;
  }
  return true;
}

const KNOWN_TEAM_LEGENDS: Readonly<Record<string, { team: string; note: string }>> = {
  'Tom Brady': { team: 'New England Patriots', note: 'He won six of his seven Super Bowl titles in New England before adding one more in Tampa Bay.' },
  'Jerry Rice': { team: 'San Francisco 49ers', note: 'He won three Super Bowls alongside Joe Montana and Steve Young.' },
  'Joe Montana': { team: 'San Francisco 49ers', note: 'He went 4–0 in Super Bowls and earned three Super Bowl MVPs.' },
  'Peyton Manning': { team: 'Indianapolis Colts', note: 'He won four of his five MVPs in Indianapolis before finishing with a second ring in Denver.' },
  'Dan Marino': { team: 'Miami Dolphins', note: 'He spent his entire 17-year Hall of Fame career in South Florida.' },
  'Drew Brees': { team: 'New Orleans Saints', note: 'He led New Orleans to victory in Super Bowl XLIV after starting in San Diego.' },
  'Barry Sanders': { team: 'Detroit Lions', note: 'He spent all ten NFL seasons thrilling fans in Detroit.' },
  'Walter Payton': { team: 'Chicago Bears', note: 'He spent all 13 NFL seasons with Chicago and won Super Bowl XX.' },
  'Jim Brown': { team: 'Cleveland Browns', note: 'He played all nine NFL seasons in Cleveland and won the 1964 NFL Championship.' },
  'Emmitt Smith': { team: 'Dallas Cowboys', note: 'He won three Super Bowls as part of Dallas’s 1990s Triplets.' },
  'LaDainian Tomlinson': { team: 'Los Angeles Chargers', note: 'He earned his prime Hall of Fame years with the San Diego Chargers.' },
  'Adrian Peterson': { team: 'Minnesota Vikings', note: 'He won 2012 AP NFL MVP while rushing for 2,097 yards in Minnesota.' },
  'Randy Moss': { team: 'Minnesota Vikings', note: 'He exploded onto the scene as a 1998 rookie in Minnesota and later set the TD mark in New England.' },
  'Calvin Johnson': { team: 'Detroit Lions', note: 'He played his entire career in Detroit, catching passes from Matthew Stafford.' },
  'Terrell Owens': { team: 'San Francisco 49ers', note: 'He broke out as an All-Pro with San Francisco before stints in Philadelphia and Dallas.' },
  'Larry Fitzgerald': { team: 'Arizona Cardinals', note: 'He spent all 17 NFL seasons in Arizona.' },
  'Steve Largent': { team: 'Seattle Seahawks', note: 'He played all 14 NFL seasons in Seattle wearing number 80.' },
  'Tony Gonzalez': { team: 'Kansas City Chiefs', note: 'He played 12 seasons in Kansas City before finishing his career in Atlanta.' },
  'Rob Gronkowski': { team: 'New England Patriots', note: 'He won three Super Bowls in New England before winning a fourth in Tampa Bay.' },
  'Antonio Gates': { team: 'Los Angeles Chargers', note: 'He spent all 16 NFL seasons with the Chargers franchise.' },
  'Shannon Sharpe': { team: 'Denver Broncos', note: 'He won two Super Bowls in Denver and added a third with Baltimore.' },
  'Reggie White': { team: 'Philadelphia Eagles', note: 'He began his dominant career in Philadelphia before winning Super Bowl XXXI with Green Bay.' },
  'Aaron Donald': { team: 'Los Angeles Rams', note: 'He spent his entire 10-year career anchoring the Rams’ defensive line.' },
  'Bruce Smith': { team: 'Buffalo Bills', note: 'He played 15 seasons in Buffalo and helped reach four straight Super Bowls.' },
  'J.J. Watt': { team: 'Houston Texans', note: 'He won three AP Defensive Player of the Year awards in Houston.' },
  'Lawrence Taylor': { team: 'New York Giants', note: 'He spent all 13 NFL seasons winning two Super Bowls with Big Blue.' },
  'Ray Lewis': { team: 'Baltimore Ravens', note: 'He spent all 17 NFL seasons in Baltimore and won two Super Bowls.' },
  'Luke Kuechly': { team: 'Carolina Panthers', note: 'He spent all eight NFL seasons patrolling the middle for Carolina.' },
  'Brian Urlacher': { team: 'Chicago Bears', note: 'He played all 13 NFL seasons with Chicago wearing number 54.' },
  'Deion Sanders': { team: 'Dallas Cowboys', note: 'He famously won back-to-back Super Bowls with San Francisco and Dallas.' },
  'Darrelle Revis': { team: 'New York Jets', note: 'He built "Revis Island" with the Jets before winning a ring in New England.' },
  'Charles Woodson': { team: 'Las Vegas Raiders', note: 'He began and ended his career with the Raiders and won Super Bowl XLV with Green Bay.' },
  'Ed Reed': { team: 'Baltimore Ravens', note: 'He played 11 seasons in Baltimore, winning Super Bowl XLVII.' },
  'Ronnie Lott': { team: 'San Francisco 49ers', note: 'He won four Super Bowls patrolling San Francisco’s secondary.' },
  'Troy Polamalu': { team: 'Pittsburgh Steelers', note: 'He spent all 12 NFL seasons in Pittsburgh and won two Super Bowls.' },
  'Adam Vinatieri': { team: 'New England Patriots', note: 'He kicked famous Super Bowl winners for New England before ending his career in Indianapolis.' },
};

interface NflBank {
  sourceCount: number;
  all: NflTriviaQuestion[];
  pools: Record<TriviaDifficulty, NflTriviaQuestion[]>;
  byId: Map<string, NflTriviaQuestion>;
  answersBySpelling: Map<string, Set<string>>;
  recent: string[];
}

let cachedBank: NflBank | null = null;

function buildNflTriviaBank(): NflBank {
  const active = getNfl11ActivePlayers();
  const legends = getNfl11Legends();

  const pools: Record<TriviaDifficulty, NflTriviaQuestion[]> = {
    EASY: [],
    MEDIUM: [],
    HARD: [],
  };
  const all: NflTriviaQuestion[] = [];
  const byId = new Map<string, NflTriviaQuestion>();
  const answersBySpelling = new Map<string, Set<string>>();
  const seenPrompts = new Set<string>();

  const registerSpelling = (spelling: string, canon: string) => {
    const k = normalizeNflTriviaText(spelling);
    if (!k) return;
    const set = answersBySpelling.get(k) ?? new Set<string>();
    set.add(canon);
    answersBySpelling.set(k, set);
  };

  const push = (q: NflTriviaQuestion) => {
    const np = normalizeNflTriviaText(q.prompt);
    if (!np || seenPrompts.has(np)) return;
    if (!hintDoesNotSpoil(q.hint, q.correctAnswer)) return;
    seenPrompts.add(np);
    all.push(q);
    pools[q.difficulty].push(q);
    byId.set(q.id, q);
    const canon = normalizeNflTriviaText(q.correctAnswer);
    // Register every accepted spelling for anti-collision checking
    const variants = buildAcceptedNflAnswers(q);
    for (const v of variants) {
      // Avoid polluting short generic team abbreviations on unrelated player questions
      registerSpelling(v, canon);
    }
  };

  // 1) Curated NFL history, Super Bowls, awards, records & moments
  CURATED_NFL_SEEDS.forEach((s, idx) => {
    push({
      id: `nfl-cur-${idx}`,
      league: 'NFL',
      difficulty: s[0],
      category: s[1],
      answerKind: s[2],
      prompt: s[3],
      correctAnswer: s[4],
      acceptedAliases: s[5],
      hint: s[6],
      explanation: s[7],
      curated: true,
    });
  });

  // 2) All 32 official NFL franchise division & conference questions
  for (const f of NFL11_FRANCHISES) {
    push({
      id: `nfl-div-${f.franchise_id}`,
      league: 'NFL',
      category: 'NFL Divisions',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: `Which NFL division do the ${f.franchise_name} compete in?`,
      correctAnswer: f.division,
      acceptedAliases: [f.division.replace(' ', '')],
      hint: `They compete in the ${f.conference} conference.`,
      explanation: `The ${f.franchise_name} are members of the ${f.division}.`,
      curated: true,
    });
    push({
      id: `nfl-conf-${f.franchise_id}`,
      league: 'NFL',
      category: 'NFL Conferences',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: `Which NFL conference (AFC or NFC) do the ${f.franchise_name} belong to?`,
      correctAnswer: f.conference,
      acceptedAliases:
        f.conference === 'AFC'
          ? ['American Football Conference']
          : ['National Football Conference'],
      hint: `They play in the ${f.division.split(' ')[1]} division.`,
      explanation: `The ${f.franchise_name} compete in the ${f.conference} (${f.division}).`,
      curated: true,
    });
  }

  // 3) Legend iconic-franchise questions (from the 36 retired NFL Legends pool)
  for (const leg of legends) {
    const info = KNOWN_TEAM_LEGENDS[leg.player_name];
    if (!info) continue;
    const posWord = POS_WORDS[leg.primary_position];
    push({
      id: `nfl-leg-team-${leg.player_id}`,
      league: 'NFL',
      category: 'NFL Legends',
      difficulty: leg.overall >= 98 ? 'EASY' : leg.overall >= 96 ? 'MEDIUM' : 'HARD',
      answerKind: 'TEAM',
      prompt: `Which NFL franchise is Hall of Fame ${posWord} Legend ${leg.player_name} most famously associated with?`,
      correctAnswer: info.team,
      acceptedAliases: [],
      hint: `He played ${posWord} and wore an iconic career legacy in the ${NFL11_FRANCHISES.find((f) => f.franchise_name === info.team)?.conference ?? 'NFL'}.`,
      explanation: info.note,
    });
  }

  // 4) Dynamic active NFL roster questions (built from real loaded NFL database)
  const teamJerseyPosCount = new Map<string, number>();
  const teamPosCount = new Map<string, number>();
  const byTeam = new Map<string, Nfl11Player[]>();

  for (const p of active) {
    if (!p.franchise_id || !p.franchise_name) continue;
    const arr = byTeam.get(p.franchise_id) ?? [];
    arr.push(p);
    byTeam.set(p.franchise_id, arr);
    const pk = `${p.franchise_id}|${p.primary_position}`;
    teamPosCount.set(pk, (teamPosCount.get(pk) ?? 0) + 1);
    if (typeof p.jersey_number === 'number') {
      const jk = `${p.franchise_id}|${p.jersey_number}`;
      teamJerseyPosCount.set(jk, (teamJerseyPosCount.get(jk) ?? 0) + 1);
    }
  }

  for (const p of active) {
    if (!p.franchise_id || !p.franchise_name || !p.division || !p.conference) continue;
    const posWord = POS_WORDS[p.primary_position];
    const diff: TriviaDifficulty =
      p.rarity === 'ELITE' ? 'EASY' : p.rarity === 'GOLD' ? 'MEDIUM' : 'HARD';
    const isProBowler = p.pro_bowl_seasons.length > 0;

    // 4a) Team Identification from active NFL player -> TEAM
    // Prioritize recognizable stars/veterans heavily while still covering the active pool
    if (p.rarity === 'ELITE' || p.rarity === 'GOLD' || p.rarity === 'SILVER') {
      const hintParts: string[] = [`This ${posWord} plays in the ${p.division}`];
      if (typeof p.jersey_number === 'number') hintParts.push(`wears jersey #${p.jersey_number}`);
      if (isProBowler) hintParts.push('earned 2025 Pro Bowl honors');
      push({
        id: `nfl-team-${p.player_id}`,
        league: 'NFL',
        category: 'Active NFL Rosters',
        difficulty: diff,
        answerKind: 'TEAM',
        prompt: `Which NFL team does ${posWord} ${p.player_name} play for?`,
        correctAnswer: p.franchise_name,
        acceptedAliases: [p.franchise_abbreviation],
        hint: `${hintParts.join(', ')}.`,
        explanation: `${p.player_name} (${posWord}${typeof p.jersey_number === 'number' ? `, #${p.jersey_number}` : ''}) plays for the ${p.franchise_name}.`,
      });
    }

    // 4b) Unique Jersey Number + Team -> PLAYER
    if (
      typeof p.jersey_number === 'number' &&
      (teamJerseyPosCount.get(`${p.franchise_id}|${p.jersey_number}`) ?? 0) === 1 &&
      (p.rarity === 'ELITE' || p.rarity === 'GOLD' || isProBowler)
    ) {
      push({
        id: `nfl-jersey-${p.player_id}`,
        league: 'NFL',
        category: 'Jersey Numbers',
        difficulty: p.rarity === 'ELITE' ? 'MEDIUM' : 'HARD',
        answerKind: 'PLAYER',
        prompt: `Which ${p.franchise_name} ${posWord} wears jersey number #${p.jersey_number}?`,
        correctAnswer: p.player_name,
        acceptedAliases: [],
        hint: isProBowler
          ? `This ${p.conference} ${posWord} earned 2025 Pro Bowl selection.`
          : `This ${p.division} ${posWord} holds a ${p.rarity.toLowerCase()} rating on the roster.`,
        explanation: `${p.player_name} wears #${p.jersey_number} as a ${posWord} for the ${p.franchise_name}.`,
      });
    }

    // 4c) Lone player at position on a franchise (commonly Kicker) -> PLAYER
    if (
      (teamPosCount.get(`${p.franchise_id}|${p.primary_position}`) ?? 0) === 1 &&
      p.primary_position === 'K'
    ) {
      push({
        id: `nfl-lonek-${p.player_id}`,
        league: 'NFL',
        category: 'NFL Specialists',
        difficulty: p.rarity === 'ELITE' ? 'MEDIUM' : 'HARD',
        answerKind: 'PLAYER',
        prompt: `Who is the ${p.franchise_name}’s active kicker?`,
        correctAnswer: p.player_name,
        acceptedAliases: [],
        hint:
          typeof p.jersey_number === 'number'
            ? `He wears jersey #${p.jersey_number} for this ${p.division} team.`
            : `He kicks for this ${p.division} club.`,
        explanation: `${p.player_name} handles kicking duties for the ${p.franchise_name}.`,
      });
    }
  }

  // 4d) Team's highest-rated overall player (when uniquely top on franchise)
  for (const [teamId, roster] of byTeam.entries()) {
    if (roster.length < 10) continue;
    const f = NFL11_FRANCHISE_BY_ID[teamId];
    if (!f) continue;
    const sorted = [...roster].sort((a, b) => b.overall - a.overall);
    if (sorted[0].overall <= sorted[1].overall) continue;
    const top = sorted[0];
    push({
      id: `nfl-top-${teamId}-${top.player_id}`,
      league: 'NFL',
      category: 'Franchise Stars',
      difficulty: top.rarity === 'ELITE' ? 'EASY' : 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: `Who is the highest-rated active player on the ${f.franchise_name} in the squad deck?`,
      correctAnswer: top.player_name,
      acceptedAliases: [],
      hint: `He plays ${POS_WORDS[top.primary_position]}${typeof top.jersey_number === 'number' ? ` wearing #${top.jersey_number}` : ''}.`,
      explanation: `${top.player_name} (${top.overall} OVR, ${top.primary_position}) leads the ${f.franchise_name}.`,
    });
  }

  return {
    sourceCount: active.length,
    all,
    pools,
    byId,
    answersBySpelling,
    recent: [],
  };
}

function getNflBank(): NflBank {
  const currentCount = getNfl11ActivePlayers().length;
  if (!cachedBank || cachedBank.sourceCount !== currentCount) {
    cachedBank = buildNflTriviaBank();
  }
  return cachedBank;
}

export function warmNflTriviaBank(): NflTriviaBankStats {
  return getNflTriviaBankStats();
}

export function getNflTriviaPool(difficulty?: TriviaDifficulty): readonly NflTriviaQuestion[] {
  const bank = getNflBank();
  return difficulty ? bank.pools[difficulty] : bank.all;
}

export function getNflTriviaQuestionById(id: string): NflTriviaQuestion | null {
  return getNflBank().byId.get(id) ?? null;
}

/** Strict, typo-tolerant answer checker that refuses collisions with other real NFL players or teams. */
export function isNflTriviaAnswerCorrect(
  submittedRaw: string,
  question: NflTriviaQuestion
): boolean {
  const submitted = normalizeNflTriviaText(submittedRaw);
  if (!submitted || submitted.length < 2) return false;
  const accepted = buildAcceptedNflAnswers(question);

  // Exact match (including aliases, nicknames, city/mascot, and unambiguous last name)
  for (const target of accepted) {
    if (submitted === target) return true;
    const sToks = submitted.split(' ').sort().join(' ');
    const tToks = target.split(' ').sort().join(' ');
    if (sToks === tToks) return true;
  }

  // Never treat a different real player or team spelling as a typo
  const named = getNflBank().answersBySpelling.get(submitted);
  const canon = normalizeNflTriviaText(question.correctAnswer);
  if (named && !named.has(canon)) return false;

  // Reject fuzzy matches on ultra-short tokens like AFC / NFC / abbreviations
  if (canon.length <= 3 || submitted.length <= 3) return false;

  for (const target of accepted) {
    if (target.length <= 3) continue;
    if (tokenFuzzyMatch(submitted, target)) return true;
  }
  return false;
}

const MAX_RECENT = 300;
const CURATED_CHANCE = 0.5;

export function pickNflTriviaQuestion(
  difficulty: TriviaDifficulty,
  matchUsedIds: Set<string> = new Set(),
  seatUsedIds: Set<string> = new Set()
): NflTriviaQuestion | null {
  const bank = getNflBank();
  const pool = bank.pools[difficulty];
  if (pool.length === 0) return null;

  const usedAnswers = new Set([...matchUsedIds].map((id) => bank.byId.get(id)?.correctAnswer));
  const lastCategory = bank.byId.get([...matchUsedIds].pop() ?? '')?.category;
  const recentLimit = Math.min(MAX_RECENT, Math.floor(pool.length / 2));
  const recent = new Set(bank.recent.slice(-recentLimit));

  const chooseFrom = (source: readonly NflTriviaQuestion[]): NflTriviaQuestion | null => {
    let left = source.filter((q) => !matchUsedIds.has(q.id) && !seatUsedIds.has(q.id));
    for (const keep of [
      (q: NflTriviaQuestion) => !recent.has(q.id),
      (q: NflTriviaQuestion) => !usedAnswers.has(q.correctAnswer),
      (q: NflTriviaQuestion) => q.category !== lastCategory,
    ]) {
      const next = left.filter(keep);
      if (next.length > 0) left = next;
    }
    return left[Math.floor(Math.random() * left.length)] ?? null;
  };

  const curatedPool = pool.filter((q) => q.curated);
  const picked =
    (Math.random() < CURATED_CHANCE && curatedPool.length > 0 ? chooseFrom(curatedPool) : null) ??
    chooseFrom(pool);

  if (picked) {
    bank.recent.push(picked.id);
    if (bank.recent.length > MAX_RECENT) bank.recent.shift();
  }
  return picked;
}

export function getNflTriviaBankStats(): NflTriviaBankStats {
  const bank = getNflBank();
  const categories: Record<string, number> = {};
  const byAnswerKind: Record<TriviaAnswerKind, number> = { PLAYER: 0, TEAM: 0 };
  let curatedCount = 0;

  for (const q of bank.all) {
    categories[q.category] = (categories[q.category] ?? 0) + 1;
    byAnswerKind[q.answerKind] += 1;
    if (q.curated) curatedCount += 1;
  }

  return {
    total: bank.all.length,
    activePlayersLoaded: bank.sourceCount,
    byDifficulty: {
      EASY: bank.pools.EASY.length,
      MEDIUM: bank.pools.MEDIUM.length,
      HARD: bank.pools.HARD.length,
    },
    byAnswerKind,
    curatedCount,
    categories,
  };
}
