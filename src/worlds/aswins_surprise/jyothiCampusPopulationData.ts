/**
 * Campus-Wide Jyothi Engineering College NPC Population Pool.
 *
 * Populates:
 * - All 6 Engineering Departments INSIDE the unified Main Academic Block:
 *     1. Mechanical Engineering (West Wing Mid-South)
 *     2. Civil Engineering (East Wing North)
 *     3. Electrical & Electronics Engineering — EEE (West Wing South)
 *     4. Mechatronics Engineering (West Wing Mid-North)
 *     5. Computer Science & Engineering — CSE (East Wing South)
 *     6. Artificial Intelligence — AI (West Wing North)
 * - Main Academic Block Atrium, Forecourt & Central Sky-Bridge
 * - Central Library, Data Centre, Boys Hostel, Amphitheatre, College Canteen
 * - Gardens 1 & 2, Entrance Roundabout, Parking/Bus Bay & Outdoor Pathways
 * - Original Teaching Faculty (Professors & Assistant Professors) + Non-Teaching Staff
 *   (Lab Assistants, Workshop Technicians, Library Staff, Admin Office Staff,
 *    Data Centre Techs, Security Guards, Canteen Workers, Maintenance Staff)
 *
 * STRICT RULES:
 * - 100% unique fictional Indian names (zero duplicates with Sishna, Aswin, Sneha, Indrajith, or Anusree).
 * - Zero reuse of GECT faculty or GECT crowd models — uses 8 original Jyothi-only archetypes.
 * - Strictly Jyothi-only: never appears in Companion Phone or follows Sishna outside Jyothi.
 */

export type JyothiArchetypeId =
  | 'jec_bg_f_churidar'
  | 'jec_bg_f_modern'
  | 'jec_bg_f_specs'
  | 'jec_bg_m_casual'
  | 'jec_bg_m_shirt_specs'
  | 'jec_bg_f_faculty'
  | 'jec_bg_m_faculty'
  | 'jec_bg_staff';

export type JyothiZoneTag =
  | 'Mechanical Engg'
  | 'Civil Engg'
  | 'EEE Dept'
  | 'Mechatronics'
  | 'CSE Dept'
  | 'AI Dept'
  | 'Main Block'
  | 'Central Library'
  | 'Data Centre'
  | 'Boys Hostel'
  | 'Amphitheatre'
  | 'College Canteen'
  | 'Campus Grounds';

export type JyothiRoleKind =
  | 'student'
  | 'faculty'
  | 'lab_assistant'
  | 'workshop_tech'
  | 'library_staff'
  | 'admin_staff'
  | 'datacentre_staff'
  | 'canteen_staff'
  | 'security'
  | 'maintenance';

export type JyothiBehaviorMode =
  | 'idle'
  | 'talk'
  | 'walk_patrol'
  | 'check_phone'
  | 'work_lab'
  | 'read_study'
  | 'eat_tea';

export interface JyothiPopulationNpcSpec {
  id: string;
  name: string;
  gender: 'F' | 'M';
  role: JyothiRoleKind;
  roleTag: string;
  zone: JyothiZoneTag;
  archetype: JyothiArchetypeId;
  x: number;
  z: number;
  rotY: number;
  patrolX?: number;
  patrolZ?: number;
  behavior: JyothiBehaviorMode;
  scaleY: number;
  scaleXZ: number;
  skinTint: number;
  topTint: number;
  botTint: number;
  shawlTint: number;
  greetingLine: string;
  campusTipLine: string;
}

export const JEC_POP_DIALOGUE_TOPICS = ['Greeting', 'About This Area', 'Goodbye'] as const;

// 70 unique female Indian names (excluding Sishna, Sneha, Anusree)
const JEC_FEMALE_NAMES = [
  'Aarathi', 'Abhaya', 'Adithya', 'Aishwarya', 'Akhila', 'Alina', 'Amala', 'Amitha', 'Ananya', 'Anila',
  'Anitta', 'Anjana', 'Anju', 'Ankita', 'Annamma', 'Archana', 'Arya', 'Aswathy', 'Athira', 'Betsy',
  'Chithra', 'Deepthi', 'Delna', 'Devu', 'Dhanya', 'Divya', 'Elsa', 'Fathima', 'Femi', 'Gopika',
  'Greeshma', 'Hana', 'Harsha', 'Indu', 'Irene', 'Jaseela', 'Jeena', 'Jesna', 'Jincy', 'Jisha',
  'Jyothika', 'Kalyani', 'Kavitha', 'Keerthi', 'Kripa', 'Laya', 'Lekshmi', 'Lincy', 'Liyana', 'Malini',
  'Manju', 'Maya', 'Merin', 'Midhuna', 'Mithra', 'Nadia', 'Nayana', 'Neeraja', 'Nimisha', 'Nithya',
  'Parvathi', 'Priyanka', 'Rakshitha', 'Ramya', 'Ranjini', 'Reenu', 'Reshmi', 'Rosemary', 'Sajana', 'Sandhya',
];

// 76 unique male Indian names (excluding Aswin, Indrajith)
const JEC_MALE_NAMES = [
  'Aadhil', 'Aakash', 'Abhijith', 'Abhishek', 'Adarsh', 'Afsal', 'Ajas', 'Akhil', 'Alan', 'Anees',
  'Anirudh', 'Anoop', 'Antony', 'Arun', 'Ashik', 'Aswanth', 'Athul', 'Bharath', 'Bibin', 'Binoy',
  'Christo', 'Deepu', 'Delwin', 'Dhanush', 'Ebin', 'Eldho', 'Febin', 'Gautham', 'George', 'Gireesh',
  'Gokul', 'Govind', 'Haneef', 'Hariprasad', 'Hemanth', 'Irfan', 'Jaison', 'Jithin', 'Jobin', 'Joel',
  'Jose', 'Kailash', 'Kiran', 'Krishnadas', 'Lijo', 'Mahesh', 'Manikandan', 'Mathew', 'Midhun', 'Murali',
  'Nabeel', 'Nandakumar', 'Naveen', 'Nihal', 'Nikhil', 'Nirmal', 'Pavan', 'Pranav', 'Praveen', 'Rahul',
  'Rajeev', 'Rakesh', 'Ranjith', 'Reji', 'Rishabh', 'Rohan', 'Sabari', 'Sachin', 'Sajeev', 'Salman',
  'Sandeep', 'Sarath', 'Shameer', 'Shibin', 'Sooraj', 'Sreejith', 'Subin', 'Sujith', 'Tijo', 'Vignesh',
];

// Distinct faculty surnames/titles (original Jyothi faculty, zero GECT reuse!)
const JEC_FEMALE_FACULTY_NAMES = [
  'Dr. Meera Nair', 'Prof. Suma Varghese', 'Prof. Lekha Menon', 'Prof. Remya Krishnan',
  'Prof. Bindu Joseph', 'Prof. Deepa Mathew', 'Prof. Shilpa Panicker',
];
const JEC_MALE_FACULTY_NAMES = [
  'Dr. Rajeshwar Pillai', 'Prof. Santhosh Kurian', 'Prof. Vinod Kumar', 'Prof. Harishankar V.',
  'Prof. Biju Thomas', 'Prof. Manoj Nambiar', 'Prof. Sreekumar P.',
];

const SKIN_TINTS = [0xffffff, 0xf5eae0, 0xe8d7ca, 0xdcc4b4, 0xcfb29c, 0xf0e1d4, 0xd6baa6];

const TOP_COLORS = [
  0x3a6c98, 0x8e3e4e, 0x3b7a5a, 0x6a508c, 0xb8743c, 0x2c4b6e, 0x985a72, 0x467e82,
  0x786842, 0x364a5e, 0xa84a48, 0x527a48, 0x5e6b9c, 0xc28a5c, 0x48627a, 0x8a4e68,
  0x2f6b66, 0x7c5848, 0x6e4e7c, 0xb4644e, 0x3e5c4a, 0x4c7498,
];

const BOT_COLORS = [
  0x30445c, 0x2c323a, 0x4c688c, 0x786a56, 0x3a444e, 0x564a40, 0x2a3648, 0x686258,
];

const SHAWL_COLORS = [
  0x9a2c44, 0x2e6468, 0x8a6428, 0x583c72, 0x3a6b48, 0x9e5234, 0x2c4870,
];

const FACULTY_SAREE_COLORS = [0x2a5e64, 0x7e384e, 0x486442, 0x8c6230, 0x524070, 0x784438, 0x345276];
const FACULTY_SHIRT_COLORS = [0xa4b8cc, 0xc8c2b4, 0xa8b8a4, 0x92a8be, 0xd2c4aa, 0x869cb0, 0xb8b2c4];

interface SeedPlacement {
  zone: JyothiZoneTag;
  role: JyothiRoleKind;
  gender: 'F' | 'M';
  x: number;
  z: number;
  rotY: number;
  patrolX?: number;
  patrolZ?: number;
  behavior: JyothiBehaviorMode;
  greeting: string;
  tip: string;
}

const RAW_PLACEMENTS: SeedPlacement[] = [
  // ==================== 1. MECHANICAL ENGINEERING (West Wing Mid-South: x=-25..-17, z=-1.5..8.5) ====================
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -24.4, z: 1.8, rotY: -1.5, behavior: 'work_lab', greeting: 'Hey! Inspecting the lathe chuck alignment for our Mechanical machining practical.', tip: 'Indrajith from our batch is usually around this wing or the forecourt!' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -24.2, z: 6.4, rotY: -1.4, behavior: 'work_lab', greeting: 'Hi! Taking measurements on the engine project display for our CAD sheet.', tip: 'Mechanical Engineering sits right in the West Wing of the Main Academic Block.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'F', x: -21.2, z: 2.6, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Comparing our machine drawing tolerances before submitting the record.', tip: 'EEE is right south of us and Mechatronics is just north along this corridor.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -20.0, z: 2.8, rotY: -2.4, behavior: 'talk', greeting: 'Hey! Working out the gear-ratio calculations for our mini-project.', tip: 'You can cross the central sky-bridge behind the atrium to reach CSE and Civil.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -18.4, z: 0.4, rotY: 0.1, patrolX: -18.4, patrolZ: 7.8, behavior: 'walk_patrol', greeting: 'Hi! Carrying our Mechanical engineering drawing rolls to the drafting bench.', tip: 'All six departments connect directly inside this unified Main Academic Block.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'F', x: -22.8, z: -0.6, rotY: 0.3, behavior: 'read_study', greeting: 'Hi! Going through thermodynamics numericals before the afternoon class.', tip: 'The lathe and engine models are right along the west bay.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -19.5, z: 7.6, rotY: -0.5, behavior: 'check_phone', greeting: 'Hey! Waiting for our workshop batch partners to arrive.', tip: 'Grab a snack at the green-roofed canteen on the southwest side during break.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -23.6, z: 8.0, rotY: 0.8, behavior: 'talk', greeting: 'Hello! Discussing our thermal lab viva questions.', tip: 'Mechanical and Mechatronics teams collaborate on fabrication projects often.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'F', x: -22.2, z: 7.8, rotY: -2.1, behavior: 'talk', greeting: 'Hi! Reviewing CNC milling steps for our assignment.', tip: 'Our faculty cabin is right along the West Wing corridor.' },
  { zone: 'Mechanical Engg', role: 'faculty', gender: 'M', x: -22.6, z: 4.8, rotY: 1.4, behavior: 'idle', greeting: 'Good day! Welcome to the Mechanical Engineering wing at Jyothi.', tip: 'Strong fundamentals in thermodynamics and machine design serve every engineer well.' },
  { zone: 'Mechanical Engg', role: 'faculty', gender: 'M', x: -17.8, z: 4.0, rotY: -0.2, patrolX: -17.8, patrolZ: -1.0, behavior: 'walk_patrol', greeting: 'Hello! Checking in on the afternoon Mechanical CAD lab batch.', tip: 'Feel free to inspect the machine tools and engine display.' },
  { zone: 'Mechanical Engg', role: 'workshop_tech', gender: 'M', x: -25.2, z: 0.2, rotY: -1.2, behavior: 'work_lab', greeting: 'Good day! Keeping the lathe tools and workshop gauges calibrated for practicals.', tip: 'Safety first whenever rotating machinery is powered on.' },

  // ==================== 2. CIVIL ENGINEERING (East Wing North: x=17..25.5, z=-21.5..-3.5) ====================
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: 24.4, z: -9.2, rotY: 1.4, behavior: 'work_lab', greeting: 'Hi! Checking the load distribution on our timber truss bridge model!', tip: 'Anusree from our Civil batch is usually around the structural lab or library.' },
  { zone: 'Civil Engg', role: 'student', gender: 'M', x: 24.6, z: -16.4, rotY: 1.5, behavior: 'work_lab', greeting: 'Hello! Aligning the yellow total-station tripod for our campus surveying practical.', tip: 'Civil Engineering occupies the northern half of the East Wing.' },
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: 21.4, z: -7.6, rotY: 0.7, behavior: 'talk', greeting: 'Hey! Comparing our reinforced-concrete beam drawings before submission.', tip: 'CSE is right south of us along this same East Wing corridor.' },
  { zone: 'Civil Engg', role: 'student', gender: 'M', x: 20.2, z: -7.8, rotY: -2.3, behavior: 'talk', greeting: 'Hi! Discussing geotechnical soil-test results for our lab report.', tip: 'The central sky-bridge connects us directly to Mechatronics and AI.' },
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: 18.4, z: -18.5, rotY: 0, patrolX: 18.4, patrolZ: -5.5, behavior: 'walk_patrol', greeting: 'Hello! Carrying structural drawing sheets back from the drafting hall.', tip: 'Walk out toward the middle to look over the Open-Air Amphitheatre!' },
  { zone: 'Civil Engg', role: 'student', gender: 'M', x: 22.8, z: -19.8, rotY: -0.4, behavior: 'read_study', greeting: 'Hi! Reviewing surveying contour calculations before practical viva.', tip: 'The concrete compression rig is right beside the north wall.' },
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: 21.0, z: -14.8, rotY: 0.5, behavior: 'talk', greeting: 'Hey! Planning our structural model presentation for tomorrow.', tip: 'Civil Engineering labs stay active all afternoon.' },
  { zone: 'Civil Engg', role: 'student', gender: 'M', x: 22.2, z: -14.6, rotY: -2.5, behavior: 'talk', greeting: 'Hi! Double-checking the truss joint angles with my lab partner.', tip: 'You can reach the Boys Hostel from the east road outside this wing.' },
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: 19.4, z: -4.6, rotY: -0.3, behavior: 'check_phone', greeting: 'Hello! Checking our Civil batch timetable for the afternoon.', tip: 'Central Library is a quick walk across the forecourt to the west.' },
  { zone: 'Civil Engg', role: 'faculty', gender: 'F', x: 22.8, z: -12.0, rotY: -1.4, behavior: 'idle', greeting: 'Good day! Welcome to the Civil Engineering Department at Jyothi.', tip: 'Our students love hands-on structural modelling and field surveying.' },
  { zone: 'Civil Engg', role: 'faculty', gender: 'M', x: 17.8, z: -10.0, rotY: 0.2, patrolX: 17.8, patrolZ: -17.5, behavior: 'walk_patrol', greeting: 'Hello! Reviewing the concrete cube compression readings with the batch.', tip: 'Every structure starts with careful site survey and material testing.' },
  { zone: 'Civil Engg', role: 'lab_assistant', gender: 'M', x: 25.2, z: -18.8, rotY: 1.5, behavior: 'work_lab', greeting: 'Good day! Preparing the compression testing rig and surveying kits for the next batch.', tip: 'Always level the total station tripod carefully before taking readings.' },

  // ==================== 3. EEE DEPARTMENT (West Wing South: x=-25..-17, z=10..18) ====================
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: -24.8, z: 12.6, rotY: -1.5, behavior: 'work_lab', greeting: 'Hey! Running a load test on the induction motor in the EEE Machines Lab.', tip: 'EEE is the first department on the south side of the West Wing.' },
  { zone: 'EEE Dept', role: 'student', gender: 'F', x: -24.6, z: 15.6, rotY: -1.4, behavior: 'work_lab', greeting: 'Hi! Recording transformer voltage regulation readings for our lab record.', tip: 'Mechanical Engineering is right next door to the north.' },
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: -21.2, z: 13.0, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Discussing three-phase switchgear protection diagrams.', tip: 'Always double-check breaker isolation in the machines lab!' },
  { zone: 'EEE Dept', role: 'student', gender: 'F', x: -20.0, z: 13.2, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Reviewing power electronics inverter waveforms before class.', tip: 'The Main Atrium is just east of here.' },
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: -18.2, z: 11.2, rotY: 0, patrolX: -18.2, patrolZ: 17.0, behavior: 'walk_patrol', greeting: 'Hey! Carrying our EEE laboratory records to the staff room.', tip: 'Central Library is right outside the west corridor exit.' },
  { zone: 'EEE Dept', role: 'student', gender: 'F', x: -22.6, z: 17.0, rotY: -0.4, behavior: 'read_study', greeting: 'Hi! Going over control-systems Bode plots before the quiz.', tip: 'Our switchgear control panels line the west wall.' },
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: -19.8, z: 16.8, rotY: 0.3, behavior: 'check_phone', greeting: 'Hey! Waiting for our EEE lab batch to start.', tip: 'You can inspect the electrical machines bench right here.' },
  { zone: 'EEE Dept', role: 'student', gender: 'F', x: -23.0, z: 10.6, rotY: 0.8, behavior: 'talk', greeting: 'Hello! Comparing circuit simulation plots with my friend.', tip: 'Walk north along this wing to visit Mechanical, Mechatronics, and AI.' },
  { zone: 'EEE Dept', role: 'faculty', gender: 'F', x: -21.8, z: 14.8, rotY: 1.2, behavior: 'idle', greeting: 'Good day! Welcome to the Electrical & Electronics Engineering wing.', tip: 'Hands-on testing with real motors and panels builds true confidence.' },
  { zone: 'EEE Dept', role: 'faculty', gender: 'M', x: -17.6, z: 14.2, rotY: 0.1, behavior: 'idle', greeting: 'Hello! Supervising the EEE Machines Lab practicals this afternoon.', tip: 'Our students also build smart-grid and solar inverter prototypes here.' },
  { zone: 'EEE Dept', role: 'lab_assistant', gender: 'M', x: -25.4, z: 14.0, rotY: -1.5, behavior: 'work_lab', greeting: 'Good day! Checking the multimeters and control panel meters before lab.', tip: 'Keep insulated leads tidy on the EEE workbench.' },

  // ==================== 4. MECHATRONICS ENGINEERING (West Wing Mid-North: x=-25..-17, z=-13.5..-3) ====================
  { zone: 'Mechatronics', role: 'student', gender: 'M', x: -24.6, z: -8.2, rotY: -1.5, behavior: 'work_lab', greeting: 'Hey! Calibrating the 6-axis robotic arm trajectory in the Mechatronics Lab!', tip: 'Watch the orange robotic arm—it runs live kinematics demos all day.' },
  { zone: 'Mechatronics', role: 'student', gender: 'F', x: -24.2, z: -5.4, rotY: -1.3, behavior: 'work_lab', greeting: 'Hi! Wiring up ultrasonic sensors and servo controllers for our rover.', tip: 'Mechatronics blends mechanical systems, electronics, and embedded control.' },
  { zone: 'Mechatronics', role: 'student', gender: 'M', x: -21.0, z: -9.8, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Debugging PID motor tuning for our line-follower bot.', tip: 'The central sky-bridge starts right outside our corridor!' },
  { zone: 'Mechatronics', role: 'student', gender: 'F', x: -19.8, z: -10.0, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Discussing PLC automation logic with my project partner.', tip: 'AI Department is right north of Mechatronics in the same wing.' },
  { zone: 'Mechatronics', role: 'student', gender: 'M', x: -18.2, z: -12.6, rotY: 0, patrolX: -18.2, patrolZ: -4.0, behavior: 'walk_patrol', greeting: 'Hey! Carrying servo motors and controller boards to the robotics bay.', tip: 'Cross the sky-bridge east to reach Civil and CSE quickly.' },
  { zone: 'Mechatronics', role: 'student', gender: 'F', x: -22.6, z: -12.4, rotY: 0.4, behavior: 'read_study', greeting: 'Hi! Reviewing microcontroller pinouts before flashing our firmware.', tip: 'Mechatronics students often team up with AI and Mechanical for competitions.' },
  { zone: 'Mechatronics', role: 'student', gender: 'M', x: -20.2, z: -4.2, rotY: -0.5, behavior: 'check_phone', greeting: 'Hey! Checking our robotics club schedule for this evening.', tip: 'The Open-Air Amphitheatre is right behind the sky-bridge.' },
  { zone: 'Mechatronics', role: 'student', gender: 'F', x: -23.4, z: -10.8, rotY: 0.9, behavior: 'talk', greeting: 'Hello! Testing actuator torque curves for our automation demo.', tip: 'Feel free to inspect the 6-axis robotic arm station.' },
  { zone: 'Mechatronics', role: 'faculty', gender: 'M', x: -22.0, z: -7.4, rotY: 1.3, behavior: 'idle', greeting: 'Good day! Welcome to Jyothi’s Mechatronics & Robotics Lab.', tip: 'Integrating sensors, actuators, and embedded code is what makes automation come alive.' },
  { zone: 'Mechatronics', role: 'faculty', gender: 'F', x: -17.6, z: -7.8, rotY: -0.2, behavior: 'idle', greeting: 'Hello! Guiding our robotics teams through their sensor-fusion projects.', tip: 'Drop by anytime to see the robotic arm in action.' },
  { zone: 'Mechatronics', role: 'lab_assistant', gender: 'M', x: -25.4, z: -6.8, rotY: -1.5, behavior: 'work_lab', greeting: 'Good day! Managing the robotics kits, oscilloscopes, and power supplies here.', tip: 'Always verify polarity before powering microcontroller boards.' },

  // ==================== 5. CSE DEPARTMENT (East Wing South: x=17..25.5, z=-1.5..16) ====================
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 24.6, z: 5.2, rotY: 1.5, behavior: 'work_lab', greeting: 'Hi! Working on our full-stack web app in the CSE Programming Lab.', tip: 'Sneha is in our CSE batch—she’s probably at the lab or out by the forecourt!' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 24.8, z: 10.2, rotY: 1.4, behavior: 'work_lab', greeting: 'Hey! Debugging a networking socket server on the CSE workstations.', tip: 'CSE sits in the southern half of the East Wing of the Main Block.' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 21.4, z: 4.0, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Brainstorming UI ideas for our hackathon project.', tip: 'Civil Engineering is just north of CSE along this corridor.' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 20.2, z: 4.2, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Comparing algorithm complexities before our lab test.', tip: 'The campus Data Centre is right outside the East Wing!' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 18.2, z: 0.6, rotY: 0, patrolX: 18.2, patrolZ: 14.0, behavior: 'walk_patrol', greeting: 'Hey! Walking back from the CSE seminar room with my laptop.', tip: 'The Main Block Atrium is just west of this entrance.' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 22.8, z: 13.8, rotY: -0.3, behavior: 'read_study', greeting: 'Hi! Reading up on database indexing before our viva.', tip: 'Our CSE lab has dual workstation rows and a dedicated server rack.' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 20.6, z: 12.2, rotY: 0.7, behavior: 'talk', greeting: 'Hello! Planning our coding club meetup for Friday afternoon.', tip: 'Sneha helped organize our last CSE coding workshop!' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 19.4, z: 12.4, rotY: -2.2, behavior: 'talk', greeting: 'Hey! Reviewing pull requests for our group project.', tip: 'Check out the AI Department over in the West Wing too.' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 23.4, z: 0.4, rotY: -0.5, behavior: 'check_phone', greeting: 'Hi! Checking our lab batch assignment on the student portal.', tip: 'The sky-bridge right behind here is the fastest shortcut to West Wing.' },
  { zone: 'CSE Dept', role: 'faculty', gender: 'F', x: 22.6, z: 8.6, rotY: -1.4, behavior: 'idle', greeting: 'Good day! Welcome to Computer Science & Engineering at Jyothi.', tip: 'Clean architecture and teamwork matter just as much as fast code.' },
  { zone: 'CSE Dept', role: 'faculty', gender: 'M', x: 17.6, z: 7.2, rotY: 0.2, patrolX: 17.6, patrolZ: 13.5, behavior: 'walk_patrol', greeting: 'Hello! Wrapping up a Data Structures lecture in the CSE wing.', tip: 'Our labs stay open through the afternoon for student projects.' },
  { zone: 'CSE Dept', role: 'lab_assistant', gender: 'F', x: 25.0, z: 13.2, rotY: 1.5, behavior: 'work_lab', greeting: 'Good day! Keeping the CSE lab workstations and networking rack running smoothly.', tip: 'Remember to save your code to Git before logging out.' },

  // ==================== 6. AI DEPARTMENT (West Wing North: x=-25..-17, z=-25.5..-15) ====================
  { zone: 'AI Dept', role: 'student', gender: 'F', x: -24.4, z: -18.2, rotY: -1.5, behavior: 'work_lab', greeting: 'Hi! Training a vision classifier on our AI Research Lab workstations!', tip: 'Look at the "IDEAS · INTELLIGENCE · IMPACT" board along the west wall.' },
  { zone: 'AI Dept', role: 'student', gender: 'M', x: -24.6, z: -22.2, rotY: -1.4, behavior: 'work_lab', greeting: 'Hey! Tuning hyperparameters for our natural-language project.', tip: 'The Artificial Intelligence department occupies the north end of the West Wing.' },
  { zone: 'AI Dept', role: 'student', gender: 'F', x: -21.0, z: -18.6, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Discussing dataset cleaning and evaluation metrics with my team.', tip: 'Mechatronics is right next door—we collaborate on smart robotics demos!' },
  { zone: 'AI Dept', role: 'student', gender: 'M', x: -19.8, z: -18.8, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Comparing transformer architectures for our final-year paper.', tip: 'You can interact with the AI research terminals right inside this bay.' },
  { zone: 'AI Dept', role: 'student', gender: 'F', x: -18.2, z: -24.2, rotY: 0, patrolX: -18.2, patrolZ: -16.0, behavior: 'walk_patrol', greeting: 'Hey! Carrying my laptop over to the AI seminar discussion.', tip: 'All six departments live under one connected roof here at Jyothi.' },
  { zone: 'AI Dept', role: 'student', gender: 'M', x: -22.4, z: -24.4, rotY: 0.4, behavior: 'read_study', greeting: 'Hi! Reading an ML research paper before our afternoon lab.', tip: 'The Central Library also stocks great AI & Data Science references.' },
  { zone: 'AI Dept', role: 'student', gender: 'F', x: -20.4, z: -23.0, rotY: -0.5, behavior: 'check_phone', greeting: 'Hello! Checking our model training progress notification.', tip: 'Walk south to reach Mechatronics, Mechanical, and EEE.' },
  { zone: 'AI Dept', role: 'student', gender: 'M', x: -22.8, z: -16.2, rotY: 0.8, behavior: 'talk', greeting: 'Hey! Reviewing Python notebook plots for our data visualization lab.', tip: 'Data Centre on the east side powers our campus network.' },
  { zone: 'AI Dept', role: 'faculty', gender: 'F', x: -22.2, z: -20.6, rotY: 1.4, behavior: 'idle', greeting: 'Good day! Welcome to Jyothi’s Artificial Intelligence Department.', tip: 'Ideas, Intelligence, and Impact guide every student research project here.' },
  { zone: 'AI Dept', role: 'faculty', gender: 'M', x: -17.6, z: -20.0, rotY: -0.2, behavior: 'idle', greeting: 'Hello! Mentoring our AI student teams on applied machine learning.', tip: 'Feel free to explore the research workstations.' },
  { zone: 'AI Dept', role: 'lab_assistant', gender: 'F', x: -25.2, z: -20.2, rotY: -1.5, behavior: 'work_lab', greeting: 'Good day! Maintaining the GPU workstations and ML environments in the AI lab.', tip: 'Always monitor batch sizes so shared workstations stay responsive.' },

  // ==================== 7. MAIN ACADEMIC BLOCK ATRIUM, FORECOURT & SKY-BRIDGE ====================
  { zone: 'Main Block', role: 'student', gender: 'F', x: -8.6, z: 14.2, rotY: 0.6, behavior: 'talk', greeting: 'Hi! Catching up in the Main Block Atrium before our next lecture.', tip: 'Check the Campus Directory kiosk right here in the atrium!' },
  { zone: 'Main Block', role: 'student', gender: 'M', x: -7.4, z: 14.0, rotY: -2.4, behavior: 'talk', greeting: 'Hey! Waiting for our classmates to head over to the West Wing.', tip: 'The curved colonnaded front facade is Jyothi’s most iconic landmark.' },
  { zone: 'Main Block', role: 'student', gender: 'F', x: 7.8, z: 13.6, rotY: -0.5, patrolX: 13.8, patrolZ: 13.6, behavior: 'walk_patrol', greeting: 'Hello! Heading over toward the CSE wing for afternoon lab.', tip: 'East Wing has CSE and Civil; West Wing has EEE, Mechanical, Mechatronics, and AI.' },
  { zone: 'Main Block', role: 'student', gender: 'M', x: -11.5, z: 8.6, rotY: 0.2, patrolX: 11.5, patrolZ: 8.6, behavior: 'walk_patrol', greeting: 'Hey! Walking across the Main Block corridor between classes.', tip: 'The atrium gets really lively right when the period bell rings!' },
  { zone: 'Main Block', role: 'student', gender: 'F', x: -6.4, z: -6.2, rotY: 0.7, patrolX: 6.4, patrolZ: -6.2, behavior: 'walk_patrol', greeting: 'Hi! Love walking across the central sky-bridge—it overlooks the Amphitheatre!', tip: 'This bridge links the West Wing and East Wing directly.' },
  { zone: 'Main Block', role: 'student', gender: 'M', x: 3.4, z: -6.4, rotY: -0.8, behavior: 'check_phone', greeting: 'Hey! Taking a quick breather on the central sky-bridge.', tip: 'Look straight north from here to see the Open-Air Amphitheatre!' },
  { zone: 'Main Block', role: 'admin_staff', gender: 'F', x: -3.2, z: 16.2, rotY: 0, behavior: 'idle', greeting: 'Good day! Welcome to the Jyothi Engineering College Main Academic Block.', tip: 'Students and visitors can check the Atrium Directory for any department.' },
  { zone: 'Main Block', role: 'admin_staff', gender: 'M', x: 4.8, z: 16.4, rotY: -0.3, behavior: 'idle', greeting: 'Hello! Coordinating academic circulars and department office notices today.', tip: 'All six engineering departments are accessible right from this atrium.' },

  // ==================== 8. CENTRAL LIBRARY (West Campus: libX=-56, libZ=4) ====================
  { zone: 'Central Library', role: 'student', gender: 'F', x: -53.8, z: 2.4, rotY: 0.2, behavior: 'read_study', greeting: 'Shh—hi! Preparing notes from reference textbooks in the Central Library.', tip: 'The Central Library is the quietest study haven on campus.' },
  { zone: 'Central Library', role: 'student', gender: 'M', x: -51.6, z: 3.6, rotY: -0.4, behavior: 'read_study', greeting: 'Hey! Reading up on IEEE journals for our semester seminar.', tip: 'Tall wooden book stacks line the west half of the hall.' },
  { zone: 'Central Library', role: 'student', gender: 'F', x: -55.4, z: 7.4, rotY: 0.5, behavior: 'read_study', greeting: 'Hello! Reviewing engineering mathematics problems before exams.', tip: 'You can browse the library reading hall right here.' },
  { zone: 'Central Library', role: 'student', gender: 'M', x: -54.2, z: 13.8, rotY: 0.6, behavior: 'talk', greeting: 'Hi! Just issued two project handbooks from the library counter.', tip: 'College Canteen is just south down this west perimeter road.' },
  { zone: 'Central Library', role: 'student', gender: 'F', x: -52.8, z: 14.0, rotY: -2.4, behavior: 'talk', greeting: 'Hey! Returning reference books before heading back to class.', tip: 'Library staff are super helpful if you need thesis archives.' },
  { zone: 'Central Library', role: 'student', gender: 'M', x: -58.2, z: 14.6, rotY: 0.3, patrolX: -48.5, patrolZ: 14.6, behavior: 'walk_patrol', greeting: 'Hello! Walking over from the Library toward the Main Block.', tip: 'Follow the forecourt promenade east to reach the Main Entrance.' },
  { zone: 'Central Library', role: 'library_staff', gender: 'F', x: -56.4, z: 9.2, rotY: 0, behavior: 'idle', greeting: 'Welcome to the Jyothi Central Library! Please maintain quiet in the reading hall.', tip: 'New editions for all six engineering branches are catalogued on the shelves.' },
  { zone: 'Central Library', role: 'library_staff', gender: 'M', x: -59.6, z: 4.8, rotY: 1.4, behavior: 'work_lab', greeting: 'Good day! Cataloguing returned engineering journals along the book stacks.', tip: 'Ask at the desk if you need digital library access.' },

  // ==================== 9. DATA CENTRE (East Campus: dcX=56, dcZ=4) ====================
  { zone: 'Data Centre', role: 'datacentre_staff', gender: 'M', x: 56.0, z: 1.6, rotY: 0, behavior: 'work_lab', greeting: 'Good day! Monitoring campus server uptime and cooling sensors in the Data Centre.', tip: 'These server racks power Jyothi’s labs, Wi-Fi, and student portals.' },
  { zone: 'Data Centre', role: 'datacentre_staff', gender: 'F', x: 56.4, z: 6.4, rotY: -0.6, behavior: 'work_lab', greeting: 'Hello! Running routine network diagnostics at the Data Centre ops station.', tip: 'Precision cooling keeps our server aisles running 24/7.' },
  { zone: 'Data Centre', role: 'datacentre_staff', gender: 'M', x: 54.6, z: 12.6, rotY: 0.3, behavior: 'idle', greeting: 'Welcome to the Campus Data Centre! Authorized technical visits only beyond the racks.', tip: 'CSE and AI project students occasionally visit for server deployments.' },
  { zone: 'Data Centre', role: 'student', gender: 'M', x: 58.2, z: 12.8, rotY: -0.8, behavior: 'check_phone', greeting: 'Hey! Visiting the Data Centre with permission to check our project server container.', tip: 'The East Road north of here leads straight up to the Boys Hostel.' },
  { zone: 'Data Centre', role: 'student', gender: 'F', x: 52.2, z: 13.4, rotY: 0.5, behavior: 'talk', greeting: 'Hi! Wrapping up a quick network-ops demo visit at the Data Centre.', tip: 'Walk west from here to return to the Main Academic Block.' },

  // ==================== 10. BOYS HOSTEL (North-East Hillside: hosX=50, hosZ=-48) ====================
  { zone: 'Boys Hostel', role: 'student', gender: 'M', x: 46.8, z: -38.6, rotY: 0.6, behavior: 'talk', greeting: 'Hey! Hanging out by the Boys Hostel courtyard before heading to afternoon class.', tip: 'The hostel sits right against the lush Cheruthuruthy green hills.' },
  { zone: 'Boys Hostel', role: 'student', gender: 'M', x: 48.2, z: -38.4, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Planning an evening football match after classes wrap up.', tip: 'Walking south along the East Road takes you past the Data Centre.' },
  { zone: 'Boys Hostel', role: 'student', gender: 'M', x: 53.6, z: -38.8, rotY: -0.4, patrolX: 43.2, patrolZ: -38.8, behavior: 'walk_patrol', greeting: 'Hello! Just heading out from the hostel with my backpack.', tip: 'Morning breezes up by the hostel hillside are the best!' },
  { zone: 'Boys Hostel', role: 'student', gender: 'M', x: 51.2, z: -40.2, rotY: 0.2, behavior: 'check_phone', greeting: 'Hey! Waiting for my hostel roommates so we can walk to the Main Block together.', tip: 'There’s a shaded courtyard bench right outside the hostel portico.' },
  { zone: 'Boys Hostel', role: 'student', gender: 'M', x: 44.4, z: -34.2, rotY: 0, patrolX: 44.4, patrolZ: -20.0, behavior: 'walk_patrol', greeting: 'Hi! Walking down from the Boys Hostel toward the academic block.', tip: 'It’s only a short stroll down the East Road to CSE and Civil.' },
  { zone: 'Boys Hostel', role: 'admin_staff', gender: 'M', x: 49.6, z: -40.8, rotY: 0, behavior: 'idle', greeting: 'Good day! Managing resident check-ins at the Jyothi Boys Hostel block.', tip: 'Please keep the hostel courtyard tidy and quiet during study hours.' },

  // ==================== 11. OPEN-AIR AMPHITHEATRE (Behind Central Bridge: x=-12..12, z=-32..-14) ====================
  { zone: 'Amphitheatre', role: 'student', gender: 'F', x: -4.2, z: -16.8, rotY: 0.5, behavior: 'talk', greeting: 'Hi! Practicing our cultural fest announcement here at the Amphitheatre!', tip: 'The tiered green-and-stone seating looks right onto the covered circular stage.' },
  { zone: 'Amphitheatre', role: 'student', gender: 'M', x: -2.8, z: -16.6, rotY: -2.4, behavior: 'talk', greeting: 'Hey! Testing acoustics on the Amphitheatre plaza before the evening club meet.', tip: 'Look south and you can see the Main Block central sky-bridge overhead!' },
  { zone: 'Amphitheatre', role: 'student', gender: 'F', x: 5.4, z: -17.4, rotY: -0.6, behavior: 'talk', greeting: 'Hello! Taking a relaxed break with friends behind the Main Block.', tip: 'During college arts day, every tier of this amphitheatre fills up!' },
  { zone: 'Amphitheatre', role: 'student', gender: 'M', x: 6.6, z: -17.2, rotY: 2.3, behavior: 'talk', greeting: 'Hi! Brainstorming skit ideas for the annual Jyothi tech-cultural fest.', tip: 'You can step right onto the stage for a campus spotlight moment!' },
  { zone: 'Amphitheatre', role: 'student', gender: 'F', x: -8.2, z: -21.4, rotY: 0.8, behavior: 'check_phone', greeting: 'Hey! Waiting for the music club team to gather at the stage.', tip: 'The Amphitheatre is right between the West and East department wings.' },
  { zone: 'Amphitheatre', role: 'student', gender: 'M', x: 8.6, z: -22.0, rotY: -0.9, patrolX: 8.6, patrolZ: -14.0, behavior: 'walk_patrol', greeting: 'Hello! Walking around the Amphitheatre terrace between lectures.', tip: 'Great open-air view of the Cheruthuruthy hills from here.' },
  { zone: 'Amphitheatre', role: 'student', gender: 'F', x: -1.4, z: -25.4, rotY: 0.2, behavior: 'idle', greeting: 'Hi! Enjoying the breeze on the Amphitheatre front tier.', tip: 'You can sit on the front tier right here too!' },
  { zone: 'Amphitheatre', role: 'student', gender: 'M', x: 2.4, z: -25.6, rotY: -0.3, behavior: 'read_study', greeting: 'Hey! Sketching event stage layouts in my notebook.', tip: 'Everyone gathers here before major college programmes.' },

  // ==================== 12. COLLEGE CANTEEN (South-West Green Roof: canX=-54, canZ=44) ====================
  { zone: 'College Canteen', role: 'student', gender: 'M', x: -55.4, z: 42.4, rotY: 0.3, behavior: 'eat_tea', greeting: 'Hey! Nothing beats hot pazham pori and chai at the JEC Canteen!', tip: 'Lunch break and 3:30 PM tea time are the liveliest hours here.' },
  { zone: 'College Canteen', role: 'student', gender: 'F', x: -53.6, z: 42.8, rotY: -2.2, behavior: 'eat_tea', greeting: 'Hi! Grabbing a quick coffee with friends between labs.', tip: 'Garden Area 1 is right east of the canteen if you want a quiet bench.' },
  { zone: 'College Canteen', role: 'student', gender: 'M', x: -57.2, z: 46.2, rotY: 0.7, behavior: 'talk', greeting: 'Hello! Comparing assignment notes over samosas and lime juice.', tip: 'Order at the counter anytime to grab refreshments!' },
  { zone: 'College Canteen', role: 'student', gender: 'F', x: -55.8, z: 46.4, rotY: -2.4, behavior: 'talk', greeting: 'Hey! Always bump into friends from every department here at the canteen.', tip: 'Walk north on the west road to reach the Central Library.' },
  { zone: 'College Canteen', role: 'student', gender: 'M', x: -48.6, z: 43.2, rotY: -0.6, patrolX: -41.5, patrolZ: 43.2, behavior: 'walk_patrol', greeting: 'Hi! Heading back from the canteen toward the Main Academic Block.', tip: 'Follow the south road east to reach the entrance roundabout.' },
  { zone: 'College Canteen', role: 'student', gender: 'F', x: -51.4, z: 48.2, rotY: 0.2, behavior: 'check_phone', greeting: 'Hello! Waiting for my friends to join us for lunch.', tip: 'The green-roofed canteen is a favourite hangout for all six branches.' },
  { zone: 'College Canteen', role: 'canteen_staff', gender: 'M', x: -54.0, z: 40.9, rotY: 0, behavior: 'idle', greeting: 'Welcome to JEC College Canteen! Fresh tea, coffee, puffs, and meals ready!', tip: 'Step up to the counter anytime for hot Kerala snacks.' },
  { zone: 'College Canteen', role: 'canteen_staff', gender: 'F', x: -56.4, z: 41.2, rotY: 0.3, behavior: 'work_lab', greeting: 'Good day! Serving hot lunch plates and evening tea for the students.', tip: 'Our tea counter stays busy all afternoon.' },
  { zone: 'College Canteen', role: 'canteen_staff', gender: 'M', x: -51.6, z: 41.2, rotY: -0.3, behavior: 'idle', greeting: 'Hello! Hot samosas and fresh lime juice just arrived at the counter!', tip: 'Students from every department drop by between classes.' },

  // ==================== 13. GARDENS, ROUNDABOUT, PARKING/BUS BAY & OUTDOOR PATHWAYS ====================
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: -23.4, z: 44.8, rotY: 0.6, behavior: 'talk', greeting: 'Hi! Taking a sunny break in Garden Area 1 with my classmates.', tip: 'The manicured lawns and Kerala palms make Jyothi’s front campus so peaceful.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: -22.0, z: 45.0, rotY: -2.4, behavior: 'talk', greeting: 'Hey! Snapping a few campus photos near Garden Area 1.', tip: 'There’s a nice wooden bench right along the garden edge.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: 28.6, z: 46.2, rotY: -0.5, behavior: 'talk', greeting: 'Hello! Relaxing by Garden Area 2 before our evening bus arrives.', tip: 'The east bus bay and parking area are right along this side road.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: 30.0, z: 46.4, rotY: 2.4, behavior: 'talk', greeting: 'Hi! Meeting up with friends from the parking bay before heading inside.', tip: 'Walk north from Garden Area 2 to reach the East Wing and Data Centre.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: 42.6, z: 42.0, rotY: -1.2, patrolX: 30.0, patrolZ: 42.0, behavior: 'walk_patrol', greeting: 'Hey! Just parked my bike near the east parking bay and heading to class.', tip: 'Most students arrive along the south roundabout and east bus bay.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: -12.4, z: 26.2, rotY: 1.5, patrolX: -28.0, patrolZ: 26.2, behavior: 'walk_patrol', greeting: 'Hi! Strolling along the Main Block forecourt promenade.', tip: 'This wide paver walkway links the Canteen road, Main Block, and East Road.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: 14.0, z: 26.2, rotY: -1.5, patrolX: 29.0, patrolZ: 26.2, behavior: 'walk_patrol', greeting: 'Hello! Walking across the forecourt toward the Data Centre.', tip: 'Sneha and Indrajith often cross paths right out here on the forecourt!' },
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: -44.0, z: 24.0, rotY: 0, patrolX: -44.0, patrolZ: 8.0, behavior: 'walk_patrol', greeting: 'Hi! Heading north along the west perimeter road to the Central Library.', tip: 'The west road connects the Canteen straight to the Library.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: 44.0, z: 22.0, rotY: 0, patrolX: 44.0, patrolZ: -4.0, behavior: 'walk_patrol', greeting: 'Hey! Walking up the east road past the Data Centre.', tip: 'Keep going north along this road to reach the Boys Hostel.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: -3.2, z: 56.2, rotY: 0.2, patrolX: -3.2, patrolZ: 42.0, behavior: 'walk_patrol', greeting: 'Hello! Just arrived at the entrance roundabout for classes.', tip: 'Walk straight north past the roundabout to reach the Main Academic Block!' },
  { zone: 'Campus Grounds', role: 'security', gender: 'M', x: -6.4, z: 57.6, rotY: 0.3, behavior: 'idle', greeting: 'Good day! Welcome to Jyothi Engineering College, Cheruthuruthy.', tip: 'Proceed past the roundabout for the Main Academic Block and all six departments.' },
  { zone: 'Campus Grounds', role: 'security', gender: 'M', x: 6.4, z: 57.6, rotY: -0.3, behavior: 'idle', greeting: 'Hello! Wishing you a safe and pleasant visit on campus today.', tip: 'Parking and the bus bay are to your right along the east road.' },
  { zone: 'Campus Grounds', role: 'maintenance', gender: 'M', x: -12.6, z: 36.4, rotY: 0.5, patrolX: 11.4, patrolZ: 36.4, behavior: 'walk_patrol', greeting: 'Good day! Keeping the Jyothi forecourt lawns and pathways spotless.', tip: 'Our lush Kerala trees keep the campus walkways cool even at noon.' },
  { zone: 'Campus Grounds', role: 'maintenance', gender: 'M', x: 18.4, z: 34.8, rotY: -0.4, behavior: 'idle', greeting: 'Hello! Tending to the Garden Area 2 flowerbeds and hedges today.', tip: 'Enjoy walking around the campus!' },
];

function roleLabelFor(role: JyothiRoleKind, zone: JyothiZoneTag): string {
  switch (role) {
    case 'student': return zone;
    case 'faculty': return `${zone} Faculty`;
    case 'lab_assistant': return 'Lab Assistant';
    case 'workshop_tech': return 'Workshop Tech';
    case 'library_staff': return 'Library Staff';
    case 'admin_staff': return 'Office Staff';
    case 'datacentre_staff': return 'Data Centre Ops';
    case 'canteen_staff': return 'Canteen Staff';
    case 'security': return 'Campus Security';
    case 'maintenance': return 'Campus Staff';
  }
}

function archetypeFor(role: JyothiRoleKind, gender: 'F' | 'M', idx: number): JyothiArchetypeId {
  if (role === 'faculty') {
    return gender === 'F' ? 'jec_bg_f_faculty' : 'jec_bg_m_faculty';
  }
  if (role !== 'student') {
    return gender === 'F' ? 'jec_bg_f_faculty' : 'jec_bg_staff';
  }
  if (gender === 'F') {
    const r = idx % 3;
    return r === 0 ? 'jec_bg_f_churidar' : r === 1 ? 'jec_bg_f_modern' : 'jec_bg_f_specs';
  }
  return idx % 2 === 0 ? 'jec_bg_m_casual' : 'jec_bg_m_shirt_specs';
}

export function buildJyothiPopulationSpecs(): JyothiPopulationNpcSpec[] {
  let fIdx = 0;
  let mIdx = 0;
  let fFacIdx = 0;
  let mFacIdx = 0;

  return RAW_PLACEMENTS.map((p, idx) => {
    let name: string;
    if (p.role === 'faculty') {
      if (p.gender === 'F') {
        name = JEC_FEMALE_FACULTY_NAMES[fFacIdx % JEC_FEMALE_FACULTY_NAMES.length];
        fFacIdx++;
      } else {
        name = JEC_MALE_FACULTY_NAMES[mFacIdx % JEC_MALE_FACULTY_NAMES.length];
        mFacIdx++;
      }
    } else if (p.gender === 'F') {
      name = JEC_FEMALE_NAMES[fIdx % JEC_FEMALE_NAMES.length];
      fIdx++;
    } else {
      name = JEC_MALE_NAMES[mIdx % JEC_MALE_NAMES.length];
      mIdx++;
    }

    const archetype = archetypeFor(p.role, p.gender, idx);
    const skinTint = SKIN_TINTS[idx % SKIN_TINTS.length];
    const isFaculty = p.role === 'faculty';
    const isStaff = p.role !== 'student' && !isFaculty;

    const topTint = isFaculty
      ? p.gender === 'F'
        ? FACULTY_SAREE_COLORS[idx % FACULTY_SAREE_COLORS.length]
        : FACULTY_SHIRT_COLORS[idx % FACULTY_SHIRT_COLORS.length]
      : isStaff
        ? p.role === 'security'
          ? 0x7c8ca2
          : FACULTY_SHIRT_COLORS[(idx + 2) % FACULTY_SHIRT_COLORS.length]
        : TOP_COLORS[idx % TOP_COLORS.length];

    const botTint =
      isFaculty && p.gender === 'F'
        ? FACULTY_SAREE_COLORS[idx % FACULTY_SAREE_COLORS.length]
        : BOT_COLORS[idx % BOT_COLORS.length];

    const shawlTint = SHAWL_COLORS[idx % SHAWL_COLORS.length];

    // Varied realistic human heights and body proportions (no clones!)
    const scaleY = 0.94 + ((idx * 17) % 13) * 0.01;
    const scaleXZ = 0.93 + ((idx * 23) % 15) * 0.012;

    return {
      id: `jec_pop_${idx + 1}`,
      name,
      gender: p.gender,
      role: p.role,
      roleTag: roleLabelFor(p.role, p.zone),
      zone: p.zone,
      archetype,
      x: p.x,
      z: p.z,
      rotY: p.rotY,
      patrolX: p.patrolX,
      patrolZ: p.patrolZ,
      behavior: p.behavior,
      scaleY,
      scaleXZ,
      skinTint,
      topTint,
      botTint,
      shawlTint,
      greetingLine: p.greeting,
      campusTipLine: p.tip,
    };
  });
}
