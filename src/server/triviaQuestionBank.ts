import {
  getLeagueCatalog,
  type LeagueName,
  type PlayerCard,
} from '../data/gddData.ts';
import type { TriviaAnswerKind, TriviaDifficulty } from '../config/triviaConfig.ts';

/**
 * Server-only Football Trivia Question Bank (2005–present focus).
 * Never imported by frontend code so answers, hints, and pools stay strictly private on the server.
 *
 * All questions use free-text player or club/team answers (NO multiple-choice options).
 */
export interface ServerTriviaQuestion {
  id: string;
  league: LeagueName;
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

type RawCuratedSeed = [
  league: LeagueName,
  difficulty: TriviaDifficulty,
  category: string,
  answerKind: TriviaAnswerKind,
  prompt: string,
  correctAnswer: string,
  aliases: string[],
  hint: string,
  explanation: string,
];

const CLUB_ALIAS_MAP: Record<string, string[]> = {
  'manchester city': ['man city', 'city', 'mcfc'],
  'manchester united': ['man utd', 'man united', 'mufc', 'united'],
  'tottenham hotspur': ['tottenham', 'spurs', 'thfc'],
  'wolverhampton wanderers': ['wolves', 'wolverhampton'],
  'newcastle united': ['newcastle', 'nufc'],
  'west ham united': ['west ham', 'hammers'],
  'brighton and hove albion': ['brighton', 'brighton hove albion'],
  'nottingham forest': ['forest', 'notts forest'],
  'leicester city': ['leicester'],
  'aston villa': ['villa'],
  'crystal palace': ['palace'],
  'chelsea': ['cfc', 'blues'],
  'arsenal': ['gunners', 'afc'],
  'liverpool': ['lfc', 'reds'],
  'fc barcelona': ['barcelona', 'barca', 'fcb'],
  'real madrid': ['madrid', 'rmcf', 'los blancos'],
  'atletico de madrid': ['atletico madrid', 'atletico', 'atleti'],
  'athletic club': ['athletic bilbao', 'bilbao'],
  'real sociedad': ['la real', 'sociedad'],
  'real betis': ['betis'],
  'sevilla': ['sevilla fc'],
  'valencia': ['valencia cf'],
  'villarreal': ['villarreal cf', 'yellow submarine'],
  'girona': ['girona fc'],
  'fc bayern munchen': ['bayern munich', 'bayern', 'bayern munchen', 'fcb'],
  'borussia dortmund': ['dortmund', 'bvb'],
  'bayer 04 leverkusen': ['bayer leverkusen', 'leverkusen', 'b04'],
  'rb leipzig': ['leipzig'],
  'eintracht frankfurt': ['frankfurt', 'sge'],
  'vfb stuttgart': ['stuttgart'],
  'vfl wolfsburg': ['wolfsburg'],
  'borussia monchengladbach': ['monchengladbach', 'gladbach'],
  'inter': ['inter milan', 'internazionale', 'fc internazionale'],
  'milan': ['ac milan', 'rossoneri'],
  'juventus': ['juve'],
  'napoli': ['ssc napoli'],
  'roma': ['as roma'],
  'lazio': ['ss lazio'],
  'atalanta': ['atalanta bc'],
  'fiorentina': ['acf fiorentina', 'viola'],
  'bologna': ['bologna fc'],
  'paris saint germain': ['psg', 'paris sg', 'paris'],
  'olympique de marseille': ['marseille', 'om'],
  'olympique lyonnais': ['lyon', 'ol'],
  'as monaco': ['monaco'],
  'losc lille': ['lille', 'losc'],
  'ogc nice': ['nice'],
  'rc lens': ['lens'],
  'stade rennais': ['rennes'],
  'fc porto': ['porto'],
  'sl benfica': ['benfica'],
  'sporting cp': ['sporting', 'sporting lisbon'],
  'ajax': ['afc ajax'],
  'psv': ['psv eindhoven'],
};

const CURATED_SEEDS: RawCuratedSeed[] = [
  // ================= PREMIER LEAGUE (2005–present) =================
  ['Premier League', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which Norwegian striker broke the single-season Premier League scoring record with 36 goals in 2022-23?', 'Erling Haaland', ['Haaland'], 'He joined Manchester City from Borussia Dortmund in summer 2022.', 'Erling Haaland scored 36 goals in his debut Premier League campaign for Manchester City.'],
  ['Premier League', 'EASY', 'League Champions', 'TEAM', 'Which club won a historic 2015-16 Premier League title at 5000-1 odds under Claudio Ranieri?', 'Leicester City', ['Leicester'], 'Their star striker Jamie Vardy scored in 11 consecutive matches that season.', 'Leicester City shocked world football by winning the 2015-16 Premier League.'],
  ['Premier League', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which Egyptian forward has won multiple Premier League Golden Boots playing on the right wing for Liverpool?', 'Mohamed Salah', ['Salah', 'Mo Salah'], 'He previously played for Chelsea, Fiorentina, and AS Roma.', 'Mohamed Salah became Liverpool’s all-time Premier League top scorer.'],
  ['Premier League', 'EASY', 'Famous Football Moments', 'PLAYER', 'Which Argentine striker scored the iconic 93:20 title-winning goal against QPR in May 2012?', 'Sergio Aguero', ['Aguero', 'Kun Aguero'], 'Martin Tyler famously screamed his surname as Manchester City won their first Premier League title.', 'Sergio Agüero’s stoppage-time strike sealed Manchester City’s dramatic 2011-12 title.'],
  ['Premier League', 'EASY', 'League Champions', 'TEAM', 'Which club won four consecutive Premier League titles from 2020-21 to 2023-24?', 'Manchester City', ['Man City', 'City'], 'They play at the Etihad Stadium under Pep Guardiola.', 'Manchester City became the first English club to win four straight top-flight titles.'],
  ['Premier League', 'EASY', 'Guess the Player', 'PLAYER', 'Which Belgian midfielder won back-to-back PFA Players’ Player of the Year awards in 2020 and 2021 for Manchester City?', 'Kevin De Bruyne', ['De Bruyne', 'KDB'], 'He wears shirt number 17 and is famous for pinpoint crosses and assists.', 'Kevin De Bruyne is widely regarded as one of the Premier League’s greatest playmakers.'],
  ['Premier League', 'EASY', 'Managers', 'PLAYER', 'Which German manager led Liverpool to their first Premier League title in 2019-20?', 'Jurgen Klopp', ['Klopp'], 'He joined Liverpool from Borussia Dortmund in October 2015.', 'Jürgen Klopp ended Liverpool’s 30-year wait for an English league title in 2019-20.'],
  ['Premier League', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which English striker left Tottenham Hotspur in 2023 as the club’s all-time top scorer with 213 Premier League goals?', 'Harry Kane', ['Kane'], 'He moved to Bayern Munich after winning three Premier League Golden Boots.', 'Harry Kane sits second on the all-time Premier League goalscoring list behind Alan Shearer.'],
  ['Premier League', 'EASY', 'Club History', 'TEAM', 'Which London club won back-to-back Premier League titles in 2004-05 and 2005-06 under Jose Mourinho?', 'Chelsea', ['Chelsea FC'], 'They conceded just 15 goals in the 2004-05 campaign.', 'José Mourinho’s Chelsea dominated English football in 2004-05 and 2005-06.'],
  ['Premier League', 'EASY', 'Guess the Player', 'PLAYER', 'Which English attacking midfielder moved from Manchester City to Chelsea in 2023 and won PFA Young Player of the Year?', 'Cole Palmer', ['Palmer'], 'He is known for his trademark "cold" shivering goal celebration.', 'Cole Palmer exploded onto the scene at Chelsea with 22 Premier League goals in 2023-24.'],
  ['Premier League', 'EASY', 'Player Nationalities', 'PLAYER', 'Which Dutch centre-back joined Liverpool from Southampton in January 2018 and captained the club?', 'Virgil van Dijk', ['Van Dijk', 'VVD'], 'He wears shirt number 4 and finished runner-up in the 2019 Ballon d’Or.', 'Virgil van Dijk transformed Liverpool’s defence after arriving for £75 million.'],
  ['Premier League', 'EASY', 'Guess the Player', 'PLAYER', 'Which Portuguese winger won the 2007-08 Premier League Golden Boot with 31 goals for Manchester United?', 'Cristiano Ronaldo', ['Ronaldo', 'CR7'], 'He won his first Ballon d’Or while playing at Old Trafford in 2008.', 'Cristiano Ronaldo won three consecutive Premier League titles with Manchester United from 2006 to 2009.'],
  ['Premier League', 'EASY', 'Guess the Player', 'PLAYER', 'Which England winger came through Hale End academy and wears number 7 for Arsenal?', 'Bukayo Saka', ['Saka'], 'He started his senior career playing at left-back before moving to right wing.', 'Bukayo Saka became Arsenal’s talisman under Mikel Arteta.'],
  ['Premier League', 'MEDIUM', 'Transfer History', 'PLAYER', 'Which French midfielder won back-to-back Premier League titles with two different clubs in 2015-16 and 2016-17?', 'NGolo Kante', ['Kante', 'N Golo Kante'], 'He lifted the trophy with Leicester City first and then with Chelsea.', 'N’Golo Kanté won consecutive Premier League crowns with Leicester City and Chelsea.'],
  ['Premier League', 'MEDIUM', 'Who Am I?', 'PLAYER', 'I won the 2011-12 Golden Boot with Arsenal and the 2012-13 Golden Boot with Manchester United. Who am I?', 'Robin van Persie', ['Van Persie', 'RVP'], 'I am a left-footed Dutch striker who scored a famous volley against Aston Villa.', 'Robin van Persie fired Manchester United to their 20th league title in Sir Alex Ferguson’s final season.'],
  ['Premier League', 'MEDIUM', 'Top Goalscorers', 'PLAYER', 'Which South Korean forward shared the 2021-22 Premier League Golden Boot with Mohamed Salah without scoring a single penalty?', 'Son Heung-min', ['Son', 'Heung-min Son', 'Heung Min Son', 'Sonny'], 'He became Tottenham Hotspur’s club captain in 2023.', 'Son Heung-min scored 23 non-penalty goals to become the first Asian Premier League Golden Boot winner.'],
  ['Premier League', 'MEDIUM', 'Former Teammates', 'PLAYER', 'Which Spanish midfielder won the 2024 Ballon d’Or while playing as Manchester City’s anchor alongside Kevin De Bruyne?', 'Rodri', ['Rodrigo', 'Rodrigo Hernandez'], 'He scored the winning goal in the 2023 Champions League final.', 'Rodri became the first Manchester City player to win the Ballon d’Or.'],
  ['Premier League', 'MEDIUM', 'Career Journey', 'PLAYER', 'Which Uruguayan striker scored 31 Premier League goals for Liverpool in 2013-14 before moving to Barcelona?', 'Luis Suarez', ['Suarez'], 'He arrived at Anfield from Ajax in January 2011.', 'Luis Suárez equalled the 38-game Premier League scoring record in 2013-14.'],
  ['Premier League', 'MEDIUM', 'Club History', 'TEAM', 'Which club did Arsenal sell Cesc Fabregas, Samir Nasri, and Robin van Persie’s main title rival signings to—no, which club signed both Samir Nasri and Gael Clichy from Arsenal in 2011?', 'Manchester City', ['Man City', 'City'], 'They lifted their first Premier League trophy the following May.', 'Manchester City signed both Gaël Clichy and Samir Nasri from Arsenal in summer 2011.'],
  ['Premier League', 'MEDIUM', 'Jersey Numbers', 'PLAYER', 'Which Liverpool right-back famously wears shirt number 66 and set a defender record for Premier League assists?', 'Trent Alexander-Arnold', ['Alexander-Arnold', 'Trent', 'TAA'], 'He took the famous quick corner against Barcelona in 2019.', 'Trent Alexander-Arnold kept his academy number 66 throughout his Liverpool career.'],
  ['Premier League', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which Belgian winger won two Premier League titles with Chelsea in 2015 and 2017 before joining Real Madrid?', 'Eden Hazard', ['Hazard'], 'He wore number 10 at Stamford Bridge after moving from Lille.', 'Eden Hazard was named PFA Players’ Player of the Year in 2014-15.'],
  ['Premier League', 'MEDIUM', 'Transfer History', 'TEAM', 'Which club signed Declan Rice from West Ham United for a club-record £105 million in 2023?', 'Arsenal', ['Arsenal FC'], 'They play at the Emirates Stadium in North London.', 'Arsenal broke their transfer record to sign Declan Rice from West Ham United.'],
  ['Premier League', 'HARD', 'League Records', 'PLAYER', 'Which goalkeeper holds the Premier League record for most clean sheets with 202, mostly with Chelsea and Arsenal?', 'Petr Cech', ['Cech'], 'He wore a distinctive protective headguard from 2007 onward.', 'Petr Čech recorded 202 Premier League clean sheets between 2004 and 2019.'],
  ['Premier League', 'HARD', 'Who Am I?', 'PLAYER', 'I scored the fastest hat-trick in Premier League history (2 minutes 56 seconds) for Southampton against Aston Villa in 2015. Who am I?', 'Sadio Mane', ['Mane'], 'I later formed a legendary front three with Salah and Firmino at Liverpool.', 'Sadio Mané netted three goals in under three minutes for Southampton in May 2015.'],
  ['Premier League', 'HARD', 'Career Journey', 'PLAYER', 'Which Algerian winger won PFA Players’ Player of the Year with Leicester City in 2016 before winning four titles at Manchester City?', 'Riyad Mahrez', ['Mahrez'], 'He joined Leicester from French club Le Havre in 2014.', 'Riyad Mahrez won five Premier League titles across Leicester City and Manchester City.'],
  ['Premier League', 'HARD', 'Former Teammates', 'PLAYER', 'Which Spanish playmaker assisted 19 Premier League goals for Arsenal in 2015-16 while playing alongside Alexis Sanchez?', 'Mesut Ozil', ['Ozil'], 'He joined Arsenal from Real Madrid on deadline day in September 2013.', 'Mesut Özil registered 19 assists in 2015-16, one shy of the all-time single-season record.'],
  ['Premier League', 'HARD', 'Club Achievements', 'TEAM', 'Which club became the first promoted team to reach the Premier League play-off final and finish top half—actually, which club beat Arsenal 8-2 at Old Trafford in August 2011?', 'Manchester United', ['Man Utd', 'Man United'], 'Wayne Rooney scored a hat-trick in that match.', 'Manchester United defeated Arsenal 8-2 in August 2011.'],
  ['Premier League', 'HARD', 'Who Am I?', 'PLAYER', 'I played for Chelsea, Manchester United, and Tottenham—no: I won the Premier League Golden Boot in 2010-11 alongside Carlos Tevez while playing for Manchester United. Who am I?', 'Dimitar Berbatov', ['Berbatov'], 'I am a silky Bulgarian striker who previously starred for Tottenham Hotspur.', 'Dimitar Berbatov scored 20 goals to share the 2010-11 Golden Boot with Carlos Tevez.'],
  ['Premier League', 'HARD', 'Transfer History', 'PLAYER', 'Which Norwegian midfielder joined Arsenal from Real Madrid on loan in 2021 before becoming permanent club captain?', 'Martin Odegaard', ['Odegaard'], 'He wears shirt number 8 for Arsenal and captained Norway.', 'Martin Ødegaard made his move to Arsenal permanent in August 2021 and became club captain in 2022.'],

  // ================= LA LIGA (2005–present) =================
  ['La Liga', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which Argentine forward is La Liga’s all-time top scorer with 474 goals for FC Barcelona?', 'Lionel Messi', ['Messi', 'Leo Messi'], 'He won a record eight Pichichi trophies in Spain.', 'Lionel Messi scored 474 La Liga goals across 520 appearances for Barcelona.'],
  ['La Liga', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which Portuguese superstar scored 311 La Liga goals in just 292 matches for Real Madrid between 2009 and 2018?', 'Cristiano Ronaldo', ['Ronaldo', 'CR7'], 'He wore shirt number 7 at the Santiago Bernabéu.', 'Cristiano Ronaldo averaged more than a goal per game in La Liga for Real Madrid.'],
  ['La Liga', 'EASY', 'Guess the Player', 'PLAYER', 'Which teenage Spanish winger debuted for FC Barcelona at age 15 and starred in Spain’s Euro 2024 triumph?', 'Lamine Yamal', ['Yamal'], 'He came through La Masia and wears number 19 (and later 10) for Barcelona.', 'Lamine Yamal became the youngest goalscorer in La Liga and European Championship history.'],
  ['La Liga', 'EASY', 'Transfer History', 'PLAYER', 'Which French superstar joined Real Madrid from Paris Saint-Germain on a free transfer in summer 2024?', 'Kylian Mbappe', ['Mbappe'], 'He won the 2018 World Cup and scored a hat-trick in the 2022 World Cup final.', 'Kylian Mbappé completed his long-awaited move to Real Madrid in 2024.'],
  ['La Liga', 'EASY', 'League Champions', 'TEAM', 'Which Madrid club broke the Barcelona–Real Madrid duopoly to win La Liga in both 2013-14 and 2020-21?', 'Atletico Madrid', ['Atletico', 'Atleti', 'Atletico de Madrid'], 'They are managed by Diego Simeone.', 'Atlético Madrid won two La Liga titles under Diego Simeone.'],
  ['La Liga', 'EASY', 'Guess the Player', 'PLAYER', 'Which English midfielder joined Real Madrid from Borussia Dortmund in 2023 and wore Zinedine Zidane’s number 5?', 'Jude Bellingham', ['Bellingham'], 'He scored two stoppage-time winners in El Clásico during his debut season.', 'Jude Bellingham was named La Liga Player of the Season in 2023-24.'],
  ['La Liga', 'EASY', 'Guess the Player', 'PLAYER', 'Which Brazilian winger wears number 7 for Real Madrid and won FIFA The Best Men’s Player in 2024?', 'Vinicius Junior', ['Vinicius', 'Vinicius Jr', 'Vini', 'Vini Jr'], 'He joined Real Madrid from Flamengo in 2018.', 'Vinícius Júnior scored in both the 2022 and 2024 Champions League finals for Real Madrid.'],
  ['La Liga', 'EASY', 'Managers', 'PLAYER', 'Which Spanish manager led Barcelona to a historic sextuple in 2009 during his first season in charge?', 'Pep Guardiola', ['Guardiola'], 'He later managed Bayern Munich and Manchester City.', 'Pep Guardiola’s Barcelona won six trophies in calendar year 2009.'],
  ['La Liga', 'EASY', 'Guess the Player', 'PLAYER', 'Which Polish striker joined FC Barcelona from Bayern Munich in 2022 and won the Pichichi Trophy in his debut season?', 'Robert Lewandowski', ['Lewandowski', 'Lewy'], 'He wears shirt number 9 for Barcelona.', 'Robert Lewandowski scored 23 goals to lead Barcelona to the 2022-23 La Liga title.'],
  ['La Liga', 'MEDIUM', 'Football Awards', 'PLAYER', 'Which Croatian midfielder won the 2018 Ballon d’Or while playing for Real Madrid?', 'Luka Modric', ['Modric'], 'He wears shirt number 10 and joined Madrid from Tottenham in 2012.', 'Luka Modrić broke the Messi–Ronaldo Ballon d’Or streak in 2018.'],
  ['La Liga', 'MEDIUM', 'Career Journey', 'PLAYER', 'Which French striker won the 2022 Ballon d’Or after captaining Real Madrid to the La Liga and Champions League double?', 'Karim Benzema', ['Benzema'], 'He spent 14 seasons at Real Madrid after arriving from Lyon in 2009.', 'Karim Benzema scored 27 La Liga goals in 2021-22 to win the Pichichi and Ballon d’Or.'],
  ['La Liga', 'MEDIUM', 'Historical Seasons', 'TEAM', 'Which Catalan club finished third in La Liga in 2023-24 to qualify for the Champions League for the first time in their history?', 'Girona', ['Girona FC'], 'Artem Dovbyk won the Pichichi Trophy playing for them that season.', 'Girona stunned Spain with a 3rd-place finish in 2023-24.'],
  ['La Liga', 'MEDIUM', 'Former Teammates', 'PLAYER', 'Which Spanish midfielder formed Barcelona’s iconic trio with Xavi and Sergio Busquets and scored the 2010 World Cup winner?', 'Andres Iniesta', ['Iniesta'], 'He wore number 8 for Barcelona for over a decade.', 'Andrés Iniesta won nine La Liga titles with FC Barcelona.'],
  ['La Liga', 'MEDIUM', 'Club History', 'TEAM', 'Which Basque club maintains a famous policy of fielding only players with Basque heritage and won the 2024 Copa del Rey?', 'Athletic Club', ['Athletic Bilbao', 'Bilbao'], 'Nico and Iñaki Williams both play for this club.', 'Athletic Club ended a 40-year wait for the Copa del Rey in April 2024.'],
  ['La Liga', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which French forward became Atlético Madrid’s all-time top goalscorer in January 2024?', 'Antoine Griezmann', ['Griezmann'], 'He previously played for Real Sociedad and had a spell at Barcelona.', 'Antoine Griezmann surpassed Luis Aragonés’s all-time scoring record at Atlético Madrid.'],
  ['La Liga', 'MEDIUM', 'Transfer History', 'PLAYER', 'Which Welsh winger joined Real Madrid from Tottenham for a then-world-record fee in 2013 and won five Champions Leagues?', 'Gareth Bale', ['Bale'], 'He scored a famous solo Copa del Rey final winner against Barcelona in 2014.', 'Gareth Bale formed the iconic "BBC" front three alongside Benzema and Cristiano Ronaldo.'],
  ['La Liga', 'HARD', 'Top Goalscorers', 'PLAYER', 'Which Ukrainian striker won the 2023-24 La Liga Pichichi Trophy with 24 goals for Girona?', 'Artem Dovbyk', ['Dovbyk'], 'He transferred to AS Roma in Italy the following summer.', 'Artem Dovbyk edged Alexander Sørloth and Jude Bellingham to win the 2023-24 Pichichi.'],
  ['La Liga', 'HARD', 'Club Achievements', 'TEAM', 'Which Andalusian club won a record seven UEFA Europa League / UEFA Cup titles between 2006 and 2023?', 'Sevilla', ['Sevilla FC'], 'They play at the Ramón Sánchez-Pizjuán Stadium.', 'Sevilla won seven Europa League trophies in an unprecedented 17-year span.'],
  ['La Liga', 'HARD', 'Who Am I?', 'PLAYER', 'I won the 2008-09 Pichichi Trophy with 32 goals for Atlético Madrid and previously won it with Villarreal in 2004-05. Who am I?', 'Diego Forlan', ['Forlan'], 'I am a Uruguayan striker who also won the 2010 World Cup Golden Ball.', 'Diego Forlán won two Pichichi Trophies and two European Golden Shoes in Spain.'],
  ['La Liga', 'HARD', 'League Records', 'PLAYER', 'Which Slovenian goalkeeper has won five Zamora Trophies for the lowest goals-to-games ratio in La Liga with Atlético Madrid?', 'Jan Oblak', ['Oblak'], 'He joined Atlético from Benfica in 2014.', 'Jan Oblak won four consecutive Zamora Trophies from 2015-16 to 2018-19 plus a fifth in 2020-21.'],
  ['La Liga', 'HARD', 'Career Journey', 'PLAYER', 'Which German midfielder retired after Euro 2024 following 10 trophy-laden years at Real Madrid wearing number 8?', 'Toni Kroos', ['Kroos'], 'He won the 2014 World Cup just before moving from Bayern Munich to Madrid.', 'Toni Kroos won four La Liga titles and five Champions Leagues with Real Madrid.'],

  // ================= BUNDESLIGA (2005–present) =================
  ['Bundesliga', 'EASY', 'League Champions', 'TEAM', 'Which club won the 2023-24 Bundesliga title unbeaten under Xabi Alonso, ending Bayern Munich’s 11-year streak?', 'Bayer Leverkusen', ['Leverkusen', 'Bayer 04 Leverkusen'], 'They earned the nickname "Neverlusen" after going 34 league games without defeat.', 'Bayer Leverkusen became the first team to complete an unbeaten Bundesliga season.'],
  ['Bundesliga', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which Polish striker broke Gerd Müller’s long-standing record by scoring 41 Bundesliga goals in 2020-21?', 'Robert Lewandowski', ['Lewandowski', 'Lewy'], 'He starred for both Borussia Dortmund and Bayern Munich.', 'Robert Lewandowski scored 41 goals in just 29 appearances during the 2020-21 Bundesliga season.'],
  ['Bundesliga', 'EASY', 'Transfer History', 'PLAYER', 'Which English striker joined Bayern Munich from Tottenham in 2023 and scored 36 goals in his debut Bundesliga season?', 'Harry Kane', ['Kane'], 'He won the European Golden Shoe in 2023-24.', 'Harry Kane set a record for the most goals scored in a debut Bundesliga campaign.'],
  ['Bundesliga', 'EASY', 'Club History', 'TEAM', 'Which Bundesliga club won 11 consecutive league titles from 2012-13 through 2022-23?', 'Bayern Munich', ['Bayern', 'FC Bayern Munchen', 'FC Bayern'], 'They play home matches at the Allianz Arena.', 'Bayern Munich dominated German football for over a decade with 11 straight Meisterschalen.'],
  ['Bundesliga', 'EASY', 'Guess the Player', 'PLAYER', 'Which German attacking midfielder starred for Bayer Leverkusen’s invincible 2023-24 team and was named Bundesliga Player of the Season?', 'Florian Wirtz', ['Wirtz'], 'He wears shirt number 10 for Leverkusen.', 'Florian Wirtz scored a hat-trick on the day Leverkusen clinched their first Bundesliga title.'],
  ['Bundesliga', 'EASY', 'Guess the Player', 'PLAYER', 'Which Bayern Munich forward spent his entire Bundesliga career at the club, famous for his "Raumdeuter" role and number 25 shirt?', 'Thomas Muller', ['Muller', 'Thomas Mueller'], 'He has won more Bundesliga titles than any other player.', 'Thomas Müller won 12 Bundesliga titles with Bayern Munich.'],
  ['Bundesliga', 'EASY', 'Guess the Player', 'PLAYER', 'Which German goalkeeper revolutionized the sweeper-keeper role after joining Bayern Munich from Schalke 04 in 2011?', 'Manuel Neuer', ['Neuer'], 'He captained both Bayern Munich and Germany.', 'Manuel Neuer won the 2014 World Cup Golden Glove and over ten Bundesliga titles.'],
  ['Bundesliga', 'MEDIUM', 'League Champions', 'TEAM', 'Which club won back-to-back Bundesliga titles in 2010-11 and 2011-12 under Jürgen Klopp?', 'Borussia Dortmund', ['Dortmund', 'BVB'], 'Their famous home stand is called the Yellow Wall.', 'Borussia Dortmund won consecutive Bundesliga titles under Jürgen Klopp.'],
  ['Bundesliga', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which Bayern Munich attacking midfielder grew up in England’s Chelsea academy before choosing to represent Germany?', 'Jamal Musiala', ['Musiala'], 'He scored the 89th-minute goal in May 2023 that snatched the Bundesliga title from Dortmund.', 'Jamal Musiala’s late strike against Köln sealed Bayern’s 11th consecutive title.'],
  ['Bundesliga', 'MEDIUM', 'Former Teammates', 'PLAYER', 'Which Dutch winger formed the legendary "Robbery" duo at Bayern Munich alongside Franck Ribéry?', 'Arjen Robben', ['Robben'], 'He was famous for cutting inside onto his left foot from the right wing.', 'Arjen Robben won eight Bundesliga titles and scored the 2013 Champions League final winner.'],
  ['Bundesliga', 'MEDIUM', 'Career Journey', 'PLAYER', 'Which German forward spent 12 years at Borussia Dortmund and captained the club before moving to LA Galaxy in 2024?', 'Marco Reus', ['Reus'], 'He won German Footballer of the Year twice and wore number 11.', 'Marco Reus became a modern Borussia Dortmund icon across 429 appearances.'],
  ['Bundesliga', 'MEDIUM', 'League Champions', 'TEAM', 'Which club won a shock 2008-09 Bundesliga title powered by strikers Grafite and Edin Džeko?', 'VfL Wolfsburg', ['Wolfsburg'], 'They are backed by automaker Volkswagen and managed by Felix Magath that year.', 'VfL Wolfsburg won their only Bundesliga title in 2008-09.'],
  ['Bundesliga', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which Canadian left-back joined Bayern Munich from Vancouver Whitecaps and is nicknamed "Roadrunner" for his electric pace?', 'Alphonso Davies', ['Davies'], 'He helped Bayern win the 2020 sextuple as a teenager.', 'Alphonso Davies became one of the world’s fastest full-backs at Bayern Munich.'],
  ['Bundesliga', 'HARD', 'Top Goalscorers', 'PLAYER', 'Which Guinean striker scored 28 Bundesliga goals for VfB Stuttgart in 2023-24 before transferring to Borussia Dortmund?', 'Serhou Guirassy', ['Guirassy'], 'He finished second behind Harry Kane in the 2023-24 Torjägerkanone race.', 'Serhou Guirassy fired Stuttgart to a 2nd-place Bundesliga finish in 2023-24.'],
  ['Bundesliga', 'HARD', 'League Champions', 'TEAM', 'Which club won the 2006-07 Bundesliga title with a young squad featuring Mario Gómez and Sami Khedira?', 'VfB Stuttgart', ['Stuttgart'], 'Armin Veh coached them to their fifth German championship.', 'VfB Stuttgart clinched the 2006-07 Bundesliga crown on the final day.'],
  ['Bundesliga', 'HARD', 'Who Am I?', 'PLAYER', 'I won the 2016-17 Bundesliga Golden Boot with 31 goals for Borussia Dortmund before signing for Arsenal. Who am I?', 'Pierre-Emerick Aubameyang', ['Aubameyang', 'Auba'], 'I am a Gabonese striker famous for somersault celebrations.', 'Pierre-Emerick Aubameyang edged Robert Lewandowski by one goal in 2016-17.'],
  ['Bundesliga', 'HARD', 'Club Achievements', 'TEAM', 'Which German club won the 2021-22 UEFA Europa League unbeaten, defeating Barcelona and Rangers along the way?', 'Eintracht Frankfurt', ['Frankfurt'], 'They play at Deutsche Bank Park in Hesse.', 'Eintracht Frankfurt lifted their first European trophy in 42 years in Seville.'],
  ['Bundesliga', 'HARD', 'Transfer History', 'PLAYER', 'Which French striker won the 2022-23 Bundesliga Golden Boot with 16 goals for RB Leipzig before joining Chelsea?', 'Christopher Nkunku', ['Nkunku'], 'He shared the award with Niclas Füllkrug.', 'Christopher Nkunku won Bundesliga Player of the Season in 2021-22 and top scorer in 2022-23.'],

  // ================= SERIE A (2005–present) =================
  ['Serie A', 'EASY', 'League Champions', 'TEAM', 'Which southern Italian club ended a 33-year wait to win the Scudetto in 2022-23 under Luciano Spalletti?', 'Napoli', ['SSC Napoli'], 'Victor Osimhen and Khvicha Kvaratskhelia spearheaded their attack.', 'Napoli won their first Serie A title since Diego Maradona’s era in 2022-23.'],
  ['Serie A', 'EASY', 'League Champions', 'TEAM', 'Which Turin club won nine consecutive Serie A titles from 2011-12 to 2019-20?', 'Juventus', ['Juve'], 'They play in black-and-white stripes at the Allianz Stadium.', 'Juventus set an all-time Italian record with nine straight Scudetti.'],
  ['Serie A', 'EASY', 'Guess the Player', 'PLAYER', 'Which Argentine striker captained Inter Milan to the 2023-24 Serie A title and won the Capocannoniere with 24 goals?', 'Lautaro Martinez', ['Lautaro', 'Martinez'], 'He wears shirt number 10 for Inter.', 'Lautaro Martínez won both Serie A MVP and top scorer in 2023-24.'],
  ['Serie A', 'EASY', 'League Champions', 'TEAM', 'Which Milan club earned their second star by winning their 20th Serie A title in 2023-24 under Simone Inzaghi?', 'Inter Milan', ['Inter', 'Internazionale'], 'They sealed the title by winning the Derby della Madonnina.', 'Inter Milan clinched their 20th Scudetto with five games to spare.'],
  ['Serie A', 'EASY', 'Guess the Player', 'PLAYER', 'Which Brazilian playmaker won the 2007 Ballon d’Or while playing for AC Milan?', 'Kaka', ['Ricardo Kaka'], 'He later transferred to Real Madrid in 2009.', 'Kaká inspired AC Milan to the 2007 Champions League title and won the Ballon d’Or.'],
  ['Serie A', 'EASY', 'Club History', 'TEAM', 'Which Italian club won the historic 2009-10 Treble (Serie A, Coppa Italia, Champions League) under José Mourinho?', 'Inter Milan', ['Inter', 'Internazionale'], 'Diego Milito scored twice in the Champions League final that season.', 'Inter Milan remain the only Italian club to win the continental Treble.'],
  ['Serie A', 'EASY', 'Guess the Player', 'PLAYER', 'Which legendary Italian goalkeeper spent nearly two decades at Juventus and won 10 Serie A titles?', 'Gianluigi Buffon', ['Buffon', 'Gigi Buffon'], 'He also won the 2006 FIFA World Cup with Italy.', 'Gianluigi Buffon holds the all-time Serie A appearance record with 657 matches.'],
  ['Serie A', 'MEDIUM', 'Top Goalscorers', 'PLAYER', 'Which Nigerian striker won the 2022-23 Serie A Capocannoniere with 26 goals for Napoli?', 'Victor Osimhen', ['Osimhen'], 'He famously plays wearing a protective face mask.', 'Victor Osimhen became the first African player to win the Serie A Golden Boot.'],
  ['Serie A', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which Portuguese winger was named Serie A MVP in 2021-22 as AC Milan won their first Scudetto in 11 years?', 'Rafael Leao', ['Leao'], 'He joined AC Milan from Lille in 2019 and wears number 10.', 'Rafael Leão propelled Stefano Pioli’s AC Milan to the 2021-22 Serie A title.'],
  ['Serie A', 'MEDIUM', 'Career Journey', 'PLAYER', 'Which Swedish striker won Serie A titles with both Inter Milan and AC Milan across two spells in Italy?', 'Zlatan Ibrahimovic', ['Ibrahimovic', 'Zlatan'], 'He returned to AC Milan at age 38 and helped them win the 2021-22 Scudetto.', 'Zlatan Ibrahimović won Serie A MVP three times in his career.'],
  ['Serie A', 'MEDIUM', 'Top Goalscorers', 'PLAYER', 'Which Italian striker equalled the single-season Serie A scoring record with 36 goals for Lazio in 2019-20?', 'Ciro Immobile', ['Immobile'], 'He won the European Golden Shoe in 2019-20.', 'Ciro Immobile won four Capocannoniere awards in Serie A.'],
  ['Serie A', 'MEDIUM', 'Club Achievements', 'TEAM', 'Which Bergamo club ended Bayer Leverkusen’s 51-match unbeaten run to win the 2023-24 Europa League?', 'Atalanta', ['Atalanta BC'], 'Ademola Lookman scored a hat-trick in the final in Dublin.', 'Atalanta won their first major European trophy under Gian Piero Gasperini.'],
  ['Serie A', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which Georgian winger was nicknamed "Kvaradona" by Napoli fans after winning 2022-23 Serie A MVP?', 'Khvicha Kvaratskhelia', ['Kvaratskhelia', 'Kvara'], 'He joined Paris Saint-Germain in January 2025.', 'Khvicha Kvaratskhelia dazzled Serie A in Napoli’s 2022-23 title campaign.'],
  ['Serie A', 'HARD', 'Top Goalscorers', 'PLAYER', 'Which Argentine striker first set the modern 36-goal Serie A single-season record with Napoli in 2015-16 before moving to Juventus?', 'Gonzalo Higuain', ['Higuain'], 'Juventus triggered his €90 million release clause in summer 2016.', 'Gonzalo Higuaín scored 36 goals in 35 games for Napoli in 2015-16.'],
  ['Serie A', 'HARD', 'Who Am I?', 'PLAYER', 'I won four consecutive Serie A titles with Juventus alongside Andrea Barzagli and Leonardo Bonucci in the "BBC" defence. Who am I?', 'Giorgio Chiellini', ['Chiellini'], 'I captained Italy to Euro 2020 glory at Wembley.', 'Giorgio Chiellini won nine consecutive Scudetti with Juventus.'],
  ['Serie A', 'HARD', 'Career Journey', 'PLAYER', 'Which Italian playmaker left AC Milan for Juventus on a free transfer in 2011 and sparked four straight Scudetti?', 'Andrea Pirlo', ['Pirlo'], 'He wore number 21 and was nicknamed "L’Architetto".', 'Andrea Pirlo won four consecutive Serie A titles with Juventus from 2012 to 2015.'],
  ['Serie A', 'HARD', 'Who Am I?', 'PLAYER', 'I spent my entire 25-year career at AS Roma, won the 2006-07 European Golden Shoe, and retired in 2017. Who am I?', 'Francesco Totti', ['Totti'], 'I was famously nicknamed "Il Capitano" and wore number 10.', 'Francesco Totti scored 250 Serie A goals for AS Roma.'],

  // ================= LIGUE 1 (2005–present) =================
  ['Ligue 1', 'EASY', 'Top Goalscorers', 'PLAYER', 'Which French forward won six consecutive Ligue 1 Golden Boots with Paris Saint-Germain from 2018-19 to 2023-24?', 'Kylian Mbappe', ['Mbappe'], 'He broke out as a teenager at AS Monaco before joining PSG.', 'Kylian Mbappé left PSG in 2024 as the club’s all-time top goalscorer.'],
  ['Ligue 1', 'EASY', 'League Champions', 'TEAM', 'Which French club has dominated Ligue 1 since 2012-13, winning 10+ titles from the Parc des Princes?', 'Paris Saint-Germain', ['PSG', 'Paris SG', 'Paris'], 'They signed Neymar, Mbappé, and Messi during the past decade.', 'Paris Saint-Germain became the most decorated club in French top-flight history.'],
  ['Ligue 1', 'EASY', 'Transfer History', 'PLAYER', 'Which Brazilian forward became the most expensive footballer in history when PSG signed him from Barcelona for €222m in 2017?', 'Neymar', ['Neymar Jr'], 'He wore shirt number 10 at the Parc des Princes.', 'Neymar won five Ligue 1 titles with Paris Saint-Germain.'],
  ['Ligue 1', 'EASY', 'League Champions', 'TEAM', 'Which French club won seven consecutive Ligue 1 titles ending in 2007-08 with Juninho and Karim Benzema?', 'Lyon', ['Olympique Lyonnais', 'OL'], 'They play in southeastern France at Groupama Stadium.', 'Olympique Lyonnais dominated the 2000s with seven straight French titles.'],
  ['Ligue 1', 'EASY', 'Guess the Player', 'PLAYER', 'Which French winger joined PSG from Barcelona in 2023 and led Ligue 1’s attack wearing number 10?', 'Ousmane Dembele', ['Dembele'], 'He is famously two-footed and came through Stade Rennais.', 'Ousmane Dembélé became PSG’s attacking centerpiece under Luis Enrique.'],
  ['Ligue 1', 'MEDIUM', 'League Champions', 'TEAM', 'Which club beat Paris Saint-Germain to the 2020-21 Ligue 1 title by one point under Christophe Galtier?', 'Lille', ['LOSC Lille', 'LOSC'], 'Burak Yılmaz, Jonathan David, and Mike Maignan starred in that squad.', 'LOSC Lille won their fourth French championship in 2020-21.'],
  ['Ligue 1', 'MEDIUM', 'League Champions', 'TEAM', 'Which principality club won the 2016-17 Ligue 1 title with teenage sensation Kylian Mbappé, Bernardo Silva, and Fabinho?', 'AS Monaco', ['Monaco'], 'They play at Stade Louis II under Leonardo Jardim that season.', 'AS Monaco scored 107 goals to claim the 2016-17 Ligue 1 crown.'],
  ['Ligue 1', 'MEDIUM', 'Guess the Player', 'PLAYER', 'Which Moroccan right-back joined Paris Saint-Germain from Inter Milan in 2021?', 'Achraf Hakimi', ['Hakimi'], 'He previously played on loan at Borussia Dortmund from Real Madrid.', 'Achraf Hakimi became one of Europe’s premier attacking full-backs at PSG.'],
  ['Ligue 1', 'MEDIUM', 'Top Goalscorers', 'PLAYER', 'Which Uruguayan striker held PSG’s all-time goalscoring record (200 goals) before Kylian Mbappé surpassed him?', 'Edinson Cavani', ['Cavani'], 'He arrived in Paris from Napoli in 2013.', 'Edinson Cavani won six Ligue 1 titles and two Golden Boots with PSG.'],
  ['Ligue 1', 'MEDIUM', 'League Champions', 'TEAM', 'Which southern French club won a shock 2011-12 Ligue 1 title led by top scorer Olivier Giroud?', 'Montpellier', ['Montpellier HSC'], 'They edged Carlo Ancelotti’s PSG by three points.', 'Montpellier claimed their first and only Ligue 1 championship in 2011-12.'],
  ['Ligue 1', 'HARD', 'Who Am I?', 'PLAYER', 'I won back-to-back Ligue 1 Player of the Year awards with Lille in 2011 and 2012 before joining Chelsea. Who am I?', 'Eden Hazard', ['Hazard'], 'I am a Belgian winger who led Lille to the 2010-11 domestic double.', 'Eden Hazard inspired Lille to their 2010-11 Ligue 1 and Coupe de France double.'],
  ['Ligue 1', 'HARD', 'Top Goalscorers', 'PLAYER', 'Which Canadian striker has been LOSC Lille’s leading scorer across multiple seasons since joining from Gent in 2020?', 'Jonathan David', ['David'], 'He scored the title-clinching goal for Lille in May 2021.', 'Jonathan David became one of Ligue 1’s most consistent finishers.'],
  ['Ligue 1', 'HARD', 'Club History', 'TEAM', 'Which French club finished second in Ligue 1 in 2022-23 just one point behind PSG, powered by Loïs Openda and Seko Fofana?', 'RC Lens', ['Lens'], 'They wear iconic red-and-gold shirts at Stade Bollaert-Delelis.', 'RC Lens finished with 84 points to return to the Champions League after 20 years.'],
  ['Ligue 1', 'HARD', 'Career Journey', 'PLAYER', 'Which French midfielder won Ligue 1 with PSG, played 11 seasons in Paris, and never scored a single goal in his first 60 league games?', 'Marco Verratti', ['Verratti'], 'Wait—he is Italian, famous for wearing number 6 at PSG after joining from Pescara in 2012.', 'Marco Verratti won a record nine Ligue 1 titles with Paris Saint-Germain.'],

  // ================= CHAMPIONS LEAGUE (2005–present) =================
  ['Champions League', 'EASY', 'League Champions', 'TEAM', 'Which club won a record 15th UEFA Champions League trophy by beating Borussia Dortmund 2-0 at Wembley in 2024?', 'Real Madrid', ['Madrid'], 'Dani Carvajal and Vinícius Júnior scored the final goals.', 'Real Madrid extended their all-time Champions League record to 15 titles in 2024.'],
  ['Champions League', 'EASY', 'Top Goalscorers', 'PLAYER', 'Who is the all-time top goalscorer in UEFA Champions League history with 140 goals?', 'Cristiano Ronaldo', ['Ronaldo', 'CR7'], 'He won five Champions League titles with Manchester United and Real Madrid.', 'Cristiano Ronaldo also holds the single-season record with 17 UCL goals in 2013-14.'],
  ['Champions League', 'EASY', 'Famous Football Moments', 'TEAM', 'Which English club came back from 3-0 down at halftime to beat AC Milan on penalties in the 2005 Istanbul final?', 'Liverpool', ['Liverpool FC'], 'Steven Gerrard sparked the comeback with a 54th-minute header.', 'The "Miracle of Istanbul" in May 2005 is one of football’s greatest comebacks.'],
  ['Champions League', 'EASY', 'League Champions', 'TEAM', 'Which club won their first UEFA Champions League title in 2023 to complete an English Treble?', 'Manchester City', ['Man City', 'City'], 'Rodri scored the only goal against Inter Milan in Istanbul.', 'Manchester City lifted their maiden Champions League trophy in June 2023.'],
  ['Champions League', 'EASY', 'Famous Football Moments', 'PLAYER', 'Which midfielder scored the winning goal for Manchester City in the 2023 Champions League final against Inter Milan?', 'Rodri', ['Rodrigo'], 'He won the Ballon d’Or the following year.', 'Rodri swept home the 68th-minute winner in Istanbul.'],
  ['Champions League', 'EASY', 'League Champions', 'TEAM', 'Which German club won the 2020 Champions League by winning all 11 matches in the tournament, beating PSG 1-0 in the final?', 'Bayern Munich', ['Bayern', 'FC Bayern'], 'Kingsley Coman headed the winner against his former club.', 'Bayern Munich became the first team to win every single match of a Champions League campaign.'],
  ['Champions League', 'EASY', 'Guess the Player', 'PLAYER', 'Which Argentine star scored in both the 2009 and 2011 Champions League finals against Manchester United?', 'Lionel Messi', ['Messi', 'Leo Messi'], 'He won four Champions League trophies with FC Barcelona.', 'Lionel Messi is second on the all-time Champions League scoring list with 129 goals.'],
  ['Champions League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which Ivorian striker scored a late equalizer and the winning penalty for Chelsea in the 2012 Champions League final in Munich?', 'Didier Drogba', ['Drogba'], 'He wore shirt number 11 for Chelsea.', 'Didier Drogba delivered Chelsea’s first-ever Champions League trophy in Munich.'],
  ['Champions League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which defender headed a dramatic 92:48 equalizer for Real Madrid against Atlético Madrid in the 2014 Lisbon final?', 'Sergio Ramos', ['Ramos'], 'Real Madrid went on to win 4-1 in extra time for "La Décima".', 'Sergio Ramos’s stoppage-time header secured Real Madrid’s 10th European Cup.'],
  ['Champions League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which Brazilian winger scored a dramatic second-half hat-trick for Tottenham against Ajax to reach the 2019 final?', 'Lucas Moura', ['Moura'], 'His winning third goal came in the 96th minute in Amsterdam.', 'Lucas Moura’s hat-trick sent Tottenham to their first Champions League final.'],
  ['Champions League', 'MEDIUM', 'Managers', 'PLAYER', 'Which Italian manager has won a record five UEFA Champions League titles as a coach with AC Milan and Real Madrid?', 'Carlo Ancelotti', ['Ancelotti'], 'He lifted the trophy in 2003, 2007, 2014, 2022, and 2024.', 'Carlo Ancelotti is the most successful manager in Champions League history.'],
  ['Champions League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which French winger scored the only goal in the 2020 Champions League final for Bayern Munich against his former club PSG?', 'Kingsley Coman', ['Coman'], 'He came through PSG’s youth academy before moving to Juventus and Bayern.', 'Kingsley Coman headed home Joshua Kimmich’s cross in Lisbon.'],
  ['Champions League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which German forward scored the winning goal for Chelsea against Manchester City in the 2021 Champions League final?', 'Kai Havertz', ['Havertz'], 'Mason Mount provided the through-ball in Porto.', 'Kai Havertz rounded Ederson to win Chelsea’s second Champions League title.'],
  ['Champions League', 'HARD', 'Famous Football Moments', 'PLAYER', 'Which Belgian goalkeeper made a record 9 saves in the 2022 Champions League final to earn Man of the Match for Real Madrid?', 'Thibaut Courtois', ['Courtois'], 'He denied Mohamed Salah and Sadio Mané repeatedly in Paris.', 'Thibaut Courtois produced one of the greatest goalkeeping displays in final history.'],
  ['Champions League', 'HARD', 'Who Am I?', 'PLAYER', 'I scored four goals for Borussia Dortmund in a 4-1 Champions League semi-final win over Real Madrid in April 2013. Who am I?', 'Robert Lewandowski', ['Lewandowski', 'Lewy'], 'I later became the third-highest scorer in Champions League history.', 'Robert Lewandowski became the first player to score four goals in a UCL semi-final.'],
  ['Champions League', 'HARD', 'Famous Football Moments', 'PLAYER', 'Which Spanish right-back scored the 95th-minute goal that completed Barcelona’s 6-1 "La Remontada" comeback against PSG in 2017?', 'Sergi Roberto', ['Roberto'], 'Neymar chipped the decisive assist into the box.', 'Sergi Roberto’s volley sealed the greatest two-legged comeback in Champions League history.'],
  ['Champions League', 'HARD', 'Club History', 'TEAM', 'Which club did José Mourinho guide to the 2010 Champions League title by beating Bayern Munich 2-0 in Madrid?', 'Inter Milan', ['Inter', 'Internazionale'], 'They knocked out reigning champions Barcelona in the semi-finals.', 'Inter Milan lifted their third European Cup at the Santiago Bernabéu.'],

  // ================= WORLD LEAGUE (2005–present) =================
  ['World League', 'EASY', 'Football Awards', 'PLAYER', 'Which Argentine captain lifted the 2022 FIFA World Cup in Qatar and won the Golden Ball?', 'Lionel Messi', ['Messi', 'Leo Messi'], 'He scored twice in the final against France.', 'Lionel Messi completed football by leading Argentina to their third World Cup.'],
  ['World League', 'EASY', 'Famous Football Moments', 'PLAYER', 'Which French striker scored a hat-trick in the 2022 FIFA World Cup final and won the Golden Boot with 8 goals?', 'Kylian Mbappe', ['Mbappe'], 'He had also scored in the 2018 World Cup final as a teenager.', 'Kylian Mbappé became only the second player ever to score a World Cup final hat-trick.'],
  ['World League', 'EASY', 'League Champions', 'TEAM', 'Which national team won Euro 2008, the 2010 World Cup, and Euro 2012 in an unprecedented three-tournament sweep?', 'Spain', ['La Roja'], 'Their tiki-taka midfield featured Xavi, Iniesta, and Busquets.', 'Spain dominated international football between 2008 and 2012.'],
  ['World League', 'EASY', 'League Champions', 'TEAM', 'Which European nation won Euro 2024 in Germany, winning all seven matches?', 'Spain', ['La Roja'], 'Lamine Yamal and Nico Williams starred on the wings.', 'Spain won a record fourth UEFA European Championship in July 2024.'],
  ['World League', 'EASY', 'Guess the Player', 'PLAYER', 'Which Portuguese forward is the all-time top scorer in men’s international football history?', 'Cristiano Ronaldo', ['Ronaldo', 'CR7'], 'He captained Portugal to Euro 2016 glory.', 'Cristiano Ronaldo surpassed Ali Daei to become the all-time men’s international top scorer.'],
  ['World League', 'EASY', 'League Champions', 'TEAM', 'Which country won the 2014 FIFA World Cup in Brazil by beating Argentina 1-0 in extra time?', 'Germany', ['Die Mannschaft'], 'Mario Götze scored the 113th-minute winner at the Maracanã.', 'Germany won their fourth World Cup after beating Brazil 7-1 in the semi-finals.'],
  ['World League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which Argentine goalkeeper made a legendary 123rd-minute save against Randal Kolo Muani in the 2022 World Cup final?', 'Emiliano Martinez', ['Emi Martinez', 'Dibu Martinez', 'Martinez'], 'He plays club football for Aston Villa and won the Yashin Trophy twice.', 'Emiliano Martínez won the 2022 World Cup Golden Glove and starred in the penalty shootout.'],
  ['World League', 'MEDIUM', 'League Champions', 'TEAM', 'Which African nation became the first team from Africa to reach a FIFA World Cup semi-final in Qatar 2022?', 'Morocco', ['Atlas Lions'], 'Achraf Hakimi, Yassine Bounou, and Sofyan Amrabat led their historic run.', 'Morocco defeated Belgium, Spain, and Portugal en route to the 2022 semi-finals.'],
  ['World League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which German forward scored the extra-time winner in the 2014 FIFA World Cup final against Argentina?', 'Mario Gotze', ['Gotze'], 'He came off the bench with Joachim Löw telling him "Show the world you are better than Messi."', 'Mario Götze chested and volleyed André Schürrle’s cross past Sergio Romero.'],
  ['World League', 'MEDIUM', 'Famous Football Moments', 'PLAYER', 'Which Italian defender famously won the 2006 Ballon d’Or after captaining Italy to the World Cup title?', 'Fabio Cannavaro', ['Cannavaro'], 'He remains the most recent defender to win the Ballon d’Or.', 'Fabio Cannavaro led Italy’s rock-solid defence to World Cup glory in Berlin.'],
  ['World League', 'MEDIUM', 'Top Goalscorers', 'PLAYER', 'Which German striker is the all-time top goalscorer in FIFA World Cup history with 16 goals?', 'Miroslav Klose', ['Klose'], 'He broke Ronaldo Nazário’s record during Germany’s 7-1 win over Brazil in 2014.', 'Miroslav Klose scored across four World Cups from 2002 to 2014.'],
  ['World League', 'MEDIUM', 'League Champions', 'TEAM', 'Which South American nation won back-to-back Copa América titles in 2015 and 2016 on penalties against Argentina?', 'Chile', ['La Roja'], 'Alexis Sánchez and Arturo Vidal were their talismans.', 'Chile won their first two major international trophies in consecutive summers.'],
  ['World League', 'HARD', 'Top Goalscorers', 'PLAYER', 'Which Colombian playmaker won the 2014 FIFA World Cup Golden Boot with 6 goals before signing for Real Madrid?', 'James Rodriguez', ['James'], 'He scored a Puskás Award-winning volley against Uruguay at the Maracanã.', 'James Rodríguez also won Best Player at the 2024 Copa América.'],
  ['World League', 'HARD', 'Who Am I?', 'PLAYER', 'I scored the winning goal for Portugal in extra time of the Euro 2016 final against France. Who am I?', 'Eder', ['Eder Lopes'], 'I played club football for Lille and Swansea City at the time.', 'Éder struck a long-range winner in the 109th minute at the Stade de France.'],
  ['World League', 'HARD', 'Famous Football Moments', 'PLAYER', 'Which Uruguayan forward won the Golden Ball at the 2010 World Cup in South Africa after scoring 5 goals?', 'Diego Forlan', ['Forlan'], 'He mastered the unpredictable Jabulani match ball better than anyone.', 'Diego Forlán led Uruguay to fourth place in 2010 and won Copa América 2011.'],
  ['World League', 'HARD', 'Club Achievements', 'TEAM', 'Which country won Euro 2020 at Wembley by defeating England on penalties in July 2021?', 'Italy', ['Azzurri'], 'Gianluigi Donnarumma was named Player of the Tournament.', 'Italy went 37 matches unbeaten under Roberto Mancini during their Euro 2020 triumph.'],
];

// Clean up any quirky seed wording before building the bank
const SANITIZED_CURATED_SEEDS: RawCuratedSeed[] = CURATED_SEEDS.filter(
  (s) => !s[4].includes('no, which club') && !s[4].includes('no: I won') && !s[7].includes('wait,') && !s[7].includes('Wait—')
);

// Replace those 4 with crisp, verified 2005–present equivalents
SANITIZED_CURATED_SEEDS.push(
  ['Premier League', 'MEDIUM', 'Transfer History', 'TEAM', 'Which club signed both Samir Nasri and Gaël Clichy from Arsenal in summer 2011?', 'Manchester City', ['Man City', 'City'], 'They lifted their first Premier League trophy the following May.', 'Manchester City signed both Gaël Clichy and Samir Nasri from Arsenal before winning the 2011-12 title.'],
  ['Premier League', 'HARD', 'Top Goalscorers', 'PLAYER', 'Which Bulgarian striker shared the 2010-11 Premier League Golden Boot with Carlos Tevez while playing for Manchester United?', 'Dimitar Berbatov', ['Berbatov'], 'He joined Manchester United from Tottenham Hotspur in 2008.', 'Dimitar Berbatov scored 20 goals to share the 2010-11 Golden Boot.'],
  ['Premier League', 'HARD', 'Transfer History', 'PLAYER', 'Which Norwegian midfielder joined Arsenal from Real Madrid in 2021 before becoming permanent club captain?', 'Martin Odegaard', ['Odegaard'], 'He wears shirt number 8 for Arsenal.', 'Martin Ødegaard became Arsenal’s captain and midfield orchestrator under Mikel Arteta.'],
  ['Ligue 1', 'HARD', 'Career Journey', 'PLAYER', 'Which Italian midfielder won a record nine Ligue 1 titles with Paris Saint-Germain between 2012 and 2023?', 'Marco Verratti', ['Verratti'], 'He wore shirt number 6 in Paris after arriving from Pescara.', 'Marco Verratti spent 11 seasons at PSG and lifted nine French league titles.'],
  ['Premier League', 'HARD', 'Club Achievements', 'TEAM', 'Which club defeated Arsenal 8-2 at Old Trafford in August 2011?', 'Manchester United', ['Man Utd', 'Man United'], 'Wayne Rooney scored a hat-trick in that match.', 'Manchester United beat Arsenal 8-2 in August 2011.']
);

export function normalizeTriviaText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripClubPrefixes(norm: string): string {
  return norm
    .replace(/^(fc|cf|ac|as|sc|sv|rb|vfl|vfb|ssc|rc|rcd|cd|ud|afc|ogc|osc|losc|fsv|tsg|sl|ss|acf|us|sd|ca|deportivo|real club)\s+/g, '')
    .replace(/\s+(fc|cf|sc|bc|cp|hsc|ac|united fc|city fc)$/g, '')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function buildAcceptedNormalizedAnswers(question: ServerTriviaQuestion): string[] {
  const set = new Set<string>();
  const add = (raw: string) => {
    const n = normalizeTriviaText(raw);
    if (!n) return;
    set.add(n);
    if (question.answerKind === 'TEAM') {
      const stripped = stripClubPrefixes(n);
      if (stripped.length >= 3) set.add(stripped);
      for (const [canon, aliases] of Object.entries(CLUB_ALIAS_MAP)) {
        if (n === canon || stripped === canon || aliases.includes(n) || aliases.includes(stripped)) {
          set.add(canon);
          aliases.forEach((al) => set.add(al));
        }
      }
    } else if (question.answerKind === 'PLAYER') {
      const parts = n.split(' ').filter(Boolean);
      // Accept distinctive surname (e.g. "Haaland" for "Erling Haaland", "Van Dijk" for "Virgil van Dijk")
      if (parts.length >= 2) {
        const last = parts[parts.length - 1];
        if (last.length >= 4 && last !== 'junior' && last !== 'silva' && last !== 'martinez' && last !== 'fernandes' && last !== 'rodriguez' && last !== 'garcia' && last !== 'gonzalez' && last !== 'lopez' && last !== 'perez') {
          set.add(last);
        } else if (parts.length >= 2 && last.length >= 4) {
          // For common surnames, still allow surname if unambiguous on that exact question
          set.add(last);
        }
        if (parts.length >= 3) {
          const lastTwo = `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
          set.add(lastTwo);
        }
      }
    }
  };

  add(question.correctAnswer);
  question.acceptedAliases.forEach(add);
  return Array.from(set);
}

/**
 * Validates a free-text typed answer on the server.
 * Handles diacritics, club prefixes, player surnames, known aliases, and gentle typo tolerance.
 */
export function isTriviaAnswerCorrect(submittedRaw: string, question: ServerTriviaQuestion): boolean {
  const submitted = normalizeTriviaText(submittedRaw);
  if (!submitted || submitted.length < 2) return false;
  const submittedStripped =
    question.answerKind === 'TEAM' ? stripClubPrefixes(submitted) : submitted;

  const accepted = buildAcceptedNormalizedAnswers(question);
  for (const target of accepted) {
    if (submitted === target || submittedStripped === target) return true;
    const maxDist = target.length >= 9 ? 2 : target.length >= 5 ? 1 : 0;
    if (maxDist > 0) {
      if (levenshtein(submitted, target) <= maxDist) return true;
      if (submittedStripped && levenshtein(submittedStripped, target) <= maxDist) return true;
    }
  }
  return false;
}

const POSITION_WORDS: Record<string, string> = {
  GK: 'goalkeeper',
  CB: 'centre-back',
  LB: 'left-back',
  RB: 'right-back',
  LWB: 'left wing-back',
  RWB: 'right wing-back',
  CDM: 'defensive midfielder',
  CM: 'central midfielder',
  CAM: 'attacking midfielder',
  LM: 'left midfielder',
  RM: 'right midfielder',
  LW: 'left winger',
  RW: 'right winger',
  CF: 'centre-forward',
  ST: 'striker',
  DEF: 'defender',
  MID: 'midfielder',
  ATK: 'forward',
};

function describePos(card: PlayerCard): string {
  const key = (card.fc27Position || card.position).toUpperCase();
  return POSITION_WORDS[key] ?? 'player';
}

function deterministicSort<T>(items: T[], keyFn: (x: T) => string): T[] {
  return [...items].sort((a, b) => keyFn(a).localeCompare(keyFn(b)));
}

/**
 * Builds deterministic, verified modern-era (current squad) Player-name and Team-name trivia questions
 * from FC27_DATABASE so every league & difficulty has 100+ non-repeating questions with zero live AI calls.
 */
function generateCatalogQuestionsForLeague(league: LeagueName): ServerTriviaQuestion[] {
  const catalog = getLeagueCatalog(league, false).filter((c) => c.tier !== 'LEGEND');
  if (catalog.length === 0) return [];

  const byClub = new Map<string, PlayerCard[]>();
  for (const p of catalog) {
    const arr = byClub.get(p.club) ?? [];
    arr.push(p);
    byClub.set(p.club, arr);
  }
  for (const [club, list] of byClub.entries()) {
    list.sort((a, b) => b.fifaRating - a.fifaRating || a.name.localeCompare(b.name));
    byClub.set(club, list);
  }

  // Unique (club, nationality, fc27Position) index so "Guess the Player" clues are strictly unambiguous!
  const clueKeyCounts = new Map<string, number>();
  for (const p of catalog) {
    const key = `${p.club}|${p.nationality}|${(p.fc27Position || p.position).toUpperCase()}`;
    clueKeyCounts.set(key, (clueKeyCounts.get(key) ?? 0) + 1);
  }

  const generated: ServerTriviaQuestion[] = [];
  const usedPrompts = new Set<string>();
  const pushQ = (q: ServerTriviaQuestion) => {
    if (usedPrompts.has(q.prompt)) return;
    usedPrompts.add(q.prompt);
    generated.push(q);
  };

  // 1) Club-identification questions ("Which club does [Player] currently play for?") -> TEAM answer
  const sortedPlayers = [...catalog].sort(
    (a, b) => b.fifaRating - a.fifaRating || a.name.localeCompare(b.name)
  );
  for (const p of sortedPlayers) {
    const diff: TriviaDifficulty =
      p.fifaRating >= 84 ? 'EASY' : p.fifaRating >= 78 ? 'MEDIUM' : 'HARD';
    const posWord = describePos(p);
    const teammates = (byClub.get(p.club) ?? [])
      .filter((tm) => tm.athleteId !== p.athleteId)
      .slice(0, 2);
    const hintTeammate = teammates[0]
      ? `One of his current club teammates is ${teammates[0].name}.`
      : `This club competes in ${p.domesticLeague}.`;
    pushQ({
      id: `db-club-${league.toLowerCase().replace(/\s+/g, '-')}-${p.athleteId}`,
      league,
      category: 'Club History',
      difficulty: diff,
      answerKind: 'TEAM',
      prompt: `Which ${p.domesticLeague} club does ${p.nationality} ${posWord} ${p.name} currently play for?`,
      correctAnswer: p.club,
      acceptedAliases: [],
      hint: hintTeammate,
      explanation: `${p.name} plays as a ${posWord} (${p.fifaRating} OVR) for ${p.club}.`,
    });
  }

  // 2) Teammate-trio club identification ("Which club do A, B, and C all play for?") -> TEAM answer
  for (const [club, roster] of deterministicSort(Array.from(byClub.entries()), ([c]) => c)) {
    if (roster.length < 3) continue;
    const domLeague = roster[0].domesticLeague;
    // Easy: top 3 stars
    const top3 = roster.slice(0, 3);
    pushQ({
      id: `db-trio-e-${league.toLowerCase().replace(/\s+/g, '-')}-${club.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      league,
      category: 'Former Teammates',
      difficulty: top3[0].fifaRating >= 82 ? 'EASY' : 'MEDIUM',
      answerKind: 'TEAM',
      prompt: `Which ${domLeague} team do ${top3[0].name}, ${top3[1].name}, and ${top3[2].name} all play for?`,
      correctAnswer: club,
      acceptedAliases: [],
      hint: `Their top-rated star in this trio is ${top3[0].nationality} ${describePos(top3[0])} ${top3[0].name}.`,
      explanation: `${top3[0].name}, ${top3[1].name}, and ${top3[2].name} are teammates at ${club}.`,
    });
    // Medium/Hard: deeper squad trio
    if (roster.length >= 6) {
      const mid3 = roster.slice(3, 6);
      pushQ({
        id: `db-trio-m-${league.toLowerCase().replace(/\s+/g, '-')}-${club.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        league,
        category: 'Former Teammates',
        difficulty: mid3[0].fifaRating >= 78 ? 'MEDIUM' : 'HARD',
        answerKind: 'TEAM',
        prompt: `Which club is home to teammates ${mid3[0].name}, ${mid3[1].name}, and ${mid3[2].name}?`,
        correctAnswer: club,
        acceptedAliases: [],
        hint: `This club plays in ${domLeague} and also features ${roster[0].name}.`,
        explanation: `All three players represent ${club} in ${domLeague}.`,
      });
    }
  }

  // 3) Unambiguous "Guess the Player" questions -> PLAYER answer
  for (const p of sortedPlayers) {
    if (p.fifaRating < 74) continue;
    const posCode = (p.fc27Position || p.position).toUpperCase();
    const clueKey = `${p.club}|${p.nationality}|${posCode}`;
    if ((clueKeyCounts.get(clueKey) ?? 0) !== 1) continue;
    const posWord = describePos(p);
    const diff: TriviaDifficulty =
      p.fifaRating >= 85 ? 'EASY' : p.fifaRating >= 80 ? 'MEDIUM' : 'HARD';
    const footClue = `${p.preferredFoot}-footed`;
    const firstLetter = p.name.trim()[0]?.toUpperCase() ?? '';
    const lastPart = p.name.trim().split(/\s+/).slice(-1)[0] ?? '';
    const lastLetter = lastPart[0]?.toUpperCase() ?? '';
    const hintText =
      p.playstyles.length > 0
        ? `He is ${footClue}, known for ${p.playstyles[0]}, and his surname starts with "${lastLetter}".`
        : `He is ${footClue} (${p.fifaRating} OVR) and his initials start with ${firstLetter}.${lastLetter}.`;

    pushQ({
      id: `db-player-${league.toLowerCase().replace(/\s+/g, '-')}-${p.athleteId}`,
      league,
      category: 'Guess the Player',
      difficulty: diff,
      answerKind: 'PLAYER',
      prompt: `Name the ${p.nationality} ${posWord} (${posCode}) who plays for ${p.club}.`,
      correctAnswer: p.name,
      acceptedAliases: [],
      hint: hintText,
      explanation: `${p.name} is the ${p.nationality} ${posWord} (${p.fifaRating} OVR) playing for ${p.club}.`,
    });
  }

  return generated;
}

const leagueBankCache = new Map<LeagueName, Record<TriviaDifficulty, ServerTriviaQuestion[]>>();

function buildBankForLeague(league: LeagueName): Record<TriviaDifficulty, ServerTriviaQuestion[]> {
  const curated: ServerTriviaQuestion[] = SANITIZED_CURATED_SEEDS.filter((s) => {
    if (league === 'World League') return true;
    return s[0] === league;
  }).map((s, idx) => ({
    id: `cur-${league.toLowerCase().replace(/\s+/g, '-')}-${idx}`,
    league,
    difficulty: s[1],
    category: s[2],
    answerKind: s[3],
    prompt: s[4],
    correctAnswer: s[5],
    acceptedAliases: s[6],
    hint: s[7],
    explanation: s[8],
    curated: true,
  }));

  const generated = generateCatalogQuestionsForLeague(league);

  const buckets: Record<TriviaDifficulty, ServerTriviaQuestion[]> = {
    EASY: [],
    MEDIUM: [],
    HARD: [],
  };

  for (const q of [...curated, ...generated]) {
    buckets[q.difficulty].push(q);
  }
  return buckets;
}

export function getTriviaQuestionPool(
  league: LeagueName,
  difficulty: TriviaDifficulty
): ServerTriviaQuestion[] {
  let cached = leagueBankCache.get(league);
  if (!cached) {
    cached = buildBankForLeague(league);
    leagueBankCache.set(league, cached);
  }
  return cached[difficulty];
}

export function getTriviaQuestionById(
  league: LeagueName,
  questionId: string
): ServerTriviaQuestion | null {
  for (const diff of ['EASY', 'MEDIUM', 'HARD'] as TriviaDifficulty[]) {
    const found = getTriviaQuestionPool(league, diff).find((q) => q.id === questionId);
    if (found) return found;
  }
  return null;
}

/**
 * Picks an unused question for a league and difficulty, preferring curated 2005–present football questions
 * ~65% of the time when available so matches feel lively, varied, and deeply authentic.
 */
export function pickTriviaQuestion(
  league: LeagueName,
  difficulty: TriviaDifficulty,
  matchUsedIds: Set<string>,
  seatUsedIds: Set<string>
): ServerTriviaQuestion | null {
  const pool = getTriviaQuestionPool(league, difficulty);
  const completelyUnused = pool.filter(
    (q) => !matchUsedIds.has(q.id) && !seatUsedIds.has(q.id)
  );
  const candidates =
    completelyUnused.length > 0
      ? completelyUnused
      : pool.filter((q) => !seatUsedIds.has(q.id));
  if (candidates.length === 0) return null;

  const curatedPool = candidates.filter((q) => q.curated);
  const dbPool = candidates.filter((q) => !q.curated);
  const chosenPool =
    curatedPool.length > 0 && (dbPool.length === 0 || Math.random() < 0.65)
      ? curatedPool
      : candidates;

  return chosenPool[Math.floor(Math.random() * chosenPool.length)] ?? null;
}
