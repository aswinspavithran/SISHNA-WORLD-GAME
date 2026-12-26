/**
 * Campus-Wide GEC Thrissur Background NPC Population Expansion.
 *
 * Covers all 7 engineering departments + all shared campus areas:
 * - ECE, CSE, Production, Chemical, EEE, Mechanical, Civil
 * - Central Library, College Canteen, Auditorium, Main Building, Workshops, Entrance & Paths
 * - Background students + lab assistants, workshop technicians, library staff,
 *   admin staff, security personnel, canteen workers, and maintenance staff.
 *
 * STRICT RULES:
 * - Every character has a 100% unique fictional Indian name (zero duplicates with
 *   Sishna, Aswin, the 14 ECE students, the 9 named faculty, Niranjan, or Antony).
 * - Never uses generic labels like "Student 01" or "NPC 12".
 * - GECT-only: never appears in Companion Phone or follows Sishna outside GECT.
 */

export type CrowdArchetypeId =
  | 'gect_bg_f_kurti'
  | 'gect_bg_f_casual'
  | 'gect_bg_f_saree'
  | 'gect_bg_m_shirt'
  | 'gect_bg_m_tee'
  | 'gect_bg_m_staff';

export type CrowdZoneTag =
  | 'ECE Dept'
  | 'CSE Dept'
  | 'Production Engg'
  | 'Chemical Engg'
  | 'EEE Dept'
  | 'Mechanical Engg'
  | 'Civil Engg'
  | 'Central Library'
  | 'College Canteen'
  | 'GECT Auditorium'
  | 'Main Building'
  | 'Campus Entrance'
  | 'Campus Grounds';

export type CrowdRoleKind =
  | 'student'
  | 'lab_assistant'
  | 'workshop_tech'
  | 'library_staff'
  | 'admin_staff'
  | 'canteen_staff'
  | 'security'
  | 'maintenance'
  | 'bg_faculty';

export type CrowdBehaviorMode = 'idle' | 'talk' | 'walk_patrol' | 'check_phone' | 'work_lab' | 'read_study';

export interface GectCrowdNpcSpec {
  id: string;
  name: string;
  gender: 'F' | 'M';
  role: CrowdRoleKind;
  roleTag: string;
  zone: CrowdZoneTag;
  archetype: CrowdArchetypeId;
  x: number;
  z: number;
  rotY: number;
  patrolX?: number;
  patrolZ?: number;
  behavior: CrowdBehaviorMode;
  scaleY: number;
  scaleXZ: number;
  skinTint: number;
  topTint: number;
  botTint: number;
  greetingLine: string;
  campusTipLine: string;
}

export const CROWD_DIALOGUE_TOPICS = ['Greeting', 'About This Area', 'Goodbye'] as const;

const FEMALE_NAMES = [
  'Devika', 'Nandana', 'Meenakshi', 'Sreelakshmi', 'Parvathy', 'Keerthana',
  'Revathi', 'Malavika', 'Aparna', 'Lakshmi', 'Niharika', 'Gayathri',
  'Abhirami', 'Shreya', 'Krishnapriya', 'Swathi', 'Athulya', 'Bhavana',
  'Haritha', 'Sneha', 'Reshma', 'Roshni', 'Sandra', 'Aleena',
  'Niveditha', 'Amrutha', 'Sruthi', 'Karthika', 'Diya', 'Hridya',
  'Anjali', 'Meera', 'Riya', 'Kavya', 'Neha', 'Pooja',
  'Vidya', 'Saritha', 'Bindu', 'Mini', 'Shobha', 'Geetha',
];

const MALE_NAMES = [
  'Adithyan', 'Abhinav', 'Nikhil', 'Sreerag', 'Vishnu', 'Harikrishnan',
  'Pranav', 'Siddharth', 'Gokul', 'Akshay', 'Rohith', 'Midhun',
  'Jithin', 'Sajith', 'Albin', 'Basil', 'Nandu', 'Rahul',
  'Arjun', 'Varun', 'Karthik', 'Nithin', 'Devadath', 'Aswanth',
  'Sooraj', 'Ajay', 'Sandeep', 'Manoj', 'Rajesh', 'Biju',
  'Suresh', 'Pradeep', 'Ramesh', 'Santhosh', 'Dinesh', 'Shaji',
  'Unni', 'Vinod', 'Harish', 'Gireesh', 'Muhammed', 'Faisal',
  'Roshan', 'Vaisakh', 'Aromal', 'Ashwin', 'Sravan', 'Yadhu',
];

const SKIN_TINTS = [0xffffff, 0xf6ece4, 0xeadad0, 0xdfc9bc, 0xd4bba8, 0xf2e4d8];

const STUDENT_TOP_COLORS = [
  0x3b6e9c, 0x8c3e4c, 0x3d7a5c, 0x6b528c, 0xb8763e, 0x2c4b6e,
  0x9a5c72, 0x4b8084, 0x7a6a42, 0x34495e, 0xa84848, 0x527a48,
  0x5e6b9c, 0xc28a5c, 0x48627a, 0x8a4e68, 0x2f6b66, 0x7c5848,
];

const STUDENT_BOT_COLORS = [
  0x32465e, 0x2e343c, 0x4c688c, 0x7c6e58, 0x3b444e, 0x584c42, 0x2a3648, 0x6a645a,
];

const STAFF_SAREE_COLORS = [0x2e6468, 0x7c3c52, 0x4c6844, 0x8a6434, 0x544474, 0x7a483c];
const STAFF_SHIRT_COLORS = [0x9eb4c8, 0xc8c2b4, 0xa8b8a4, 0x8ca2b8, 0xd2c4aa, 0x7e94a8];

interface SeedPlacement {
  zone: CrowdZoneTag;
  role: CrowdRoleKind;
  gender: 'F' | 'M';
  x: number;
  z: number;
  rotY: number;
  patrolX?: number;
  patrolZ?: number;
  behavior: CrowdBehaviorMode;
  greeting: string;
  tip: string;
}

const RAW_PLACEMENTS: SeedPlacement[] = [
  // ==================== 1. ECE DEPARTMENT (cx=116, cz=-124) ====================
  { zone: 'ECE Dept', role: 'student', gender: 'M', x: 108, z: -102, rotY: 0.4, patrolX: 124, patrolZ: -102, behavior: 'walk_patrol', greeting: 'Hi! Heading to the ECE electronics lab to test our op-amp filter circuit.', tip: 'The ECE block has 4 year-wise classrooms, HOD office, and specialized labs.' },
  { zone: 'ECE Dept', role: 'student', gender: 'F', x: 126, z: -104, rotY: -0.9, behavior: 'talk', greeting: 'Hey! Just discussing our analog communication assignment outside ECE.', tip: 'Check out our outdoor tree swing right beside the west verandah!' },
  { zone: 'ECE Dept', role: 'student', gender: 'M', x: 127.4, z: -104.2, rotY: 1.9, behavior: 'talk', greeting: 'Hello! We are comparing circuit simulation graphs before submitting our record.', tip: 'There is a drinking-water purifier right on the east verandah.' },
  { zone: 'ECE Dept', role: 'student', gender: 'F', x: 96, z: -100, rotY: 0.2, behavior: 'check_phone', greeting: 'Hi there! Taking a break near the ECE tree-swing garden.', tip: 'CSE is just west of here along the same academic avenue.' },
  { zone: 'ECE Dept', role: 'lab_assistant', gender: 'M', x: 99, z: -115, rotY: -1.2, behavior: 'work_lab', greeting: 'Good day! Keeping the oscilloscopes and breadboard kits calibrated for the next ECE batch.', tip: 'Always double-check power supply voltage limits before switching on lab trainers.' },
  { zone: 'ECE Dept', role: 'bg_faculty', gender: 'F', x: 136, z: -124, rotY: 0.1, patrolX: 102, patrolZ: -124, behavior: 'walk_patrol', greeting: 'Hello! Have a productive day exploring the ECE wing.', tip: 'Our department labs and 4 year classrooms stay active throughout college hours.' },

  // ==================== 2. CSE DEPARTMENT (cx=38, cz=-124) ====================
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 21, z: -115, rotY: -1.5, behavior: 'work_lab', greeting: 'Hey! Debugging our compiler lab project on the CSE lab systems.', tip: 'The CSE computing lab has rows of terminals and the networking server rack.' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 26, z: -114, rotY: 1.5, behavior: 'work_lab', greeting: 'Hi! Working on a Python machine-learning script for our mini-project.', tip: 'CSE students are always collaborating on hackathons and coding contests here.' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 38, z: -114, rotY: 0.3, patrolX: 38, patrolZ: -101, behavior: 'walk_patrol', greeting: 'Hey there! Stepping out from the CSE lab for a quick break.', tip: 'Central Library is right north of CSE along the upper road.' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 32, z: -102, rotY: 0.7, behavior: 'talk', greeting: 'Hello! We are planning our database project presentation for tomorrow.', tip: 'Production Engineering is right next door to the west of CSE.' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 33.4, z: -101.8, rotY: -2.2, behavior: 'talk', greeting: 'Hi! Trying to decide which framework to use for our final-year web app.', tip: 'The CSE block stays buzzing all afternoon with lab batches.' },
  { zone: 'CSE Dept', role: 'student', gender: 'F', x: 46, z: -103, rotY: -0.4, behavior: 'check_phone', greeting: 'Hi! Checking our GitHub pull request updates before the next class.', tip: 'ECE is just to the east if you are heading that way.' },
  { zone: 'CSE Dept', role: 'student', gender: 'M', x: 18, z: -98, rotY: 0.9, patrolX: 48, patrolZ: -98, behavior: 'walk_patrol', greeting: 'Hey! Walking past the CSE tree swing to grab tea at the canteen later.', tip: 'Follow the central avenue west to reach the College Canteen.' },
  { zone: 'CSE Dept', role: 'lab_assistant', gender: 'F', x: 47, z: -114, rotY: 0, behavior: 'work_lab', greeting: 'Hello! Maintaining the CSE lab servers and network switches today.', tip: 'Remember to log out cleanly from the lab desktops after your session.' },
  { zone: 'CSE Dept', role: 'bg_faculty', gender: 'M', x: 58, z: -133, rotY: -0.5, behavior: 'idle', greeting: 'Good day! Visiting the CSE HOD office and department? Feel free to look around.', tip: 'We host regular coding workshops and technical talks right here.' },

  // ==================== 3. PRODUCTION ENGINEERING (cx=-40, cz=-124) ====================
  { zone: 'Production Engg', role: 'student', gender: 'M', x: -57, z: -115, rotY: -1.4, behavior: 'work_lab', greeting: 'Hey! Inspecting the CNC machining toolpath setup in Production Engineering.', tip: 'Production Engineering blends manufacturing automation with industrial design.' },
  { zone: 'Production Engg', role: 'student', gender: 'F', x: -31, z: -115, rotY: 1.4, behavior: 'work_lab', greeting: 'Hi! Reviewing our CAD tolerances in the Metrology Lab.', tip: 'Our CNC and CAD/CAM labs are right inside the Production block.' },
  { zone: 'Production Engg', role: 'student', gender: 'M', x: -46, z: -102, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Discussing lean manufacturing notes with my project partner.', tip: 'Chemical Engineering is just northwest of Production along the upper road.' },
  { zone: 'Production Engg', role: 'student', gender: 'M', x: -44.5, z: -101.8, rotY: -2.3, behavior: 'talk', greeting: 'Hi there! Heading to the workshop later to check our fabrication parts.', tip: 'Try the shaded tree swing right beside our west garden!' },
  { zone: 'Production Engg', role: 'student', gender: 'F', x: -30, z: -101, rotY: -0.5, patrolX: -52, patrolZ: -101, behavior: 'walk_patrol', greeting: 'Hey! Carrying our engineering drawing sheets back to the studio.', tip: 'Walking east takes you straight past CSE, ECE, and EEE.' },
  { zone: 'Production Engg', role: 'workshop_tech', gender: 'M', x: -52, z: -114, rotY: 0, behavior: 'idle', greeting: 'Welcome to Production Engineering! Safety goggles on whenever the CNC spindle runs.', tip: 'Always verify feed rate and zero-point alignment before machining.' },

  // ==================== 4. CHEMICAL ENGINEERING (cx=-120, cz=-158) ====================
  { zone: 'Chemical Engg', role: 'student', gender: 'F', x: -136, z: -149, rotY: -1.2, behavior: 'work_lab', greeting: 'Hi! Checking the distillation column pressure readings for our Chemical lab record.', tip: 'The Chemical Engineering block houses our process and fluid mechanics labs.' },
  { zone: 'Chemical Engg', role: 'student', gender: 'M', x: -110, z: -149, rotY: 1.2, behavior: 'work_lab', greeting: 'Hello! Recording heat-exchanger temperature curves for our experiment.', tip: 'Mass transfer and reaction engineering labs are the heart of this block.' },
  { zone: 'Chemical Engg', role: 'student', gender: 'F', x: -126, z: -136, rotY: 0.5, behavior: 'talk', greeting: 'Hey! Comparing lab calculation sheets before submission.', tip: 'The North Perimeter Road runs right behind Chemical Engineering.' },
  { zone: 'Chemical Engg', role: 'student', gender: 'M', x: -124.5, z: -135.8, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Trying to balance our process flow diagram for the design seminar.', tip: 'Production Engineering is just southeast of here.' },
  { zone: 'Chemical Engg', role: 'student', gender: 'F', x: -108, z: -135, rotY: -0.7, patrolX: -134, patrolZ: -135, behavior: 'walk_patrol', greeting: 'Hello! Carrying lab notebooks back from the process lab.', tip: 'The Mechanical and Civil workshops are just west along this road.' },
  { zone: 'Chemical Engg', role: 'lab_assistant', gender: 'M', x: -132, z: -148, rotY: 0, behavior: 'idle', greeting: 'Good day! Keeping the Chemical Engineering lab apparatus ready for afternoon practicals.', tip: 'Lab coats and safety checks are mandatory for every experiment.' },

  // ==================== 5. EEE DEPARTMENT (cx=194, cz=-124) ====================
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: 178, z: -115, rotY: -1.4, behavior: 'work_lab', greeting: 'Hey! Running a no-load test on the induction motor in the EEE Machines Lab.', tip: 'The EEE block is packed with electrical machines and switchgear control panels.' },
  { zone: 'EEE Dept', role: 'student', gender: 'F', x: 203, z: -115, rotY: 1.3, behavior: 'work_lab', greeting: 'Hi! Checking the control panel ammeter readings for our power systems lab.', tip: 'EEE is right east of ECE along the north-central academic row.' },
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: 188, z: -102, rotY: 0.6, behavior: 'talk', greeting: 'Hello! Discussing power electronics inverter circuits with my lab batch.', tip: 'Architecture and PG Block are just south across the avenue.' },
  { zone: 'EEE Dept', role: 'student', gender: 'F', x: 189.4, z: -101.8, rotY: -2.3, behavior: 'talk', greeting: 'Hi! Reviewing our three-phase circuit phasor diagrams.', tip: 'Staff Quarters Area 4 is farther east past the trees.' },
  { zone: 'EEE Dept', role: 'student', gender: 'M', x: 204, z: -102, rotY: -0.4, patrolX: 180, patrolZ: -102, behavior: 'walk_patrol', greeting: 'Hey! Heading over to the Central Library to borrow a power systems reference.', tip: 'Every department has its own water purifier and outdoor tree swing.' },
  { zone: 'EEE Dept', role: 'bg_faculty', gender: 'F', x: 214, z: -133, rotY: 0, behavior: 'idle', greeting: 'Hello! Welcome to the Electrical & Electronics Engineering HOD office.', tip: 'Our machines lab and control studio stay busy all day.' },

  // ==================== 6. MECHANICAL ENGINEERING & WORKSHOP (cx=-218, cz=-66 & ws z=-158) ====================
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -234, z: -57, rotY: -1.5, behavior: 'work_lab', greeting: 'Hey! Checking the lathe spindle alignment in the Mechanical Machine Shop.', tip: 'Lalu Sir from our Mechanical department also collaborates over at the Main Block ROS Lab!' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -209, z: -57, rotY: 1.4, behavior: 'work_lab', greeting: 'Hi! Taking thermal efficiency readings on the engine rig.', tip: 'Our Mechanical Workshop is right across the road to the north.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'F', x: -224, z: -44, rotY: 0.7, behavior: 'talk', greeting: 'Hello! Going over our CAD gear assembly drawings before workshop hour.', tip: 'The Main Academic Building is just south of Mechanical Engineering.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -222.5, z: -43.8, rotY: -2.2, behavior: 'talk', greeting: 'Hi! Planning our robotics chassis fabrication for the tech fest.', tip: 'Mechanical and ECE teams often build rovers together at GECT.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -206, z: -43, rotY: -0.5, patrolX: -232, patrolZ: -43, behavior: 'walk_patrol', greeting: 'Hey! Walking back from the Mechanical Workshop with our project parts.', tip: 'Civil Engineering is right to the west of Mechanical.' },
  { zone: 'Mechanical Engg', role: 'student', gender: 'M', x: -218, z: -140, rotY: 0.3, patrolX: -202, patrolZ: -140, behavior: 'walk_patrol', greeting: 'Hello! Just finished fitting and welding practice at the Mechanical Workshop.', tip: 'Every first-year GECT student remembers their workshop sessions here!' },
  { zone: 'Mechanical Engg', role: 'workshop_tech', gender: 'M', x: -224, z: -142, rotY: 0, behavior: 'idle', greeting: 'Good day! Supervising the Mechanical Workshop bays today.', tip: 'Proper tool handling and workshop discipline keep everyone safe.' },

  // ==================== 7. CIVIL ENGINEERING & WORKSHOP (cx=-322, cz=-66 & ws z=-158) ====================
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: -338, z: -57, rotY: -1.4, behavior: 'work_lab', greeting: 'Hi! Observing the concrete cube compression test in the Civil Materials Lab.', tip: 'Our Civil block has both the concrete tester and surveying total-station gear.' },
  { zone: 'Civil Engg', role: 'student', gender: 'M', x: -313, z: -57, rotY: 1.4, behavior: 'work_lab', greeting: 'Hello! Setting up the total station tripod for our campus surveying practical.', tip: 'You can see our yellow surveying instruments right inside the Civil lab.' },
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: -328, z: -44, rotY: 0.6, behavior: 'talk', greeting: 'Hey! Reviewing structural truss drawings with my lab partner.', tip: 'College Canteen is just west of the Civil block—super convenient!' },
  { zone: 'Civil Engg', role: 'student', gender: 'M', x: -326.5, z: -43.8, rotY: -2.3, behavior: 'talk', greeting: 'Hi! Carrying drafting sheets for our structural engineering studio.', tip: 'The Civil Workshop is directly north across the internal road.' },
  { zone: 'Civil Engg', role: 'student', gender: 'F', x: -310, z: -43, rotY: -0.4, patrolX: -334, patrolZ: -43, behavior: 'walk_patrol', greeting: 'Hello! Heading over to the Civil Workshop for soil testing.', tip: 'Walk east to reach Mechanical Engineering and the Main Building.' },
  { zone: 'Civil Engg', role: 'bg_faculty', gender: 'M', x: -322, z: -142, rotY: 0.2, behavior: 'idle', greeting: 'Good day! Checking on the Civil Workshop practical setups.', tip: 'Hands-on material testing is essential for every civil engineer.' },

  // ==================== 8. CENTRAL LIBRARY (x=38, z=-176) ====================
  { zone: 'Central Library', role: 'student', gender: 'F', x: 35, z: -175, rotY: -1.2, behavior: 'read_study', greeting: 'Hi! Reading up on control systems reference books in the Central Library.', tip: 'The Central Library is the quietest and best spot on campus for deep study.' },
  { zone: 'Central Library', role: 'student', gender: 'M', x: 43, z: -174, rotY: 1.4, behavior: 'read_study', greeting: 'Hey! Preparing notes for upcoming university exams here.', tip: 'You can browse engineering journals and textbooks along the west stacks.' },
  { zone: 'Central Library', role: 'student', gender: 'F', x: 36, z: -161, rotY: 0.4, behavior: 'talk', greeting: 'Hello! Just returned our project reference volumes at the library counter.', tip: 'GECT Auditorium is right east of the Central Library.' },
  { zone: 'Central Library', role: 'student', gender: 'M', x: 37.5, z: -160.8, rotY: -2.4, behavior: 'talk', greeting: 'Hi! Checking out IEEE papers before heading back to the lab.', tip: 'CSE Department is right south of the Central Library.' },
  { zone: 'Central Library', role: 'library_staff', gender: 'F', x: 45, z: -176, rotY: -1.5, behavior: 'idle', greeting: 'Welcome to the GECT Central Library! Please keep your voice low inside the reading hall.', tip: 'New technical editions and project theses are catalogued on the main shelves.' },

  // ==================== 9. COLLEGE CANTEEN (-422, -72) & HUGGA MUG CAFE (-422, -162) ====================
  { zone: 'College Canteen', role: 'student', gender: 'M', x: -426, z: -69, rotY: 0.5, behavior: 'talk', greeting: 'Hey! Grabbing hot pazham pori and chai between classes!', tip: 'The GECT Canteen gets super lively during lunch and afternoon tea breaks.' },
  { zone: 'College Canteen', role: 'student', gender: 'F', x: -424.5, z: -68.8, rotY: -2.2, behavior: 'talk', greeting: 'Hi! Nothing beats a quick tea break with friends at the college canteen.', tip: 'Hugga Mug Cafe is also right north of the canteen!' },
  { zone: 'College Canteen', role: 'student', gender: 'M', x: -422, z: -76, rotY: Math.PI, behavior: 'idle', greeting: 'Hello! Waiting in line at the canteen counter for samosas and coffee.', tip: 'Come a few minutes before 1 PM if you want to beat the lunch rush.' },
  { zone: 'College Canteen', role: 'student', gender: 'F', x: -414, z: -56, rotY: -0.6, patrolX: -430, patrolZ: -56, behavior: 'walk_patrol', greeting: 'Hi! Heading back from the canteen toward Civil and Mechanical.', tip: 'Small Ground is right south of the canteen area.' },
  { zone: 'College Canteen', role: 'student', gender: 'M', x: -420, z: -148, rotY: 0.8, behavior: 'check_phone', greeting: 'Hey! Waiting for my friends outside Hugga Mug Cafe for lemon tea.', tip: 'Hugga Mug Cafe is our favourite northwest campus corner.' },
  { zone: 'College Canteen', role: 'canteen_staff', gender: 'M', x: -422, z: -78, rotY: 0, behavior: 'idle', greeting: 'Welcome! Fresh tea, coffee, and hot Kerala snacks ready at the counter!', tip: 'Students from every department meet up right here.' },

  // ==================== 10. GECT AUDITORIUM (118, -176) ====================
  { zone: 'GECT Auditorium', role: 'student', gender: 'F', x: 114, z: -160, rotY: 0.6, behavior: 'talk', greeting: 'Hi! We are setting up the schedule for the upcoming cultural programme!', tip: 'GECT Auditorium hosts tech fests, arts festivals, and guest lectures.' },
  { zone: 'GECT Auditorium', role: 'student', gender: 'M', x: 115.6, z: -159.8, rotY: -2.2, behavior: 'talk', greeting: 'Hey! Checking the stage audio and lighting cues for the afternoon event.', tip: 'Walk inside to see the main performance stage and tiered seating.' },
  { zone: 'GECT Auditorium', role: 'student', gender: 'F', x: 123, z: -160, rotY: -0.5, behavior: 'check_phone', greeting: 'Hello! Coordinating with the volunteer team outside the auditorium.', tip: 'Central Library is right west of here, and ECE is right south.' },

  // ==================== 11. MAIN ACADEMIC BUILDING, ADMIN & ROS LAB (-268, +62) ====================
  { zone: 'Main Building', role: 'admin_staff', gender: 'F', x: -279, z: 61, rotY: 0, behavior: 'idle', greeting: 'Good day! Welcome to the GEC Thrissur Administrative Block and Principal’s Office.', tip: 'You can also check the Campus Directory kiosk right inside the Main Building foyer.' },
  { zone: 'Main Building', role: 'admin_staff', gender: 'M', x: -272, z: 57, rotY: 0.3, behavior: 'idle', greeting: 'Hello! Assisting students with academic forms and department notices today.', tip: 'The ROS Robotics Lab is in the east wing of this Main Academic Building.' },
  { zone: 'Main Building', role: 'student', gender: 'M', x: -255, z: 59, rotY: 1.2, behavior: 'work_lab', greeting: 'Hey! Testing a ROS navigation node in the Main Block ROS Lab!', tip: 'Lalu Sir from Mechanical Engineering visits the ROS Lab here to guide robotics projects.' },
  { zone: 'Main Building', role: 'student', gender: 'F', x: -268, z: 98, rotY: 0.4, patrolX: -248, patrolZ: 98, behavior: 'walk_patrol', greeting: 'Hi! Walking past the iconic red-and-yellow Main Building arch!', tip: 'This historic facade has welcomed GECT students since 1957.' },

  // ==================== 12. MAIN GATE, SFI RED-STONE SEATING, GROUNDS & HOSTELS ====================
  { zone: 'Campus Entrance', role: 'security', gender: 'M', x: -10, z: 196, rotY: 0.2, behavior: 'idle', greeting: 'Good day! Welcome to Government Engineering College Thrissur.', tip: 'Follow the main avenue straight ahead for the Main Ground, Main Building, and Departments.' },
  { zone: 'Campus Entrance', role: 'security', gender: 'M', x: 10, z: 196, rotY: -0.3, behavior: 'idle', greeting: 'Hello! Have a safe and pleasant visit on our 1 km campus today.', tip: 'The Main Academic Building is to the west; hostels and dispensary are to the east.' },
  { zone: 'Campus Entrance', role: 'student', gender: 'F', x: -3.5, z: 192, rotY: 0.5, patrolX: -3.5, patrolZ: 168, behavior: 'walk_patrol', greeting: 'Hi! Just arriving through the main gate for afternoon labs.', tip: 'This campus stretches a full kilometre from the western Canteen to the eastern Hostels!' },
  { zone: 'Campus Entrance', role: 'student', gender: 'M', x: 4.5, z: 186, rotY: -0.4, patrolX: 30, patrolZ: 186, behavior: 'walk_patrol', greeting: 'Hey! Meeting my classmates near the entrance arch.', tip: 'The campus loop road connects all 23 locations cleanly.' },
  // Students gathered at the Red-Stone SFI Seating Structure (-158, +52) beside Main Ground & Main Building!
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: -160.2, z: 50.5, rotY: 1.2, behavior: 'talk', greeting: 'Hey! Hanging out at the famous red-stone SFI seating beside the Main Ground!', tip: 'You can sit right on the red-stone SFI bench and watch evening matches on the Main Ground.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: -160.0, z: 53.2, rotY: 2.6, behavior: 'talk', greeting: 'Hi! Love the cool shade here beside the Main Ground and Main Building road.', tip: 'Students from every department meet up at this red-stone SFI landmark.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: 14, z: -20, rotY: 0, patrolX: 14, patrolZ: 30, behavior: 'walk_patrol', greeting: 'Hello! Walking along the east avenue between Architecture and Men’s Hostel.', tip: 'This avenue links the academic blocks with the hostels and main ground.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'F', x: -166, z: 10, rotY: 0, patrolX: -166, patrolZ: 70, behavior: 'walk_patrol', greeting: 'Hi! Heading from Mechanical Engineering down toward the Main Building.', tip: 'Stay on the shaded footpaths to walk smoothly between blocks.' },
  { zone: 'Campus Grounds', role: 'student', gender: 'M', x: 64, z: 102, rotY: 0.3, patrolX: 88, patrolZ: 102, behavior: 'walk_patrol', greeting: 'Hey! Walking from Men’s Hostel toward the Hostel Mess.', tip: 'Staff Quarters Areas 1–4, Ladies Hostel, and the Government Dispensary are farther east.' },
  { zone: 'Campus Grounds', role: 'maintenance', gender: 'M', x: -120, z: 178, rotY: -0.6, patrolX: -60, patrolZ: 178, behavior: 'walk_patrol', greeting: 'Good day! Keeping the GECT campus gardens, flowering plants, and walkways neat.', tip: 'Our lush Kerala trees and flower beds keep the campus green all year round.' },
];

function roleLabelFor(role: CrowdRoleKind, zone: CrowdZoneTag): string {
  switch (role) {
    case 'student': return `${zone}`;
    case 'lab_assistant': return 'Lab Assistant';
    case 'workshop_tech': return 'Workshop Tech';
    case 'library_staff': return 'Library Staff';
    case 'admin_staff': return 'Admin Staff';
    case 'canteen_staff': return 'Canteen Staff';
    case 'security': return 'Campus Security';
    case 'maintenance': return 'Campus Staff';
    case 'bg_faculty': return `${zone} Faculty`;
  }
}

function archetypeFor(role: CrowdRoleKind, gender: 'F' | 'M', idx: number): CrowdArchetypeId {
  if (gender === 'F') {
    if (role === 'bg_faculty' || role === 'library_staff' || role === 'admin_staff') {
      return 'gect_bg_f_saree';
    }
    return idx % 2 === 0 ? 'gect_bg_f_kurti' : 'gect_bg_f_casual';
  }
  if (role !== 'student') {
    return 'gect_bg_m_staff';
  }
  return idx % 2 === 0 ? 'gect_bg_m_shirt' : 'gect_bg_m_tee';
}

export function buildGectCrowdNpcSpecs(): GectCrowdNpcSpec[] {
  let fIdx = 0;
  let mIdx = 0;

  return RAW_PLACEMENTS.map((p, idx) => {
    const name =
      p.gender === 'F'
        ? FEMALE_NAMES[fIdx++ % FEMALE_NAMES.length]
        : MALE_NAMES[mIdx++ % MALE_NAMES.length];

    const archetype = archetypeFor(p.role, p.gender, idx);
    const skinTint = SKIN_TINTS[(idx * 5 + 1) % SKIN_TINTS.length];

    let topTint = STUDENT_TOP_COLORS[(idx * 7 + 3) % STUDENT_TOP_COLORS.length];
    let botTint = STUDENT_BOT_COLORS[(idx * 3 + 2) % STUDENT_BOT_COLORS.length];

    if (p.role === 'security') {
      topTint = 0x8ea4bc; // Classic khaki/blue security shirt
      botTint = 0x263448;
    } else if (p.role === 'workshop_tech') {
      topTint = 0x5c7288;
      botTint = 0x2e3640;
    } else if (p.role === 'canteen_staff') {
      topTint = 0xd8c8a8;
      botTint = 0x484038;
    } else if (archetype === 'gect_bg_f_saree') {
      topTint = 0x7c3442;
      botTint = STAFF_SAREE_COLORS[idx % STAFF_SAREE_COLORS.length];
    } else if (p.role !== 'student') {
      topTint = STAFF_SHIRT_COLORS[idx % STAFF_SHIRT_COLORS.length];
      botTint = 0x383e46;
    }

    const scaleY = 0.96 + ((idx * 17) % 9) * 0.01; // 0.96 .. 1.04
    const scaleXZ = 0.94 + ((idx * 13) % 11) * 0.014; // thin .. slightly-heavy build variation

    return {
      id: `bg_${idx + 1}_${name.toLowerCase()}`,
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
      greetingLine: p.greeting,
      campusTipLine: p.tip,
    };
  });
}
