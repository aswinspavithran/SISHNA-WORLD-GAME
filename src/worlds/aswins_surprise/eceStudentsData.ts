/**
 * Authoritative configuration for the 14 regular GEC Thrissur ECE Student NPCs.
 * STRICT RULE:
 * - Only the 14 regular ECE students are included (no faculty, no Niranjan, no Antony).
 * - GECT-only local NPCs — NEVER registered as companions or in Companion Phone.
 */

export type EceStudentId =
  | 'anusree'
  | 'mubi'
  | 'farah'
  | 'aysel'
  | 'mariya'
  | 'gouri'
  | 'anagha'
  | 'aiswarya'
  | 'aravind'
  | 'amal'
  | 'firoz'
  | 'kiran'
  | 'soorya'
  | 'joe';

export type EceActivityKind =
  | 'classroom_sit'
  | 'lab_work'
  | 'corridor_walk'
  | 'common_sit'
  | 'entrance_chat'
  | 'phone_break';

export interface EceDialogueTopics {
  greeting: string;
  casual: string;
  classes: string;
  eceDept: string;
  otherStudents: string;
  projects: string;
  goodbye: string;
}

export const ECE_DIALOGUE_TOPIC_LABELS = [
  'Greeting',
  'Casual Chat',
  'Classes',
  'ECE Dept',
  'Classmates',
  'Labs & Projects',
  'Goodbye',
] as const;

export interface EceStudentProfile {
  id: EceStudentId;
  name: string;
  gender: 'F' | 'M';
  modelPath: string;
  portraitPath: string;
  heightScale: number;
  legLen: number;
  seatHipOffset: number;
  eyeHeight: number;
  isThattam?: boolean;
  bodyType: 'thin' | 'normal' | 'slightly_heavy';
  personalityTrait: string;
  preferredActivities: EceActivityKind[];
  friends: EceStudentId[];
  /** Staggered 4-slot daily routine across Morning, Midday, Lab Hour, Afternoon */
  schedule: [EceActivityKind, EceActivityKind, EceActivityKind, EceActivityKind];
  dialogue: EceDialogueTopics;
}

export interface EceStudentDialogueState {
  studentId: EceStudentId;
  studentName: string;
  portraitPath: string;
  activityLabel: string;
  personalityTrait: string;
  text: string;
  topics: readonly string[];
  activeTopicIndex: number;
}

export const ECE_STUDENT_PROFILES: EceStudentProfile[] = [
  // ==================== 8 FEMALE STUDENTS ====================
  {
    id: 'anusree',
    name: 'Anusree',
    gender: 'F',
    modelPath: 'assets/models/ece_anusree.glb',
    portraitPath: 'assets/textures/portraits/ece_anusree.png',
    heightScale: 0.98,
    legLen: 0.84,
    seatHipOffset: -0.375,
    eyeHeight: 1.56,
    bodyType: 'normal',
    personalityTrait: 'Confident & Stylish',
    preferredActivities: ['corridor_walk', 'entrance_chat', 'classroom_sit', 'phone_break'],
    friends: ['anagha', 'aysel', 'farah'],
    schedule: ['entrance_chat', 'classroom_sit', 'corridor_walk', 'common_sit'],
    dialogue: {
      greeting: "Hey Sishna! So nice seeing you around the ECE block today.",
      casual: "Between lectures and tech fest planning, this corridor is basically our runway and study hall rolled into one.",
      classes: "Signals and Systems actually went super smoothly today — I even finished my notes before the bell.",
      eceDept: "ECE at GECT has the best energy. Everyone's busy with circuits one minute and cracking jokes outside the next.",
      otherStudents: "Anagha and Aysel were just near the verandah talking about our next seminar presentation.",
      projects: "We're calibrating an antenna prototype in the Communication Lab later — stop by if you want a look!",
      goodbye: "Catch you later, Sishna! Enjoy exploring GECT.",
    },
  },
  {
    id: 'mubi',
    name: 'Mubi',
    gender: 'F',
    modelPath: 'assets/models/ece_mubi.glb',
    portraitPath: 'assets/textures/portraits/ece_mubi.png',
    heightScale: 0.95,
    legLen: 0.82,
    seatHipOffset: -0.365,
    eyeHeight: 1.51,
    isThattam: true,
    bodyType: 'normal',
    personalityTrait: 'Warm & Studious',
    preferredActivities: ['classroom_sit', 'lab_work', 'common_sit', 'corridor_walk'],
    friends: ['farah', 'gouri', 'aiswarya'],
    schedule: ['classroom_sit', 'lab_work', 'common_sit', 'corridor_walk'],
    dialogue: {
      greeting: "Hi Sishna! Welcome to our ECE department.",
      casual: "I like grabbing a quiet bench right after lab hours to review my circuit diagrams before the next class.",
      classes: "Digital Electronics is my favourite paper this semester — logic gates make so much sense once you wire them up.",
      eceDept: "Our ECE block is always lively, especially when two lab batches swap rooms in the corridor.",
      otherStudents: "Farah and I usually walk between the lab and the classroom together. She's super organised with notes.",
      projects: "I'm working on a low-power microcontroller sensor board at the west bench right now.",
      goodbye: "See you around, Sishna! Have a lovely day on campus.",
    },
  },
  {
    id: 'farah',
    name: 'Farah',
    gender: 'F',
    modelPath: 'assets/models/ece_farah.glb',
    portraitPath: 'assets/textures/portraits/ece_farah.png',
    heightScale: 0.96,
    legLen: 0.82,
    seatHipOffset: -0.368,
    eyeHeight: 1.53,
    bodyType: 'normal',
    personalityTrait: 'Friendly & Organised',
    preferredActivities: ['corridor_walk', 'common_sit', 'classroom_sit', 'lab_work'],
    friends: ['mubi', 'aiswarya', 'anusree'],
    schedule: ['corridor_walk', 'classroom_sit', 'lab_work', 'entrance_chat'],
    dialogue: {
      greeting: "Hey Sishna! Good to see you here at ECE.",
      casual: "Nothing beats a short breather on the verandah between back-to-back lectures.",
      classes: "We just wrapped up Analog Circuits — the derivations took up the whole board today!",
      eceDept: "The ECE labs and classrooms are right across the central corridor, so it's easy to bump into everyone.",
      otherStudents: "Mubi's probably checking her lab readings, and Mariya was joking with Gouri in the corridor a minute ago.",
      projects: "We're testing an op-amp filter on the oscilloscope — finally got a clean sine wave!",
      goodbye: "Take care, Sishna! Drop by ECE anytime.",
    },
  },
  {
    id: 'aysel',
    name: 'Aysel',
    gender: 'F',
    modelPath: 'assets/models/ece_aysel.glb',
    portraitPath: 'assets/textures/portraits/ece_aysel.png',
    heightScale: 0.98,
    legLen: 0.84,
    seatHipOffset: -0.375,
    eyeHeight: 1.56,
    bodyType: 'normal',
    personalityTrait: 'Creative & Easygoing',
    preferredActivities: ['phone_break', 'entrance_chat', 'corridor_walk', 'lab_work'],
    friends: ['anagha', 'anusree', 'mariya'],
    schedule: ['phone_break', 'lab_work', 'entrance_chat', 'classroom_sit'],
    dialogue: {
      greeting: "Hey Sishna! Glad you stopped by the ECE block.",
      casual: "Just checking the class WhatsApp group to see if the afternoon lab batch shifted by ten minutes.",
      classes: "Communication Engineering gets really interesting once we get to modulation and spectrum plots.",
      eceDept: "Wait till you see the sunset light hitting the ECE verandah after four — best spot in GECT.",
      otherStudents: "Anagha and I were just comparing notes with Aravind about our mini-project enclosure.",
      projects: "I'm designing the PCB layout for our IoT weather node — trying to keep the traces super clean.",
      goodbye: "See ya, Sishna! Have fun walking around GECT.",
    },
  },
  {
    id: 'mariya',
    name: 'Mariya',
    gender: 'F',
    modelPath: 'assets/models/ece_mariya.glb',
    portraitPath: 'assets/textures/portraits/ece_mariya.png',
    heightScale: 0.96,
    legLen: 0.82,
    seatHipOffset: -0.368,
    eyeHeight: 1.53,
    bodyType: 'slightly_heavy',
    personalityTrait: 'Cheerful & Talkative',
    preferredActivities: ['common_sit', 'corridor_walk', 'classroom_sit', 'entrance_chat'],
    friends: ['gouri', 'aiswarya', 'aysel', 'amal'],
    schedule: ['common_sit', 'corridor_walk', 'classroom_sit', 'lab_work'],
    dialogue: {
      greeting: "Sishna! Hey! Look who's visiting our ECE department!",
      casual: "Half of engineering is debugging circuits, and the other half is laughing with friends in the corridor.",
      classes: "Microprocessors class was actually fun today — nobody fell asleep on the back benches!",
      eceDept: "Once you spend a week in GECT ECE, you know every oscilloscope bench by heart.",
      otherStudents: "Amal and Kiran were cracking jokes near the entrance earlier, and Gouri's keeping us all on schedule.",
      projects: "Our lab team is wiring up an embedded display module — fingers crossed no loose jumper wires!",
      goodbye: "Bye Sishna! Come chat again whenever you pass by!",
    },
  },
  {
    id: 'gouri',
    name: 'Gouri',
    gender: 'F',
    modelPath: 'assets/models/ece_gouri.glb',
    portraitPath: 'assets/textures/portraits/ece_gouri.png',
    heightScale: 0.96,
    legLen: 0.82,
    seatHipOffset: -0.368,
    eyeHeight: 1.53,
    bodyType: 'normal',
    personalityTrait: 'Calm & Helpful',
    preferredActivities: ['classroom_sit', 'common_sit', 'lab_work', 'corridor_walk'],
    friends: ['aiswarya', 'mubi', 'mariya'],
    schedule: ['classroom_sit', 'common_sit', 'lab_work', 'corridor_walk'],
    dialogue: {
      greeting: "Hello Sishna! Nice to meet you in the ECE corridor.",
      casual: "It's peaceful in the classroom right before the next lecture starts — good time to finish lab records.",
      classes: "Electromagnetic Theory takes patience, so a few of us sit together and solve problems step by step.",
      eceDept: "The ECE department has both our electronics lab and lecture room right next to each other, which is super handy.",
      otherStudents: "Aiswarya and Mubi are usually my study partners whenever internal exams are around the corner.",
      projects: "We're checking frequency response curves at the lab bench — the waveform looks textbook today.",
      goodbye: "Goodbye Sishna! Hope you enjoy your time at GECT.",
    },
  },
  {
    id: 'anagha',
    name: 'Anagha',
    gender: 'F',
    modelPath: 'assets/models/ece_anagha.glb',
    portraitPath: 'assets/textures/portraits/ece_anagha.png',
    heightScale: 0.99,
    legLen: 0.85,
    seatHipOffset: -0.378,
    eyeHeight: 1.58,
    bodyType: 'thin',
    personalityTrait: 'Poised & Expressive',
    preferredActivities: ['entrance_chat', 'corridor_walk', 'phone_break', 'classroom_sit'],
    friends: ['anusree', 'aysel', 'farah'],
    schedule: ['entrance_chat', 'corridor_walk', 'phone_break', 'classroom_sit'],
    dialogue: {
      greeting: "Hey Sishna! Welcome to GECT ECE!",
      casual: "I was just taking a quick break after our signal processing tutorial — the campus breeze is so nice today.",
      classes: "VLSI Design is challenging, but seeing how tiny logic blocks scale up is genuinely cool.",
      eceDept: "Everyone in ECE has their own vibe — some are living in the lab, others are always debating ideas in the corridor.",
      otherStudents: "Anusree and Aysel are never far away; we always catch up between lectures.",
      projects: "We're putting together a smart signal-monitoring demo for the department exhibition.",
      goodbye: "See you soon, Sishna! Have a great stroll around campus.",
    },
  },
  {
    id: 'aiswarya',
    name: 'Aiswarya',
    gender: 'F',
    modelPath: 'assets/models/ece_aiswarya.glb',
    portraitPath: 'assets/textures/portraits/ece_aiswarya.png',
    heightScale: 0.96,
    legLen: 0.82,
    seatHipOffset: -0.368,
    eyeHeight: 1.53,
    bodyType: 'normal',
    personalityTrait: 'Kind & Diligent',
    preferredActivities: ['lab_work', 'classroom_sit', 'common_sit', 'corridor_walk'],
    friends: ['gouri', 'mubi', 'farah'],
    schedule: ['lab_work', 'classroom_sit', 'corridor_walk', 'common_sit'],
    dialogue: {
      greeting: "Hi Sishna! So glad to see you at the ECE department.",
      casual: "I always keep my lab observation book with me — you never know when a circuit reading decides to behave!",
      classes: "Control Systems was really clear today; the root-locus plots finally clicked for everyone.",
      eceDept: "GECT's ECE block feels like a second home to us — especially during lab weeks.",
      otherStudents: "Gouri and Farah are super dependable whenever we have group assignments to finish.",
      projects: "We're testing a bridge rectifier and voltage regulator circuit on the west lab bench.",
      goodbye: "Take care, Sishna! See you around the department.",
    },
  },

  // ==================== 6 MALE STUDENTS ====================
  {
    id: 'aravind',
    name: 'Aravind',
    gender: 'M',
    modelPath: 'assets/models/ece_aravind.glb',
    portraitPath: 'assets/textures/portraits/ece_aravind.png',
    heightScale: 1.02,
    legLen: 0.88,
    seatHipOffset: -0.392,
    eyeHeight: 1.63,
    bodyType: 'normal',
    personalityTrait: 'Curious & Builder-Minded',
    preferredActivities: ['lab_work', 'corridor_walk', 'entrance_chat', 'classroom_sit'],
    friends: ['soorya', 'joe', 'firoz', 'amal'],
    schedule: ['lab_work', 'corridor_walk', 'classroom_sit', 'entrance_chat'],
    dialogue: {
      greeting: "Hey Sishna! Welcome to GECT ECE!",
      casual: "My backpack's half textbooks and half jumper wires and microcontrollers at this point.",
      classes: "Embedded Systems is easily my favourite class — love turning theory into real working hardware.",
      eceDept: "If you hear oscilloscopes humming and people debating schematics, you're definitely in the ECE block!",
      otherStudents: "Joe and Soorya are usually my go-to teammates for electronics hackathons and lab builds.",
      projects: "We're prototyping an automated signal-tester on the lab bench — trying to get clean triggering.",
      goodbye: "Catch you later, Sishna! Have fun exploring GECT.",
    },
  },
  {
    id: 'amal',
    name: 'Amal',
    gender: 'M',
    modelPath: 'assets/models/ece_amal.glb',
    portraitPath: 'assets/textures/portraits/ece_amal.png',
    heightScale: 1.01,
    legLen: 0.87,
    seatHipOffset: -0.388,
    eyeHeight: 1.61,
    bodyType: 'slightly_heavy',
    personalityTrait: 'Jolly & Chill',
    preferredActivities: ['entrance_chat', 'common_sit', 'corridor_walk', 'phone_break'],
    friends: ['kiran', 'aravind', 'soorya', 'mariya'],
    schedule: ['entrance_chat', 'common_sit', 'corridor_walk', 'classroom_sit'],
    dialogue: {
      greeting: "Hey Sishna! Good to see you around ECE!",
      casual: "My hoodie says 'Good Things Take Time' — which is also my official excuse when a lab circuit takes three tries.",
      classes: "As long as we get a solid tea break after the morning lecture, I'm ready for any ECE paper!",
      eceDept: "The verandah outside ECE is prime hangout territory between classes.",
      otherStudents: "Kiran and I always compare notes before quizzes, and Firoz keeps us disciplined on deadlines.",
      projects: "Helping out with the power-supply stage for our group's mini-project in the lab.",
      goodbye: "See you later, Sishna! Enjoy the campus vibes.",
    },
  },
  {
    id: 'firoz',
    name: 'Firoz',
    gender: 'M',
    modelPath: 'assets/models/ece_firoz.glb',
    portraitPath: 'assets/textures/portraits/ece_firoz.png',
    heightScale: 1.03,
    legLen: 0.89,
    seatHipOffset: -0.396,
    eyeHeight: 1.65,
    bodyType: 'normal',
    personalityTrait: 'Focused & Dependable',
    preferredActivities: ['corridor_walk', 'lab_work', 'classroom_sit', 'common_sit'],
    friends: ['aravind', 'soorya', 'joe'],
    schedule: ['corridor_walk', 'lab_work', 'classroom_sit', 'common_sit'],
    dialogue: {
      greeting: "Hello Sishna! Welcome to the ECE department.",
      casual: "Keeping a steady routine makes GECT life so much smoother — lectures in the morning, lab debugging in the afternoon.",
      classes: "Digital Signal Processing is tough, but once you practice the transforms it's super rewarding.",
      eceDept: "GECT ECE has a great legacy — the seniors always leave behind helpful project tips for us.",
      otherStudents: "Aravind and Joe are sharp with hardware, and Amal always keeps the group's mood light.",
      projects: "We're checking noise margins on our communication receiver circuit at the west lab bench.",
      goodbye: "Have a great time exploring GECT, Sishna. See you around!",
    },
  },
  {
    id: 'kiran',
    name: 'Kiran',
    gender: 'M',
    modelPath: 'assets/models/ece_kiran.glb',
    portraitPath: 'assets/textures/portraits/ece_kiran.png',
    heightScale: 1.00,
    legLen: 0.86,
    seatHipOffset: -0.385,
    eyeHeight: 1.60,
    bodyType: 'slightly_heavy',
    personalityTrait: 'Thoughtful & Friendly',
    preferredActivities: ['common_sit', 'classroom_sit', 'phone_break', 'lab_work'],
    friends: ['amal', 'joe', 'aravind'],
    schedule: ['common_sit', 'classroom_sit', 'phone_break', 'lab_work'],
    dialogue: {
      greeting: "Hey Sishna! Nice seeing you at the ECE block.",
      casual: "Small steps, big changes — that's pretty much how we survive every semester's syllabus!",
      classes: "Network Theory makes way more sense when you sketch the circuit cleanly on paper first.",
      eceDept: "I love sitting by the common study table here — you get a breeze and can still hear when class starts.",
      otherStudents: "Amal's always good for a laugh, and Joe's the person to ask if a breadboard refuses to cooperate.",
      projects: "I'm reading up on ADC sampling rates for our lab experiment this afternoon.",
      goodbye: "Bye Sishna! Hope you have a great walk around GECT.",
    },
  },
  {
    id: 'soorya',
    name: 'Soorya',
    gender: 'M',
    modelPath: 'assets/models/ece_soorya.glb',
    portraitPath: 'assets/textures/portraits/ece_soorya.png',
    heightScale: 1.02,
    legLen: 0.88,
    seatHipOffset: -0.392,
    eyeHeight: 1.63,
    bodyType: 'normal',
    personalityTrait: 'Upbeat & Energetic',
    preferredActivities: ['corridor_walk', 'entrance_chat', 'lab_work', 'classroom_sit'],
    friends: ['aravind', 'joe', 'firoz', 'amal'],
    schedule: ['corridor_walk', 'entrance_chat', 'lab_work', 'classroom_sit'],
    dialogue: {
      greeting: "Hey Sishna! Awesome to see you here at ECE!",
      casual: "Always moving between the lab, classroom, and the canteen — never a dull day at GECT!",
      classes: "Electronic Circuits had a pop quiz today, and somehow our whole row survived it.",
      eceDept: "Our ECE department is buzzing today — everyone's prepping for lab evaluations.",
      otherStudents: "Aravind, Joe, and I were just talking about building a wireless audio link for our project.",
      projects: "Testing an FM transmitter stage in the lab — almost got the tuning coil locked in!",
      goodbye: "See you around, Sishna! Enjoy GECT!",
    },
  },
  {
    id: 'joe',
    name: 'Joe',
    gender: 'M',
    modelPath: 'assets/models/ece_joe.glb',
    portraitPath: 'assets/textures/portraits/ece_joe.png',
    heightScale: 1.01,
    legLen: 0.87,
    seatHipOffset: -0.388,
    eyeHeight: 1.61,
    bodyType: 'thin',
    personalityTrait: 'Analytical & Sharp',
    preferredActivities: ['lab_work', 'classroom_sit', 'phone_break', 'corridor_walk'],
    friends: ['aravind', 'soorya', 'kiran', 'firoz'],
    schedule: ['lab_work', 'classroom_sit', 'corridor_walk', 'phone_break'],
    dialogue: {
      greeting: "Hi Sishna! Welcome to the ECE department.",
      casual: "Good ideas make better engineers — I'm usually sketching block diagrams or checking datasheets on my phone.",
      classes: "Computer Architecture and Embedded C are the two classes I look forward to most every week.",
      eceDept: "The oscilloscopes in our west lab wing get a serious workout right before project demos.",
      otherStudents: "Kiran and Aravind are great to brainstorm with whenever we hit a tricky hardware bug.",
      projects: "Debugging an SPI interface on the lab bench — one timing tweak away from clean data.",
      goodbye: "Catch you later, Sishna! Have a good one.",
    },
  },
];

export const ECE_STUDENT_BY_ID = new Map<EceStudentId, EceStudentProfile>(
  ECE_STUDENT_PROFILES.map((s) => [s.id, s])
);
