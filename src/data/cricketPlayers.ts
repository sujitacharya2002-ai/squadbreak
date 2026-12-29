import type { CricketRole, CricketTier } from './cricketConfig.ts';

/**
 * Cricket squads, one player per entry: "Name, role, tier" with an optional country.
 * Roles: W wicketkeeper, B batsman, A all-rounder, P bowler (pace or spin).
 * Tiers: b Bronze, s Silver, g Gold, e Elite.
 */

const ROLE_BY_CODE: Record<string, CricketRole> = { W: 'WK', B: 'BAT', A: 'ALL', P: 'BOWL' };
type ActiveTier = Exclude<CricketTier, 'LEGEND'>;
const TIER_BY_CODE: Record<string, ActiveTier> = { b: 'BRONZE', s: 'SILVER', g: 'GOLD', e: 'ELITE' };

export interface CricketSquadPlayer {
  name: string;
  role: CricketRole;
  tier: ActiveTier;
  country: string;
  /** IPL team; empty for International. */
  iplTeam?: string;
}

function readSquad(list: string, base: { country: string; iplTeam?: string }): CricketSquadPlayer[] {
  return list
    .trim()
    .split('\n')
    .map((line) => {
      const [name, code, country] = line.split(',').map((part) => part.trim());
      return {
        name,
        role: ROLE_BY_CODE[code[0]],
        tier: TIER_BY_CODE[code[1]],
        country: country ?? base.country,
        iplTeam: base.iplTeam,
      };
    });
}

/** Players still available to their country at the end of 2026, plus Ben Stokes, Nicholas Pooran and Shakib Al Hasan by request. */
const NATIONAL_SQUADS: Record<string, string> = {
  India: `
    Virat Kohli, Be
    Rohit Sharma, Be
    Shubman Gill, Be
    Yashasvi Jaiswal, Bg
    Shreyas Iyer, Bg
    Suryakumar Yadav, Bg
    Tilak Varma, Bg
    Sai Sudharsan, Bs
    Rinku Singh, Bs
    Ruturaj Gaikwad, Bg
    Rajat Patidar, Bs
    Sarfaraz Khan, Bs
    Devdutt Padikkal, Bs
    Rishabh Pant, We
    KL Rahul, Wg
    Sanju Samson, Wg
    Ishan Kishan, Wg
    Dhruv Jurel, Ws
    Jitesh Sharma, Ws
    Prabhsimran Singh, Wb
    Hardik Pandya, Ae
    Ravindra Jadeja, Ae
    Axar Patel, Ag
    Abhishek Sharma, Ag
    Washington Sundar, As
    Nitish Kumar Reddy, As
    Shivam Dube, As
    Riyan Parag, As
    Krunal Pandya, As
    Shardul Thakur, As
    Jasprit Bumrah, Pe
    Mohammed Siraj, Pg
    Kuldeep Yadav, Pg
    Arshdeep Singh, Pg
    Varun Chakaravarthy, Pg
    Mohammed Shami, Pg
    Ravi Bishnoi, Ps
    Harshit Rana, Ps
    Prasidh Krishna, Ps
    Akash Deep, Ps
    Mukesh Kumar, Ps
    Avesh Khan, Ps
    Khaleel Ahmed, Ps
    Mayank Yadav, Pb
    Harshal Patel, Pb
    Sai Kishore, Pb`,
  Australia: `
    Steve Smith, Be
    Travis Head, Be
    Marnus Labuschagne, Bg
    Matthew Short, Bs
    Matt Renshaw, Bs
    Jake Fraser-McGurk, Bs
    Marcus Harris, Bb
    Peter Handscomb, Bb
    Sam Konstas, Bb
    Alex Carey, Wg
    Josh Inglis, Ws
    Mitchell Marsh, Ag
    Cameron Green, Ag
    Marcus Stoinis, As
    Tim David, As
    Beau Webster, As
    Cooper Connolly, As
    Aaron Hardie, As
    Mitchell Owen, Ab
    Ashton Agar, Ab
    Will Sutherland, Ab
    Michael Neser, Ab
    Sean Abbott, Ab
    Pat Cummins, Pe
    Mitchell Starc, Pe
    Josh Hazlewood, Pe
    Nathan Lyon, Pg
    Adam Zampa, Pg
    Scott Boland, Pg
    Nathan Ellis, Ps
    Xavier Bartlett, Ps
    Jhye Richardson, Ps
    Spencer Johnson, Ps
    Matthew Kuhnemann, Ps
    Todd Murphy, Ps
    Ben Dwarshuis, Pb
    Lance Morris, Pb
    Tanveer Sangha, Pb`,
  England: `
    Joe Root, Be
    Harry Brook, Be
    Ben Duckett, Bg
    Ollie Pope, Bs
    Zak Crawley, Bs
    Sam Hain, Bb
    Keaton Jennings, Bb
    Jos Buttler, We
    Phil Salt, Wg
    Jamie Smith, Ws
    Tom Banton, Ws
    Jordan Cox, Wb
    Jacob Bethell, As
    Ben Stokes, Ae
    Will Jacks, As
    Sam Curran, As
    Liam Livingstone, As
    Brydon Carse, As
    Dan Lawrence, As
    Rehan Ahmed, As
    Jamie Overton, Ab
    Liam Dawson, Ab
    Craig Overton, Ab
    Jofra Archer, Pg
    Adil Rashid, Pg
    Ollie Robinson, Pe
    Gus Atkinson, Ps
    Josh Tongue, Ps
    Shoaib Bashir, Ps
    Jack Leach, Ps
    Matthew Potts, Ps
    Reece Topley, Ps
    Olly Stone, Pb
    Saqib Mahmood, Pb
    Sam Cook, Pb
    Tom Hartley, Pb
    Luke Wood, Pb
    Matt Fisher, Pb
    Sonny Baker, Pb`,
  'New Zealand': `
    Rachin Ravindra, Bg
    Devon Conway, Bg
    Will Young, Bs
    Mark Chapman, Bs
    Henry Nicholls, Bs
    Chad Bowes, Bb
    Rhys Mariu, Bb
    Tim Robinson, Bb
    Tom Latham, Ws
    Finn Allen, Ws
    Tim Seifert, Ws
    Tom Blundell, Ws
    Mitchell Hay, Wb
    Daryl Mitchell, Ag
    Glenn Phillips, Ag
    Mitchell Santner, Ag
    Michael Bracewell, As
    James Neesham, As
    Nathan Smith, As
    Zak Foulkes, Ab
    Dean Foxcroft, Ab
    Cole McConchie, Ab
    Matt Henry, Pg
    Jacob Duffy, Ps
    Lockie Ferguson, Ps
    Kyle Jamieson, Ps
    Will O'Rourke, Ps
    Ish Sodhi, Ps
    Ajaz Patel, Ps
    Blair Tickner, Pb
    Ben Sears, Pb
    Ben Lister, Pb
    Henry Shipley, Pb
    Adithya Ashok, Pb`,
  'South Africa': `
    Temba Bavuma, Bg
    Aiden Markram, Bg
    Dewald Brevis, Bg
    David Miller, Bg
    Tristan Stubbs, Bs
    Matthew Breetzke, Bs
    Tony de Zorzi, Bs
    Reeza Hendricks, Bs
    David Bedingham, Bb
    Zubayr Hamza, Bb
    Jordan Hermann, Bb
    Jason Smith, Bb
    Quinton de Kock, Wg
    Ryan Rickelton, Ws
    Kyle Verreynne, Ws
    Lhuan-dre Pretorius, Wb
    Donovan Ferreira, Wb
    Marco Jansen, Ag
    Wiaan Mulder, As
    Corbin Bosch, As
    George Linde, As
    Senuran Muthusamy, As
    Andile Phehlukwayo, Ab
    Bjorn Fortuin, Ab
    Kagiso Rabada, Pe
    Keshav Maharaj, Pg
    Lungi Ngidi, Ps
    Anrich Nortje, Ps
    Simon Harmer, Ps
    Gerald Coetzee, Ps
    Tabraiz Shamsi, Ps
    Ottneil Baartman, Ps
    Lizaad Williams, Pb
    Nandre Burger, Pb
    Kwena Maphaka, Pb
    Dane Paterson, Pb
    Lutho Sipamla, Pb
    Prenelan Subrayen, Pb`,
  Pakistan: `
    Babar Azam, Bg
    Fakhar Zaman, Bs
    Shan Masood, Bs
    Saud Shakeel, Bs
    Sahibzada Farhan, Bs
    Imam-ul-Haq, Bs
    Kamran Ghulam, Bs
    Abdullah Shafique, Bb
    Tayyab Tahir, Bb
    Irfan Khan Niazi, Bb
    Mohammad Rizwan, Wg
    Haseebullah Khan, Wb
    Usman Khan, Wb
    Mohammad Haris, Wb
    Salman Agha, Ag
    Shadab Khan, As
    Saim Ayub, As
    Mohammad Nawaz, As
    Aamer Jamal, As
    Khushdil Shah, Ab
    Faheem Ashraf, Ab
    Jahandad Khan, Ab
    Shaheen Afridi, Pg
    Haris Rauf, Ps
    Naseem Shah, Ps
    Abrar Ahmed, Ps
    Noman Ali, Ps
    Sajid Khan, Ps
    Khurram Shahzad, Ps
    Abbas Afridi, Ps
    Mohammad Wasim Jr, Pb
    Mir Hamza, Pb
    Zaman Khan, Pb
    Sufiyan Muqeem, Pb
    Akif Javed, Pb`,
  'Sri Lanka': `
    Pathum Nissanka, Bg
    Charith Asalanka, Bs
    Sadeera Samarawickrama, Bs
    Nishan Madushka, Bb
    Oshada Fernando, Bb
    Nuwanidu Fernando, Bb
    Lasith Croospulle, Bb
    Avishka Fernando, Bb
    Janith Liyanage, Bb
    Kusal Mendis, Wg
    Kusal Perera, Ws
    Lahiru Udara, Wb
    Wanindu Hasaranga, Ag
    Kamindu Mendis, Ag
    Dhananjaya de Silva, As
    Dasun Shanaka, As
    Dunith Wellalage, As
    Ramesh Mendis, As
    Chamika Karunaratne, Ab
    Sahan Arachchige, Ab
    Maheesh Theekshana, Ps
    Matheesha Pathirana, Ps
    Prabath Jayasuriya, Ps
    Dilshan Madushanka, Ps
    Dushmantha Chameera, Ps
    Asitha Fernando, Ps
    Lahiru Kumara, Ps
    Jeffrey Vandersay, Ps
    Akila Dananjaya, Pb
    Binura Fernando, Pb
    Vishwa Fernando, Pb
    Kasun Rajitha, Pb
    Nuwan Thushara, Pb`,
  'West Indies': `
    Nicholas Pooran, We
    Brandon King, Bs
    Shimron Hetmyer, Bs
    Keacy Carty, Bs
    Sherfane Rutherford, Bs
    Evin Lewis, Bs
    Kraigg Brathwaite, Bs
    Kavem Hodge, Bs
    John Campbell, Bb
    Alick Athanaze, Bb
    Tagenarine Chanderpaul, Bb
    Mikyle Louis, Bb
    Amir Jangoo, Bb
    Shai Hope, Wg
    Tevin Imlach, Wb
    Jewel Andrew, Wb
    Joshua Da Silva, Wb
    Roston Chase, As
    Jason Holder, As
    Romario Shepherd, As
    Rovman Powell, As
    Justin Greaves, As
    Kyle Mayers, As
    Fabian Allen, Ab
    Kevin Sinclair, Ab
    Matthew Forde, Ab
    Jayden Seales, Ps
    Alzarri Joseph, Ps
    Shamar Joseph, Ps
    Akeal Hosein, Ps
    Gudakesh Motie, Ps
    Kemar Roach, Ps
    Jomel Warrican, Pb
    Obed McCoy, Pb
    Anderson Phillip, Pb`,
  Bangladesh: `
    Najmul Hossain Shanto, Bs
    Towhid Hridoy, Bs
    Mominul Haque, Bs
    Tanzid Hasan, Bs
    Shadman Islam, Bs
    Zakir Hasan, Bb
    Soumya Sarkar, Bb
    Anamul Haque, Bb
    Naim Sheikh, Bb
    Parvez Hossain Emon, Bb
    Saif Hassan, Bb
    Litton Das, Ws
    Nurul Hasan, Wb
    Mahidul Islam Ankon, Wb
    Jaker Ali, Wb
    Mehidy Hasan Miraz, Ag
    Shakib Al Hasan, Ag
    Mahedi Hasan, As
    Shamim Hossain, Ab
    Afif Hossain, Ab
    Mustafizur Rahman, Pg
    Taskin Ahmed, Ps
    Taijul Islam, Ps
    Nahid Rana, Ps
    Shoriful Islam, Ps
    Tanzim Hasan Sakib, Ps
    Nasum Ahmed, Pb
    Nayeem Hasan, Pb
    Khaled Ahmed, Pb
    Ebadot Hossain, Pb
    Hasan Mahmud, Pb
    Rishad Hossain, Pb`,
  Afghanistan: `
    Ibrahim Zadran, Bg
    Rahmat Shah, Bs
    Hashmatullah Shahidi, Bs
    Najibullah Zadran, Bs
    Hazratullah Zazai, Bb
    Bahir Shah, Bb
    Abdul Malik, Bb
    Sediqullah Atal, Bb
    Darwish Rasooli, Bb
    Rahmanullah Gurbaz, Wg
    Mohammad Ishaq, Wb
    Afsar Zazai, Wb
    Ikram Alikhil, Wb
    Azmatullah Omarzai, Ag
    Mohammad Nabi, Ag
    Gulbadin Naib, As
    Karim Janat, Ab
    Nangeyalia Kharote, Ab
    Sharafuddin Ashraf, Ab
    Rashid Khan, Pe
    Noor Ahmad, Pg
    Mujeeb Ur Rahman, Ps
    Fazalhaq Farooqi, Ps
    AM Ghazanfar, Ps
    Fareed Ahmad, Pb
    Naveed Zadran, Pb
    Zia-ur-Rehman, Pb
    Naveen-ul-Haq, Pb`,
  Zimbabwe: `
    Craig Ervine, Bs
    Brian Bennett, Bs
    Takudzwanashe Kaitano, Bb
    Nick Welch, Bb
    Dion Myers, Bb
    Ben Curran, Bb
    Tadiwanashe Marumani, Wb
    Joylord Gumbie, Wb
    Clive Madande, Wb
    Sikandar Raza, Ag
    Ryan Burl, As
    Wessly Madhevere, Ab
    Jonathan Campbell, Ab
    Milton Shumba, Ab
    Brad Evans, Ab
    Luke Jongwe, Ab
    Blessing Muzarabani, Ps
    Richard Ngarava, Pb
    Wellington Masakadza, Pb
    Trevor Gwandu, Pb
    Vincent Masekesa, Pb
    Tanaka Chivanga, Pb`,
  Ireland: `
    Paul Stirling, Bs
    Harry Tector, Bs
    Andrew Balbirnie, Bs
    Lorcan Tucker, Ws
    Curtis Campher, As
    George Dockrell, Ab
    Mark Adair, Ps
    Josh Little, Ps
    Barry McCarthy, Pb`,
  Netherlands: `
    Bas de Leede, Ag
    Scott Edwards, Ws
    Max O'Dowd, Bs
    Logan van Beek, As
    Paul van Meekeren, Ps`,
  Scotland: `
    Richie Berrington, Bs
    Brandon McMullen, As
    George Munsey, Bs
    Michael Leask, Ab
    Brad Wheal, Pb`,
  Namibia: `
    Gerhard Erasmus, As
    JJ Smit, As
    Ruben Trumpelmann, Pb
    Jan Frylinck, Ab`,
  USA: `
    Monank Patel, Ws
    Saurabh Netravalkar, Ps
    Aaron Jones, Bs
    Andries Gous, Ws
    Harmeet Singh, Ab`,
  Nepal: `
    Sandeep Lamichhane, Pg
    Rohit Paudel, Bs
    Dipendra Singh Airee, As
    Aasif Sheikh, Wb
    Kushal Bhurtel, Bb`,
  Oman: `
    Zeeshan Maqsood, As
    Aqib Ilyas, As
    Bilal Khan, Pb`,
  'United Arab Emirates': `
    Muhammad Waseem, Bs
    Alishan Sharafu, Bb
    Aayan Afzal Khan, Ab`,
  Canada: `
    Saad Bin Zafar, As
    Aaron Johnson, Bb
    Kaleem Sana, Pb`,
  Uganda: `
    Brian Masaba, Ab
    Riazat Ali Shah, Ab`,
  'Papua New Guinea': `
    Assad Vala, Ab
    Norman Vanua, Ab`,
  'Hong Kong': `
    Nizakat Khan, Bb
    Babar Hayat, Bb`,
  Kenya: 'Collins Obuya, Ab',
  Bermuda: 'Delray Rawlins, Ab',
  Malaysia: 'Virandeep Singh, Ab',
  Singapore: 'Surendran Chandramohan, Bb',
  Jersey: 'Charles Perchard, Pb',
  Italy: 'Wayne Madsen, Bb',
  Kuwait: 'Ravija Sandaruwan, Bb',
};

/** The 2027 IPL squads after the December 2026 auction. Players are Indian unless a country follows. */
const IPL_SQUADS: Record<string, string> = {
  'Royal Challengers Bengaluru': `
    Virat Kohli, Be
    Rajat Patidar, Bg
    Devdutt Padikkal, Bs
    Jordan Cox, Bs, England
    Shahrukh Khan, Bs
    Phil Salt, Wg, England
    Jitesh Sharma, Ws
    Krunal Pandya, Ag
    Tim David, Ag, Australia
    Venkatesh Iyer, As
    Romario Shepherd, As, West Indies
    Tom Curran, As, England
    Vicky Ostwal, Ab
    Kanishk Chouhan, Ab
    Manvanth Kumar, Ab
    Josh Hazlewood, Pe, Australia
    Bhuvneshwar Kumar, Pg
    Yash Dayal, Ps
    Suyash Sharma, Ps
    Rasikh Dar, Ps
    Jacob Duffy, Ps, New Zealand
    Nuwan Thushara, Ps, Sri Lanka
    Abhinandan Singh, Pb
    Pratyush Kumar, Pb
    Badal Rawat, Pb`,
  'Kolkata Knight Riders': `
    Rinku Singh, Bg
    Angkrish Raghuvanshi, Bs
    Nehal Wadhera, Bs
    Rahul Tripathi, Bs
    Manish Pandey, Bs
    Onkar Tarmale, Bb
    Finn Allen, Ws, New Zealand
    Tim Seifert, Ws, New Zealand
    Sunil Narine, Ae, West Indies
    Ben Stokes, Ae, England
    Cameron Green, Ag, Australia
    Rovman Powell, As, West Indies
    Ramandeep Singh, As
    Anukul Roy, As
    Dan Lawrence, As, England
    Sarthak Ranjan, Ab
    Sairaj Patil, Ab
    Varun Chakaravarthy, Pg
    Harshit Rana, Ps
    Vaibhav Arora, Ps
    Shamar Joseph, Ps, West Indies
    Kartik Tyagi, Ps
    Yudhvir Singh, Ps
    Prashant Solanki, Pb
    Saurabh Dubey, Pb`,
  'Punjab Kings': `
    Shreyas Iyer, Be
    Priyansh Arya, Bg
    Shashank Singh, Bg
    Harnoor Pannu, Bb
    Aman Khan, Bb
    Prabhsimran Singh, Wg
    Vishnu Vinod, Ws
    Tejasvi Dahiya, Wb
    Hardik Pandya, Ae
    Marcus Stoinis, Ag, Australia
    Azmatullah Omarzai, As, Afghanistan
    Harpreet Brar, As
    Cooper Connolly, As, Australia
    Ben Dwarshuis, As, Australia
    Musheer Khan, As
    Yuzvendra Chahal, Pg
    Trent Boult, Pg, New Zealand
    Vyshak Vijaykumar, Ps
    Yash Thakur, Ps
    Akash Deep, Ps
    Xavier Bartlett, Ps, Australia
    Gurnoor Singh Brar, Ps
    Richard Gleeson, Ps, England
    Kartik Chadha, Pb`,
  'Chennai Super Kings': `
    Ruturaj Gaikwad, Bg
    Dewald Brevis, Bg, South Africa
    Ayush Mhatre, Bs
    Sarfaraz Khan, Bs
    Nitish Rana, Bs
    Prashant Veer, Bs
    Daksh Kamra, Bb
    Sanju Samson, Wg
    Urvil Patel, Ws
    Kartik Sharma, Ws
    Shivam Dube, Ag
    Anshul Kamboj, As
    Jamie Overton, As, England
    Jack Edwards, As, Australia
    Ramakrishna Ghosh, Ab
    Samant Jakhar, Ab
    Noor Ahmad, Pg, Afghanistan
    Tushar Deshpande, Ps
    Rahul Chahar, Ps
    Avesh Khan, Ps
    Akeal Hosein, Ps, West Indies
    Mukesh Choudhary, Ps
    Nathan Smith, Ps, New Zealand
    Shreyas Gopal, Ps
    Gurjapneet Singh, Pb`,
  'Delhi Capitals': `
    Mitchell Starc, Pg, Australia
    Tristan Stubbs, Bg, South Africa
    David Miller, Bg, South Africa
    Ashutosh Sharma, Bs
    Sameer Rizvi, Bs
    Prithvi Shaw, Bs
    Paul Walter, Bs, England
    Ashwin Hebbar, Bb
    Sahil Parakh, Bb
    Rishabh Pant, We
    KL Rahul, We
    Axar Patel, Ag
    Vipraj Nigam, As
    Auqib Dar, As
    Tripurana Vijay, Ab
    Madhav Tiwari, Ab
    Sukhdeep Singh Bajwa, Ab
    Aryaman Singh, Ab
    Kyle Jamieson, Ps, New Zealand
    Lungi Ngidi, Ps, South Africa
    Mukesh Kumar, Ps
    Jaydev Unadkat, Ps
    Zeeshan Ansari, Ps
    Sonny Baker, Ps, England
    Mahli Beardman, Pb, Australia
    Vivek Shelar, Pb`,
  'Rajasthan Royals': `
    Yashasvi Jaiswal, Bg
    Vaibhav Sooryavanshi, Bg
    Shubham Dubey, Bs
    Lhuan-dre Pretorius, Bs, South Africa
    Aman Rao Perala, Bb
    Pukhraj Mann, Bb
    Kodimela Himateja, Bb
    Dhruv Jurel, Wg
    Donovan Ferreira, Ws, South Africa
    Ravindra Jadeja, Ae
    Riyan Parag, Ag
    Dasun Shanaka, As, Sri Lanka
    James Coles, As, England
    Vikalp Tiwari, Ab
    Jofra Archer, Pg, England
    Mohammed Shami, Pg
    Ravi Bishnoi, Pg
    Sandeep Sharma, Ps
    Nandre Burger, Ps, South Africa
    Nahid Rana, Ps, Bangladesh
    Manimaran Siddharth, Ps
    Sushant Mishra, Pb
    Brijesh Sharma, Pb
    Yash Raj Punja, Pb
    JJ Basson, Pb, South Africa`,
  'Mumbai Indians': `
    Suryakumar Yadav, Be
    Rohit Sharma, Be
    Tilak Varma, Bg
    Sherfane Rutherford, Bs, West Indies
    Rahul Kumar, Bb
    Krish Bhagat, Bb
    Quinton de Kock, Wg, South Africa
    Ryan Rickelton, Wg, South Africa
    SDNV Prasad, Wb
    Mitchell Santner, Ag, New Zealand
    Will Jacks, Ag, England
    Shardul Thakur, As
    Naman Dhir, As
    Corbin Bosch, As, South Africa
    Raj Angad Bawa, As
    Divyansh Joshi, Ab
    Kartik Yadav, Ab
    Jasprit Bumrah, Pe
    Arshdeep Singh, Pg
    Matheesha Pathirana, Pg, Sri Lanka
    Ashwani Kumar, Ps
    Raghu Sharma, Ps
    Jhathavedh Subramanyan, Pb
    Navpreet Singh, Pb`,
  'Sunrisers Hyderabad': `
    Rachin Ravindra, Bg, New Zealand
    Shimron Hetmyer, Bs, West Indies
    Abishek Porel, Bs
    Aniket Verma, Bs
    Smaran Ravichandran, Bs
    Heinrich Klaasen, We, South Africa
    Ishan Kishan, Wg
    Shai Hope, Ws, West Indies
    Salil Arora, Wb
    Abhishek Sharma, Ae
    Nitish Kumar Reddy, Ag
    Brydon Carse, As, England
    Harsh Dubey, As
    Shivang Kumar, Ab
    Pat Cummins, Pe, Australia
    Khaleel Ahmed, Ps
    T Natarajan, Ps
    Eshan Malinga, Ps, Sri Lanka
    Nathan Ellis, Ps, Australia
    Sakib Hussain, Ps
    Praful Hinge, Ps
    Krains Fuletra, Pb
    Bailapudi Yeswanth, Pb
    Abhilash Shetty, Pb
    Ravi Singh, Pb`,
  'Lucknow Super Giants': `
    Aiden Markram, Bg, South Africa
    Abdul Samad, Bs
    Akshat Raghuwanshi, Bs
    Uday Saharan, Bb
    Rohan Rana, Bb
    Nicholas Pooran, We, West Indies
    Josh Inglis, Wg, Australia
    Mukul Choudhary, Wb
    Siddharth Joon, Wb
    Sam Curran, Ag, England
    Ayush Badoni, As
    Shahbaz Ahmed, As
    Arshin Kulkarni, As
    Emanjot Singh, Ab
    Kuldeep Yadav, Pg
    Deepak Chahar, Ps
    Mayank Yadav, Ps
    Digvesh Rathi, Ps
    Mohsin Khan, Ps
    Spencer Johnson, Ps, Australia
    Dushmantha Chameera, Ps, Sri Lanka
    Prince Yadav, Ps
    Arjun Tendulkar, Ps
    Akash Singh, Pb
    Raj Limbani, Pb`,
  'Gujarat Titans': `
    Shubman Gill, Be
    Sai Sudharsan, Be
    Jos Buttler, We, England
    Tom Banton, Ws, England
    Anuj Rawat, Ws
    Kumar Kushagra, Ws
    Washington Sundar, Ag
    Glenn Phillips, Ag, New Zealand
    Rahul Tewatia, As
    Jason Holder, As, West Indies
    Harshal Patel, As
    Nishant Sindhu, As
    Suryansh Shedge, As
    Md Kounain Quraishi, Ab
    Yash Rathod, Ab
    Rashid Khan, Pe, Afghanistan
    Kagiso Rabada, Pg, South Africa
    Mohammed Siraj, Pg
    Prasidh Krishna, Pg
    Sai Kishore, Ps
    Anrich Nortje, Ps, South Africa
    Arshad Khan, Ps
    Jayant Yadav, Ps
    Manav Suthar, Ps
    Ashok Sharma, Pb`,
};

export const CRICKET_NATIONAL_PLAYERS = Object.entries(NATIONAL_SQUADS).flatMap(([country, list]) =>
  readSquad(list, { country })
);

export const CRICKET_IPL_PLAYERS = Object.entries(IPL_SQUADS).flatMap(([iplTeam, list]) =>
  readSquad(list, { country: 'India', iplTeam })
);

export interface CricketLegend {
  name: string;
  role: CricketRole;
  country: string;
  /** Set for players who also have a Legend card in the IPL. */
  iplTeam?: string;
  /** False for a great whose name was made in the IPL rather than for a country. */
  international?: boolean;
}

/**
 * Legends must have retired from Tests, ODIs, T20Is and the IPL.
 * Do not add anyone who still plays one of the four, or who has not said they are done.
 */
export const CRICKET_LEGENDS: readonly CricketLegend[] = [
  { name: 'MS Dhoni', role: 'WK', country: 'India', iplTeam: 'Chennai Super Kings' },
  { name: 'Adam Gilchrist', role: 'WK', country: 'Australia', iplTeam: 'Punjab Kings' },
  { name: 'Kumar Sangakkara', role: 'WK', country: 'Sri Lanka', iplTeam: 'Punjab Kings' },
  { name: 'Brendon McCullum', role: 'WK', country: 'New Zealand', iplTeam: 'Kolkata Knight Riders' },
  { name: 'Mark Boucher', role: 'WK', country: 'South Africa' },
  { name: 'Andy Flower', role: 'WK', country: 'Zimbabwe' },
  { name: 'Alec Stewart', role: 'WK', country: 'England' },
  { name: 'Ian Healy', role: 'WK', country: 'Australia' },
  { name: 'Jeff Dujon', role: 'WK', country: 'West Indies' },
  { name: 'Moin Khan', role: 'WK', country: 'Pakistan' },
  { name: 'Dinesh Karthik', role: 'WK', country: 'India', iplTeam: 'Royal Challengers Bengaluru', international: false },
  { name: 'Robin Uthappa', role: 'WK', country: 'India', iplTeam: 'Kolkata Knight Riders', international: false },
  { name: 'Parthiv Patel', role: 'WK', country: 'India', iplTeam: 'Royal Challengers Bengaluru', international: false },
  { name: 'Wriddhiman Saha', role: 'WK', country: 'India', iplTeam: 'Gujarat Titans', international: false },

  { name: 'Sachin Tendulkar', role: 'BAT', country: 'India', iplTeam: 'Mumbai Indians' },
  { name: 'Rahul Dravid', role: 'BAT', country: 'India', iplTeam: 'Rajasthan Royals' },
  { name: 'Virender Sehwag', role: 'BAT', country: 'India', iplTeam: 'Delhi Capitals' },
  { name: 'Sunil Gavaskar', role: 'BAT', country: 'India' },
  { name: 'Sourav Ganguly', role: 'BAT', country: 'India', iplTeam: 'Kolkata Knight Riders' },
  { name: 'VVS Laxman', role: 'BAT', country: 'India' },
  { name: 'Don Bradman', role: 'BAT', country: 'Australia' },
  { name: 'Ricky Ponting', role: 'BAT', country: 'Australia' },
  { name: 'Matthew Hayden', role: 'BAT', country: 'Australia', iplTeam: 'Chennai Super Kings' },
  { name: 'Allan Border', role: 'BAT', country: 'Australia' },
  { name: 'Brian Lara', role: 'BAT', country: 'West Indies' },
  { name: 'Viv Richards', role: 'BAT', country: 'West Indies' },
  { name: 'Shivnarine Chanderpaul', role: 'BAT', country: 'West Indies' },
  { name: 'Clive Lloyd', role: 'BAT', country: 'West Indies' },
  { name: 'Javed Miandad', role: 'BAT', country: 'Pakistan' },
  { name: 'Inzamam-ul-Haq', role: 'BAT', country: 'Pakistan' },
  { name: 'Younis Khan', role: 'BAT', country: 'Pakistan' },
  { name: 'Mahela Jayawardene', role: 'BAT', country: 'Sri Lanka' },
  { name: 'Aravinda de Silva', role: 'BAT', country: 'Sri Lanka' },
  { name: 'AB de Villiers', role: 'BAT', country: 'South Africa', iplTeam: 'Royal Challengers Bengaluru' },
  { name: 'Graeme Smith', role: 'BAT', country: 'South Africa' },
  { name: 'Hashim Amla', role: 'BAT', country: 'South Africa' },
  { name: 'Kane Williamson', role: 'BAT', country: 'New Zealand', iplTeam: 'Sunrisers Hyderabad' },
  { name: 'Martin Crowe', role: 'BAT', country: 'New Zealand' },
  { name: 'Alastair Cook', role: 'BAT', country: 'England' },
  { name: 'Graham Gooch', role: 'BAT', country: 'England' },
  { name: 'Suresh Raina', role: 'BAT', country: 'India', iplTeam: 'Chennai Super Kings', international: false },
  { name: 'Gautam Gambhir', role: 'BAT', country: 'India', iplTeam: 'Kolkata Knight Riders', international: false },
  { name: 'Michael Hussey', role: 'BAT', country: 'Australia', iplTeam: 'Chennai Super Kings', international: false },
  { name: 'Ambati Rayudu', role: 'BAT', country: 'India', iplTeam: 'Chennai Super Kings', international: false },
  { name: 'Shaun Marsh', role: 'BAT', country: 'Australia', iplTeam: 'Punjab Kings', international: false },

  { name: 'Garfield Sobers', role: 'ALL', country: 'West Indies' },
  { name: 'Kapil Dev', role: 'ALL', country: 'India' },
  { name: 'Imran Khan', role: 'ALL', country: 'Pakistan' },
  { name: 'Ian Botham', role: 'ALL', country: 'England' },
  { name: 'Andrew Flintoff', role: 'ALL', country: 'England' },
  { name: 'Jacques Kallis', role: 'ALL', country: 'South Africa', iplTeam: 'Kolkata Knight Riders' },
  { name: 'Shaun Pollock', role: 'ALL', country: 'South Africa' },
  { name: 'Richard Hadlee', role: 'ALL', country: 'New Zealand' },
  { name: 'Yuvraj Singh', role: 'ALL', country: 'India', iplTeam: 'Punjab Kings' },
  { name: 'Shane Watson', role: 'ALL', country: 'Australia', iplTeam: 'Rajasthan Royals' },
  { name: 'Sanath Jayasuriya', role: 'ALL', country: 'Sri Lanka', iplTeam: 'Mumbai Indians' },
  { name: 'Shahid Afridi', role: 'ALL', country: 'Pakistan' },
  { name: 'Andre Russell', role: 'ALL', country: 'West Indies', iplTeam: 'Kolkata Knight Riders' },
  { name: 'Dwayne Bravo', role: 'ALL', country: 'West Indies', iplTeam: 'Chennai Super Kings' },
  { name: 'Kieron Pollard', role: 'ALL', country: 'West Indies', iplTeam: 'Mumbai Indians' },
  { name: 'Yusuf Pathan', role: 'ALL', country: 'India', iplTeam: 'Rajasthan Royals', international: false },
  { name: 'Irfan Pathan', role: 'ALL', country: 'India', iplTeam: 'Punjab Kings', international: false },
  { name: 'Albie Morkel', role: 'ALL', country: 'South Africa', iplTeam: 'Chennai Super Kings', international: false },

  { name: 'Shane Warne', role: 'BOWL', country: 'Australia', iplTeam: 'Rajasthan Royals' },
  { name: 'Glenn McGrath', role: 'BOWL', country: 'Australia', iplTeam: 'Delhi Capitals' },
  { name: 'Brett Lee', role: 'BOWL', country: 'Australia', iplTeam: 'Kolkata Knight Riders' },
  { name: 'Dennis Lillee', role: 'BOWL', country: 'Australia' },
  { name: 'Muttiah Muralitharan', role: 'BOWL', country: 'Sri Lanka', iplTeam: 'Chennai Super Kings' },
  { name: 'Lasith Malinga', role: 'BOWL', country: 'Sri Lanka', iplTeam: 'Mumbai Indians' },
  { name: 'Chaminda Vaas', role: 'BOWL', country: 'Sri Lanka' },
  { name: 'Wasim Akram', role: 'BOWL', country: 'Pakistan' },
  { name: 'Waqar Younis', role: 'BOWL', country: 'Pakistan' },
  { name: 'Shoaib Akhtar', role: 'BOWL', country: 'Pakistan' },
  { name: 'Anil Kumble', role: 'BOWL', country: 'India', iplTeam: 'Royal Challengers Bengaluru' },
  { name: 'Zaheer Khan', role: 'BOWL', country: 'India', iplTeam: 'Delhi Capitals' },
  { name: 'Harbhajan Singh', role: 'BOWL', country: 'India', iplTeam: 'Mumbai Indians' },
  { name: 'Ravichandran Ashwin', role: 'BOWL', country: 'India', iplTeam: 'Chennai Super Kings' },
  { name: 'Malcolm Marshall', role: 'BOWL', country: 'West Indies' },
  { name: 'Curtly Ambrose', role: 'BOWL', country: 'West Indies' },
  { name: 'Courtney Walsh', role: 'BOWL', country: 'West Indies' },
  { name: 'Michael Holding', role: 'BOWL', country: 'West Indies' },
  { name: 'Dale Steyn', role: 'BOWL', country: 'South Africa', iplTeam: 'Sunrisers Hyderabad' },
  { name: 'Allan Donald', role: 'BOWL', country: 'South Africa' },
  { name: 'Daniel Vettori', role: 'BOWL', country: 'New Zealand', iplTeam: 'Royal Challengers Bengaluru' },
  { name: 'Bob Willis', role: 'BOWL', country: 'England' },
  { name: 'Stuart Broad', role: 'BOWL', country: 'England' },
  { name: 'Piyush Chawla', role: 'BOWL', country: 'India', iplTeam: 'Kolkata Knight Riders', international: false },
  { name: 'Amit Mishra', role: 'BOWL', country: 'India', iplTeam: 'Delhi Capitals', international: false },
  { name: 'Ashish Nehra', role: 'BOWL', country: 'India', iplTeam: 'Sunrisers Hyderabad', international: false },
];
