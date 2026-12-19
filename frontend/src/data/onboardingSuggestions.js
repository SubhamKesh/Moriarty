// Curated instant-search dataset (all 23 West Bengal districts + top All-India colleges)
// Pre-normalized at module load for sub-millisecond (<1ms) filtering,
// with a cached, no-API-key OpenAlex HTTPS fallback only when local matches are scarce.

const RAW_COLLEGES = [
  // =========================================================================
  // WEST BENGAL — ALL 23 DISTRICTS
  // =========================================================================

  // 1. Alipurduar
  ["Alipurduar University", "alipurduar wb"],
  ["Alipurduar College", "alipurduar wb"],
  ["Alipurduar Mahila Mahavidyalaya", "alipurduar wb"],
  ["Falakata College", "falakata alipurduar wb"],

  // 2. Bankura
  ["Bankura University", "bankura wb"],
  ["Bankura Unnayani Institute of Engineering (BUIE)", "buie bankura engineering wb"],
  ["Bankura Christian College", "bcc bankura wb"],
  ["Bankura Sammilani College", "bsc bankura wb"],
  ["Bankura Sammilani Medical College", "bsmc bankura medical wb"],
  ["Mallabhum Institute of Technology (MIT), Bishnupur", "mit bishnupur bankura engineering wb"],
  ["Ramananda College, Bishnupur", "bishnupur bankura wb"],

  // 3. Birbhum
  ["Visva-Bharati University, Santiniketan", "visva bharati shantiniketan bolpur birbhum wb"],
  ["Birbhum Institute of Engineering & Technology (BIET), Suri", "biet suri birbhum engineering wb"],
  ["Bengal Institute of Technology & Management (BITM), Santiniketan", "bitm santiniketan bolpur birbhum wb"],
  ["Suri Vidyasagar College", "suri birbhum wb"],
  ["Bolpur College", "bolpur birbhum wb"],
  ["Rampurhat College", "rampurhat birbhum wb"],
  ["Rampurhat Government Medical College", "rgmc rampurhat birbhum medical wb"],

  // 4. Cooch Behar
  ["Cooch Behar Panchanan Barma University (CBPBU)", "cbpbu cooch behar koch bihar wb"],
  ["Cooch Behar Government Engineering College (CGEC)", "cgec cooch behar engineering wb"],
  ["Acharya Brojendra Nath Seal College (ABN Seal College)", "abn seal cooch behar wb"],
  ["Dinhata College", "dinhata cooch behar wb"],
  ["Maharaja Jitendra Narayan Medical College, Cooch Behar", "mjnmc cooch behar medical wb"],

  // 5. Dakshin Dinajpur
  ["Dakshin Dinajpur University", "ddu balurghat dakshin dinajpur wb"],
  ["Balurghat College", "balurghat dakshin dinajpur wb"],
  ["Gangarampur College", "gangarampur dakshin dinajpur wb"],
  ["Balurghat Mahila Mahavidyalaya", "balurghat dakshin dinajpur wb"],

  // 6. Darjeeling
  ["University of North Bengal (NBU)", "nbu siliguri darjeeling wb"],
  ["Siliguri Institute of Technology (SIT)", "sit siliguri darjeeling techno engineering wb"],
  ["Surendra Institute of Engineering & Management (SIEM), Siliguri", "siem siliguri darjeeling engineering wb"],
  ["Inspiria Knowledge Campus, Siliguri", "inspiria siliguri darjeeling wb"],
  ["Siliguri College", "siliguri darjeeling wb"],
  ["Surya Sen Mahavidyalaya, Siliguri", "siliguri darjeeling wb"],
  ["Darjeeling Government College", "dgc darjeeling wb"],
  ["St. Joseph's College, Darjeeling", "sjc north point darjeeling wb"],
  ["Salesian College, Sonada & Siliguri", "salesian siliguri sonada darjeeling wb"],
  ["North Bengal Medical College, Siliguri", "nbmc siliguri darjeeling medical wb"],

  // 7. Hooghly
  ["Government College of Engineering & Textile Technology, Serampore (GCETTS)", "gcetts serampore hooghly textile engineering wb"],
  ["Academy of Technology (AOT), Adisaptagram", "aot adisaptagram hooghly engineering wb"],
  ["Hooghly Engineering & Technology College (HETC)", "hetc chinsurah hooghly engineering wb"],
  ["Supreme Knowledge Foundation Group of Institutions (SKFGI)", "skfgi mankundu hooghly engineering wb"],
  ["Abacus Institute of Engineering & Management", "aiem mogra hooghly engineering wb"],
  ["Saroj Mohan Institute of Technology (SMIT), Guptipara", "smit guptipara hooghly engineering wb"],
  ["Hooghly Mohsin College", "hmc chinsurah hooghly wb"],
  ["Serampore College", "serampore hooghly wb"],
  ["Chandernagore College", "chandannagar chandernagore hooghly wb"],
  ["Raja Peary Mohan College, Uttarpara", "rpmc uttarpara hooghly wb"],

  // 8. Howrah
  ["IIEST Shibpur", "indian institute of engineering science and technology shibpur howrah besu wb"],
  ["MCKV Institute of Engineering, Liluah", "mckvie liluah howrah engineering wb"],
  ["Calcutta Institute of Technology (CIT), Uluberia", "cit uluberia howrah engineering wb"],
  ["Seacom Engineering College, Howrah", "seacom sankrail howrah engineering wb"],
  ["Narasinha Dutt College, Howrah", "ndc howrah wb"],
  ["Shibpur Dinobundhoo Institution (College)", "sdi shibpur howrah wb"],
  ["Bijoy Krishna Girls' College, Howrah", "bkgc howrah wb"],
  ["Uluberia College", "uluberia howrah wb"],

  // 9. Jalpaiguri
  ["Jalpaiguri Government Engineering College (JGEC)", "jgec jalpaiguri engineering wb"],
  ["Ananda Chandra College, Jalpaiguri", "ac college jalpaiguri wb"],
  ["Prasannadeb Women's College, Jalpaiguri", "pdwc jalpaiguri wb"],
  ["Jalpaiguri Government Medical College", "jgmc jalpaiguri medical wb"],

  // 10. Jhargram
  ["Sadhu Ram Chand Murmu University of Jhargram", "srcmu jhargram wb"],
  ["Jhargram Raj College", "jrc jhargram wb"],
  ["Seva Bharati Mahavidyalaya, Jhargram", "kapgari jhargram wb"],
  ["Jhargram Government Medical College", "jgmc jhargram medical wb"],

  // 11. Kalimpong
  ["Kalimpong College", "kalimpong wb"],
  ["Cluny Women's College, Kalimpong", "cluny kalimpong wb"],
  ["Gorubathan Government College", "gorubathan kalimpong wb"],

  // 12. Kolkata
  ["Jadavpur University", "ju kolkata engineering science wb"],
  ["University of Calcutta", "cu kolkata rajabazar ballygunge wb"],
  ["Presidency University, Kolkata", "pu kolkata wb"],
  ["Indian Statistical Institute (ISI), Kolkata", "isi kolkata baranagar wb"],
  ["IIM Calcutta", "indian institute of management calcutta joka kolkata wb"],
  ["St. Xavier's College, Kolkata", "sxc park street kolkata wb"],
  ["St. Xavier's University, Kolkata", "sxuk new town kolkata wb"],
  ["Heritage Institute of Technology, Kolkata (HITK)", "hitk heritage anandapur kolkata engineering wb"],
  ["Institute of Engineering & Management (IEM), Kolkata", "iem salt lake kolkata engineering wb"],
  ["University of Engineering & Management (UEM), Kolkata", "uem new town kolkata engineering wb"],
  ["Techno Main Salt Lake (TMSL)", "tmsl techno india salt lake kolkata engineering wb"],
  ["Techno India University, Kolkata", "tiu salt lake kolkata wb"],
  ["Government College of Engineering & Ceramic Technology (GCECT), Kolkata", "gcect beliaghata kolkata ceramic engineering wb"],
  ["Government College of Engineering & Leather Technology (GCELT), Kolkata", "gcelt salt lake kolkata leather engineering wb"],
  ["Netaji Subhash Engineering College (NSEC), Kolkata", "nsec garia kolkata engineering wb"],
  ["B.P. Poddar Institute of Management & Technology (BPPIMT)", "bppimt vip road kolkata engineering wb"],
  ["RCC Institute of Information Technology (RCCIIT), Kolkata", "rcciit beliaghata kolkata engineering wb"],
  ["St. Thomas' College of Engineering & Technology (STCET), Kolkata", "stcet khidderpore kolkata engineering wb"],
  ["Meghnad Saha Institute of Technology (MSIT), Kolkata", "msit ruby anandapur kolkata engineering wb"],
  ["Future Institute of Engineering & Management (FIEM), Kolkata", "fiem sonarpur kolkata engineering wb"],
  ["Bengal Institute of Technology (BIT), Kolkata", "bit basanti highway kolkata engineering wb"],
  ["Calcutta Institute of Engineering & Management (CIEM)", "ciem tollygunge kolkata engineering wb"],
  ["Budge Budge Institute of Technology (BBIT)", "bbit kolkata engineering wb"],
  ["Aliah University, Kolkata", "aliah new town kolkata wb"],
  ["Sister Nivedita University (SNU), Kolkata", "snu new town kolkata wb"],
  ["Amity University, Kolkata", "amity new town kolkata wb"],
  ["Rabindra Bharati University, Kolkata", "rbu kolkata wb"],
  ["WBNUJS (West Bengal National University of Juridical Sciences)", "nujs salt lake kolkata law wb"],
  ["Scottish Church College, Kolkata", "scc kolkata wb"],
  ["Bethune College, Kolkata", "bethune kolkata wb"],
  ["Lady Brabourne College, Kolkata", "lbc kolkata wb"],
  ["Asutosh College, Kolkata", "asutosh hazra kolkata wb"],
  ["Maulana Azad College, Kolkata", "mac kolkata wb"],
  ["Goenka College of Commerce & Business Administration", "goenka kolkata wb"],
  ["Loreto College, Kolkata", "loreto kolkata wb"],
  ["Gokhale Memorial Girls' College, Kolkata", "gokhale kolkata wb"],
  ["Vidyasagar College, Kolkata", "vidyasagar kolkata wb"],
  ["Surendranath College, Kolkata", "surendranath sealdah kolkata wb"],
  ["City College, Kolkata", "city college kolkata wb"],
  ["Medical College and Hospital, Kolkata", "mck kolkata medical wb"],
  ["R.G. Kar Medical College, Kolkata", "rgkmc kolkata medical wb"],
  ["Nil Ratan Sircar Medical College (NRSMC), Kolkata", "nrsmc kolkata medical wb"],
  ["IPGMER & SSKM Hospital, Kolkata", "sskm ipgmer kolkata medical wb"],

  // 13. Malda
  ["University of Gour Banga (UGB), Malda", "ugb malda wb"],
  ["Ghani Khan Choudhury Institute of Engineering & Technology (GKCIET), Malda", "gkciet malda engineering wb"],
  ["IMPS College of Engineering & Technology, Malda", "impscet malda engineering wb"],
  ["Malda College", "malda wb"],
  ["Malda Women's College", "malda wb"],
  ["Malda Medical College", "mmc malda medical wb"],

  // 14. Murshidabad
  ["Government College of Engineering & Textile Technology, Berhampore (GCETTB)", "gcettb berhampore murshidabad textile engineering wb"],
  ["Murshidabad University", "mu berhampore murshidabad wb"],
  ["Murshidabad College of Engineering & Technology (MCET)", "mcet berhampore murshidabad engineering wb"],
  ["Dumkal Institute of Engineering & Technology (DIET)", "diet dumkal murshidabad engineering wb"],
  ["Krishnath College, Berhampore", "knc berhampore murshidabad wb"],
  ["Berhampore College", "bc berhampore murshidabad wb"],
  ["Berhampore Girls' College", "bgc berhampore murshidabad wb"],
  ["Jangipur College", "jangipur murshidabad wb"],
  ["Kandi Raj College", "kandi murshidabad wb"],
  ["Sripat Singh College, Jiaganj", "jiaganj murshidabad wb"],
  ["Murshidabad Medical College, Berhampore", "mmc berhampore murshidabad medical wb"],

  // 15. Nadia
  ["Kalyani Government Engineering College (KGEC)", "kgec kalyani nadia engineering wb"],
  ["University of Kalyani", "ku kalyani nadia wb"],
  ["IIIT Kalyani", "indian institute of information technology kalyani nadia wb"],
  ["IISER Kolkata (Mohanpur)", "indian institute of science education and research kolkata mohanpur nadia wb"],
  ["MAKAUT (Maulana Abul Kalam Azad University of Technology)", "wbut makaut haringhata nadia kolkata wb"],
  ["Bidhan Chandra Krishi Viswavidyalaya (BCKV)", "bckv mohanpur nadia agriculture wb"],
  ["JIS College of Engineering, Kalyani", "jisce kalyani nadia engineering wb"],
  ["Ideal Institute of Engineering, Kalyani", "iie kalyani nadia engineering wb"],
  ["AIIMS Kalyani", "all india institute of medical sciences kalyani nadia medical wb"],
  ["College of Medicine & JNM Hospital, Kalyani", "jnm kalyani nadia medical wb"],
  ["Krishnanagar Government College", "kgc krishnanagar nadia wb"],
  ["Ranaghat College", "ranaghat nadia wb"],
  ["Chakdaha College", "chakdaha nadia wb"],
  ["Santipur College", "santipur nadia wb"],

  // 16. North 24 Parganas
  ["West Bengal State University (WBSU), Barasat", "wbsu barasat north 24 parganas wb"],
  ["Narula Institute of Technology (NiT), Agarpara", "nit agarpara north 24 parganas engineering wb"],
  ["Guru Nanak Institute of Technology (GNIT), Sodepur", "gnit sodepur panihati north 24 parganas engineering wb"],
  ["JIS University, Agarpara", "jis agarpara north 24 parganas wb"],
  ["Techno International New Town (TINT)", "tint techno india new town rajarhat north 24 parganas engineering wb"],
  ["Brainware University, Barasat", "bwu barasat north 24 parganas wb"],
  ["Adamas University, Barasat", "adamas barasat north 24 parganas wb"],
  ["Regent Education & Research Foundation (RERF), Barrackpore", "rerf barrackpore north 24 parganas engineering wb"],
  ["Elitte College of Engineering, Sodepur", "ece sodepur north 24 parganas engineering wb"],
  ["Camellia Institute of Technology, Madhyamgram", "cit madhyamgram north 24 parganas engineering wb"],
  ["Barasat Government College", "bgc barasat north 24 parganas wb"],
  ["Barrackpore Rastraguru Surendranath College", "brsc barrackpore north 24 parganas wb"],
  ["Ramakrishna Mission Vivekananda Centenary College, Rahara", "rkmvcc rahara khardah north 24 parganas wb"],
  ["Acharya Prafulla Chandra College, New Barrackpore", "apcc new barrackpore north 24 parganas wb"],
  ["Bhairab Ganguly College, Belgharia", "bgc belgharia north 24 parganas wb"],
  ["Dinabandhu Mahavidyalaya, Bongaon", "bongaon north 24 parganas wb"],
  ["Basirhat College", "basirhat north 24 parganas wb"],

  // 17. Paschim Bardhaman
  ["NIT Durgapur", "national institute of technology durgapur nit dgp paschim bardhaman wb"],
  ["Kazi Nazrul University (KNU), Asansol", "knu asansol paschim bardhaman wb"],
  ["Asansol Engineering College (AEC)", "aec asansol paschim bardhaman engineering wb"],
  ["Dr. B.C. Roy Engineering College (BCREC), Durgapur", "bcrec durgapur paschim bardhaman engineering wb"],
  ["Bengal College of Engineering & Technology (BCET), Durgapur", "bcet durgapur paschim bardhaman engineering wb"],
  ["Durgapur Institute of Advanced Technology & Management (DIATM)", "diatm durgapur paschim bardhaman engineering wb"],
  ["NSHM Knowledge Campus, Durgapur", "nshm durgapur paschim bardhaman wb"],
  ["Sanaka Educational Trust's Group of Institutions (SETGOI), Durgapur", "setgoi durgapur paschim bardhaman engineering wb"],
  ["Durgapur Government College", "dgc durgapur paschim bardhaman wb"],
  ["Banwarilal Bhalotia College (BB College), Asansol", "bb college asansol paschim bardhaman wb"],
  ["Triveni Devi Bhalotia College (TDB), Raniganj", "tdb raniganj paschim bardhaman wb"],
  ["Michael Madhusudan Memorial College, Durgapur", "mmmc durgapur paschim bardhaman wb"],

  // 18. Paschim Medinipur
  ["IIT Kharagpur", "indian institute of technology kharagpur iit kgp paschim medinipur wb"],
  ["Vidyasagar University, Midnapore", "vu midnapore medinipur paschim medinipur wb"],
  ["Midnapore College (Autonomous)", "midnapore medinipur paschim medinipur wb"],
  ["Midnapore City College", "mcc midnapore paschim medinipur wb"],
  ["Raja Narendra Lal Khan Women's College, Midnapore", "rnlk midnapore paschim medinipur wb"],
  ["Kharagpur College", "kharagpur kgp paschim medinipur wb"],
  ["Midnapore Medical College", "mmc midnapore paschim medinipur medical wb"],

  // 19. Purba Bardhaman
  ["University of Burdwan", "bu burdwan bardhaman purba bardhaman wb"],
  ["University Institute of Technology (UIT), Burdwan", "uit burdwan bardhaman engineering wb"],
  ["Burdwan Raj College", "brc burdwan bardhaman wb"],
  ["Vivekananda Mahavidyalaya, Burdwan", "vm burdwan bardhaman wb"],
  ["MUC Women's College, Burdwan", "maharajadhiraj uday chand burdwan bardhaman wb"],
  ["Kalna College", "kalna purba bardhaman wb"],
  ["Katwa College", "katwa purba bardhaman wb"],
  ["Burdwan Medical College", "bmc burdwan bardhaman medical wb"],

  // 20. Purba Medinipur
  ["Haldia Institute of Technology (HIT)", "hit haldia purba medinipur engineering wb"],
  ["College of Engineering & Management, Kolaghat (CEMK)", "cemk kolaghat purba medinipur engineering wb"],
  ["Global Institute of Science & Technology (GIST), Haldia", "gist haldia purba medinipur wb"],
  ["Haldia Government College", "hgc haldia purba medinipur wb"],
  ["Tamralipta Mahavidyalaya, Tamluk", "tamluk purba medinipur wb"],
  ["Panskura Banamali College (Autonomous)", "panskura purba medinipur wb"],
  ["Prabhat Kumar College, Contai", "pk college contai kanthi purba medinipur wb"],
  ["ICARE Institute of Medical Sciences & Research, Haldia", "icare haldia purba medinipur medical wb"],

  // 21. Purulia
  ["Sidho-Kanho-Birsha University (SKBU), Purulia", "skbu purulia wb"],
  ["Ramkrishna Mahato Government Engineering College (RKMGEC), Purulia", "rkmgec pgec purulia government engineering wb"],
  ["Jagannath Kishore College (JK College), Purulia", "jk college purulia wb"],
  ["Nistarini College, Purulia", "nistarini purulia wb"],
  ["Deben Mahata Government Medical College, Purulia", "dmgmc purulia medical wb"],

  // 22. South 24 Parganas
  ["Diamond Harbour Women's University", "dhwu diamond harbour south 24 parganas wb"],
  ["The Neotia University (TNU) / NITMAS", "tnu nitmas sarisha diamond harbour south 24 parganas engineering wb"],
  ["Ramakrishna Mission Residential College, Narendrapur", "rkmrc narendrapur south 24 parganas wb"],
  ["Gargi Memorial Institute of Technology (GMIT), Baruipur", "gmit baruipur south 24 parganas engineering wb"],
  ["Swami Vivekananda Institute of Science & Technology (SVIST), Sonarpur", "svist sonarpur south 24 parganas engineering wb"],
  ["Future Institute of Technology (FIT), Garia", "fit garia boral south 24 parganas engineering wb"],
  ["Pailan College of Management & Technology (PCMT)", "pcmt joka south 24 parganas engineering wb"],
  ["Dream Institute of Technology, Thakurpukur", "dit thakurpukur south 24 parganas engineering wb"],
  ["Fakir Chand College, Diamond Harbour", "fcc diamond harbour south 24 parganas wb"],
  ["Baruipur College", "baruipur south 24 parganas wb"],

  // 23. Uttar Dinajpur
  ["Raiganj University", "ru raiganj uttar dinajpur wb"],
  ["Raiganj Surendranath Mahavidyalaya", "rsm raiganj uttar dinajpur wb"],
  ["Islampur College", "islampur uttar dinajpur wb"],
  ["Kaliyaganj College", "kaliyaganj uttar dinajpur wb"],
  ["Raiganj Government Medical College", "rgmc raiganj uttar dinajpur medical wb"],

  // =========================================================================
  // ALL-INDIA FAMOUS & WELL-KNOWN COLLEGES / UNIVERSITIES
  // =========================================================================

  // All 22 Other IITs (IIT Kharagpur listed above)
  ["IIT Bombay", "indian institute of technology bombay mumbai iitb"],
  ["IIT Delhi", "indian institute of technology delhi iitd"],
  ["IIT Madras", "indian institute of technology madras chennai iitm"],
  ["IIT Kanpur", "indian institute of technology kanpur iitk"],
  ["IIT Roorkee", "indian institute of technology roorkee iitr"],
  ["IIT Guwahati", "indian institute of technology guwahati iitg"],
  ["IIT Hyderabad", "indian institute of technology hyderabad iith"],
  ["IIT (BHU) Varanasi", "indian institute of technology bhu varanasi iitbhu"],
  ["IIT (ISM) Dhanbad", "indian institute of technology ism dhanbad iitism"],
  ["IIT Indore", "indian institute of technology indore iiti"],
  ["IIT Ropar", "indian institute of technology ropar iitrpr"],
  ["IIT Patna", "indian institute of technology patna iitp"],
  ["IIT Gandhinagar", "indian institute of technology gandhinagar iitgn"],
  ["IIT Bhubaneswar", "indian institute of technology bhubaneswar iitbbs"],
  ["IIT Mandi", "indian institute of technology mandi"],
  ["IIT Jodhpur", "indian institute of technology jodhpur iitj"],
  ["IIT Tirupati", "indian institute of technology tirupati"],
  ["IIT Palakkad", "indian institute of technology palakkad"],
  ["IIT Bhilai", "indian institute of technology bhilai"],
  ["IIT Goa", "indian institute of technology goa"],
  ["IIT Jammu", "indian institute of technology jammu"],
  ["IIT Dharwad", "indian institute of technology dharwad"],

  // Top NITs (NIT Durgapur listed above)
  ["NIT Trichy", "national institute of technology tiruchirappalli nitt"],
  ["NIT Surathkal (NITK)", "national institute of technology karnataka surathkal nitk"],
  ["NIT Warangal", "national institute of technology warangal nitw"],
  ["NIT Rourkela", "national institute of technology rourkela nitr"],
  ["NIT Calicut", "national institute of technology calicut nitc"],
  ["MNNIT Allahabad", "motilal nehru national institute of technology allahabad prayagraj nit"],
  ["MNIT Jaipur", "malaviya national institute of technology jaipur nit"],
  ["VNIT Nagpur", "visvesvaraya national institute of technology nagpur nit"],
  ["NIT Kurukshetra", "national institute of technology kurukshetra nitkkr"],
  ["MANIT Bhopal", "maulana azad national institute of technology bhopal nit"],
  ["SVNIT Surat", "sardar vallabhbhai national institute of technology surat nit"],
  ["NIT Jamshedpur", "national institute of technology jamshedpur nitjsr"],
  ["NIT Silchar", "national institute of technology silchar nits"],
  ["NIT Jalandhar", "dr br ambedkar national institute of technology jalandhar nitj"],
  ["NIT Hamirpur", "national institute of technology hamirpur nith"],
  ["NIT Raipur", "national institute of technology raipur nitrr"],
  ["NIT Patna", "national institute of technology patna nitp"],
  ["NIT Agartala", "national institute of technology agartala nita"],
  ["NIT Delhi", "national institute of technology delhi nitd"],
  ["NIT Srinagar", "national institute of technology srinagar"],
  ["NIT Goa", "national institute of technology goa"],
  ["NIT Meghalaya", "national institute of technology meghalaya"],
  ["NIT Puducherry", "national institute of technology puducherry"],
  ["NIT Uttarakhand", "national institute of technology uttarakhand"],
  ["NIT Andhra Pradesh", "national institute of technology andhra pradesh"],

  // Top IIITs (IIIT Kalyani listed above)
  ["IIIT Hyderabad", "international institute of information technology hyderabad iiith"],
  ["IIIT Allahabad", "indian institute of information technology allahabad prayagraj iiita"],
  ["IIIT Bangalore", "international institute of information technology bangalore iiitb"],
  ["IIIT Delhi (IIITD)", "indraprastha institute of information technology delhi iiitd"],
  ["ABV-IIITM Gwalior", "atal bihari vajpayee iiitm gwalior iiit"],
  ["IIITDM Jabalpur", "indian institute of information technology design manufacturing jabalpur"],
  ["IIITDM Kancheepuram", "indian institute of information technology design manufacturing kancheepuram chennai"],
  ["IIIT Lucknow", "indian institute of information technology lucknow iiitl"],
  ["IIIT Pune", "indian institute of information technology pune iiitp"],
  ["IIIT Guwahati", "indian institute of information technology guwahati iiitg"],
  ["IIIT Vadodara", "indian institute of information technology vadodara"],
  ["IIIT Sri City", "indian institute of information technology sri city"],
  ["IIIT Ranchi", "indian institute of information technology ranchi"],
  ["IIIT Nagpur", "indian institute of information technology nagpur"],
  ["IIIT Kota", "indian institute of information technology kota"],

  // IISc, IISERs & Premier Research Institutes
  ["IISc Bangalore", "indian institute of science bangalore bengaluru iisc"],
  ["IISER Pune", "indian institute of science education and research pune"],
  ["IISER Mohali", "indian institute of science education and research mohali"],
  ["IISER Bhopal", "indian institute of science education and research bhopal"],
  ["IISER Thiruvananthapuram", "indian institute of science education and research trivandrum tvm"],
  ["IISER Tirupati", "indian institute of science education and research tirupati"],
  ["IISER Berhampur", "indian institute of science education and research berhampur odisha"],
  ["NISER Bhubaneswar", "national institute of science education and research bhubaneswar"],
  ["IIST Thiruvananthapuram", "indian institute of space science and technology trivandrum"],
  ["Chennai Mathematical Institute (CMI)", "cmi chennai"],
  ["TIFR Mumbai", "tata institute of fundamental research mumbai"],

  // Premier Private, Deemed & State Engineering / Tech Universities
  ["BITS Pilani", "birla institute of technology and science pilani"],
  ["BITS Pilani, Goa Campus", "bits goa kk birla"],
  ["BITS Pilani, Hyderabad Campus", "bits hyderabad"],
  ["BIT Mesra, Ranchi", "birla institute of technology mesra ranchi"],
  ["VIT Vellore", "vellore institute of technology vit"],
  ["VIT Chennai", "vellore institute of technology chennai"],
  ["VIT-AP University", "vellore institute of technology amaravati andhra pradesh"],
  ["SRM Institute of Science and Technology, Chennai", "srm kattankulathur chennai"],
  ["Manipal Institute of Technology (MIT), Manipal", "mit mahe manipal"],
  ["Thapar Institute of Engineering & Technology (TIET), Patiala", "thapar tiet patiala"],
  ["Delhi Technological University (DTU)", "dtu dce delhi"],
  ["NSUT Delhi", "netaji subhas university of technology nsit delhi"],
  ["IGDTUW Delhi", "indira gandhi delhi technical university for women"],
  ["PEC Chandigarh", "punjab engineering college chandigarh"],
  ["COEP Technological University, Pune", "coep college of engineering pune"],
  ["VJTI Mumbai", "veermata jijabai technological institute mumbai"],
  ["ICT Mumbai", "institute of chemical technology mumbai udct"],
  ["SPIT Mumbai", "sardar patel institute of technology mumbai"],
  ["DJ Sanghvi College of Engineering, Mumbai", "djsce mumbai"],
  ["PICT Pune", "pune institute of computer technology pict"],
  ["RV College of Engineering (RVCE), Bengaluru", "rvce bangalore bengaluru"],
  ["BMS College of Engineering (BMSCE), Bengaluru", "bmsce bangalore bengaluru"],
  ["MS Ramaiah Institute of Technology (MSRIT), Bengaluru", "msrit bangalore bengaluru"],
  ["PES University, Bengaluru", "pesu pesit bangalore bengaluru"],
  ["PSG College of Technology, Coimbatore", "psg tech coimbatore"],
  ["SSN College of Engineering, Chennai", "ssn chennai"],
  ["Anna University (CEG / MIT), Chennai", "ceg mit anna university chennai"],
  ["Amrita Vishwa Vidyapeetham", "amrita coimbatore amritapuri bangalore"],
  ["SASTRA Deemed University, Thanjavur", "sastra thanjavur"],
  ["DA-IICT Gandhinagar", "dhirubhai ambani institute of information and communication technology gandhinagar"],
  ["Nirma University, Ahmedabad", "nirma ahmedabad"],
  ["LNMIIT Jaipur", "lnm institute of information technology jaipur"],
  ["KIIT University, Bhubaneswar", "kalinga institute of industrial technology kiit bhubaneswar"],
  ["SOA University (ITER), Bhubaneswar", "siksha o anusandhan iter bhubaneswar"],
  ["OUTR (CET) Bhubaneswar", "odisha university of technology and research cet bhubaneswar"],
  ["Silicon University, Bhubaneswar", "silicon institute of technology bhubaneswar"],
  ["CUSAT (Cochin University of Science & Technology)", "cusat kochi cochin kerala"],
  ["College of Engineering, Trivandrum (CET)", "cet thiruvananthapuram kerala"],
  ["CBIT Hyderabad", "chaitanya bharathi institute of technology hyderabad"],
  ["VNR VJIET Hyderabad", "vnrvjiet hyderabad"],
  ["HBTU Kanpur", "harcourt butler technical university kanpur"],
  ["IET Lucknow", "institute of engineering and technology lucknow"],
  ["MMMUT Gorakhpur", "madan mohan malaviya university of technology gorakhpur"],
  ["JIIT Noida", "jaypee institute of information technology noida"],
  ["Shiv Nadar University, Greater Noida", "snu greater noida"],
  ["Ashoka University, Sonipat", "ashoka sonipat"],
  ["Plaksha University, Mohali", "plaksha mohali"],
  ["Bennett University, Greater Noida", "bennett times group noida"],
  ["Amity University, Noida", "amity noida"],
  ["Galgotias University, Greater Noida", "galgotias noida"],
  ["Sharda University, Greater Noida", "sharda noida"],
  ["Lovely Professional University (LPU), Phagwara", "lpu punjab jalandhar"],
  ["Chandigarh University", "cu mohali chandigarh"],
  ["Chitkara University", "chitkara punjab himachal"],
  ["UPES Dehradun", "university of petroleum and energy studies dehradun"],
  ["Graphic Era University, Dehradun", "geu dehradun"],
  ["Symbiosis Institute of Technology (SIT), Pune", "symbiosis siu pune"],
  ["MIT-WPU Pune", "mit world peace university pune"],
  ["NMIMS Mumbai", "narsee monjee institute of management studies mumbai"],
  ["KJ Somaiya College of Engineering, Mumbai", "kjsce somaiya mumbai"],
  ["Christ University, Bengaluru", "christ bangalore bengaluru"],
  ["GITAM University, Visakhapatnam", "gitam vizag hyderabad bangalore"],
  ["SRM University-AP", "srm ap amaravati"],

  // Premier Central, State & General Degree Universities / Colleges
  ["University of Delhi (DU)", "du delhi university"],
  ["St. Stephen's College, Delhi", "stephens du delhi"],
  ["Hindu College, Delhi", "hindu du delhi"],
  ["Hansraj College, Delhi", "hansraj du delhi"],
  ["Miranda House, Delhi", "miranda du delhi"],
  ["Shri Ram College of Commerce (SRCC), Delhi", "srcc du delhi"],
  ["Lady Shri Ram College (LSR), Delhi", "lsr du delhi"],
  ["Kirori Mal College (KMC), Delhi", "kmc du delhi"],
  ["Ramjas College, Delhi", "ramjas du delhi"],
  ["Sri Venkateswara College, Delhi", "venky du delhi"],
  ["Shaheed Sukhdev College of Business Studies (SSCBS)", "sscbs du delhi"],
  ["Jawaharlal Nehru University (JNU), Delhi", "jnu delhi"],
  ["Jamia Millia Islamia (JMI), Delhi", "jmi jamia delhi"],
  ["Banaras Hindu University (BHU), Varanasi", "bhu varanasi"],
  ["Aligarh Muslim University (AMU)", "amu aligarh"],
  ["University of Allahabad", "au prayagraj allahabad"],
  ["University of Hyderabad (UoH)", "uoh hcu hyderabad"],
  ["Osmania University, Hyderabad", "ou hyderabad"],
  ["University of Mumbai", "mu mumbai"],
  ["St. Xavier's College, Mumbai", "sxc mumbai"],
  ["Savitribai Phule Pune University (SPPU)", "sppu pune university"],
  ["Fergusson College, Pune", "fergusson pune"],
  ["Madras Christian College (MCC), Chennai", "mcc chennai"],
  ["Loyola College, Chennai", "loyola chennai"],
  ["Panjab University, Chandigarh", "pu chandigarh"],
  ["Tezpur University, Assam", "tu tezpur assam"],
  ["Gauhati University, Assam", "gu guwahati assam"],
  ["Assam Engineering College (AEC), Guwahati", "aec guwahati assam"],
  ["NEHU Shillong", "north eastern hill university shillong meghalaya"],
  ["Pondicherry University", "pu puducherry"],
  ["Maharaja Sayajirao University of Baroda (MSU)", "msu vadodara baroda gujarat"],
  ["Gujarat University, Ahmedabad", "gu ahmedabad gujarat"],
  ["University of Rajasthan, Jaipur", "ru jaipur rajasthan"],
  ["Patna University", "pu patna bihar"],
  ["Ranchi University", "ru ranchi jharkhand"],
  ["AIIMS New Delhi", "all india institute of medical sciences delhi medical"],
  ["CMC Vellore", "christian medical college vellore medical"],
];

const BTECH_DEPTS = [
  ["CSE", "computer science and engineering cs comp software"],
  ["CSE (AI & ML)", "computer science artificial intelligence machine learning aiml comp"],
  ["CSE (Data Science)", "computer science data science ds csds comp"],
  ["CSE (Cyber Security)", "computer science cyber security infosec comp"],
  ["CSE (IoT)", "computer science internet of things iot comp"],
  ["IT", "information technology comp software"],
  ["AI & ML", "artificial intelligence machine learning aiml"],
  ["AI & DS", "artificial intelligence data science aids"],
  ["CSBS", "computer science and business systems comp"],
  ["CSD", "computer science and design comp"],
  ["ECE", "electronics and communication engineering telecom"],
  ["EE", "electrical engineering"],
  ["EEE", "electrical and electronics engineering"],
  ["EIE", "electronics and instrumentation engineering"],
  ["AEIE", "applied electronics and instrumentation engineering"],
  ["ME", "mechanical engineering"],
  ["CE", "civil engineering"],
  ["TT", "textile technology fibre fabric"],
  ["APM", "apparel production management textile"],
  ["ChE", "chemical engineering"],
  ["BT", "biotechnology biotech bio"],
  ["BME", "biomedical engineering bio"],
  ["AE", "aerospace aeronautical engineering"],
  ["AUE", "automobile automotive engineering"],
  ["MME", "metallurgical and materials engineering metallurgy"],
  ["MN", "mining engineering"],
  ["PE", "production engineering industrial"],
  ["FT", "food technology"],
  ["CT", "ceramic technology"],
  ["LT", "leather technology"],
  ["Robotics & Automation", "robotics mechatronics automation"],
  ["Mechatronics", "mechatronics robotics mechanical electronics"],
  ["Marine", "marine engineering"],
  ["Agricultural", "agricultural engineering agri"],
  ["Petroleum", "petroleum engineering"],
  ["Polymer", "polymer science technology"],
];

const MTECH_DEPTS = [
  ["CSE", "computer science and engineering cs comp"],
  ["AI & ML", "artificial intelligence machine learning aiml"],
  ["Data Science", "data science analytics ds"],
  ["Cyber Security", "cyber security information security"],
  ["IT", "information technology comp"],
  ["ECE", "electronics and communication engineering"],
  ["VLSI", "vlsi embedded systems microelectronics electronics"],
  ["EE", "electrical engineering"],
  ["Power Systems", "power systems electrical energy"],
  ["Control & Instrumentation", "control instrumentation systems"],
  ["ME", "mechanical engineering"],
  ["Thermal", "thermal engineering mechanical"],
  ["Manufacturing", "manufacturing production engineering"],
  ["CE", "civil engineering"],
  ["Structural", "structural engineering civil"],
  ["Geotechnical", "geotechnical engineering civil"],
  ["Environmental", "environmental engineering"],
  ["TT", "textile technology"],
  ["ChE", "chemical engineering"],
  ["BT", "biotechnology biotech"],
  ["BME", "biomedical engineering"],
  ["AE", "aerospace engineering"],
  ["Robotics", "robotics automation mechatronics"],
  ["Materials", "materials science metallurgical engineering"],
];

const BSC_MSC_DEPTS = [
  ["CS", "computer science comp programming"],
  ["IT", "information technology comp"],
  ["Data Science", "data science analytics ds"],
  ["AI & ML", "artificial intelligence machine learning aiml"],
  ["Physics", "physics phy"],
  ["Chemistry", "chemistry chem"],
  ["Mathematics", "mathematics maths math"],
  ["Statistics", "statistics stats"],
  ["Electronics", "electronics elec"],
  ["Biotech", "biotechnology bio"],
  ["Microbiology", "microbiology bio"],
  ["Biochemistry", "biochemistry bio chem"],
  ["Zoology", "zoology bio"],
  ["Botany", "botany bio"],
  ["Life Sciences", "life sciences biology bio"],
  ["Environmental Science", "environmental science evs"],
  ["Economics", "economics econ"],
  ["Geography", "geography geo"],
  ["Geology", "geology earth science"],
  ["Agriculture", "agriculture agri"],
  ["Forensic Science", "forensic science"],
  ["Nutrition", "food nutrition dietetics"],
  ["Psychology", "psychology"],
];

const INTEGRATED_COURSES = [
  ["Int. M.Tech CSE", "integrated mtech dual degree computer science engineering cs comp btech mtech"],
  ["Int. M.Tech ECE", "integrated mtech dual degree electronics communication engineering ece btech mtech"],
  ["Int. M.Tech EE", "integrated mtech dual degree electrical engineering ee btech mtech"],
  ["Int. M.Tech ME", "integrated mtech dual degree mechanical engineering me btech mtech"],
  ["Int. M.Tech AI & DS", "integrated mtech dual degree artificial intelligence data science aiml aids"],
  ["Int. M.Tech IT", "integrated mtech dual degree information technology it"],
  ["Int. M.Tech Biotech", "integrated mtech dual degree biotechnology bt bio"],
  ["Int. M.Tech Software Engg", "integrated mtech software engineering comp cs"],
  ["Int. M.Sc CS", "integrated msc computer science cs comp bsc msc"],
  ["Int. M.Sc Data Science", "integrated msc data science ds bsc msc"],
  ["Int. M.Sc Physics", "integrated msc physics phy bsc msc"],
  ["Int. M.Sc Chemistry", "integrated msc chemistry chem bsc msc"],
  ["Int. M.Sc Mathematics", "integrated msc mathematics maths bsc msc"],
  ["Int. M.Sc Statistics", "integrated msc statistics stats bsc msc"],
  ["Int. M.Sc Biotech", "integrated msc biotechnology bio bsc msc"],
  ["Int. M.Sc Economics", "integrated msc economics econ bsc msc"],
  ["BS-MS Physics", "integrated bs ms dual degree physics iiser"],
  ["BS-MS Chemistry", "integrated bs ms dual degree chemistry iiser"],
  ["BS-MS Mathematics", "integrated bs ms dual degree mathematics maths iiser"],
  ["BS-MS Biology", "integrated bs ms dual degree biological sciences bio iiser"],
  ["BS-MS Data Science", "integrated bs ms dual degree data science cs comp"],
  ["B.Tech + M.Tech CSE", "dual degree integrated btech mtech computer science engineering cs comp"],
  ["B.Tech + M.Tech ECE", "dual degree integrated btech mtech electronics communication ece"],
  ["B.Tech + M.Tech EE", "dual degree integrated btech mtech electrical engineering ee"],
  ["B.Tech + M.Tech ME", "dual degree integrated btech mtech mechanical engineering me"],
  ["B.Tech + M.Tech CE", "dual degree integrated btech mtech civil engineering ce"],
];

// Pre-normalize entries once at module load for sub-millisecond search latency
function indexEntries(entries) {
  return entries.map(([label, keywords = ""]) => {
    const labelLower = label.toLowerCase();
    return {
      label,
      labelLower,
      haystack: `${labelLower} ${keywords.toLowerCase()}`,
      isUndergrad: labelLower.startsWith("b.tech ") || labelLower.startsWith("b.sc "),
    };
  });
}

export const INDIAN_COLLEGES = indexEntries(RAW_COLLEGES);

export const DEPARTMENT_SUGGESTIONS = indexEntries([
  ...BTECH_DEPTS.map(([short, kw]) => [
    `B.Tech ${short}`,
    `btech b.tech bachelor of technology engineering ${short} ${kw}`,
  ]),
  ...MTECH_DEPTS.map(([short, kw]) => [
    `M.Tech ${short}`,
    `mtech m.tech master of technology engineering ${short} ${kw}`,
  ]),
  ...BSC_MSC_DEPTS.map(([short, kw]) => [
    `B.Sc ${short}`,
    `bsc b.sc bachelor of science ${short} ${kw}`,
  ]),
  ...BSC_MSC_DEPTS.map(([short, kw]) => [
    `M.Sc ${short}`,
    `msc m.sc master of science ${short} ${kw}`,
  ]),
  ...INTEGRATED_COURSES,
]);

function rankSuggestions(indexedItems, query, limit = 8) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored = [];
  for (let i = 0; i < indexedItems.length; i++) {
    const item = indexedItems[i];
    let allMatch = true;
    for (let j = 0; j < tokens.length; j++) {
      if (!item.haystack.includes(tokens[j])) {
        allMatch = false;
        break;
      }
    }
    if (!allMatch) continue;

    let score = 20;
    if (item.labelLower.startsWith(q)) score = 100;
    else if (item.labelLower.includes(q)) score = 60;
    else if (tokens.every((t) => item.labelLower.includes(t))) score = 45;

    if (item.isUndergrad) score += 5;
    scored.push({ label: item.label, score });
  }

  scored.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
  return scored.slice(0, limit).map((x) => x.label);
}

export function filterCollegeSuggestions(query, limit = 8) {
  return rankSuggestions(INDIAN_COLLEGES, query, limit);
}

export function filterDepartmentSuggestions(query, limit = 8) {
  return rankSuggestions(DEPARTMENT_SUGGESTIONS, query, limit);
}

// In-memory cache so repeated remote lookups are 0ms
const remoteCollegeCache = new Map();

// Free, HTTPS, CORS-enabled OpenAlex Institutions API (no API key required)
export async function fetchRemoteColleges(query, signal) {
  const q = String(query || "").trim().toLowerCase();
  if (q.length < 3) return [];
  if (remoteCollegeCache.has(q)) return remoteCollegeCache.get(q);
  try {
    const url = `https://api.openalex.org/institutions?search=${encodeURIComponent(q)}&filter=country_code:IN&per-page=6&select=display_name`;
    const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
    if (!res.ok) return [];
    const data = await res.json();
    const names = Array.isArray(data?.results)
      ? data.results.map((r) => String(r?.display_name || "").trim()).filter(Boolean)
      : [];
    if (remoteCollegeCache.size > 100) remoteCollegeCache.clear();
    remoteCollegeCache.set(q, names);
    return names;
  } catch {
    return [];
  }
}
