import { getLeagueCatalog, getLeagueLegends, type PlayerCard } from '../data/gddData.ts';
import { normalizeNationalityName } from '../data/playerMetadata.ts';
import type { TriviaAnswerKind, TriviaDifficulty } from '../config/triviaConfig.ts';
import type { ServerTriviaQuestion } from './triviaQuestionBank.ts';

/**
 * Server-only FIFA World Cup Trivia Question Bank (1930–2026).
 * Strictly World Cup focused:
 *  - ~165+ curated, factually verified tournament history questions (champions, finals,
 *    Golden Boot/Ball/Glove, Best Young Player, records, hosts, debutants, iconic moments),
 *    updated through the 2026 FIFA World Cup.
 *  - Dynamic, unambiguous squad & Legend questions built strictly from the verified
 *    2026 FIFA World Cup 658-player deck and 73 retired-international WC champion Legends.
 */

type RawWcSeed = [
  difficulty: TriviaDifficulty,
  category: string,
  answerKind: TriviaAnswerKind,
  prompt: string,
  correctAnswer: string,
  acceptedAliases: string[],
  hint: string,
  explanation: string,
];

const CURATED_WORLD_CUP_SEEDS: RawWcSeed[] = [
  // ======================== 2026 FIFA WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 2026 FIFA World Cup by defeating Argentina 1–0 after extra time in the final?', 'Spain', ['La Roja'], 'They lifted their second World Cup trophy after winning in South Africa in 2010.', 'Spain beat Argentina 1–0 AET at MetLife Stadium to capture their second FIFA World Cup title.'],
  ['EASY', 'World Cup Finals', 'PLAYER', 'Who scored Spain’s extra-time winning goal in the 2026 FIFA World Cup final against Argentina?', 'Ferran Torres', ['Torres'], 'The Barcelona forward struck in the 106th minute in New Jersey.', 'Ferran Torres netted the 106th-minute winner as Spain defeated Argentina 1–0 after extra time.'],
  ['EASY', 'Golden Boot', 'PLAYER', 'Which French superstar won the 2026 FIFA World Cup Golden Boot with 10 goals?', 'Kylian Mbappé', ['Mbappe', 'Kylian Mbappe'], 'He claimed his second consecutive World Cup Golden Boot after scoring 8 in Qatar 2022.', 'Kylian Mbappé scored 10 goals in 2026 to take his second straight Golden Boot.'],
  ['EASY', 'World Cup Records', 'PLAYER', 'Who became the all-time leading goalscorer in men’s FIFA World Cup history during the 2026 tournament with 22 career goals?', 'Kylian Mbappé', ['Mbappe', 'Kylian Mbappe'], 'He surpassed Miroslav Klose’s record of 16 goals across his third World Cup.', 'Kylian Mbappé reached 22 lifetime World Cup goals across 2018, 2022, and 2026.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Which Spanish midfielder won the Golden Ball as best player of the 2026 FIFA World Cup?', 'Rodri', ['Rodrigo'], 'He also won Euro 2024 Player of the Tournament and the 2024 Ballon d’Or.', 'Rodri anchored Spain’s midfield to claim the 2026 World Cup Golden Ball.'],
  ['EASY', 'Golden Glove', 'PLAYER', 'Which Spanish goalkeeper won the Golden Glove at the 2026 FIFA World Cup?', 'Unai Simón', ['Unai Simon', 'Simon'], 'He is the longtime first-choice goalkeeper for Athletic Club and La Roja.', 'Unai Simón earned the 2026 World Cup Golden Glove as Spain lifted the trophy.'],
  ['MEDIUM', 'Young Player', 'PLAYER', 'Which young Spanish centre-back won the Best Young Player award at the 2026 FIFA World Cup?', 'Pau Cubarsí', ['Pau Cubarsi', 'Cubarsi'], 'The teenage La Masia defender broke into FC Barcelona’s starting XI before turning 18.', 'Pau Cubarsí won Best Young Player at the 2026 World Cup during Spain’s title run.'],
  ['MEDIUM', 'World Cup Finals', 'TEAM', 'Which team finished as runners-up to Spain at the 2026 FIFA World Cup?', 'Argentina', ['La Albiceleste'], 'They entered the tournament as defending world champions from Qatar 2022.', 'Argentina fell 1–0 to Spain in extra time at MetLife Stadium in the 2026 final.'],
  ['MEDIUM', 'Third-Place Match', 'TEAM', 'Which nation won the third-place match at the 2026 FIFA World Cup by beating France 6–4 in Miami?', 'England', ['Three Lions'], 'Under manager Thomas Tuchel, they won the 10-goal thriller at Hard Rock Stadium.', 'England claimed third place at the 2026 World Cup, defeating France 6–4 in Miami Gardens.'],
  ['EASY', 'World Cup Hosts', 'TEAM', 'Alongside the United States and Canada, which country co-hosted the expanded 48-team 2026 FIFA World Cup?', 'Mexico', ['El Tri'], 'It became the first nation ever to host or co-host three men’s World Cups.', 'Mexico co-hosted 2026 after previously staging the tournament in 1970 and 1986.'],
  ['HARD', 'World Cup Debutants', 'TEAM', 'Which tiny Caribbean nation coached by Dick Advocaat made its historic FIFA World Cup debut in 2026 with defender Armando Obispo?', 'Curaçao', ['Curacao', 'Netherlands Antilles'], 'It is one of the smallest nations by population ever to qualify for a World Cup.', 'Curaçao qualified for the first time in 2026 and played in Group E.'],
  ['HARD', 'World Cup Debutants', 'TEAM', 'Which West African island nation featuring defender Logan Costa and striker Dailon Livramento made its FIFA World Cup debut in 2026?', 'Cape Verde', ['Cabo Verde', 'Cape Verde Islands'], 'Their national team is nicknamed the Blue Sharks.', 'Cape Verde reached its first-ever FIFA World Cup finals in 2026.'],
  ['MEDIUM', 'World Cup Debutants', 'TEAM', 'Which Central Asian nation anchored by centre-back Abdukodir Khusanov qualified for its first FIFA World Cup in 2026?', 'Uzbekistan', [], 'Their star defender moved to Manchester City before the tournament.', 'Uzbekistan earned a historic maiden World Cup qualification for 2026.'],
  ['MEDIUM', 'World Cup Debutants', 'TEAM', 'Which Middle Eastern nation led by winger Mousa Al Tamari reached its first-ever FIFA World Cup in 2026?', 'Jordan', [], 'They finished runners-up at the 2023 AFC Asian Cup before qualifying.', 'Jordan made their historic FIFA World Cup debut at the 2026 tournament.'],

  // ======================== 2022 QATAR WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 2022 FIFA World Cup in Qatar, defeating France on penalties in the final?', 'Argentina', ['La Albiceleste'], 'Lionel Messi finally lifted the trophy in Lusail to earn their third star.', 'Argentina beat France 4–2 on penalties after a 3–3 thriller in the 2022 final.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Who won the Golden Ball at the 2022 FIFA World Cup to become the first player to win the award twice?', 'Lionel Messi', ['Messi'], 'He scored seven goals in Qatar, including two in the final.', 'Lionel Messi won the Golden Ball in both 2014 and 2022.'],
  ['EASY', 'Golden Boot', 'PLAYER', 'Who won the 2022 FIFA World Cup Golden Boot with 8 goals, including a hat-trick in the final?', 'Kylian Mbappé', ['Mbappe', 'Kylian Mbappe'], 'He became only the second man ever to score a hat-trick in a World Cup final.', 'Kylian Mbappé finished with 8 goals at Qatar 2022, one ahead of Lionel Messi.'],
  ['EASY', 'Golden Glove', 'PLAYER', 'Which Argentine goalkeeper won the 2022 FIFA World Cup Golden Glove after saving Randal Kolo Muani in the 123rd minute?', 'Emiliano Martínez', ['Emi Martinez', 'Dibu Martinez', 'Emiliano Martinez'], 'Nicknamed "Dibu", he also stopped Kingsley Coman in the shootout.', 'Emiliano Martínez delivered one of the greatest saves in World Cup final history.'],
  ['MEDIUM', 'Young Player', 'PLAYER', 'Which Argentine midfielder won the Best Young Player award at the 2022 FIFA World Cup?', 'Enzo Fernández', ['Enzo Fernandez', 'Enzo'], 'He curled in a memorable group-stage strike against Mexico before joining Chelsea.', 'Enzo Fernández shone in midfield as Argentina won the 2022 World Cup.'],
  ['EASY', 'Historic Runs', 'TEAM', 'Which African nation became the first team from Africa to reach a FIFA World Cup semi-final in 2022?', 'Morocco', ['Atlas Lions'], 'Achraf Hakimi, Yassine Bounou, and Sofyan Amrabat powered their run past Spain and Portugal.', 'Morocco finished fourth in Qatar 2022, making history for Africa.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which Argentine winger scored a goal and won a penalty in the first half of the 2022 World Cup final?', 'Ángel Di María', ['Angel Di Maria', 'Di Maria'], 'Nicknamed "El Fideo", he also scored the winner in the 2021 Copa América final.', 'Ángel Di María starred in the 2022 final before retiring from international play in 2024.'],
  ['HARD', 'Third-Place Match', 'PLAYER', 'Which Croatian attacker scored the winning goal in the 2022 World Cup third-place match against Morocco?', 'Mislav Oršić', ['Mislav Orsic', 'Orsic'], 'He curled a right-footed strike in off the far post while playing for Dinamo Zagreb.', 'Mislav Oršić scored the decisive goal in Croatia’s 2–1 win over Morocco.'],
  ['HARD', 'World Cup Records', 'TEAM', 'Which Asian nation defeated both Germany and Spain 2–1 in the same group at the 2022 World Cup?', 'Japan', ['Samurai Blue'], 'Ritsu Dōan and Ao Tanaka struck in their dramatic victory over Spain.', 'Japan topped Group E ahead of Spain and Germany at Qatar 2022.'],
  ['MEDIUM', 'World Cup Upsets', 'TEAM', 'Which nation ended Argentina’s 36-match unbeaten run by beating them 2–1 in the opening group game of Qatar 2022?', 'Saudi Arabia', ['Green Falcons'], 'Salem Al-Dawsari scored a stunning curling winner in the second half.', 'Saudi Arabia stunned eventual champions Argentina 2–1 in Lusail.'],
  ['HARD', 'Golden Boot', 'PLAYER', 'Which French striker became France’s then all-time men’s top scorer during the 2022 World Cup round of 16 against Poland?', 'Olivier Giroud', ['Giroud'], 'He surpassed Thierry Henry’s mark of 51 international goals with a sharp turn and finish.', 'Olivier Giroud scored four goals at Qatar 2022, including the quarter-final winner vs England.'],
  ['HARD', 'Historic Runs', 'PLAYER', 'Which Moroccan goalkeeper saved penalties from Carlos Soler and Sergio Busquets in the 2022 round of 16 shootout against Spain?', 'Yassine Bounou', ['Bono', 'Bounou'], 'He kept Spain scoreless in the shootout at Education City Stadium.', 'Yassine Bounou became a national hero as Morocco beat Spain on penalties.'],

  // ======================== 2018 RUSSIA WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 2018 FIFA World Cup in Russia by beating Croatia 4–2 in the final?', 'France', ['Les Bleus'], 'Didier Deschamps became only the third man to win the World Cup as both player and manager.', 'France lifted their second World Cup trophy in Moscow in 2018.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Which Croatian midfielder won the 2018 FIFA World Cup Golden Ball?', 'Luka Modrić', ['Luka Modric', 'Modric'], 'He captained his nation to its first-ever World Cup final appearance.', 'Luka Modrić claimed the 2018 Golden Ball and went on to win the Ballon d’Or.'],
  ['EASY', 'Golden Boot', 'PLAYER', 'Which English striker won the 2018 FIFA World Cup Golden Boot with 6 goals?', 'Harry Kane', ['Kane'], 'He scored a hat-trick against Panama in the group stage in Nizhny Novgorod.', 'Harry Kane became the second Englishman after Gary Lineker to win the Golden Boot.'],
  ['EASY', 'Young Player', 'PLAYER', 'Which 19-year-old French forward won Best Young Player at the 2018 FIFA World Cup?', 'Kylian Mbappé', ['Mbappe', 'Kylian Mbappe'], 'He became the first teenager since Pelé to score in a World Cup final.', 'Kylian Mbappé netted four goals at Russia 2018 as France won the title.'],
  ['MEDIUM', 'Golden Glove', 'PLAYER', 'Which Belgian goalkeeper won the Golden Glove at the 2018 FIFA World Cup?', 'Thibaut Courtois', ['Courtois'], 'He produced a brilliant late save against Neymar in Belgium’s quarter-final win over Brazil.', 'Thibaut Courtois helped Belgium earn their best-ever finish, third place, in 2018.'],
  ['MEDIUM', 'World Cup Captains', 'PLAYER', 'Which goalkeeper captained France to glory at the 2018 FIFA World Cup?', 'Hugo Lloris', ['Lloris'], 'He spent more than a decade guarding the net for Tottenham Hotspur.', 'Hugo Lloris lifted the trophy in Moscow and retired as France’s caps leader.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which French right-back scored a stunning outside-of-the-boot volley against Argentina in the 2018 World Cup round of 16?', 'Benjamin Pavard', ['Pavard'], 'His strike won the Goal of the Tournament award in Russia.', 'Benjamin Pavard’s sweeping volley helped France edge Argentina 4–3.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which French forward scored from the penalty spot and won Player of the Match in the 2018 World Cup final?', 'Antoine Griezmann', ['Griezmann'], 'He celebrated his trademark "Take the L" dance at Luzhniki Stadium.', 'Antoine Griezmann finished with 4 goals and 2 assists at Russia 2018.'],
  ['HARD', 'Third-Place Match', 'TEAM', 'Which nation defeated England 2–0 to finish third at the 2018 FIFA World Cup?', 'Belgium', ['Red Devils'], 'Thomas Meunier and Eden Hazard scored in Saint Petersburg.', 'Belgium recorded their highest-ever World Cup finish in 2018.'],
  ['HARD', 'World Cup Upsets', 'TEAM', 'Which nation knocked defending champions Germany out of the 2018 World Cup group stage with a 2–0 win in Kazan?', 'South Korea', ['Korea Republic'], 'Kim Young-gwon and Son Heung-min scored deep in second-half stoppage time.', 'South Korea eliminated Germany in the group stage for the first time since 1938.'],
  ['HARD', 'World Cup Finals', 'PLAYER', 'Which Croatian forward scored both an own goal and a regular goal in the 2018 World Cup final against France?', 'Mario Mandžukić', ['Mario Mandzukic', 'Mandzukic'], 'He also scored the extra-time semi-final winner against England.', 'Mario Mandžukić became the first player to score an own goal in a World Cup final.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which French midfielder scored France’s third goal in the 2018 final against Croatia with a left-footed strike from outside the box?', 'Paul Pogba', ['Pogba'], 'He also won the Best Young Player award four years earlier in Brazil.', 'Paul Pogba controlled midfield and scored in the Luzhniki Stadium final.'],

  // ======================== 2014 BRAZIL WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 2014 FIFA World Cup in Brazil?', 'Germany', ['Die Mannschaft'], 'They beat hosts Brazil 7–1 in the semi-finals before winning the final at the Maracanã.', 'Germany claimed their fourth World Cup title by beating Argentina 1–0 AET in Rio.'],
  ['EASY', 'World Cup Finals', 'PLAYER', 'Which German substitute scored the 113th-minute winner against Argentina in the 2014 World Cup final?', 'Mario Götze', ['Mario Gotze', 'Gotze'], 'He chested down André Schürrle’s cross and volleyed past Sergio Romero.', 'Mario Götze delivered Germany’s fourth World Cup star at the Maracanã.'],
  ['EASY', 'Golden Boot', 'PLAYER', 'Which Colombian playmaker won the 2014 FIFA World Cup Golden Boot with 6 goals?', 'James Rodríguez', ['James Rodriguez', 'James'], 'His chest-and-volley strike against Uruguay won the 2014 FIFA Puskás Award.', 'James Rodríguez starred for Colombia before earning a move to Real Madrid.'],
  ['EASY', 'Golden Glove', 'PLAYER', 'Which German goalkeeper won the Golden Glove at the 2014 FIFA World Cup?', 'Manuel Neuer', ['Neuer'], 'His sweeping-keeper display against Algeria became legendary.', 'Manuel Neuer kept four clean sheets on Germany’s road to World Cup victory.'],
  ['MEDIUM', 'Young Player', 'PLAYER', 'Which French midfielder won Best Young Player at the 2014 FIFA World Cup in Brazil?', 'Paul Pogba', ['Pogba'], 'He played club football for Juventus at the time.', 'Paul Pogba took the 2014 youth honour four years before lifting the trophy in Russia.'],
  ['MEDIUM', 'World Cup Records', 'PLAYER', 'Which German striker broke Ronaldo Nazário’s World Cup scoring record during the 2014 semi-final against Brazil to reach 16 goals?', 'Miroslav Klose', ['Klose'], 'He scored across four consecutive World Cups from 2002 to 2014.', 'Miroslav Klose held the all-time men’s record (16 goals) until Kylian Mbappé broke it in 2026.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Dutch forward scored an iconic diving header from Daley Blind’s long cross against Spain in 2014?', 'Robin van Persie', ['Van Persie'], 'The goal earned him the nickname "The Flying Dutchman" in Salvador.', 'Robin van Persie’s looping header sparked the Netherlands’ 5–1 win over Spain.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Dutch substitute goalkeeper came on in the 120th minute strictly to win the 2014 quarter-final penalty shootout against Costa Rica?', 'Tim Krul', ['Krul'], 'Louis van Gaal brought him on specifically for penalties and he saved two.', 'Tim Krul’s cameo remains one of the boldest tactical switches in World Cup history.'],
  ['HARD', 'World Cup Upsets', 'TEAM', 'Which CONCACAF nation stunned Uruguay, Italy, and England to top Group D at the 2014 World Cup?', 'Costa Rica', ['Los Ticos'], 'Goalkeeper Keylor Navas propelled them all the way to the quarter-finals.', 'Costa Rica reached their first-ever World Cup quarter-final in Brazil 2014.'],
  ['MEDIUM', 'World Cup Captains', 'PLAYER', 'Which German right-back captained Die Mannschaft when they won the 2014 FIFA World Cup?', 'Philipp Lahm', ['Lahm'], 'He spent his peak club career with Bayern Munich and retired from Germany after the final.', 'Philipp Lahm lifted the trophy in Rio after a flawless tournament at right-back and midfield.'],
  ['HARD', 'Semi-Finals', 'PLAYER', 'Which German midfielder scored two goals in 69 seconds during the 7–1 semi-final victory over Brazil in 2014?', 'Toni Kroos', ['Kroos'], 'He was named Player of the Match at the Estádio Mineirão.', 'Toni Kroos orchestrated Germany’s historic 7–1 win in Belo Horizonte.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which Argentine forward missed a famous one-on-one chance in the first half of the 2014 World Cup final against Germany?', 'Gonzalo Higuaín', ['Gonzalo Higuain', 'Higuain'], 'Toni Kroos had mistakenly headed the ball straight into his path.', 'Gonzalo Higuaín’s early miss proved costly as Germany prevailed in extra time.'],

  // ======================== 2010 SOUTH AFRICA WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 2010 FIFA World Cup in South Africa—their first-ever world title?', 'Spain', ['La Roja'], 'They became the first European country to win a World Cup outside Europe.', 'Spain defeated the Netherlands 1–0 after extra time in Johannesburg.'],
  ['EASY', 'World Cup Finals', 'PLAYER', 'Who scored the 116th-minute winner for Spain in the 2010 World Cup final against the Netherlands?', 'Andrés Iniesta', ['Andres Iniesta', 'Iniesta'], 'He revealed a tribute shirt to Dani Jarque during his celebration.', 'Andrés Iniesta struck a fierce volley to secure Spain’s first World Cup star.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Which Uruguayan forward won the Golden Ball at the 2010 FIFA World Cup?', 'Diego Forlán', ['Diego Forlan', 'Forlan'], 'He mastered the unpredictable Jabulani match ball, scoring five stunning goals.', 'Diego Forlán led Uruguay to a fourth-place finish in South Africa 2010.'],
  ['EASY', 'Golden Boot', 'PLAYER', 'Which German forward won both the Golden Boot and Best Young Player award at the 2010 World Cup?', 'Thomas Müller', ['Thomas Muller', 'Muller'], 'He scored 5 goals and added 3 assists to edge out David Villa, Wesley Sneijder, and Diego Forlán.', 'Thomas Müller burst onto the world stage in 2010 wearing shirt number 13.'],
  ['MEDIUM', 'Golden Glove', 'PLAYER', 'Which Spanish goalkeeper won the 2010 World Cup Golden Glove after keeping five clean sheets?', 'Iker Casillas', ['Casillas'], 'He denied Arjen Robben with an outstretched toe in a famous final one-on-one.', 'Iker Casillas conceded just two goals all tournament as Spain lifted the trophy.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Uruguayan striker was sent off for a dramatic 120th-minute goal-line handball against Ghana in the 2010 quarter-final?', 'Luis Suárez', ['Luis Suarez', 'Suarez'], 'Asamoah Gyan struck the crossbar from the resulting penalty.', 'Luis Suárez’s red-card save preceded Uruguay’s shootout victory in Johannesburg.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which South African midfielder scored the very first goal of the 2010 FIFA World Cup in Soccer City?', 'Siphiwe Tshabalala', ['Tshabalala'], 'His thunderous left-footed strike against Mexico sparked iconic commentary.', 'Siphiwe Tshabalala netted the opener in South Africa’s 1–1 draw with Mexico.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which English midfielder saw his shot clearly cross the line yet go ungiven against Germany at the 2010 World Cup?', 'Frank Lampard', ['Lampard'], 'The infamous Bloemfontein incident accelerated FIFA’s adoption of goal-line technology.', 'Frank Lampard’s disallowed equalizer remained one of the biggest refereeing moments in WC history.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which Spanish striker finished tied on 5 goals at South Africa 2010 and scored in four straight matches for Spain?', 'David Villa', ['Villa'], 'He played for Valencia and joined Barcelona that summer.', 'David Villa was Spain’s top scorer during their triumphant 2010 campaign.'],
  ['HARD', 'Semi-Finals', 'PLAYER', 'Which Spanish defender headed in the winning corner against Germany in the 2010 World Cup semi-final?', 'Carles Puyol', ['Puyol'], 'He powered past defenders to meet Xavi’s cross in Durban.', 'Carles Puyol’s iconic header sent Spain into their first World Cup final.'],
  ['HARD', 'World Cup Records', 'TEAM', 'Which team famously finished the 2010 World Cup undefeated despite being eliminated in the group stage?', 'New Zealand', ['All Whites'], 'They drew all three games, including a 1–1 draw against defending champions Italy.', 'New Zealand left South Africa 2010 as the tournament’s only unbeaten side.'],

  // ======================== 2006 GERMANY WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 2006 FIFA World Cup in Germany, defeating France on penalties in Berlin?', 'Italy', ['Azzurri'], 'Fabio Cannavaro lifted their fourth World Cup trophy at the Olympiastadion.', 'Italy prevailed 5–3 in the shootout after a 1–1 draw with France.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Which French legend won the 2006 FIFA World Cup Golden Ball despite being sent off in extra time of the final?', 'Zinedine Zidane', ['Zidane', 'Zizou'], 'He chipped a Panenka penalty past Gianluigi Buffon in the seventh minute.', 'Zinedine Zidane retired after the 2006 final in Berlin.'],
  ['EASY', 'Golden Glove', 'PLAYER', 'Which Italian goalkeeper won the 2006 World Cup Yashin Award after conceding zero open-play goals?', 'Gianluigi Buffon', ['Buffon'], 'The only two goals past him were an own goal and Zidane’s penalty.', 'Gianluigi Buffon guarded Italy’s goal with historic composure in Germany 2006.'],
  ['MEDIUM', 'World Cup Captains', 'PLAYER', 'Which Italian defender captained Italy to the 2006 World Cup title and won that year’s Ballon d’Or?', 'Fabio Cannavaro', ['Cannavaro'], 'He remains the most recent defender to win the Ballon d’Or.', 'Fabio Cannavaro led Italy’s legendary defence throughout Germany 2006.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which Italian left-back scored the decisive fifth penalty in the 2006 World Cup final shootout?', 'Fabio Grosso', ['Grosso'], 'He also netted the dramatic 119th-minute semi-final goal against Germany.', 'Fabio Grosso sealed Italy’s fourth World Cup star in Berlin.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which German striker won the 2006 FIFA World Cup Golden Boot with 5 goals?', 'Miroslav Klose', ['Klose'], 'He scored twice in the opening game against Costa Rica in Munich.', 'Miroslav Klose claimed the Golden Boot on home soil in 2006.'],
  ['HARD', 'Young Player', 'PLAYER', 'Which German forward won the inaugural Best Young Player award at the 2006 FIFA World Cup?', 'Lukas Podolski', ['Podolski'], 'He scored both goals in Germany’s 2–0 round of 16 win over Sweden.', 'Lukas Podolski beat Cristiano Ronaldo and Lionel Messi to the 2006 award.'],
  ['HARD', 'World Cup Finals', 'PLAYER', 'Which Italian defender headed in Italy’s equalizer in the 2006 World Cup final and later drew Zidane’s red card?', 'Marco Materazzi', ['Materazzi'], 'He also converted Italy’s second penalty in the final shootout.', 'Marco Materazzi played a pivotal role in every major moment of the 2006 final.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Argentine midfielder scored the final touch of a famous 25-pass team goal against Serbia and Montenegro at the 2006 World Cup?', 'Esteban Cambiasso', ['Cambiasso'], 'He finished off the sweeping build-up play in Gelsenkirchen.', 'Esteban Cambiasso capped off one of the greatest team goals in World Cup history.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Australian referee infamously gave Josip Šimunić three yellow cards before finally sending him off in 2006?', 'Graham Poll', ['Poll'], 'It happened during Croatia’s group-stage clash with Australia in Stuttgart.', 'Graham Poll’s clerical error became one of the most bizarre World Cup officiating moments.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Portuguese goalkeeper saved three England penalties in the 2006 World Cup quarter-final shootout?', 'Ricardo', ['Ricardo Pereira'], 'Two years earlier he had also knocked England out of Euro 2004.', 'Ricardo set a then World Cup shootout record with three saves in Gelsenkirchen.'],

  // ======================== 2002 KOREA / JAPAN WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won a record fifth FIFA World Cup title at Korea/Japan 2002?', 'Brazil', ['Selecao'], 'Ronaldo, Rivaldo, and Ronaldinho powered their attack to seven straight wins.', 'Brazil beat Germany 2–0 in Yokohama to claim their fifth star.'],
  ['EASY', 'Golden Boot', 'PLAYER', 'Which Brazilian striker won the 2002 World Cup Golden Boot with 8 goals, including both in the final?', 'Ronaldo', ['Ronaldo Nazario', 'R9'], 'He famously wore a distinctive triangular haircut during the knockout rounds.', 'Ronaldo Nazário bounced back from serious knee injuries to dominate Korea/Japan 2002.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Which German goalkeeper became the first keeper ever to win the World Cup Golden Ball in 2002?', 'Oliver Kahn', ['Kahn'], 'He conceded only one goal before facing Brazil in the Yokohama final.', 'Oliver Kahn claimed both the 2002 Golden Ball and Yashin Award.'],
  ['MEDIUM', 'World Cup Captains', 'PLAYER', 'Which Brazilian right-back became the only player to appear in three consecutive World Cup finals (1994, 1998, 2002)?', 'Cafu', [], 'He lifted the 2002 trophy standing atop the podium in Yokohama.', 'Cafu won two World Cups and appeared in three straight finals for Brazil.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Brazilian playmaker lobbed David Seaman from roughly 40 yards in the 2002 quarter-final against England?', 'Ronaldinho', [], 'He also set up Rivaldo’s equalizer before being sent off in the second half.', 'Ronaldinho’s audacious free kick became an instant World Cup classic.'],
  ['MEDIUM', 'World Cup Upsets', 'TEAM', 'Which African debutant stunned defending champions France 1–0 in the opening match of the 2002 World Cup?', 'Senegal', ['Lions of Teranga'], 'Papa Bouba Diop scored the lone goal in Seoul.', 'Senegal reached the quarter-finals in their very first World Cup appearance.'],
  ['HARD', 'Third-Place Match', 'PLAYER', 'Which Turkish striker scored the fastest goal in FIFA World Cup history (11 seconds) against South Korea in 2002?', 'Hakan Şükür', ['Hakan Sukur', 'Sukur'], 'He capitalized on an immediate mistake from the kickoff in Daegu.', 'Hakan Şükür’s 11-second strike helped Türkiye claim third place in 2002.'],
  ['HARD', 'World Cup Hosts', 'TEAM', 'Which co-host became the first Asian nation ever to reach a FIFA World Cup semi-final in 2002?', 'South Korea', ['Korea Republic'], 'Under Guus Hiddink, they eliminated Italy and Spain on home soil.', 'South Korea finished fourth at the 2002 World Cup co-hosted with Japan.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Brazilian goalkeeper started every match as Brazil lifted the 2002 World Cup?', 'Marcos', [], 'He starred for Palmeiras and replaced Cláudio Taffarel as Brazil’s number one.', 'Marcos kept clean sheets in the semi-final and final of Korea/Japan 2002.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which German midfielder picked up a yellow card in the 2002 semi-final against South Korea that ruled him out of the final?', 'Michael Ballack', ['Ballack'], 'Minutes later he scored the 1–0 semi-final winner in Seoul.', 'Michael Ballack heroically sent Germany to the final despite being suspended for it.'],

  // ======================== 1998 FRANCE WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which host nation won its first FIFA World Cup in 1998, defeating Brazil 3–0 in Paris?', 'France', ['Les Bleus'], 'Zinedine Zidane headed twice in the first half at the Stade de France.', 'France lifted the 1998 trophy on home soil under manager Aimé Jacquet.'],
  ['EASY', 'World Cup Finals', 'PLAYER', 'Who scored two first-half headers in France’s 3–0 victory over Brazil in the 1998 World Cup final?', 'Zinedine Zidane', ['Zidane', 'Zizou'], 'He met corners from Emmanuel Petit and Youri Djorkaeff.', 'Zinedine Zidane immortalized himself in French football with his Saint-Denis brace.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which Croatian striker won the 1998 FIFA World Cup Golden Boot with 6 goals?', 'Davor Šuker', ['Davor Suker', 'Suker'], 'His goals propelled debutants Croatia to an astonishing third-place finish.', 'Davor Šuker topped the scoring chart at France 98 with six goals.'],
  ['MEDIUM', 'Golden Ball', 'PLAYER', 'Which Brazilian striker won the Golden Ball at the 1998 World Cup despite suffering a pre-final illness?', 'Ronaldo', ['Ronaldo Nazario', 'R9'], 'He scored four goals and contributed three assists in France.', 'Ronaldo Nazário claimed the 1998 Golden Ball before winning the Golden Boot four years later.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Dutch forward scored an iconic touch-turn-finish winner against Argentina in the 1998 quarter-final?', 'Dennis Bergkamp', ['Bergkamp'], 'He brought down Frank de Boer’s long diagonal pass with a single velvet touch.', 'Dennis Bergkamp’s 89th-minute goal in Marseille is among the greatest in World Cup history.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which English teenager scored a sensational solo goal against Argentina in the 1998 round of 16?', 'Michael Owen', ['Owen'], 'He burst past Roberto Ayala and José Chamot at age 18.', 'Michael Owen became an instant global star in Saint-Étienne at France 98.'],
  ['HARD', 'World Cup Semi-Finals', 'PLAYER', 'Which French defender scored the only two goals of his entire international career in the 1998 World Cup semi-final vs Croatia?', 'Lilian Thuram', ['Thuram'], 'He turned the game around in Saint-Denis after Davor Šuker had put Croatia ahead.', 'Lilian Thuram played 142 caps for France and scored both his goals in that single semi-final.'],
  ['HARD', 'Golden Glove', 'PLAYER', 'Which bald French goalkeeper won the 1998 World Cup Yashin Award after conceding just two goals?', 'Fabien Barthez', ['Barthez'], 'Laurent Blanc famously kissed his head before kickoff for good luck.', 'Fabien Barthez anchored France’s historic 1998 World Cup defence.'],
  ['HARD', 'World Cup Finals', 'PLAYER', 'Which French midfielder scored France’s third and final goal in stoppage time of the 1998 World Cup final?', 'Emmanuel Petit', ['Petit'], 'He also took the corner for Zidane’s first headed goal.', 'Emmanuel Petit sealed France’s 3–0 triumph over Brazil in the 93rd minute.'],

  // ======================== 1994 USA WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 1994 FIFA World Cup in the United States, beating Italy on penalties in Pasadena?', 'Brazil', ['Selecao'], 'The final at the Rose Bowl ended 0–0 after extra time.', 'Brazil captured their fourth World Cup trophy in California in 1994.'],
  ['EASY', 'Famous Moments', 'PLAYER', 'Which Italian superstar famously blazed the decisive penalty over the crossbar in the 1994 World Cup final shootout?', 'Roberto Baggio', ['Baggio'], 'Nicknamed the "Divine Ponytail", he had carried Italy to the final with 5 knockout goals.', 'Roberto Baggio’s missed kick handed Brazil their fourth World Cup crown.'],
  ['MEDIUM', 'Golden Ball', 'PLAYER', 'Which Brazilian striker won the 1994 FIFA World Cup Golden Ball after scoring 5 goals?', 'Romário', ['Romario'], 'He formed a lethal strike partnership with Bebeto.', 'Romário dominated USA 94 to claim both the World Cup and FIFA World Player of the Year.'],
  ['HARD', 'Golden Boot', 'PLAYER', 'Which Russian striker scored a record 5 goals in a single World Cup match (vs Cameroon) to share the 1994 Golden Boot?', 'Oleg Salenko', ['Salenko'], 'He remarkably ended up sharing the Golden Boot with Hristo Stoichkov despite exiting in the group stage.', 'Oleg Salenko’s 5-goal haul against Cameroon remains a single-match men’s World Cup record.'],
  ['HARD', 'Golden Boot', 'PLAYER', 'Which Bulgarian forward shared the 1994 Golden Boot with 6 goals as Bulgaria reached the semi-finals?', 'Hristo Stoichkov', ['Stoichkov'], 'He starred for Johan Cruyff’s Barcelona Dream Team and won the 1994 Ballon d’Or.', 'Hristo Stoichkov inspired Bulgaria’s unforgettable run to fourth place in USA 94.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which Cameroonian legend became the oldest men’s World Cup goalscorer in history at age 42 in 1994?', 'Roger Milla', ['Milla'], 'He scored against Russia in the same match Oleg Salenko netted five.', 'Roger Milla broke his own age record from Italia 90 during USA 94.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Colombian defender tragically scored an own goal against the United States in 1994?', 'Andrés Escobar', ['Andres Escobar'], 'It happened during a 2–1 group-stage defeat at the Rose Bowl.', 'Andrés Escobar’s story remains one of the most solemn chapters in World Cup history.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Brazilian forward led the iconic "cradling the baby" celebration after scoring vs the Netherlands in 1994?', 'Bebeto', [], 'Romário and Mazinho rushed over to join the celebration honoring his newborn son.', 'Bebeto’s joyful celebration in Dallas became one of football’s most copied moments.'],
  ['HARD', 'Golden Glove', 'PLAYER', 'Which Belgian goalkeeper won the inaugural Yashin Award for best goalkeeper at USA 94?', 'Michel Preud’homme', ['Michel Preudhomme'], 'He made stunning reflex saves throughout the group stage and round of 16.', 'Michel Preud’homme won the first-ever World Cup best goalkeeper trophy in 1994.'],

  // ======================== 1990 ITALY WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 1990 FIFA World Cup in Italy, beating Argentina 1–0 in Rome?', 'West Germany', ['Germany'], 'Franz Beckenbauer became the second man to win the trophy as player and manager.', 'West Germany lifted their third World Cup title at the Stadio Olimpico.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which unheralded Italian striker came off the bench to win both the Golden Boot and Golden Ball at Italia 90?', 'Salvatore Schillaci', ['Toto Schillaci', 'Schillaci'], 'Known affectionately as "Totò", he scored 6 goals during the tournament.', 'Salvatore Schillaci became an overnight Italian cult hero at the 1990 World Cup.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which German full-back calmly converted the late winning penalty in the 1990 World Cup final against Argentina?', 'Andreas Brehme', ['Brehme'], 'He was famously ambidextrous, taking penalties with either foot.', 'Andreas Brehme fired past Sergio Goycochea in the 85th minute in Rome.'],
  ['HARD', 'World Cup Captains', 'PLAYER', 'Which German midfielder captained West Germany to glory in 1990 and played in a record-setting five World Cups?', 'Lothar Matthäus', ['Lothar Matthaus', 'Matthaus'], 'He won the Ballon d’Or in 1990 and amassed 25 World Cup appearances.', 'Lothar Matthäus was the first outfield player to appear in five World Cups (1982–1998).'],
  ['HARD', 'World Cup Upsets', 'TEAM', 'Which African nation stunned holders Argentina 1–0 in the opening game of Italia 90 and reached the quarter-finals?', 'Cameroon', ['Indomitable Lions'], 'François Omam-Biyik headed the winner despite finishing with nine men.', 'Cameroon became the first African nation ever to reach a World Cup quarter-final.'],
  ['HARD', 'Semi-Finals', 'PLAYER', 'Which English midfielder famously cried after receiving a yellow card in the 1990 semi-final that would have banned him from the final?', 'Paul Gascoigne', ['Gazza', 'Gascoigne'], 'Gary Lineker gestured to Bobby Robson to "have a word" with him.', 'Paul Gascoigne’s tears in Turin defined England’s Italia 90 campaign.'],

  // ======================== 1986 MEXICO WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 1986 FIFA World Cup in Mexico?', 'Argentina', ['La Albiceleste'], 'They defeated West Germany 3–2 in front of 114,600 fans at the Azteca.', 'Argentina claimed their second World Cup title behind Diego Maradona’s brilliance.'],
  ['EASY', 'Golden Ball', 'PLAYER', 'Which Argentine icon scored both the "Hand of God" and the "Goal of the Century" against England in 1986?', 'Diego Maradona', ['Maradona'], 'Both goals came within four minutes of each other at the Estadio Azteca.', 'Diego Maradona delivered arguably the greatest individual World Cup tournament ever in 1986.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which English striker won the 1986 World Cup Golden Boot with 6 goals in Mexico?', 'Gary Lineker', ['Lineker'], 'He scored a hat-trick against Poland to send England into the knockout stage.', 'Gary Lineker became the first Englishman to claim the FIFA World Cup Golden Boot.'],
  ['HARD', 'World Cup Finals', 'PLAYER', 'Which Argentine forward scored the 84th-minute winning goal from Maradona’s through-ball in the 1986 final?', 'Jorge Burruchaga', ['Burruchaga'], 'He outran Hans-Peter Briegel and slotted calmly past Harald Schumacher.', 'Jorge Burruchaga sealed Argentina’s 3–2 victory over West Germany in Mexico City.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Uruguayan defender was sent off after just 56 seconds against Scotland in 1986, the fastest red card in World Cup history?', 'José Batista', ['Jose Batista', 'Batista'], 'He received his marching orders before a single minute had elapsed.', 'José Batista’s 56-second dismissal against Scotland still stands as a World Cup record.'],

  // ======================== 1982 SPAIN WORLD CUP ========================
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won the 1982 FIFA World Cup in Spain, beating West Germany 3–1 in Madrid?', 'Italy', ['Azzurri'], 'Dino Zoff became the oldest World Cup-winning captain at age 40.', 'Italy captured their third World Cup crown at the Santiago Bernabéu.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which Italian striker scored a hat-trick against Brazil and won both the Golden Boot and Golden Ball in 1982?', 'Paolo Rossi', ['Rossi'], 'He netted six goals in his final three matches in Spain.', 'Paolo Rossi fired Italy past Brazil, Poland, and West Germany to win the 1982 World Cup.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Italian midfielder unleashed an iconic wide-eyed screaming celebration after scoring in the 1982 World Cup final?', 'Marco Tardelli', ['Tardelli'], 'His strike put Italy 2–0 up against West Germany at the Bernabéu.', 'The "Tardelli Cry" remains one of the most passionate images in football history.'],
  ['HARD', 'World Cup Captains', 'PLAYER', 'Which legendary goalkeeper became the oldest player ever to win the FIFA World Cup in 1982 at age 40?', 'Dino Zoff', ['Zoff'], 'He earned 112 caps for Italy and lifted the trophy in Madrid.', 'Dino Zoff captained Italy to glory 14 years after winning Euro 1968.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Northern Ireland forward became the youngest player to feature at a men’s World Cup in 1982 at 17 years and 41 days?', 'Norman Whiteside', ['Whiteside'], 'He broke Pelé’s long-standing appearance record in Spain.', 'Norman Whiteside made his World Cup debut against Yugoslavia at age 17.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Hungarian substitute scored the fastest hat-trick in World Cup history (7 minutes) in a 10–1 win over El Salvador in 1982?', 'László Kiss', ['Laszlo Kiss', 'Kiss'], 'He remains the only substitute ever to score a World Cup hat-trick.', 'László Kiss scored in the 69th, 72nd, and 76th minutes in Elche.'],

  // ======================== 1978, 1974, 1970, 1966 & CLASSIC ERAS ========================
  ['MEDIUM', 'World Cup Champions', 'TEAM', 'Which host nation won its first FIFA World Cup in 1978, defeating the Netherlands 3–1 in Buenos Aires?', 'Argentina', ['La Albiceleste'], 'Mario Kempes scored twice in the final at the Estadio Monumental.', 'Argentina lifted their first World Cup trophy under coach César Luis Menotti.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which Argentine forward won both the Golden Boot (6 goals) and Golden Ball at the 1978 World Cup?', 'Mario Kempes', ['Kempes'], 'He was the only foreign-based player in Menotti’s starting XI, starring for Valencia.', 'Mario Kempes scored twice in the 1978 final as Argentina overcame the Netherlands.'],
  ['EASY', 'World Cup Champions', 'TEAM', 'Which host nation won the 1974 FIFA World Cup in Munich, coming from behind to beat the Netherlands 2–1?', 'West Germany', ['Germany'], 'Paul Breitner and Gerd Müller overturned Johan Neeskens’ early penalty.', 'West Germany lifted the brand-new FIFA World Cup Trophy in 1974.'],
  ['MEDIUM', 'Famous Moments', 'PLAYER', 'Which Dutch legend popularized the "Cruyff Turn" against Sweden at the 1974 World Cup?', 'Johan Cruyff', ['Cruyff'], 'He led the "Total Football" Netherlands side that won the 1974 Golden Ball.', 'Johan Cruyff inspired one of the most influential teams in football history.'],
  ['MEDIUM', 'World Cup Records', 'PLAYER', 'Which iconic West German striker scored the winning goal in the 1974 World Cup final and held the WC scoring record for 32 years?', 'Gerd Müller', ['Gerd Muller', 'Der Bomber'], 'Nicknamed "Der Bomber", he netted 14 goals across the 1970 and 1974 tournaments.', 'Gerd Müller scored 10 goals in Mexico 1970 and 4 more on home soil in 1974.'],
  ['HARD', 'Golden Boot', 'PLAYER', 'Which Polish winger won the 1974 FIFA World Cup Golden Boot with 7 goals?', 'Grzegorz Lato', ['Lato'], 'He scored the winner against Brazil in the third-place match in Munich.', 'Grzegorz Lato inspired Poland to a golden third-place finish in 1974.'],
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation permanently kept the original Jules Rimet Trophy after winning its third title at Mexico 1970?', 'Brazil', ['Selecao'], 'They fielded Pelé, Jairzinho, Tostão, Rivellino, and Carlos Alberto.', 'Brazil’s 1970 team beat Italy 4–1 in Mexico City to claim their third crown.'],
  ['EASY', 'World Cup Legends', 'PLAYER', 'Who is the only player in history to win three FIFA World Cups (1958, 1962, and 1970)?', 'Pelé', ['Pele'], 'He remains the youngest World Cup final goalscorer ever at age 17.', 'Pelé won three World Cups with Brazil and scored in both the 1958 and 1970 finals.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Which Brazilian captain lashed in a famous booming right-footed finish to cap Brazil’s 4–1 victory in the 1970 World Cup final?', 'Carlos Alberto', ['Carlos Alberto Torres'], 'Pelé rolled a casual blind pass into his path down the right wing.', 'Carlos Alberto’s thunderbolt remains one of the greatest team goals ever scored.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Brazilian winger became the only player to score in every single match of a World Cup-winning campaign in 1970?', 'Jairzinho', [], 'He scored seven goals across six matches in Mexico.', 'Jairzinho earned the nickname "The Hurricane of the World Cup" at Mexico 70.'],
  ['HARD', 'Famous Moments', 'PLAYER', 'Which English goalkeeper pulled off the "Save of the Century" to deny Pelé’s downward header at Mexico 1970?', 'Gordon Banks', ['Banks'], 'Pelé shouted "Goal!" before watching him claw the ball over the crossbar.', 'Gordon Banks produced one of the greatest saves in football history in Guadalajara.'],
  ['EASY', 'World Cup Champions', 'TEAM', 'Which host nation won its only FIFA World Cup in 1966, defeating West Germany 4–2 at Wembley?', 'England', ['Three Lions'], 'Bobby Moore lifted the Jules Rimet Trophy watched by Queen Elizabeth II.', 'England triumphed in extra time at Wembley Stadium on July 30, 1966.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Who became the first player ever to score a hat-trick in a men’s FIFA World Cup final at Wembley in 1966?', 'Geoff Hurst', ['Hurst'], 'His third goal prompted the famous call "They think it’s all over... it is now!"', 'Sir Geoff Hurst scored three times for England against West Germany in 1966.'],
  ['MEDIUM', 'Golden Boot', 'PLAYER', 'Which Portuguese superstar won the 1966 World Cup Golden Boot with 9 goals?', 'Eusébio', ['Eusebio'], 'Nicknamed the "Black Panther", he scored four goals in a comeback win vs North Korea.', 'Eusébio powered Portugal to third place on their World Cup debut in 1966.'],
  ['HARD', 'World Cup Captains', 'PLAYER', 'Which defender captained England to victory at the 1966 World Cup and famously wiped his hands before shaking the Queen’s?', 'Bobby Moore', ['Moore'], 'He spent the majority of his club career with West Ham United.', 'Bobby Moore remains England’s only World Cup-winning captain.'],
  ['MEDIUM', 'World Cup Champions', 'TEAM', 'Which nation successfully defended its World Cup title in Chile 1962 despite losing Pelé to injury early?', 'Brazil', ['Selecao'], 'Garrincha stepped up brilliantly to carry them past Czechoslovakia in the final.', 'Brazil became the second nation after Italy to win back-to-back World Cups.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which dazzling Brazilian winger carried Brazil to the 1962 World Cup title after Pelé was injured?', 'Garrincha', [], 'Known as the "Joy of the People", he never lost a match alongside Pelé.', 'Garrincha shared the 1962 Golden Boot and won the Golden Ball in Chile.'],
  ['MEDIUM', 'World Cup Records', 'PLAYER', 'Which French striker holds the single-tournament World Cup scoring record with 13 goals in 1958?', 'Just Fontaine', ['Fontaine'], 'Remarkably, he did it wearing borrowed boots in Sweden.', 'Just Fontaine’s 13 goals in just six matches in 1958 has stood for decades.'],
  ['EASY', 'World Cup Champions', 'TEAM', 'Which nation won its first-ever FIFA World Cup in Sweden 1958 behind a 17-year-old Pelé?', 'Brazil', ['Selecao'], 'They beat hosts Sweden 5–2 in the Solna final.', 'Brazil claimed the first of their five World Cup titles in 1958.'],
  ['HARD', 'World Cup Champions', 'TEAM', 'Which nation pulled off the "Miracle of Bern" by upsetting Hungary’s Mighty Magyars 3–2 in the 1954 final?', 'West Germany', ['Germany'], 'Hungary had beaten them 8–3 in the group stage just two weeks earlier.', 'West Germany won their first World Cup crown in Switzerland in 1954.'],
  ['HARD', 'Golden Boot', 'PLAYER', 'Which Hungarian striker scored 11 goals at the 1954 World Cup to claim the Golden Boot?', 'Sándor Kocsis', ['Sandor Kocsis', 'Kocsis'], 'He scored back-to-back hat-tricks against South Korea and West Germany.', 'Sándor Kocsis struck 11 goals in just 5 games for the Mighty Magyars.'],
  ['MEDIUM', 'World Cup Finals', 'PLAYER', 'Who scored the winning goal for Uruguay in the infamous 1950 "Maracanazo" shock victory over Brazil?', 'Alcides Ghiggia', ['Ghiggia'], 'He beat goalkeeper Moacir Barbosa near the front post in front of nearly 200,000 fans.', 'Alcides Ghiggia silenced the Maracanã as Uruguay won 2–1 in 1950.'],
  ['EASY', 'World Cup Champions', 'TEAM', 'Which country hosted AND won the very first FIFA World Cup in 1930?', 'Uruguay', ['La Celeste'], 'They defeated neighbours Argentina 4–2 in Montevideo.', 'Uruguay claimed the inaugural World Cup title at the Estadio Centenario in 1930.'],
  ['HARD', 'World Cup Champions', 'TEAM', 'Which nation became the first team to win back-to-back FIFA World Cups in 1934 and 1938?', 'Italy', ['Azzurri'], 'Coach Vittorio Pozzo guided both triumphs with Giuseppe Meazza starring.', 'Italy lifted consecutive Jules Rimet Trophies in Rome (1934) and Paris (1938).'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which French player scored the very first goal in FIFA World Cup history against Mexico in 1930?', 'Lucien Laurent', ['Laurent'], 'He struck a volley in the 19th minute in Montevideo.', 'Lucien Laurent opened the scoring ledger of the FIFA World Cup on July 13, 1930.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which legendary goalkeeper set the record for most World Cup shutouts (10, tied with Peter Shilton) while representing France?', 'Fabien Barthez', ['Barthez'], 'He kept clean sheets in 1998, 2002, and 2006 tournaments.', 'Fabien Barthez shares the all-time men’s World Cup clean-sheet record with Peter Shilton.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which player holds the all-time record for most FIFA World Cup appearances with 34 matches across six tournaments (2006–2026)?', 'Lionel Messi', ['Messi'], 'He passed Lothar Matthäus’s mark of 25 appearances in the 2022 final and added eight more in 2026.', 'Lionel Messi played 34 World Cup matches across six tournaments from 2006 to 2026.'],
  ['HARD', 'World Cup Records', 'PLAYER', 'Which Mexican midfielder played in five World Cups (2002–2018) and captained Mexico in all five?', 'Rafael Márquez', ['Rafael Marquez', 'Marquez'], 'He spent his peak club years winning trophies with FC Barcelona.', 'Rafael Márquez became the first player to captain a nation in five separate World Cups.'],
  ['MEDIUM', 'World Cup Records', 'TEAM', 'Which nation holds the record for most FIFA World Cup titles won (5)?', 'Brazil', ['Selecao'], 'They lifted the trophy in 1958, 1962, 1970, 1994, and 2002.', 'Brazil leads all nations with five men’s FIFA World Cup championships.'],
  ['MEDIUM', 'World Cup Records', 'TEAM', 'Which nation holds the unhappy record for appearing in the most World Cup finals without ever winning one (3)?', 'Netherlands', ['Holland', 'Oranje'], 'They lost finals in 1974, 1978, and 2010.', 'The Netherlands have finished World Cup runners-up three times.'],
  ['MEDIUM', 'World Cup Records', 'TEAM', 'Which European country is tied with Italy on 4 FIFA World Cup titles?', 'Germany', ['West Germany', 'Die Mannschaft'], 'Their victories came in 1954, 1974, 1990, and 2014.', 'Germany and Italy sit second behind Brazil with four World Cup titles each.'],
  ['EASY', 'World Cup Records', 'TEAM', 'Which South American nation has appeared in every single FIFA World Cup since 1930?', 'Brazil', ['Selecao'], 'No other country boasts an unbroken attendance streak across all editions.', 'Brazil has competed in every men’s FIFA World Cup since the inaugural 1930 tournament.'],
  ['MEDIUM', 'World Cup Hosts', 'TEAM', 'Which nation became the first African country to host the FIFA World Cup in 2010?', 'South Africa', ['Bafana Bafana'], 'The opening match and final were staged at Soccer City in Johannesburg.', 'South Africa hosted the landmark 2010 tournament featuring the iconic vuvuzela.'],
  ['MEDIUM', 'World Cup Hosts', 'TEAM', 'Which European nation hosted the 2018 FIFA World Cup?', 'Russia', [], 'The final took place at Moscow’s Luzhniki Stadium.', 'Russia hosted 64 matches across 11 cities in 2018.'],
  ['MEDIUM', 'World Cup Hosts', 'TEAM', 'Which Middle Eastern country hosted the first winter men’s FIFA World Cup in 2022?', 'Qatar', [], 'Lusail Stadium hosted the unforgettable final between Argentina and France.', 'Qatar staged the 2022 World Cup in November–December.'],
  ['HARD', 'World Cup Hosts', 'TEAM', 'Which nation hosted the 1998 World Cup—winning it on home soil—and had previously hosted in 1938?', 'France', ['Les Bleus'], 'Their triumph in 1998 ended in a parade down the Champs-Élysées.', 'France hosted both the 1938 and 1998 FIFA World Cups.'],
  ['HARD', 'World Cup Hosts', 'TEAM', 'Which European nation hosted its first FIFA World Cup in 1974 and won the trophy on home soil?', 'West Germany', ['Germany'], 'They later hosted again as a unified nation in 2006.', 'West Germany lifted the trophy in Munich in 1974 and finished third in 2006.'],
  ['HARD', 'World Cup Hosts', 'TEAM', 'Which two nations jointly became the first co-hosts in FIFA World Cup history in 2002?', 'South Korea and Japan', ['Japan and South Korea', 'Korea Japan', 'Korea/Japan'], 'The final was staged in Yokohama while the opening match was in Seoul.', 'South Korea and Japan pioneered the co-hosting model at the 2002 World Cup.'],
  ['MEDIUM', 'World Cup Hosts', 'TEAM', 'Which country hosted the 1994 World Cup that still drew one of the highest average attendances per game?', 'United States', ['USA', 'US'], 'Nearly 69,000 fans attended per match, finishing at the Rose Bowl.', 'The United States welcomed a massive 3.59 million total spectators in 1994.'],
  ['HARD', 'World Cup Finals', 'PLAYER', 'Which French midfielder scored in both the 1998 and 2006 FIFA World Cup finals?', 'Zinedine Zidane', ['Zidane', 'Zizou'], 'He struck twice in Paris 1998 and scored a Panenka penalty in Berlin 2006.', 'Zinedine Zidane joined Vavá, Pelé, and Paul Breitner with goals in two World Cup finals.'],
  ['HARD', 'World Cup Captains', 'PLAYER', 'Which defender captained Argentina to their first FIFA World Cup trophy in 1978?', 'Daniel Passarella', ['Passarella'], 'He was a tough-tackling, goalscoring centre-back known as "El Gran Capitán".', 'Daniel Passarella was the first Argentine ever to lift the FIFA World Cup trophy.'],
  ['MEDIUM', 'World Cup Legends', 'PLAYER', 'Which Italian forward scored in the 1994 World Cup and is famous for scoring at 3 consecutive World Cups (1990, 1994, 1998)?', 'Roberto Baggio', ['Baggio'], 'He finished with 9 career World Cup goals across those three tournaments.', 'Roberto Baggio remains the only Italian to score in three different World Cups.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Argentine striker scored back-to-back World Cup hat-tricks (1994 vs Greece, 1998 vs Jamaica)?', 'Gabriel Batistuta', ['Batistuta', 'Batigol'], 'Nicknamed "Batigol", he netted 10 World Cup goals for La Albiceleste.', 'Gabriel Batistuta is the only player to score hat-tricks at two different World Cups.'],
  ['MEDIUM', 'World Cup Legends', 'PLAYER', 'Which Dutch midfielder scored 5 goals at the 2010 World Cup to help the Netherlands reach the final?', 'Wesley Sneijder', ['Sneijder'], 'He had just won the treble with Inter Milan under José Mourinho.', 'Wesley Sneijder finished with the Silver Ball and Bronze Boot at South Africa 2010.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which German midfielder won the 2014 World Cup and scored a famous 95th-minute free kick vs Sweden in 2018?', 'Toni Kroos', ['Kroos'], 'His curling winner in Sochi kept Germany’s group-stage hopes alive.', 'Toni Kroos amassed 114 caps for Germany and lifted the 2014 World Cup.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which French striker scored the winning goal that knocked defending champions Brazil out of the 2006 World Cup quarter-final?', 'Thierry Henry', ['Henry'], 'He volleyed home Zidane’s free kick in Frankfurt during the 2006 quarter-final.', 'Thierry Henry scored 6 career World Cup goals across 1998 and 2006.'],
  ['MEDIUM', 'World Cup Legends', 'PLAYER', 'Which Portuguese superstar became the first man to score in five different FIFA World Cups (2006–2022)?', 'Cristiano Ronaldo', ['Ronaldo', 'CR7'], 'He reached the milestone with a penalty against Ghana in Qatar 2022.', 'Cristiano Ronaldo netted in 2006, 2010, 2014, 2018, and 2022.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Brazilian attacking midfielder won the 2002 World Cup and scored 5 goals in Korea/Japan?', 'Rivaldo', [], 'He scored an incredible chest-and-volley goal against Belgium in the round of 16.', 'Rivaldo formed the legendary "3 Rs" attack alongside Ronaldo and Ronaldinho in 2002.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Spanish midfielder won the 2010 World Cup, orchestrating play alongside Andrés Iniesta?', 'Xavi', ['Xavi Hernandez'], 'He completed an astonishing 91% of his passes across the entire 2010 tournament.', 'Xavi Hernández defined Spain’s tiki-taka golden era in South Africa 2010.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Spanish centre-back won the 2010 World Cup and retired as Spain’s all-time leader in caps?', 'Sergio Ramos', ['Ramos'], 'He played right-back during the 2010 triumph before moving permanently to centre-back.', 'Sergio Ramos earned 180 caps for Spain and won the 2010 World Cup plus two Euros.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Argentine forward broke out at the 2022 World Cup at age 22, scoring four goals including two in the semi-final against Croatia?', 'Julián Alvarez', ['Julian Alvarez', 'Alvarez'], 'He scored a sensational solo run from his own half in the semi-final.', 'Julián Alvarez shone alongside Lionel Messi throughout Qatar 2022.'],
  ['MEDIUM', 'World Cup Legends', 'PLAYER', 'Which French left-back became the first player to score in a World Cup semi-final as a full-back in 2022?', 'Theo Hernandez', ['Théo Hernandez'], 'He acrobatically volleyed past Yassine Bounou in the fifth minute against Morocco.', 'Theo Hernandez’s early strike put France on track to beat Morocco 2–0.'],
  ['HARD', 'World Cup Legends', 'PLAYER', 'Which Uruguayan captain led La Celeste to fourth place in 2010 and retired as their most-capped defender?', 'Diego Godín', ['Godin'], 'He formed an iron-clad club partnership with José María Giménez at Atlético Madrid.', 'Diego Godín represented Uruguay at four FIFA World Cups (2010–2022).'],
  ['HARD', 'World Cup Managers', 'PLAYER', 'Which Dutch manager remained unbeaten in normal and extra time across 12 World Cup matches while leading the Netherlands in 2014 and 2022?', 'Louis van Gaal', ['Van Gaal'], 'He famously brought on goalkeeper Tim Krul for the 2014 quarter-final penalty shootout.', 'Louis van Gaal guided the Netherlands to third place in 2014 and the quarter-finals in 2022.'],
  ['MEDIUM', 'World Cup Champions', 'TEAM', 'Which country won the World Cup the first time it was hosted in South America (1930) AND again in South America (1950)?', 'Uruguay', ['La Celeste'], 'Their famous sky-blue shirt earned them the nickname La Celeste.', 'Uruguay lifted both the 1930 and 1950 World Cups on South American soil.'],
  ['HARD', 'World Cup Records', 'TEAM', 'Which nation defeated Hungary 3–2 in 1954, the Netherlands 2–1 in 1974, and Argentina 1–0 in 1990?', 'West Germany', ['Germany'], 'They lost the 1966, 1982, and 1986 finals in between.', 'West Germany reached six World Cup finals between 1954 and 1990, winning three.'],
  ['MEDIUM', 'World Cup Records', 'TEAM', 'Which nation has lost the most FIFA World Cup finals while also winning four titles?', 'Germany', ['West Germany', 'Die Mannschaft'], 'They finished runners-up in 1966, 1982, 1986, and 2002.', 'Germany holds the record with eight World Cup final appearances (4 wins, 4 losses).'],
  ['HARD', 'World Cup Semi-Finals', 'PLAYER', 'Who scored Argentina’s opening penalty against Croatia in the 2022 World Cup semi-final and produced a trademark assist for Julián Alvarez?', 'Lionel Messi', ['Messi'], 'He turned Joško Gvardiol inside out down the right wing to set up the third goal.', 'Lionel Messi dominated the 2022 semi-final with a goal and an unforgettable assist.'],
];

const COUNTRY_ALIAS_MAP: Record<string, string[]> = {
  'united states': ['usa', 'us', 'usmnt', 'america', 'united states of america'],
  netherlands: ['holland', 'oranje', 'the netherlands'],
  'south korea': ['korea republic', 'korea', 'republic of korea'],
  türkiye: ['turkey', 'turkiye'],
  turkiye: ['turkey', 'türkiye'],
  'ivory coast': ["cote d'ivoire", 'cote divoire'],
  'czech republic': ['czechia'],
  'bosnia and herzegovina': ['bosnia', 'bosnia herzegovina'],
  'dr congo': ['congo dr', 'democratic republic of congo'],
  curaçao: ['curacao', 'netherlands antilles'],
  curacao: ['curaçao', 'netherlands antilles'],
  'cape verde': ['cabo verde', 'cape verde islands'],
  brazil: ['selecao', 'brasil'],
  argentina: ['la albiceleste', 'albiceleste'],
  france: ['les bleus'],
  spain: ['la roja', 'espana'],
  germany: ['die mannschaft', 'deutschland', 'west germany'],
  'west germany': ['germany', 'die mannschaft'],
  italy: ['azzurri', 'italia'],
  england: ['three lions'],
  uruguay: ['la celeste'],
  morocco: ['atlas lions'],
  japan: ['samurai blue'],
  mexico: ['el tri'],
  australia: ['socceroos'],
  belgium: ['red devils'],
  cameroon: ['indomitable lions'],
  senegal: ['lions of teranga'],
  'saudi arabia': ['green falcons'],
  'south africa': ['bafana bafana'],
  'new zealand': ['all whites'],
  'costa rica': ['los ticos'],
  'south korea and japan': ['japan and south korea', 'korea japan', 'korea/japan', 'south korea & japan'],
};

const PLAYER_NICK_MAP: Record<string, string[]> = {
  'kylian mbappe': ['mbappe'],
  'lionel messi': ['messi', 'leo messi'],
  'cristiano ronaldo': ['ronaldo', 'cr7'],
  'luka modric': ['modric'],
  'angel di maria': ['di maria'],
  'emiliano martinez': ['dibu', 'dibu martinez', 'emi martinez'],
  'pau cubarsi': ['cubarsi'],
  'unai simon': ['unai simon', 'simon'],
  'miroslav klose': ['klose'],
  'ronaldo nazario': ['ronaldo', 'r9'],
  'gerd muller': ['muller', 'der bomber'],
  'thomas muller': ['muller'],
  'james rodriguez': ['james'],
  'julian alvarez': ['alvarez'],
  'enzo fernandez': ['enzo', 'enzo fernandez'],
  'mario gotze': ['gotze'],
  'andres iniesta': ['iniesta'],
  'diego forlan': ['forlan'],
  'zinedine zidane': ['zidane', 'zizou'],
  'roberto baggio': ['baggio'],
  'davor suker': ['suker'],
  'diego maradona': ['maradona'],
  'lothar matthaus': ['matthaus'],
  'pele': ['pele'],
  'eusebio': ['eusebio'],
  'romario': ['romario'],
  'vini jr': ['vinicius', 'vinicius jr', 'vinicius junior', 'vini'],
};

const IGNORED_TOKENS = new Set(['jr', 'junior', 'sr', 'senior', 'de', 'da', 'do', 'del', 'la', 'van', 'von', 'the', 'and', 'fc', 'cf']);

export function normalizeWorldCupTriviaText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/ß/g, 'ss')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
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

function buildAcceptedWcAnswers(q: ServerTriviaQuestion): string[] {
  const set = new Set<string>();
  const add = (raw: string) => {
    const n = normalizeWorldCupTriviaText(raw);
    if (!n) return;
    set.add(n);
    if (q.answerKind === 'TEAM') {
      for (const [canon, aliases] of Object.entries(COUNTRY_ALIAS_MAP)) {
        const cn = normalizeWorldCupTriviaText(canon);
        const an = aliases.map(normalizeWorldCupTriviaText);
        if (n === cn || an.includes(n)) {
          set.add(cn);
          an.forEach((a) => set.add(a));
        }
      }
    } else {
      const nicks = PLAYER_NICK_MAP[n];
      if (nicks) nicks.forEach((k) => set.add(normalizeWorldCupTriviaText(k)));
      const parts = n.split(' ').filter(Boolean);
      if (parts.length >= 2) {
        const last = parts[parts.length - 1];
        if (last.length >= 3 && !IGNORED_TOKENS.has(last)) {
          set.add(last);
        } else if (IGNORED_TOKENS.has(last) && parts.length >= 2) {
          const prev = parts[parts.length - 2];
          if (prev.length >= 3) set.add(prev);
        }
        if (parts.length >= 3) {
          set.add(`${parts[parts.length - 2]} ${parts[parts.length - 1]}`);
        }
      }
    }
  };
  add(q.correctAnswer);
  q.acceptedAliases.forEach(add);
  return Array.from(set);
}

/** Strict but typo-tolerant answer checker for World Cup trivia. */
export function isWorldCupTriviaAnswerCorrect(
  submittedRaw: string,
  question: ServerTriviaQuestion
): boolean {
  const submitted = normalizeWorldCupTriviaText(submittedRaw);
  if (!submitted || submitted.length < 2) return false;
  const accepted = buildAcceptedWcAnswers(question);
  // Exact match (including aliases, nicknames, and surname) always passes.
  for (const target of accepted) {
    if (submitted === target) return true;
    const sToks = submitted.split(' ').sort().join(' ');
    const tToks = target.split(' ').sort().join(' ');
    if (sToks === tToks) return true;
  }
  // Guard fuzzy matching so typing another real player/nation never counts as a typo (e.g. "Kahn" vs "Kane", "Ronaldo" vs "Romário").
  const named = getWcBank().answersBySpelling.get(submitted);
  const canon = normalizeWorldCupTriviaText(question.correctAnswer);
  if (named && !named.has(canon)) return false;

  for (const target of accepted) {
    if (target.length <= 3 || submitted.length <= 3) continue;
    if (tokenFuzzyMatch(submitted, target)) return true;
  }
  return false;
}

const POS_WORDS: Record<string, string> = {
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

function describePos(p: PlayerCard): string {
  const key = (p.fc27Position || p.position).toUpperCase();
  return POS_WORDS[key] ?? 'player';
}

function hintDoesNotSpoil(hint: string, answer: string): boolean {
  const nh = normalizeWorldCupTriviaText(hint);
  const na = normalizeWorldCupTriviaText(answer);
  if (!nh || !na) return false;
  if (nh.includes(na)) return false;
  const tokens = na.split(' ').filter((t) => t.length >= 4 && !IGNORED_TOKENS.has(t));
  for (const tok of tokens) {
    if (new RegExp(`\\b${tok}\\b`).test(nh)) return false;
  }
  return true;
}

function displayNation(p: PlayerCard): string {
  return normalizeNationalityName(p.nationality) || p.nationality;
}

function getStatVal(p: PlayerCard, idx: number): number {
  return p.stats[idx] ?? 0;
}

interface WcBank {
  pools: Record<TriviaDifficulty, ServerTriviaQuestion[]>;
  byId: Map<string, ServerTriviaQuestion>;
  answersBySpelling: Map<string, Set<string>>;
  recent: string[];
}

let cachedBank: WcBank | null = null;

function buildWorldCupTriviaBank(): WcBank {
  const pools: Record<TriviaDifficulty, ServerTriviaQuestion[]> = {
    EASY: [],
    MEDIUM: [],
    HARD: [],
  };
  const byId = new Map<string, ServerTriviaQuestion>();
  const answersBySpelling = new Map<string, Set<string>>();
  const seenPrompts = new Set<string>();

  const registerAnswerSpelling = (spelling: string, canonAnswer: string) => {
    const key = normalizeWorldCupTriviaText(spelling);
    if (!key) return;
    const set = answersBySpelling.get(key) ?? new Set<string>();
    set.add(canonAnswer);
    answersBySpelling.set(key, set);
  };

  const push = (q: ServerTriviaQuestion) => {
    const np = normalizeWorldCupTriviaText(q.prompt);
    if (!np || seenPrompts.has(np)) return;
    if (!hintDoesNotSpoil(q.hint, q.correctAnswer)) return;
    seenPrompts.add(np);
    pools[q.difficulty].push(q);
    byId.set(q.id, q);
    const canon = normalizeWorldCupTriviaText(q.correctAnswer);
    for (const variant of buildAcceptedWcAnswers(q)) {
      registerAnswerSpelling(variant, canon);
    }
  };

  // 1) Curated FIFA World Cup history questions (1930–2026)
  CURATED_WORLD_CUP_SEEDS.forEach((s, idx) => {
    push({
      id: `wc-cur-${idx}`,
      league: 'World Cup',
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

  // 2) Active verified 2026 World Cup squad questions (658 players across 46 nations)
  const active = getLeagueCatalog('World Cup', false).filter((c) => c.tier !== 'LEGEND');
  const legends = getLeagueLegends('World Cup');

  const byNation = new Map<string, PlayerCard[]>();
  for (const p of active) {
    const nat = displayNation(p);
    const arr = byNation.get(nat) ?? [];
    arr.push(p);
    byNation.set(nat, arr);
  }
  for (const [nat, list] of byNation.entries()) {
    list.sort((a, b) => b.fifaRating - a.fifaRating || a.name.localeCompare(b.name));
    byNation.set(nat, list);
  }

  // Uniqueness indexes for unambiguous PLAYER questions
  const natClubPosCount = new Map<string, number>();
  const natPosFootCount = new Map<string, number>();
  for (const p of active) {
    const nat = displayNation(p);
    const posCode = (p.fc27Position || p.position).toUpperCase();
    const k1 = `${nat}|${p.club}|${posCode}`;
    natClubPosCount.set(k1, (natClubPosCount.get(k1) ?? 0) + 1);
    const k2 = `${nat}|${posCode}|${p.preferredFoot}`;
    natPosFootCount.set(k2, (natPosFootCount.get(k2) ?? 0) + 1);
  }

  // 2a) Nation Identification from 2026 World Cup squad player -> TEAM (country)
  for (const p of active) {
    const nat = displayNation(p);
    const posWord = describePos(p);
    const diff: TriviaDifficulty =
      p.fifaRating >= 84 ? 'EASY' : p.fifaRating >= 78 ? 'MEDIUM' : 'HARD';
    const hintText = p.club
      ? `At club level, this player represents ${p.club}.`
      : `He played as a ${posWord} in the 2026 FIFA World Cup squad.`;
    push({
      id: `wc-nat-${p.athleteId}`,
      league: 'World Cup',
      category: '2026 World Cup Squads',
      difficulty: diff,
      answerKind: 'TEAM',
      prompt: `Which nation did ${posWord} ${p.name} represent in the 2026 FIFA World Cup squad?`,
      correctAnswer: nat,
      acceptedAliases: [],
      hint: hintText,
      explanation: `${p.name} (${p.club}) was part of ${nat}’s official 2026 FIFA World Cup squad.`,
    });
  }

  // 2b) Unique 2026 World Cup Player clues (Nation + Club + Position) -> PLAYER
  for (const p of active) {
    const nat = displayNation(p);
    const posCode = (p.fc27Position || p.position).toUpperCase();
    const posWord = describePos(p);
    const key = `${nat}|${p.club}|${posCode}`;
    if ((natClubPosCount.get(key) ?? 0) !== 1) continue;
    const diff: TriviaDifficulty =
      p.fifaRating >= 84 ? 'EASY' : p.fifaRating >= 78 ? 'MEDIUM' : 'HARD';
    const teammates = (byNation.get(nat) ?? []).filter((t) => t.athleteId !== p.athleteId);
    const tmHint = teammates[0]
      ? `He shares ${nat}’s 2026 World Cup squad with ${teammates[0].name}.`
      : `He is a ${p.preferredFoot.toLowerCase()}-footed ${posWord}.`;
    push({
      id: `wc-who-${p.athleteId}`,
      league: 'World Cup',
      category: '2026 World Cup Squads',
      difficulty: diff,
      answerKind: 'PLAYER',
      prompt: `Which ${nat} ${posWord} playing club football for ${p.club} was named to the 2026 FIFA World Cup squad?`,
      correctAnswer: p.name,
      acceptedAliases: [],
      hint: tmHint,
      explanation: `${p.name} (${p.club}) is the lone ${nat} ${posWord} in that club in the 2026 World Cup deck.`,
    });
  }

  // 2c) 2026 World Cup National Squad Leaders (highest-rated overall & per position) -> PLAYER
  const statLabels: Array<{ idx: number; label: string; superlative: string }> = [
    { idx: 0, label: 'pace', superlative: 'fastest' },
    { idx: 1, label: 'shooting', superlative: 'highest-shooting' },
    { idx: 2, label: 'passing', superlative: 'best-passing' },
    { idx: 3, label: 'dribbling', superlative: 'best-dribbling' },
    { idx: 4, label: 'defending', superlative: 'top-defending' },
    { idx: 5, label: 'physical', superlative: 'most physical' },
  ];

  for (const [nat, roster] of byNation.entries()) {
    if (roster.length < 4) continue;
    const diffBase: TriviaDifficulty =
      roster.length >= 20 ? 'EASY' : roster.length >= 12 ? 'MEDIUM' : 'HARD';

    // Overall squad leader
    const sorted = [...roster].sort((a, b) => b.fifaRating - a.fifaRating);
    if (sorted[0].fifaRating > sorted[1].fifaRating) {
      const top = sorted[0];
      push({
        id: `wc-top-${nat}-${top.athleteId}`,
        league: 'World Cup',
        category: '2026 Squad Leaders',
        difficulty: diffBase,
        answerKind: 'PLAYER',
        prompt: `Who is the highest-rated player in ${nat}’s 2026 FIFA World Cup squad?`,
        correctAnswer: top.name,
        acceptedAliases: [],
        hint: `This ${describePos(top)} plays club football for ${top.club}.`,
        explanation: `${top.name} (${top.fifaRating} OVR) leads ${nat}’s 2026 World Cup squad.`,
      });
    }

    // Per-position leader (GK/DEF/MID/ATK)
    for (const pos of ['GK', 'DEF', 'MID', 'ATK'] as const) {
      const group = roster.filter((p) => p.position === pos).sort((a, b) => b.fifaRating - a.fifaRating);
      if (group.length < 2 || group[0].fifaRating <= group[1].fifaRating) continue;
      const top = group[0];
      const posNoun = pos === 'GK' ? 'goalkeeper' : pos === 'DEF' ? 'defender' : pos === 'MID' ? 'midfielder' : 'forward';
      push({
        id: `wc-toppos-${nat}-${pos}-${top.athleteId}`,
        league: 'World Cup',
        category: '2026 Squad Leaders',
        difficulty: pos === 'ATK' || pos === 'MID' ? diffBase : 'MEDIUM',
        answerKind: 'PLAYER',
        prompt: `Who is ${nat}’s highest-rated ${posNoun} in their 2026 FIFA World Cup squad?`,
        correctAnswer: top.name,
        acceptedAliases: [],
        hint: `This ${describePos(top)} plays club football for ${top.club}.`,
        explanation: `${top.name} (${top.fifaRating} OVR) tops ${nat}’s ${posNoun} group for 2026.`,
      });
    }

    // Stat leaders (outfielders only for non-GK stats)
    const outfield = roster.filter((p) => p.position !== 'GK');
    if (outfield.length >= 4) {
      for (const st of statLabels) {
        const byStat = [...outfield].sort((a, b) => getStatVal(b, st.idx) - getStatVal(a, st.idx));
        if (getStatVal(byStat[0], st.idx) <= getStatVal(byStat[1], st.idx)) continue;
        const top = byStat[0];
        push({
          id: `wc-stat-${nat}-${st.idx}-${top.athleteId}`,
          league: 'World Cup',
          category: '2026 Squad Stats',
          difficulty: st.idx <= 1 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Which outfielder in ${nat}’s 2026 World Cup squad ranks as the ${st.superlative} player (highest ${st.label})?`,
          correctAnswer: top.name,
          acceptedAliases: [],
          hint: `This ${describePos(top)} plays club football for ${top.club}.`,
          explanation: `${top.name} leads ${nat}’s 2026 squad in ${st.label} (${getStatVal(top, st.idx)}).`,
        });
      }
    }

    // Head-to-head national squad stat duels (unique pair comparisons)
    const topSlice = outfield.slice(0, Math.min(8, outfield.length));
    let duelCount = 0;
    for (let i = 0; i < topSlice.length && duelCount < 14; i++) {
      for (let j = i + 1; j < topSlice.length && duelCount < 14; j++) {
        const a = topSlice[i];
        const b = topSlice[j];
        const st = statLabels[(i + j) % statLabels.length];
        const av = getStatVal(a, st.idx);
        const bv = getStatVal(b, st.idx);
        if (Math.abs(av - bv) < 4) continue;
        const winner = av > bv ? a : b;
        const loser = av > bv ? b : a;
        push({
          id: `wc-duel-${nat}-${st.idx}-${a.athleteId}-${b.athleteId}`,
          league: 'World Cup',
          category: 'World Cup Stat Duel',
          difficulty: Math.abs(av - bv) >= 12 ? 'EASY' : Math.abs(av - bv) >= 7 ? 'MEDIUM' : 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${nat} 2026 World Cup teammates ${a.name} and ${b.name}, who has the higher ${st.label} rating?`,
          correctAnswer: winner.name,
          acceptedAliases: [],
          hint: `The leader plays club football for ${winner.club} (${describePos(winner)}).`,
          explanation: `${winner.name} (${Math.max(av, bv)} ${st.label}) edges out ${loser.name} (${Math.min(av, bv)}).`,
        });
        duelCount++;
      }
    }

    // Unique Nationality + Position + Preferred Foot clue -> PLAYER
    for (const p of roster) {
      const posCode = (p.fc27Position || p.position).toUpperCase();
      const k2 = `${nat}|${posCode}|${p.preferredFoot}`;
      if ((natPosFootCount.get(k2) ?? 0) !== 1) continue;
      push({
        id: `wc-foot-${p.athleteId}`,
        league: 'World Cup',
        category: '2026 World Cup Squads',
        difficulty: p.fifaRating >= 84 ? 'MEDIUM' : 'HARD',
        answerKind: 'PLAYER',
        prompt: `Who is the only ${p.preferredFoot.toLowerCase()}-footed ${describePos(p)} in ${nat}’s 2026 World Cup squad?`,
        correctAnswer: p.name,
        acceptedAliases: [],
        hint: `At club level, he plays for ${p.club}.`,
        explanation: `${p.name} (${p.club}) is the lone ${p.preferredFoot.toLowerCase()}-footed ${describePos(p)} for ${nat}.`,
      });
    }
  }

  // 3) World Cup Champion Legends questions (73 retired-international World Cup winners)
  for (const leg of legends) {
    const nat = displayNation(leg);
    const posWord = describePos(leg);
    const diff: TriviaDifficulty =
      leg.fifaRating >= 93 ? 'EASY' : leg.fifaRating >= 90 ? 'MEDIUM' : 'HARD';
    push({
      id: `wc-leg-nat-${leg.athleteId}`,
      league: 'World Cup',
      category: 'World Cup Legends',
      difficulty: diff,
      answerKind: 'TEAM',
      prompt: `Which nation did World Cup-winning ${posWord} Legend ${leg.name} represent on the international stage?`,
      correctAnswer: nat,
      acceptedAliases: [],
      hint: `This iconic ${posWord} also starred at club level for ${leg.club}.`,
      explanation: `${leg.name} lifted the FIFA World Cup with ${nat} before retiring from international football.`,
    });
  }

  return { pools, byId, answersBySpelling, recent: [] };
}

function getWcBank(): WcBank {
  if (!cachedBank) cachedBank = buildWorldCupTriviaBank();
  return cachedBank;
}

export function getWorldCupTriviaPool(difficulty: TriviaDifficulty): ServerTriviaQuestion[] {
  return getWcBank().pools[difficulty];
}

export function getWorldCupTriviaQuestionById(questionId: string): ServerTriviaQuestion | null {
  return getWcBank().byId.get(questionId) ?? null;
}

const MAX_RECENT = 300;
const CURATED_CHANCE = 0.45;

export function pickWorldCupTriviaQuestion(
  difficulty: TriviaDifficulty,
  matchUsedIds: Set<string>,
  seatUsedIds: Set<string>
): ServerTriviaQuestion | null {
  const bank = getWcBank();
  const pool = bank.pools[difficulty];
  if (pool.length === 0) return null;

  const usedAnswers = new Set([...matchUsedIds].map((id) => bank.byId.get(id)?.correctAnswer));
  const lastCategory = bank.byId.get([...matchUsedIds].pop() ?? '')?.category;
  const recentLimit = Math.min(MAX_RECENT, Math.floor(pool.length / 2));
  const recent = new Set(bank.recent.slice(-recentLimit));

  const chooseFrom = (source: ServerTriviaQuestion[]): ServerTriviaQuestion | null => {
    let left = source.filter((q) => !matchUsedIds.has(q.id) && !seatUsedIds.has(q.id));
    for (const keep of [
      (q: ServerTriviaQuestion) => !recent.has(q.id),
      (q: ServerTriviaQuestion) => !usedAnswers.has(q.correctAnswer),
      (q: ServerTriviaQuestion) => q.category !== lastCategory,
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

export function getWorldCupTriviaStats() {
  const bank = getWcBank();
  return {
    easy: bank.pools.EASY.length,
    medium: bank.pools.MEDIUM.length,
    hard: bank.pools.HARD.length,
    total: bank.pools.EASY.length + bank.pools.MEDIUM.length + bank.pools.HARD.length,
    curated: bank.pools.EASY.concat(bank.pools.MEDIUM, bank.pools.HARD).filter((q) => q.curated).length,
  };
}
