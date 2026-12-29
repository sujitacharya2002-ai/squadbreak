import type { CricketTier } from './cricketConfig.ts';

/**
 * Unified, curated Cricket player ratings & tiers (single source of truth across
 * both International and IPL so the same player never has two separate ratings
 * or card identities across leagues).
 *
 * Counts:
 * - LEGEND: 89 (10 pts)
 * - ELITE:  27 (7 pts)  — exact user-curated Elite list
 * - GOLD:   194 (5 pts)
 * - SILVER: 245 (3 pts)
 * - BRONZE: 110 (1 pt)
 * Total unique players: 665
 */

export interface CricketCustomRatingEntry {
  name: string;
  tier: CricketTier;
  rating: number;
  points: 1 | 3 | 5 | 7 | 10;
}

const POINTS_BY_TIER: Record<CricketTier, 1 | 3 | 5 | 7 | 10> = {
  BRONZE: 1,
  SILVER: 3,
  GOLD: 5,
  ELITE: 7,
  LEGEND: 10,
};

function parseTierBlock(tier: CricketTier, raw: string): CricketCustomRatingEntry[] {
  const entries: CricketCustomRatingEntry[] = [];
  const re = /([^,()]+?)\s*\((?:WK|BAT|ALL|BOWL),\s*(\d+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const name = m[1].trim();
    const rating = Number(m[2]);
    if (!name || !Number.isFinite(rating)) continue;
    entries.push({
      name,
      tier,
      rating,
      points: POINTS_BY_TIER[tier],
    });
  }
  return entries;
}

const LEGEND_LIST = `
Brian Lara (BAT, 95), Viv Richards (BAT, 95), Glenn McGrath (BOWL, 94), Malcolm Marshall (BOWL, 94),
Adam Gilchrist (WK, 93), Imran Khan (ALL, 93), Kumar Sangakkara (WK, 93), Muttiah Muralitharan (BOWL, 93),
Ricky Ponting (BAT, 93), Sunil Gavaskar (BAT, 93), AB de Villiers (BAT, 92), Garfield Sobers (ALL, 92),
Jacques Kallis (ALL, 92), Lasith Malinga (BOWL, 92), MS Dhoni (WK, 92), Sachin Tendulkar (BAT, 92),
Dale Steyn (BOWL, 91), Don Bradman (BAT, 91), Kapil Dev (ALL, 91), Shane Warne (BOWL, 91),
Wasim Akram (BOWL, 91), Shivnarine Chanderpaul (BAT, 87), Alastair Cook (BAT, 85), Mahela Jayawardene (BAT, 85),
Mark Boucher (WK, 85), Stuart Broad (BOWL, 85), VVS Laxman (BAT, 85), Allan Border (BAT, 84),
Allan Donald (BOWL, 84), Chaminda Vaas (BOWL, 84), Javed Miandad (BAT, 84), Moin Khan (WK, 84),
Andy Flower (WK, 83), Hashim Amla (BAT, 83), Ian Healy (WK, 83), Michael Holding (BOWL, 83),
Aravinda de Silva (BAT, 82), Ashish Nehra (BOWL, 82), Bob Willis (BOWL, 82), Courtney Walsh (BOWL, 82),
Dennis Lillee (BOWL, 82), Harbhajan Singh (BOWL, 82), Jeff Dujon (WK, 82), Martin Crowe (BAT, 82),
Shahid Afridi (ALL, 82), Shane Watson (ALL, 82), Shaun Pollock (ALL, 82), Shoaib Akhtar (BOWL, 82),
Sourav Ganguly (BAT, 82), Younis Khan (BAT, 82), Yuvraj Singh (ALL, 82), Alec Stewart (WK, 81),
Brett Lee (BOWL, 81), Clive Lloyd (BAT, 81), Dwayne Bravo (ALL, 81), Graeme Smith (BAT, 81),
Graham Gooch (BAT, 81), Richard Hadlee (ALL, 81), Andrew Flintoff (ALL, 80), Anil Kumble (BOWL, 80),
Brendon McCullum (WK, 80), Curtly Ambrose (BOWL, 80), Ian Botham (ALL, 80), Kieron Pollard (ALL, 80),
Parthiv Patel (WK, 80), Rahul Dravid (BAT, 80), Ravichandran Ashwin (BOWL, 80), Waqar Younis (BOWL, 80),
Zaheer Khan (BOWL, 80), Albie Morkel (ALL, 79), Dinesh Karthik (WK, 79), Gautam Gambhir (BAT, 79),
Inzamam-ul-Haq (BAT, 79), Irfan Pathan (ALL, 79), Michael Hussey (BAT, 79), Piyush Chawla (BOWL, 79),
Robin Uthappa (WK, 79), Shaun Marsh (BAT, 79), Virender Sehwag (BAT, 79), Ambati Rayudu (BAT, 78),
Amit Mishra (BOWL, 78), Andre Russell (ALL, 78), Daniel Vettori (BOWL, 78), Kane Williamson (BAT, 78),
Matthew Hayden (BAT, 78), Sanath Jayasuriya (ALL, 78), Suresh Raina (BAT, 78), Wriddhiman Saha (WK, 78),
Yusuf Pathan (ALL, 78)
`;

const ELITE_LIST = `
Harry Brook (BAT, 95), Jasprit Bumrah (BOWL, 95), Joe Root (BAT, 95), Ravindra Jadeja (ALL, 95),
Josh Hazlewood (BOWL, 94), Rohit Sharma (BAT, 94), Shubman Gill (BAT, 94), Travis Head (BAT, 94),
Daryl Mitchell (ALL, 93), Pat Cummins (BOWL, 92), Virat Kohli (BAT, 92), Steve Smith (BAT, 91),
Kagiso Rabada (BOWL, 90), Jos Buttler (WK, 89), Abhishek Sharma (ALL, 88), Mitchell Starc (BOWL, 88),
Ollie Robinson (BOWL, 88), Rishabh Pant (WK, 88), Adil Rashid (BOWL, 87), Mitchell Marsh (ALL, 87),
Scott Boland (BOWL, 87), Shaheen Afridi (BOWL, 87), Dewald Brevis (BAT, 86), Shreyas Iyer (BAT, 86),
Adam Zampa (BOWL, 85), Ben Duckett (BAT, 85), Temba Bavuma (BAT, 85)
`;

const GOLD_LIST = `
Sandeep Lamichhane (BOWL, 93), Saurabh Netravalkar (BOWL, 83), Bas de Leede (ALL, 82),
Logan van Beek (ALL, 82), Andries Gous (WK, 80), JJ Smit (ALL, 80), Muhammad Waseem (BAT, 80),
Dipendra Singh Airee (ALL, 79), Zeeshan Maqsood (ALL, 78), Aqib Ilyas (ALL, 77),
Rohit Paudel (BAT, 77), Max O'Dowd (BAT, 76), Scott Edwards (WK, 76), Aaron Jones (BAT, 75),
Paul van Meekeren (BOWL, 75),
Heinrich Klaasen (WK, 95), Ben Stokes (ALL, 94), Hardik Pandya (ALL, 94), Mohammad Nabi (ALL, 94),
Rashid Khan (BOWL, 94), Trent Boult (BOWL, 92), Mohammad Rizwan (WK, 91), Cameron Green (ALL, 90),
Nicholas Pooran (WK, 90), Kamindu Mendis (ALL, 89), Mustafizur Rahman (BOWL, 89), Nathan Lyon (BOWL, 89),
Salman Agha (ALL, 89), Sunil Narine (ALL, 89), Ibrahim Zadran (BAT, 88), Mohammed Siraj (BOWL, 88),
Varun Chakaravarthy (BOWL, 88), Yashasvi Jaiswal (BAT, 88), Alex Carey (WK, 87), Arshdeep Singh (BOWL, 86),
Axar Patel (ALL, 86), Jofra Archer (BOWL, 86), Kuldeep Yadav (BOWL, 86), Matheesha Pathirana (BOWL, 86),
Mohammed Shami (BOWL, 86), Wanindu Hasaranga (ALL, 86), Marnus Labuschagne (BAT, 85),
Shakib Al Hasan (ALL, 85), Tilak Varma (BAT, 85), Noor Ahmad (BOWL, 84), AM Ghazanfar (BOWL, 83),
Fazalhaq Farooqi (BOWL, 82), Gulbadin Naib (ALL, 82), Rahmanullah Gurbaz (WK, 82),
Azmatullah Omarzai (ALL, 81), Mujeeb Ur Rahman (BOWL, 77),
Babar Azam (BAT, 84), Beau Webster (ALL, 84),
Devon Conway (BAT, 84), Glenn Phillips (ALL, 84), Keshav Maharaj (BOWL, 84), Marco Jansen (ALL, 84),
Matt Henry (BOWL, 84), Mehidy Hasan Miraz (ALL, 84), Mitchell Santner (ALL, 84), Pathum Nissanka (BAT, 84),
Quinton de Kock (WK, 84), Ruturaj Gaikwad (BAT, 84), Sikandar Raza (ALL, 84), Suryakumar Yadav (BAT, 84),
Vaibhav Sooryavanshi (BAT, 84), Washington Sundar (ALL, 84), Will Jacks (ALL, 84), Yuzvendra Chahal (BOWL, 84),
Alzarri Joseph (BOWL, 83), Bhuvneshwar Kumar (BOWL, 83), Gus Atkinson (BOWL, 83), Jayden Seales (BOWL, 83),
Kartik Tyagi (BOWL, 83), Kemar Roach (BOWL, 83), Krunal Pandya (ALL, 83), Kusal Mendis (WK, 83),
Priyansh Arya (BAT, 83), Ravi Bishnoi (BOWL, 83), Aaron Hardie (ALL, 82), Charith Asalanka (BAT, 82),
David Miller (BAT, 82), Deepak Chahar (BOWL, 82), Dunith Wellalage (ALL, 82), Henry Nicholls (BAT, 82),
Ishan Kishan (WK, 82), Mark Chapman (BAT, 82), Matthew Short (BAT, 82), Mukesh Choudhary (BOWL, 82),
Rachin Ravindra (BAT, 82), Reece Topley (BOWL, 82), Sai Sudharsan (BAT, 82), Shadman Islam (BAT, 82),
Taijul Islam (BOWL, 82), Zak Crawley (BAT, 82), Aiden Markram (BAT, 81), Digvesh Rathi (BOWL, 81),
Imam-ul-Haq (BAT, 81), Paul Stirling (BAT, 81), Sam Curran (ALL, 81), Suryansh Shedge (ALL, 81),
Tony de Zorzi (BAT, 81), Ajaz Patel (BOWL, 80), Dhananjaya de Silva (ALL, 80), Dilshan Madushanka (BOWL, 80),
Jack Edwards (ALL, 80), Josh Inglis (WK, 80), KL Rahul (WK, 80), Lungi Ngidi (BOWL, 80),
Marcus Stoinis (ALL, 80), Matt Renshaw (BAT, 80), Matthew Kuhnemann (BOWL, 80), Mohsin Khan (BOWL, 80),
Mukesh Kumar (BOWL, 80), Prasidh Krishna (BOWL, 80), Ramesh Mendis (ALL, 80), Riyan Parag (ALL, 80),
Ryan Rickelton (WK, 80), Sadeera Samarawickrama (BAT, 80), Shahbaz Ahmed (ALL, 80), Shai Hope (WK, 80),
Shivam Dube (ALL, 80), Tom Blundell (WK, 80), Tom Latham (WK, 80), Will Young (BAT, 80),
Ayush Badoni (ALL, 79), Haris Rauf (BOWL, 79), Justin Greaves (ALL, 79), Kavem Hodge (BAT, 79),
Lorcan Tucker (WK, 79), Mahedi Hasan (ALL, 79), Matthew Potts (BOWL, 79), Sanju Samson (WK, 79),
Shashank Singh (BAT, 79), Shoaib Bashir (BOWL, 79), Tanzim Hasan Sakib (BOWL, 79), Will O'Rourke (BOWL, 79),
Yash Thakur (BOWL, 79), Anrich Nortje (BOWL, 78), Cooper Connolly (ALL, 78), Ish Sodhi (BOWL, 78),
Josh Little (BOWL, 78), Kraigg Brathwaite (BAT, 78), Kyle Verreynne (WK, 78), Manimaran Siddharth (BOWL, 78),
Matthew Breetzke (BAT, 78), Michael Bracewell (ALL, 78), Najibullah Zadran (BAT, 78), Rinku Singh (BAT, 78),
Sahibzada Farhan (BAT, 78), Shimron Hetmyer (BAT, 78), Vyshak Vijaykumar (BOWL, 78), Andrew Balbirnie (BAT, 77),
Curtis Campher (ALL, 77), George Linde (ALL, 77), Gerald Coetzee (BOWL, 77), Harry Tector (BAT, 77),
Jack Leach (BOWL, 77), Jake Fraser-McGurk (BAT, 77), Maheesh Theekshana (BOWL, 77), Noman Ali (BOWL, 77),
Akash Deep (BOWL, 76), Corbin Bosch (ALL, 76), Dhruv Jurel (WK, 76), Fakhar Zaman (BAT, 76),
Harshit Rana (BOWL, 76), James Coles (ALL, 76), Josh Tongue (BOWL, 76), Keacy Carty (BAT, 76),
Khaleel Ahmed (BOWL, 76), Nahid Rana (BOWL, 76), Nathan Smith (BOWL, 76), Ollie Pope (BAT, 76),
Phil Salt (WK, 76), Prithvi Shaw (BAT, 76), Rajat Patidar (BAT, 76), Sakib Hussain (BOWL, 76),
Saud Shakeel (BAT, 76), Shadab Khan (ALL, 76), Taskin Ahmed (BOWL, 76), Tim David (ALL, 76),
Tristan Stubbs (BAT, 76), Anshul Kamboj (ALL, 75), Anukul Roy (ALL, 75), Asitha Fernando (BOWL, 75),
Dasun Shanaka (ALL, 75), Kusal Perera (WK, 75), Manav Suthar (BOWL, 75), Manish Pandey (BAT, 75),
Prabath Jayasuriya (BOWL, 75), Sajid Khan (BOWL, 75), Sarfaraz Khan (BAT, 75), Tom Banton (WK, 75),
Yash Dayal (BOWL, 75)
`;

const SILVER_LIST = `
Richie Berrington (BAT, 72), Brandon McMullen (ALL, 71), George Munsey (BAT, 71), Gerhard Erasmus (ALL, 71),
Monank Patel (WK, 70), Saad Bin Zafar (ALL, 70), Alishan Sharafu (BAT, 69), Darwish Rasooli (BAT, 69),
Kaleem Sana (BOWL, 69), Kushal Bhurtel (BAT, 69), Naveed Zadran (BOWL, 67), Fareed Ahmad (BOWL, 66),
Ikram Alikhil (WK, 65), Ruben Trumpelmann (BOWL, 65), Virandeep Singh (ALL, 65), Bilal Khan (BOWL, 64),
Hazratullah Zazai (BAT, 64), Norman Vanua (ALL, 64), Michael Leask (ALL, 63), Aaron Johnson (BAT, 61),
Aasif Sheikh (WK, 61), Brad Wheal (BOWL, 60), Nizakat Khan (BAT, 60),
Abrar Ahmed (BOWL, 74), Brandon King (BAT, 74), Brian Bennett (BAT, 74), Craig Ervine (BAT, 74),
Jeffrey Vandersay (BOWL, 74), Kyle Mayers (ALL, 74), Nathan Ellis (BOWL, 74), Nishant Sindhu (ALL, 74),
Nitish Kumar Reddy (ALL, 74), Prashant Veer (BAT, 74), Reeza Hendricks (BAT, 74), Richard Gleeson (BOWL, 74),
Romario Shepherd (ALL, 74), Ryan Burl (ALL, 74), Saim Ayub (ALL, 74), Shardul Thakur (ALL, 74),
Sherfane Rutherford (BAT, 74), Tim Seifert (WK, 74), Towhid Hridoy (BAT, 74), Akshat Raghuwanshi (BAT, 73),
Blessing Muzarabani (BOWL, 73), Hashmatullah Shahidi (BAT, 73), Litton Das (WK, 73), Lockie Ferguson (BOWL, 73),
Prince Yadav (BOWL, 73), Ramandeep Singh (ALL, 73), Todd Murphy (BOWL, 73), Yudhvir Singh (BOWL, 73),
Akeal Hosein (BOWL, 72), Avesh Khan (BOWL, 72), Jamie Smith (WK, 72), Mominul Haque (BAT, 72),
Musheer Khan (ALL, 72), Najmul Hossain Shanto (BAT, 72), Rasikh Dar (BOWL, 72), Rehan Ahmed (ALL, 72),
Roston Chase (ALL, 72), Sameer Rizvi (BAT, 72), Sandeep Sharma (BOWL, 72), Shamar Joseph (BOWL, 72),
Simon Harmer (BOWL, 72), T Natarajan (BOWL, 72), Tabraiz Shamsi (BOWL, 72), Arshad Khan (BOWL, 71),
George Dockrell (ALL, 71), Gudakesh Motie (BOWL, 71), Jacob Bethell (ALL, 71), James Neesham (ALL, 71),
Jhye Richardson (BOWL, 71), Kamran Ghulam (BAT, 71), Mark Adair (BOWL, 71), Nandre Burger (BOWL, 71),
Nehal Wadhera (BAT, 71), Nurul Hasan (WK, 71), Praful Hinge (BOWL, 71), Shoriful Islam (BOWL, 71),
Spencer Johnson (BOWL, 71), Vishnu Vinod (WK, 71), Aamer Jamal (ALL, 70), Abbas Afridi (BOWL, 70),
Abishek Porel (BAT, 70), Dan Lawrence (ALL, 70), Devdutt Padikkal (BAT, 70), Dushmantha Chameera (BOWL, 70),
Jason Holder (ALL, 70), Jayant Yadav (BOWL, 70), Jitesh Sharma (WK, 70), Kyle Jamieson (BOWL, 70),
Liam Livingstone (ALL, 70), Mayank Yadav (BOWL, 70), Mohammad Nawaz (ALL, 70), Naman Dhir (ALL, 70),
Ottneil Baartman (BOWL, 70), Rahmat Shah (BAT, 70), Shan Masood (BAT, 70), Sonny Baker (BOWL, 70),
Tanveer Sangha (BOWL, 70), Tanzid Hasan (BAT, 70), Vaibhav Arora (BOWL, 70), Evin Lewis (BAT, 69),
Kasun Rajitha (BOWL, 69), Khurram Shahzad (BOWL, 69), Naseem Shah (BOWL, 69), Prabhsimran Singh (WK, 69),
Rahul Tripathi (BAT, 69), Raj Angad Bawa (ALL, 69), Senuran Muthusamy (ALL, 69), Shahrukh Khan (BAT, 69),
Tadiwanashe Marumani (WK, 69), Zakir Hasan (BAT, 69), Aniket Verma (BAT, 68), Ashwani Kumar (BOWL, 68),
Brydon Carse (ALL, 68), Collins Obuya (ALL, 68), Finn Allen (WK, 68), Harpreet Brar (ALL, 68),
Harshal Patel (ALL, 68), Jacob Duffy (BOWL, 68), Jahandad Khan (ALL, 68), Jaker Ali (WK, 68),
Jordan Cox (BAT, 68), Lahiru Kumara (BOWL, 68), Nuwan Thushara (BOWL, 68), Obed McCoy (BOWL, 68),
Prenelan Subrayen (BOWL, 68), Rahul Chahar (BOWL, 68), Rovman Powell (ALL, 68), Tevin Imlach (WK, 68),
Trevor Gwandu (BOWL, 68), Abdul Samad (BAT, 67), Amir Jangoo (BAT, 67), Auqib Dar (ALL, 67),
Ayush Mhatre (BAT, 67), Janith Liyanage (BAT, 67), Jomel Warrican (BOWL, 67), Jordan Hermann (BAT, 67),
Luke Jongwe (ALL, 67), Tagenarine Chanderpaul (BAT, 67), Vikalp Tiwari (ALL, 67), Wessly Madhevere (ALL, 67),
Wiaan Mulder (ALL, 67), Ben Curran (BAT, 66), Delray Rawlins (ALL, 66), Hasan Mahmud (BOWL, 66),
John Campbell (BAT, 66), Lasith Croospulle (BAT, 66), Lhuan-dre Pretorius (BAT, 66), Luke Wood (BOWL, 66),
Marcus Harris (BAT, 66), Milton Shumba (ALL, 66), Nick Welch (BAT, 66), Shreyas Gopal (BOWL, 66),
Tanaka Chivanga (BOWL, 66), Tushar Deshpande (BOWL, 66), Usman Khan (WK, 66), Vishwa Fernando (BOWL, 66),
Will Sutherland (ALL, 66), Xavier Bartlett (BOWL, 66), Adithya Ashok (BOWL, 65), Anamul Haque (BAT, 65),
Avishka Fernando (BAT, 65), Bahir Shah (BAT, 65), Dean Foxcroft (ALL, 65), Fabian Allen (ALL, 65),
Faheem Ashraf (ALL, 65), Matt Fisher (BOWL, 65), Md Kounain Quraishi (ALL, 65), Mohammad Haris (WK, 65),
Nitish Rana (BAT, 65), Olly Stone (BOWL, 65), Raghu Sharma (BOWL, 65), Ramakrishna Ghosh (ALL, 65),
Tim Robinson (BAT, 65), Tom Hartley (BOWL, 65), Anuj Rawat (WK, 64), Ashutosh Sharma (BAT, 64),
Ebadot Hossain (BOWL, 64), Eshan Malinga (BOWL, 64), Jason Smith (BAT, 64), Jaydev Unadkat (BOWL, 64),
Jonathan Campbell (ALL, 64), Joylord Gumbie (WK, 64), Khushdil Shah (ALL, 64), Lutho Sipamla (BOWL, 64),
Paul Walter (BAT, 64), Rahul Tewatia (ALL, 64), Rhys Mariu (BAT, 64), Vipraj Nigam (ALL, 64),
Angkrish Raghuvanshi (BAT, 63), Ben Lister (BOWL, 63), Brian Masaba (ALL, 63), Gurnoor Singh Brar (BOWL, 63),
Matthew Forde (ALL, 63), Naveen-ul-Haq (BOWL, 63), Riazat Ali Shah (ALL, 63), Richard Ngarava (BOWL, 63),
Urvil Patel (WK, 63), Venkatesh Iyer (ALL, 63), Zeeshan Ansari (BOWL, 63), Aman Rao Perala (BAT, 62),
Binura Fernando (BOWL, 62), Clive Madande (WK, 62), David Bedingham (BAT, 62), Dion Myers (BAT, 62),
Donovan Ferreira (WK, 62), Harsh Dubey (ALL, 62), Jamie Overton (ALL, 62), Kartik Chadha (BOWL, 62),
Kwena Maphaka (BOWL, 62), Mikyle Louis (BAT, 62), Nuwanidu Fernando (BAT, 62), Sai Kishore (BOWL, 62),
Tom Curran (ALL, 62), Zubayr Hamza (BAT, 62), Abdul Malik (BAT, 61), Anderson Phillip (BOWL, 61),
Bailapudi Yeswanth (BOWL, 61), Blair Tickner (BOWL, 61), Brad Evans (ALL, 61), Cole McConchie (ALL, 61),
Craig Overton (ALL, 61), Liam Dawson (ALL, 61), Madhav Tiwari (ALL, 61), Saif Hassan (BAT, 61),
Sean Abbott (ALL, 61), Shubham Dubey (BAT, 61), Suyash Sharma (BOWL, 61), Takudzwanashe Kaitano (BAT, 61),
Abhilash Shetty (BOWL, 60), Afif Hossain (ALL, 60), Badal Rawat (BOWL, 60), Harnoor Pannu (BAT, 60),
Karim Janat (ALL, 60), Khaled Ahmed (BOWL, 60), Kumar Kushagra (WK, 60), Mohammad Wasim Jr (BOWL, 60),
Nasum Ahmed (BOWL, 60), Oshada Fernando (BAT, 60), Sharafuddin Ashraf (ALL, 60), Soumya Sarkar (BAT, 60),
Uday Saharan (BAT, 60), Vicky Ostwal (ALL, 60)
`;

const BRONZE_LIST = `
Mohammad Ishaq (WK, 59), Jan Frylinck (ALL, 56), Assad Vala (ALL, 54), Aayan Afzal Khan (ALL, 51),
Harmeet Singh (ALL, 50), Babar Hayat (BAT, 49), Afsar Zazai (WK, 48), Charles Perchard (BOWL, 48),
Nangeyalia Kharote (ALL, 48),
Akila Dananjaya (BOWL, 59), Haseebullah Khan (WK, 59), Kartik Yadav (ALL, 59), Lance Morris (BOWL, 59),
Raj Limbani (BOWL, 59), Arjun Tendulkar (BOWL, 58), Ben Dwarshuis (ALL, 58), Bjorn Fortuin (ALL, 58),
Mitchell Owen (ALL, 58), Sam Hain (BAT, 58), Smaran Ravichandran (BAT, 58), Tayyab Tahir (BAT, 58),
Arshin Kulkarni (ALL, 57), Kartik Sharma (WK, 57), Mir Hamza (BOWL, 57), Ravija Sandaruwan (BAT, 57),
Zia-ur-Rehman (BOWL, 57), Andile Phehlukwayo (ALL, 56), Chad Bowes (BAT, 56), Kevin Sinclair (ALL, 56),
Mahli Beardman (BOWL, 56), Mitchell Hay (WK, 56), Onkar Tarmale (BAT, 56), Samant Jakhar (ALL, 56),
Abdullah Shafique (BAT, 55), Ashton Agar (ALL, 55), Ben Sears (BOWL, 55), Irfan Khan Niazi (BAT, 55),
Vincent Masekesa (BOWL, 55), Yash Raj Punja (BOWL, 55), Aryaman Singh (ALL, 54), Brijesh Sharma (BOWL, 54),
Naim Sheikh (BAT, 54), Daksh Kamra (BAT, 53), Gurjapneet Singh (BOWL, 53), Joshua Da Silva (WK, 53),
Lizaad Williams (BOWL, 53), Parvez Hossain Emon (BAT, 53), Sam Cook (BOWL, 53), Saqib Mahmood (BOWL, 53),
Sufiyan Muqeem (BOWL, 53), Tejasvi Dahiya (WK, 53), Zaman Khan (BOWL, 53), Manvanth Kumar (ALL, 52),
Prashant Solanki (BOWL, 52), Sahan Arachchige (ALL, 52), Alick Athanaze (BAT, 51), Kodimela Himateja (BAT, 51),
Mahidul Islam Ankon (WK, 51), Nishan Madushka (BAT, 51), Saurabh Dubey (BOWL, 51), Sediqullah Atal (BAT, 51),
Akif Javed (BOWL, 50), Barry McCarthy (BOWL, 50), Kanishk Chouhan (ALL, 50), Ravi Singh (BOWL, 50),
Rishad Hossain (BOWL, 50), SDNV Prasad (WK, 50), Wellington Masakadza (BOWL, 50), Zak Foulkes (ALL, 50),
Peter Handscomb (BAT, 49), Rohan Rana (BAT, 49), Yash Rathod (ALL, 49), Aman Khan (BAT, 48),
Jewel Andrew (WK, 48), Sairaj Patil (ALL, 48), Vivek Shelar (BOWL, 48), Chamika Karunaratne (ALL, 47),
Michael Neser (ALL, 47), Pratyush Kumar (BOWL, 47), Sam Konstas (BAT, 47), Ashwin Hebbar (BAT, 46),
Divyansh Joshi (ALL, 46), Henry Shipley (BOWL, 46), JJ Basson (BOWL, 46), Nayeem Hasan (BOWL, 46),
Salil Arora (WK, 46), Surendran Chandramohan (BAT, 46), Wayne Madsen (BAT, 46), Dane Paterson (BOWL, 45),
Keaton Jennings (BAT, 45), Lahiru Udara (WK, 45), Shamim Hossain (ALL, 45), Sushant Mishra (BOWL, 45),
Akash Singh (BOWL, 44), Krish Bhagat (BAT, 44), Tripurana Vijay (ALL, 44), Krains Fuletra (BOWL, 43),
Mukul Choudhary (WK, 43), Sarthak Ranjan (ALL, 43), Emanjot Singh (ALL, 42), Sahil Parakh (BAT, 42),
Abhinandan Singh (BOWL, 41), Ashok Sharma (BOWL, 40), Rahul Kumar (BAT, 40), Sukhdeep Singh Bajwa (ALL, 40),
Navpreet Singh (BOWL, 39), Siddharth Joon (WK, 39), Jhathavedh Subramanyan (BOWL, 38), Pukhraj Mann (BAT, 38),
Shivang Kumar (ALL, 38)
`;

export const CRICKET_CUSTOM_RATINGS: readonly CricketCustomRatingEntry[] = [
  ...parseTierBlock('LEGEND', LEGEND_LIST),
  ...parseTierBlock('ELITE', ELITE_LIST),
  ...parseTierBlock('GOLD', GOLD_LIST),
  ...parseTierBlock('SILVER', SILVER_LIST),
  ...parseTierBlock('BRONZE', BRONZE_LIST),
];

export const CRICKET_CUSTOM_RATING_BY_NAME = new Map<string, CricketCustomRatingEntry>(
  CRICKET_CUSTOM_RATINGS.map((entry) => [entry.name.trim().toLowerCase(), entry])
);

export function getCanonicalCricketPlayerId(name: string): string {
  return `cric-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
}

export function getCricketCustomRating(name: string): CricketCustomRatingEntry | undefined {
  return CRICKET_CUSTOM_RATING_BY_NAME.get(name.trim().toLowerCase());
}
