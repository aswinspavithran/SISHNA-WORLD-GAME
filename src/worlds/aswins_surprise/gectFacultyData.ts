/**
 * Authoritative configuration for all 9 Named GEC Thrissur Faculty NPCs.
 *
 * STRICT RULES:
 * - All 9 faculty NPCs remain strictly inside GEC Thrissur.
 * - ZERO companion mechanics: none may ever appear in the Companion Phone,
 *   receive companion invites, or follow Sishna outside GECT.
 * - Sooryan Sir is a completely separate faculty character from student Soorya.
 * - Lalu Sir belongs to Mechanical Engineering Department and visits the ROS Lab in the Main Block.
 */

export type GectFacultyId =
  | 'jayan'
  | 'riyas'
  | 'neethu'
  | 'latha'
  | 'deepak'
  | 'sooryan'
  | 'premanand'
  | 'athira'
  | 'lalu';

export type FacultyActivityKind =
  | 'classroom_teach'
  | 'lab_supervise'
  | 'corridor_walk'
  | 'staff_chat'
  | 'ros_lab_visit'
  | 'mech_dept_work';

export interface FacultyDialogueSet {
  greeting: string;
  generalCollege: string;
  academic: string;
  classes: string;
  department: string;
  guidance: string;
  goodbye: string;
}

export interface GectFacultyProfile {
  id: GectFacultyId;
  name: string;
  department: 'ECE Department' | 'Mechanical Engineering';
  roleTag: string;
  ageLabel: string;
  gender: 'F' | 'M';
  bodyType: 'thin' | 'fit' | 'normal-fit' | 'slightly-heavy';
  modelPath: string;
  portraitPath: string;
  eyeHeight: number;
  legLen: number;
  seatHipOffset: number;
  hasSpectacles: boolean;
  personalityTrait: string;
  academicSpecialty: string;
  schedule: [FacultyActivityKind, FacultyActivityKind, FacultyActivityKind, FacultyActivityKind];
  dialogue: FacultyDialogueSet;
}

export interface GectFacultyDialogueState {
  npcKind: 'faculty' | 'background';
  npcId: string;
  speakerName: string;
  departmentTag: string;
  portraitPath: string;
  activityLabel: string;
  subtitle: string;
  text: string;
  topics: readonly string[];
  activeTopicIndex: number;
}

export const FACULTY_DIALOGUE_TOPIC_LABELS = [
  'Greeting',
  'College Life',
  'Academics',
  'Classes',
  'Department',
  'Guidance',
  'Goodbye',
] as const;

export const GECT_FACULTY_PROFILES: GectFacultyProfile[] = [
  {
    id: 'jayan',
    name: 'Jayan Sir',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '50+',
    gender: 'M',
    bodyType: 'thin',
    modelPath: 'assets/models/faculty_jayan.glb',
    portraitPath: 'assets/textures/portraits/faculty_jayan.png',
    eyeHeight: 1.61,
    legLen: 0.78,
    seatHipOffset: -0.37,
    hasSpectacles: false,
    personalityTrait: 'Experienced, disciplined & calm senior professor',
    academicSpecialty: 'Analog Circuits & Signals',
    schedule: ['classroom_teach', 'corridor_walk', 'lab_supervise', 'staff_chat'],
    dialogue: {
      greeting: 'Good day, Sishna. Good to see you around the ECE block today. Everything going well?',
      generalCollege: 'GEC Thrissur has a wonderful academic tradition. Every batch brings fresh energy to these corridors.',
      academic: 'Strong fundamentals in analog electronics and signal analysis never go out of fashion—build from first principles.',
      classes: 'We have a lecture session scheduled in the ECE classroom shortly. Keep your circuit derivations neat and systematic.',
      department: 'Our ECE department has always balanced rigorous classroom theory with hands-on laboratory discipline.',
      guidance: 'Take your time to understand why a circuit behaves the way it does, not just which formula gives the answer.',
      goodbye: 'Keep up the steady work, Sishna. See you around the department.',
    },
  },
  {
    id: 'riyas',
    name: 'Riyas Sir',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '50+',
    gender: 'M',
    bodyType: 'fit',
    modelPath: 'assets/models/faculty_riyas.glb',
    portraitPath: 'assets/textures/portraits/faculty_riyas.png',
    eyeHeight: 1.62,
    legLen: 0.79,
    seatHipOffset: -0.37,
    hasSpectacles: false,
    personalityTrait: 'Practical, energetic & solution-oriented teacher',
    academicSpecialty: 'Embedded Systems & Practical Engineering',
    schedule: ['lab_supervise', 'staff_chat', 'classroom_teach', 'corridor_walk'],
    dialogue: {
      greeting: 'Hello Sishna! Dropping by the electronics lab? Always good to see students exploring the workspace.',
      generalCollege: 'The best moments at GECT happen when students turn textbook concepts into working prototypes.',
      academic: 'In engineering, practical testing teaches you things simulations alone can never show. Always verify on the bench.',
      classes: 'I am heading to review the lab batch progress and then taking the afternoon session in the lecture hall.',
      department: 'ECE here encourages practical project ideas—from embedded controllers to communication modules.',
      guidance: 'When a prototype fails on the first run, stay patient and isolate one subsystem at a time.',
      goodbye: 'All the best with your work today. Catch you later in the lab!',
    },
  },
  {
    id: 'neethu',
    name: 'Neethu Miss',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '38+',
    gender: 'F',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/faculty_neethu.glb',
    portraitPath: 'assets/textures/portraits/faculty_neethu.png',
    eyeHeight: 1.54,
    legLen: 0.75,
    seatHipOffset: -0.35,
    hasSpectacles: false,
    personalityTrait: 'Warm, approachable & encouraging faculty mentor',
    academicSpecialty: 'Digital Electronics & VLSI Design',
    schedule: ['corridor_walk', 'classroom_teach', 'staff_chat', 'lab_supervise'],
    dialogue: {
      greeting: 'Hi Sishna! How are you doing today? Feel free to ask if you need anything in the department.',
      generalCollege: 'The campus looks so lively today! It is great seeing students discussing projects along the verandah.',
      academic: 'Digital logic and VLSI design are all about clean modular thinking—break big systems into reliable blocks.',
      classes: 'Our next class covers sequential circuit timing. Make sure everyone reviews the state diagrams beforehand.',
      department: 'The ECE faculty team is always happy to help students with seminar topics, mini-projects, and lab doubts.',
      guidance: 'Never hesitate to ask questions in class or in the corridor—clarity early on saves hours before exams.',
      goodbye: 'Take care, Sishna! Have a productive day on campus.',
    },
  },
  {
    id: 'latha',
    name: 'Latha Miss',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '50+',
    gender: 'F',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/faculty_latha.glb',
    portraitPath: 'assets/textures/portraits/faculty_latha.png',
    eyeHeight: 1.53,
    legLen: 0.74,
    seatHipOffset: -0.35,
    hasSpectacles: true,
    personalityTrait: 'Dignified, thorough & deeply respected senior teacher',
    academicSpecialty: 'Communication Systems & Electromagnetics',
    schedule: ['staff_chat', 'lab_supervise', 'classroom_teach', 'corridor_walk'],
    dialogue: {
      greeting: 'Hello Sishna. I hope your studies and visits around the college are going smoothly today.',
      generalCollege: 'This department has shaped generations of engineers. Maintaining a respectful, focused atmosphere helps everyone.',
      academic: 'Communication theory and electromagnetic waves reward careful mathematical intuition—visualize the fields and spectra.',
      classes: 'The lecture hall is set for the communication systems session. Students should keep their lab records updated too.',
      department: 'Our communication and electronics laboratories are equipped for students to observe real waveforms firsthand.',
      guidance: 'Consistent daily revision is far more effective than last-minute preparation. Stay organized and calm.',
      goodbye: 'Wish you all the very best, Sishna. Do well.',
    },
  },
  {
    id: 'deepak',
    name: 'Deepak Sir',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '38+',
    gender: 'M',
    bodyType: 'fit',
    modelPath: 'assets/models/faculty_deepak.glb',
    portraitPath: 'assets/textures/portraits/faculty_deepak.png',
    eyeHeight: 1.63,
    legLen: 0.79,
    seatHipOffset: -0.37,
    hasSpectacles: true,
    personalityTrait: 'Sharp, methodical & approachable modern teacher',
    academicSpecialty: 'Microcontrollers & Signal Processing',
    schedule: ['lab_supervise', 'classroom_teach', 'corridor_walk', 'staff_chat'],
    dialogue: {
      greeting: 'Hey Sishna, good to see you in the ECE wing. Exploring the labs today?',
      generalCollege: 'Between lab evaluations and project demos, there is never a dull moment here at GECT.',
      academic: 'Digital signal processing connects math directly to real hardware—try plotting your filter responses to really see it.',
      classes: 'We will be walking through microcontroller interfacing examples in class right after the lab check.',
      department: 'Students here do some really neat hardware-software co-design projects across our ECE labs.',
      guidance: 'Document your circuit connections and code versions as you go—it makes debugging ten times faster.',
      goodbye: 'See you around, Sishna. Drop by the lab anytime if you have technical questions.',
    },
  },
  {
    id: 'sooryan',
    name: 'Sooryan Sir',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '40+',
    gender: 'M',
    bodyType: 'slightly-heavy',
    modelPath: 'assets/models/faculty_sooryan.glb',
    portraitPath: 'assets/textures/portraits/faculty_sooryan.png',
    eyeHeight: 1.62,
    legLen: 0.78,
    seatHipOffset: -0.37,
    hasSpectacles: true,
    personalityTrait: 'Friendly, modern-minded & enthusiastic hardware mentor',
    academicSpecialty: 'Circuit Design, Robotics & IoT Prototyping',
    schedule: ['lab_supervise', 'corridor_walk', 'ros_lab_visit', 'staff_chat'],
    dialogue: {
      greeting: 'Hey Sishna! Welcome to the ECE block—good circuits make brighter tomorrows, right?',
      generalCollege: 'I love seeing students collaborate across departments—especially when electronics meets robotics and software.',
      academic: 'Good circuit design is equal parts clean schematic layout, smart debugging, and curiosity to test new ideas.',
      classes: 'I am checking in on the electronics bench demos now, and later heading over to catch up on the ROS Lab setups.',
      department: 'Our ECE labs are always buzzing with breadboards, oscilloscopes, and student hardware builds.',
      guidance: 'Build small working modules first and test every power rail before connecting sensitive microcontrollers!',
      goodbye: 'Keep building cool things, Sishna! See you around the labs.',
    },
  },
  {
    id: 'premanand',
    name: 'Premanand Sir',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '50+',
    gender: 'M',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/faculty_premanand.glb',
    portraitPath: 'assets/textures/portraits/faculty_premanand.png',
    eyeHeight: 1.62,
    legLen: 0.78,
    seatHipOffset: -0.37,
    hasSpectacles: true,
    personalityTrait: 'Thoughtful, analytical & inspiring senior faculty',
    academicSpecialty: 'Control Systems & Network Analysis',
    schedule: ['corridor_walk', 'staff_chat', 'lab_supervise', 'classroom_teach'],
    dialogue: {
      greeting: 'Hello Sishna! Nice to see you walking through the ECE corridor. How is the day treating you?',
      generalCollege: 'Engineering college is as much about learning how to think analytically as it is about passing exams.',
      academic: 'Control systems and network analysis teach you stability and feedback—principles that show up everywhere in nature and tech.',
      classes: 'I have a control theory lecture lined up next, followed by discussions with the final-year project groups.',
      department: 'The ECE department takes pride in guiding students to analyse deeply, build carefully, and inspire juniors.',
      guidance: 'Whenever a problem looks complex, sketch the block diagram first. Clarity on paper leads to clarity in design.',
      goodbye: 'Have a great day ahead, Sishna. Keep asking thoughtful questions.',
    },
  },
  {
    id: 'athira',
    name: 'Athira Miss',
    department: 'ECE Department',
    roleTag: 'ECE Faculty',
    ageLabel: '37+',
    gender: 'F',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/faculty_athira.glb',
    portraitPath: 'assets/textures/portraits/faculty_athira.png',
    eyeHeight: 1.54,
    legLen: 0.75,
    seatHipOffset: -0.35,
    hasSpectacles: false,
    personalityTrait: 'Friendly, attentive & supportive faculty teacher',
    academicSpecialty: 'Electronic Devices & Instrumentation',
    schedule: ['lab_supervise', 'corridor_walk', 'classroom_teach', 'staff_chat'],
    dialogue: {
      greeting: 'Hello Sishna! So nice to see you around the ECE department today.',
      generalCollege: 'GECT has such a warm community—between classes, lab sessions, and campus events, there is always something inspiring.',
      academic: 'Semiconductor devices and instrumentation form the foundation of modern electronics. Understanding sensor accuracy is key.',
      classes: 'I just wrapped up checking the lab observation records and will be heading to the classroom shortly.',
      department: 'Our department laboratories give students plenty of hands-on time with scopes, bridges, and measurement setups.',
      guidance: 'Keep your lab observations neat and double-check units and calibration—attention to detail makes great engineers.',
      goodbye: 'Take care, Sishna! Feel free to stop by anytime if you need help.',
    },
  },
  {
    id: 'lalu',
    name: 'Lalu Sir',
    department: 'Mechanical Engineering',
    roleTag: 'Mech · ROS Lab',
    ageLabel: '50+',
    gender: 'M',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/faculty_lalu.glb',
    portraitPath: 'assets/textures/portraits/faculty_lalu.png',
    eyeHeight: 1.62,
    legLen: 0.78,
    seatHipOffset: -0.37,
    hasSpectacles: true,
    personalityTrait: 'Experienced Mechanical professor & robotics collaborator',
    academicSpecialty: 'Mechanical Engineering & ROS Robotics Lab',
    schedule: ['ros_lab_visit', 'mech_dept_work', 'ros_lab_visit', 'mech_dept_work'],
    dialogue: {
      greeting: 'Hello Sishna! Good to see you here. I am from the Mechanical Engineering department—just visiting for the ROS Lab session.',
      generalCollege: 'Machines, people, and interdisciplinary teamwork are what make GEC Thrissur truly special.',
      academic: 'Robotics brings mechanical kinematics and ECE sensors together. The ROS Lab in the Main Block is a great bridge between both.',
      classes: 'My regular classes are in the Mechanical Engineering block, and I come over to the ROS Lab in the Main Block for robotics guidance.',
      department: 'I belong to the Mechanical Engineering Department, and I collaborate with ECE students at the Main Block ROS Lab on robotics projects.',
      guidance: 'When designing any robotic mechanism, think about both mechanical rigidity and sensor placement right from day one.',
      goodbye: 'All the best, Sishna! See you around the Mechanical block or the ROS Lab.',
    },
  },
];
