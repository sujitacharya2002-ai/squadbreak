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
    Shreyas Iyer, Be
    Suryakumar Yadav, Bg
    Tilak Varma, Bg
    Sai Sudharsan, Bg
    Rinku Singh, Bg
    Ruturaj Gaikwad, Bg
    Rajat Patidar, Bg
    Sarfaraz Khan, Bg
    Devdutt Padikkal, Bs
    Rishabh Pant, We
    KL Rahul, Wg
    Sanju Samson, Wg
    Ishan Kishan, Wg
    Dhruv Jurel, Wg
    Jitesh Sharma, Ws
    Prabhsimran Singh, Ws
    Hardik Pandya, Ag
    Ravindra Jadeja, Ae
    Axar Patel, Ag
    Abhishek Sharma, Ae
    Washington Sundar, Ag
    Nitish Kumar Reddy, As
    Shivam Dube, Ag
    Riyan Parag, Ag
    Krunal Pandya, Ag
    Shardul Thakur, As
    Jasprit Bumrah, Pe
    Mohammed Siraj, Pg
    Kuldeep Yadav, Pg
    Arshdeep Singh, Pg
    Varun Chakaravarthy, Pg
    Mohammed Shami, Pg
    Ravi Bishnoi, Pg
    Harshit Rana, Pg
    Prasidh Krishna, Pg
    Akash Deep, Pg
    Mukesh Kumar, Pg
    Avesh Khan, Ps
    Khaleel Ahmed, Pg
    Mayank Yadav, Ps
    Harshal Patel, Ps
    Sai Kishore, Ps`,
  Australia: `
    Steve Smith, Be
    Travis Head, Be
    Marnus Labuschagne, Bg
    Matthew Short, Bg
    Matt Renshaw, Bg
    Jake Fraser-McGurk, Bg
    Marcus Harris, Bs
    Peter Handscomb, Bb
    Sam Konstas, Bb
    Alex Carey, Wg
    Josh Inglis, Wg
    Mitchell Marsh, Ae
    Cameron Green, Ag
    Marcus Stoinis, Ag
    Tim David, Ag
    Beau Webster, Ag
    Cooper Connolly, Ag
    Aaron Hardie, Ag
    Mitchell Owen, Ab
    Ashton Agar, Ab
    Will Sutherland, As
    Michael Neser, Ab
    Sean Abbott, As
    Pat Cummins, Pe
    Mitchell Starc, Pe
    Josh Hazlewood, Pe
    Nathan Lyon, Pg
    Adam Zampa, Pe
    Scott Boland, Pe
    Nathan Ellis, Ps
    Xavier Bartlett, Ps
    Jhye Richardson, Ps
    Spencer Johnson, Ps
    Matthew Kuhnemann, Pg
    Todd Murphy, Ps
    Ben Dwarshuis, Pb
    Lance Morris, Pb
    Tanveer Sangha, Ps`,
  England: `
    Joe Root, Be
    Harry Brook, Be
    Ben Duckett, Be
    Ollie Pope, Bg
    Zak Crawley, Bg
    Sam Hain, Bb
    Keaton Jennings, Bb
    Jos Buttler, We
    Phil Salt, Wg
    Jamie Smith, Ws
    Tom Banton, Wg
    Jordan Cox, Ws
    Jacob Bethell, As
    Ben Stokes, Ag
    Will Jacks, Ag
    Sam Curran, Ag
    Liam Livingstone, As
    Brydon Carse, As
    Dan Lawrence, As
    Rehan Ahmed, As
    Jamie Overton, As
    Liam Dawson, As
    Craig Overton, As
    Jofra Archer, Pg
    Adil Rashid, Pe
    Ollie Robinson, Pe
    Gus Atkinson, Pg
    Josh Tongue, Pg
    Shoaib Bashir, Pg
    Jack Leach, Pg
    Matthew Potts, Pg
    Reece Topley, Pg
    Olly Stone, Ps
    Saqib Mahmood, Pb
    Sam Cook, Pb
    Tom Hartley, Ps
    Luke Wood, Ps
    Matt Fisher, Ps
    Sonny Baker, Ps`,
  'New Zealand': `
    Rachin Ravindra, Bg
    Devon Conway, Bg
    Will Young, Bg
    Mark Chapman, Bg
    Henry Nicholls, Bg
    Chad Bowes, Bb
    Rhys Mariu, Bs
    Tim Robinson, Bs
    Tom Latham, Wg
    Finn Allen, Ws
    Tim Seifert, Ws
    Tom Blundell, Wg
    Mitchell Hay, Wb
    Daryl Mitchell, Ae
    Glenn Phillips, Ag
    Mitchell Santner, Ag
    Michael Bracewell, Ag
    James Neesham, As
    Nathan Smith, Ag
    Zak Foulkes, Ab
    Dean Foxcroft, As
    Cole McConchie, As
    Matt Henry, Pg
    Jacob Duffy, Ps
    Lockie Ferguson, Ps
    Kyle Jamieson, Ps
    Will O'Rourke, Pg
    Ish Sodhi, Pg
    Ajaz Patel, Pg
    Blair Tickner, Ps
    Ben Sears, Pb
    Ben Lister, Ps
    Henry Shipley, Pb
    Adithya Ashok, Ps`,
  'South Africa': `
    Temba Bavuma, Be
    Aiden Markram, Bg
    Dewald Brevis, Be
    David Miller, Bg
    Tristan Stubbs, Bg
    Matthew Breetzke, Bg
    Tony de Zorzi, Bg
    Reeza Hendricks, Bs
    David Bedingham, Bs
    Zubayr Hamza, Bs
    Jordan Hermann, Bs
    Jason Smith, Bs
    Quinton de Kock, Wg
    Ryan Rickelton, Wg
    Kyle Verreynne, Wg
    Lhuan-dre Pretorius, Ws
    Donovan Ferreira, Ws
    Marco Jansen, Ag
    Wiaan Mulder, As
    Corbin Bosch, Ag
    George Linde, Ag
    Senuran Muthusamy, As
    Andile Phehlukwayo, Ab
    Bjorn Fortuin, Ab
    Kagiso Rabada, Pe
    Keshav Maharaj, Pg
    Lungi Ngidi, Pg
    Anrich Nortje, Pg
    Simon Harmer, Ps
    Gerald Coetzee, Pg
    Tabraiz Shamsi, Ps
    Ottneil Baartman, Ps
    Lizaad Williams, Pb
    Nandre Burger, Ps
    Kwena Maphaka, Ps
    Dane Paterson, Pb
    Lutho Sipamla, Ps
    Prenelan Subrayen, Ps`,
  Pakistan: `
    Babar Azam, Bg
    Fakhar Zaman, Bg
    Shan Masood, Bs
    Saud Shakeel, Bg
    Sahibzada Farhan, Bg
    Imam-ul-Haq, Bg
    Kamran Ghulam, Bs
    Abdullah Shafique, Bb
    Tayyab Tahir, Bb
    Irfan Khan Niazi, Bb
    Mohammad Rizwan, Wg
    Haseebullah Khan, Wb
    Usman Khan, Ws
    Mohammad Haris, Ws
    Salman Agha, Ag
    Shadab Khan, Ag
    Saim Ayub, As
    Mohammad Nawaz, As
    Aamer Jamal, As
    Khushdil Shah, As
    Faheem Ashraf, As
    Jahandad Khan, As
    Shaheen Afridi, Pe
    Haris Rauf, Pg
    Naseem Shah, Ps
    Abrar Ahmed, Ps
    Noman Ali, Pg
    Sajid Khan, Pg
    Khurram Shahzad, Ps
    Abbas Afridi, Ps
    Mohammad Wasim Jr, Ps
    Mir Hamza, Pb
    Zaman Khan, Pb
    Sufiyan Muqeem, Pb
    Akif Javed, Pb`,
  'Sri Lanka': `
    Pathum Nissanka, Bg
    Charith Asalanka, Bg
    Sadeera Samarawickrama, Bg
    Nishan Madushka, Bb
    Oshada Fernando, Bs
    Nuwanidu Fernando, Bs
    Lasith Croospulle, Bs
    Avishka Fernando, Bs
    Janith Liyanage, Bs
    Kusal Mendis, Wg
    Kusal Perera, Wg
    Lahiru Udara, Wb
    Wanindu Hasaranga, Ag
    Kamindu Mendis, Ag
    Dhananjaya de Silva, Ag
    Dasun Shanaka, Ag
    Dunith Wellalage, Ag
    Ramesh Mendis, Ag
    Chamika Karunaratne, Ab
    Sahan Arachchige, Ab
    Maheesh Theekshana, Pg
    Matheesha Pathirana, Pg
    Prabath Jayasuriya, Pg
    Dilshan Madushanka, Pg
    Dushmantha Chameera, Ps
    Asitha Fernando, Pg
    Lahiru Kumara, Ps
    Jeffrey Vandersay, Ps
    Akila Dananjaya, Pb
    Binura Fernando, Ps
    Vishwa Fernando, Ps
    Kasun Rajitha, Ps
    Nuwan Thushara, Ps`,
  'West Indies': `
    Nicholas Pooran, Wg
    Brandon King, Bs
    Shimron Hetmyer, Bg
    Keacy Carty, Bg
    Sherfane Rutherford, Bs
    Evin Lewis, Bs
    Kraigg Brathwaite, Bg
    Kavem Hodge, Bg
    John Campbell, Bs
    Alick Athanaze, Bb
    Tagenarine Chanderpaul, Bs
    Mikyle Louis, Bs
    Amir Jangoo, Bs
    Shai Hope, Wg
    Tevin Imlach, Ws
    Jewel Andrew, Wb
    Joshua Da Silva, Wb
    Roston Chase, As
    Jason Holder, As
    Romario Shepherd, As
    Rovman Powell, As
    Justin Greaves, Ag
    Kyle Mayers, As
    Fabian Allen, As
    Kevin Sinclair, Ab
    Matthew Forde, As
    Jayden Seales, Pg
    Alzarri Joseph, Pg
    Shamar Joseph, Ps
    Akeal Hosein, Ps
    Gudakesh Motie, Ps
    Kemar Roach, Pg
    Jomel Warrican, Ps
    Obed McCoy, Ps
    Anderson Phillip, Ps`,
  Bangladesh: `
    Najmul Hossain Shanto, Bs
    Towhid Hridoy, Bs
    Mominul Haque, Bs
    Tanzid Hasan, Bs
    Shadman Islam, Bg
    Zakir Hasan, Bs
    Soumya Sarkar, Bs
    Anamul Haque, Bs
    Naim Sheikh, Bb
    Parvez Hossain Emon, Bb
    Saif Hassan, Bs
    Litton Das, Ws
    Nurul Hasan, Ws
    Mahidul Islam Ankon, Wb
    Jaker Ali, Ws
    Mehidy Hasan Miraz, Ag
    Shakib Al Hasan, Ag
    Mahedi Hasan, Ag
    Shamim Hossain, Ab
    Afif Hossain, As
    Mustafizur Rahman, Pg
    Taskin Ahmed, Pg
    Taijul Islam, Pg
    Nahid Rana, Pg
    Shoriful Islam, Ps
    Tanzim Hasan Sakib, Pg
    Nasum Ahmed, Ps
    Nayeem Hasan, Pb
    Khaled Ahmed, Ps
    Ebadot Hossain, Ps
    Hasan Mahmud, Ps
    Rishad Hossain, Pb`,
  Afghanistan: `
    Ibrahim Zadran, Bg
    Rahmat Shah, Bs
    Hashmatullah Shahidi, Bs
    Najibullah Zadran, Bg
    Hazratullah Zazai, Bs
    Bahir Shah, Bs
    Abdul Malik, Bs
    Sediqullah Atal, Bb
    Darwish Rasooli, Bs
    Rahmanullah Gurbaz, Wg
    Mohammad Ishaq, Wb
    Afsar Zazai, Wb
    Ikram Alikhil, Ws
    Azmatullah Omarzai, Ag
    Mohammad Nabi, Ag
    Gulbadin Naib, Ag
    Karim Janat, As
    Nangeyalia Kharote, Ab
    Sharafuddin Ashraf, As
    Rashid Khan, Pg
    Noor Ahmad, Pg
    Mujeeb Ur Rahman, Pg
    Fazalhaq Farooqi, Pg
    AM Ghazanfar, Pg
    Fareed Ahmad, Ps
    Naveed Zadran, Ps
    Zia-ur-Rehman, Pb
    Naveen-ul-Haq, Ps`,
  Zimbabwe: `
    Craig Ervine, Bs
    Brian Bennett, Bs
    Takudzwanashe Kaitano, Bs
    Nick Welch, Bs
    Dion Myers, Bs
    Ben Curran, Bs
    Tadiwanashe Marumani, Ws
    Joylord Gumbie, Ws
    Clive Madande, Ws
    Sikandar Raza, Ag
    Ryan Burl, As
    Wessly Madhevere, As
    Jonathan Campbell, As
    Milton Shumba, As
    Brad Evans, As
    Luke Jongwe, As
    Blessing Muzarabani, Ps
    Richard Ngarava, Ps
    Wellington Masakadza, Pb
    Trevor Gwandu, Ps
    Vincent Masekesa, Pb
    Tanaka Chivanga, Ps`,
  Ireland: `
    Paul Stirling, Bg
    Harry Tector, Bg
    Andrew Balbirnie, Bg
    Lorcan Tucker, Wg
    Curtis Campher, Ag
    George Dockrell, As
    Mark Adair, Ps
    Josh Little, Pg
    Barry McCarthy, Pb`,
  Netherlands: `
    Bas de Leede, Ag
    Scott Edwards, Wg
    Max O'Dowd, Bg
    Logan van Beek, Ag
    Paul van Meekeren, Pg`,
  Scotland: `
    Richie Berrington, Bs
    Brandon McMullen, As
    George Munsey, Bs
    Michael Leask, As
    Brad Wheal, Ps`,
  Namibia: `
    Gerhard Erasmus, As
    JJ Smit, Ag
    Ruben Trumpelmann, Ps
    Jan Frylinck, Ab`,
  USA: `
    Monank Patel, Ws
    Saurabh Netravalkar, Pg
    Aaron Jones, Bg
    Andries Gous, Wg
    Harmeet Singh, Ab`,
  Nepal: `
    Sandeep Lamichhane, Pg
    Rohit Paudel, Bg
    Dipendra Singh Airee, Ag
    Aasif Sheikh, Ws
    Kushal Bhurtel, Bs`,
  Oman: `
    Zeeshan Maqsood, Ag
    Aqib Ilyas, Ag
    Bilal Khan, Ps`,
  'United Arab Emirates': `
    Muhammad Waseem, Bg
    Alishan Sharafu, Bs
    Aayan Afzal Khan, Ab`,
  Canada: `
    Saad Bin Zafar, As
    Aaron Johnson, Bs
    Kaleem Sana, Ps`,
  Uganda: `
    Brian Masaba, As
    Riazat Ali Shah, As`,
  'Papua New Guinea': `
    Assad Vala, Ab
    Norman Vanua, As`,
  'Hong Kong': `
    Nizakat Khan, Bs
    Babar Hayat, Bb`,
  Kenya: 'Collins Obuya, As',
  Bermuda: 'Delray Rawlins, As',
  Malaysia: 'Virandeep Singh, As',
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
    Vicky Ostwal, As
    Kanishk Chouhan, Ab
    Manvanth Kumar, Ab
    Josh Hazlewood, Pe, Australia
    Bhuvneshwar Kumar, Pg
    Yash Dayal, Pg
    Suyash Sharma, Ps
    Rasikh Dar, Ps
    Jacob Duffy, Ps, New Zealand
    Nuwan Thushara, Ps, Sri Lanka
    Abhinandan Singh, Pb
    Pratyush Kumar, Pb
    Badal Rawat, Ps`,
  'Kolkata Knight Riders': `
    Rinku Singh, Bg
    Angkrish Raghuvanshi, Bs
    Nehal Wadhera, Bs
    Rahul Tripathi, Bs
    Manish Pandey, Bg
    Onkar Tarmale, Bb
    Finn Allen, Ws, New Zealand
    Tim Seifert, Ws, New Zealand
    Sunil Narine, Ag, West Indies
    Ben Stokes, Ag, England
    Cameron Green, Ag, Australia
    Rovman Powell, As, West Indies
    Ramandeep Singh, As
    Anukul Roy, Ag
    Dan Lawrence, As, England
    Sarthak Ranjan, Ab
    Sairaj Patil, Ab
    Varun Chakaravarthy, Pg
    Harshit Rana, Pg
    Vaibhav Arora, Ps
    Shamar Joseph, Ps, West Indies
    Kartik Tyagi, Pg
    Yudhvir Singh, Ps
    Prashant Solanki, Pb
    Saurabh Dubey, Pb`,
  'Punjab Kings': `
    Shreyas Iyer, Be
    Priyansh Arya, Bg
    Shashank Singh, Bg
    Harnoor Pannu, Bs
    Aman Khan, Bb
    Prabhsimran Singh, Ws
    Vishnu Vinod, Ws
    Tejasvi Dahiya, Wb
    Hardik Pandya, Ag
    Marcus Stoinis, Ag, Australia
    Azmatullah Omarzai, Ag, Afghanistan
    Harpreet Brar, As
    Cooper Connolly, Ag, Australia
    Ben Dwarshuis, Ab, Australia
    Musheer Khan, As
    Yuzvendra Chahal, Pg
    Trent Boult, Pg, New Zealand
    Vyshak Vijaykumar, Pg
    Yash Thakur, Pg
    Akash Deep, Pg
    Xavier Bartlett, Ps, Australia
    Gurnoor Singh Brar, Ps
    Richard Gleeson, Ps, England
    Kartik Chadha, Ps`,
  'Chennai Super Kings': `
    Ruturaj Gaikwad, Bg
    Dewald Brevis, Be, South Africa
    Ayush Mhatre, Bs
    Sarfaraz Khan, Bg
    Nitish Rana, Bs
    Prashant Veer, Bs
    Daksh Kamra, Bb
    Sanju Samson, Wg
    Urvil Patel, Ws
    Kartik Sharma, Wb
    Shivam Dube, Ag
    Anshul Kamboj, Ag
    Jamie Overton, As, England
    Jack Edwards, Ag, Australia
    Ramakrishna Ghosh, As
    Samant Jakhar, Ab
    Noor Ahmad, Pg, Afghanistan
    Tushar Deshpande, Ps
    Rahul Chahar, Ps
    Avesh Khan, Ps
    Akeal Hosein, Ps, West Indies
    Mukesh Choudhary, Pg
    Nathan Smith, Pg, New Zealand
    Shreyas Gopal, Ps
    Gurjapneet Singh, Pb`,
  'Delhi Capitals': `
    Mitchell Starc, Pe, Australia
    Tristan Stubbs, Bg, South Africa
    David Miller, Bg, South Africa
    Ashutosh Sharma, Bs
    Sameer Rizvi, Bs
    Prithvi Shaw, Bg
    Paul Walter, Bs, England
    Ashwin Hebbar, Bb
    Sahil Parakh, Bb
    Rishabh Pant, We
    KL Rahul, Wg
    Axar Patel, Ag
    Vipraj Nigam, As
    Auqib Dar, As
    Tripurana Vijay, Ab
    Madhav Tiwari, As
    Sukhdeep Singh Bajwa, Ab
    Aryaman Singh, Ab
    Kyle Jamieson, Ps, New Zealand
    Lungi Ngidi, Pg, South Africa
    Mukesh Kumar, Pg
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
    Aman Rao Perala, Bs
    Pukhraj Mann, Bb
    Kodimela Himateja, Bb
    Dhruv Jurel, Wg
    Donovan Ferreira, Ws, South Africa
    Ravindra Jadeja, Ae
    Riyan Parag, Ag
    Dasun Shanaka, Ag, Sri Lanka
    James Coles, Ag, England
    Vikalp Tiwari, As
    Jofra Archer, Pg, England
    Mohammed Shami, Pg
    Ravi Bishnoi, Pg
    Sandeep Sharma, Ps
    Nandre Burger, Ps, South Africa
    Nahid Rana, Pg, Bangladesh
    Manimaran Siddharth, Pg
    Sushant Mishra, Pb
    Brijesh Sharma, Pb
    Yash Raj Punja, Pb
    JJ Basson, Pb, South Africa`,
  'Mumbai Indians': `
    Suryakumar Yadav, Bg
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
    Corbin Bosch, Ag, South Africa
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
    Shimron Hetmyer, Bg, West Indies
    Abishek Porel, Bs
    Aniket Verma, Bs
    Smaran Ravichandran, Bb
    Heinrich Klaasen, Wg, South Africa
    Ishan Kishan, Wg
    Shai Hope, Wg, West Indies
    Salil Arora, Wb
    Abhishek Sharma, Ae
    Nitish Kumar Reddy, As
    Brydon Carse, As, England
    Harsh Dubey, As
    Shivang Kumar, Ab
    Pat Cummins, Pe, Australia
    Khaleel Ahmed, Pg
    T Natarajan, Ps
    Eshan Malinga, Ps, Sri Lanka
    Nathan Ellis, Ps, Australia
    Sakib Hussain, Pg
    Praful Hinge, Ps
    Krains Fuletra, Pb
    Bailapudi Yeswanth, Ps
    Abhilash Shetty, Ps
    Ravi Singh, Pb`,
  'Lucknow Super Giants': `
    Aiden Markram, Bg, South Africa
    Abdul Samad, Bs
    Akshat Raghuwanshi, Bs
    Uday Saharan, Bs
    Rohan Rana, Bb
    Nicholas Pooran, Wg, West Indies
    Josh Inglis, Wg, Australia
    Mukul Choudhary, Wb
    Siddharth Joon, Wb
    Sam Curran, Ag, England
    Ayush Badoni, Ag
    Shahbaz Ahmed, Ag
    Arshin Kulkarni, Ab
    Emanjot Singh, Ab
    Kuldeep Yadav, Pg
    Deepak Chahar, Pg
    Mayank Yadav, Ps
    Digvesh Rathi, Pg
    Mohsin Khan, Pg
    Spencer Johnson, Ps, Australia
    Dushmantha Chameera, Ps, Sri Lanka
    Prince Yadav, Ps
    Arjun Tendulkar, Pb
    Akash Singh, Pb
    Raj Limbani, Pb`,
  'Gujarat Titans': `
    Shubman Gill, Be
    Sai Sudharsan, Bg
    Jos Buttler, We, England
    Tom Banton, Wg, England
    Anuj Rawat, Ws
    Kumar Kushagra, Ws
    Washington Sundar, Ag
    Glenn Phillips, Ag, New Zealand
    Rahul Tewatia, As
    Jason Holder, As, West Indies
    Harshal Patel, As
    Nishant Sindhu, As
    Suryansh Shedge, Ag
    Md Kounain Quraishi, As
    Yash Rathod, Ab
    Rashid Khan, Pg, Afghanistan
    Kagiso Rabada, Pe, South Africa
    Mohammed Siraj, Pg
    Prasidh Krishna, Pg
    Sai Kishore, Ps
    Anrich Nortje, Pg, South Africa
    Arshad Khan, Ps
    Jayant Yadav, Ps
    Manav Suthar, Pg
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
