/**
 * Authoritative configuration for the 3 Special Named Jyothi Engineering College NPCs:
 *   1. Sneha (CSE Department) — Sishna's friend, stylish modern college outfits, friendly & independent.
 *   2. Indrajith (Mechanical Engineering) — Aswin's classmate, permanent spectacles, noticeable curly hair,
 *      slightly dark natural Indian skin tone, modern casual clothing; has a light, one-sided crush on Sneha.
 *   3. Anusree (Civil Engineering) — Slightly heavy body type, churidar with contrasting shawl, short ponytail.
 *      100% distinct face, model, and identity from GECT ECE Anusree. Completely independent Civil Engineering
 *      student routine with ZERO connection to Sneha/Indrajith and ZERO forced romance with Aswin.
 *
 * STRICT RULES:
 * - Strictly Jyothi-only: NEVER appear in Companion Phone, NEVER follow Sishna outside Jyothi.
 * - No forced romance or relationship progression between Indrajith & Sneha, or between Anusree & Aswin.
 */

export type JyothiSpecialNpcId = 'jec_sneha' | 'jec_indrajith' | 'jec_anusree';

export type JyothiSpecialActivityKind =
  | 'dept_lab'
  | 'dept_corridor'
  | 'shared_forecourt'
  | 'canteen_break'
  | 'library_study'
  | 'garden_hangout';

export interface JyothiSpecialDialogueSet {
  greeting: string;
  collegeLife: string;
  department: string;
  personalTopicLabel: string;
  personalTopicReply: string;
  extraTopicLabel: string;
  extraTopicReply: string;
  goodbye: string;
}

export interface JyothiSpecialNpcProfile {
  id: JyothiSpecialNpcId;
  name: string;
  department: 'CSE Department' | 'Mechanical Engineering' | 'Civil Engineering';
  roleTag: string;
  gender: 'F' | 'M';
  bodyType: 'normal-fit' | 'slightly-heavy';
  modelPath: string;
  portraitPath: string;
  eyeHeight: number;
  legLen: number;
  seatHipOffset: number;
  hasSpectacles: boolean;
  accentColor: string;
  personalityTrait: string;
  /** Stylish outfit top color variations cycled naturally across schedule phases (identity & spectacles/hair stay constant) */
  outfitTopTints: number[];
  schedule: [
    JyothiSpecialActivityKind,
    JyothiSpecialActivityKind,
    JyothiSpecialActivityKind,
    JyothiSpecialActivityKind,
  ];
  dialogue: JyothiSpecialDialogueSet;
}

/**
 * Light, realistic, non-repeating encounter beats between Indrajith (one-sided crush) and Sneha (uninterested, polite).
 * Never forced, never romantic progression, Sishna is never forced to intervene.
 */
export interface SnehaIndrajithEncounterBeat {
  id: string;
  indrajithLine: string;
  snehaReply: string;
  indrajithAnim: 'talk' | 'wave' | 'idle';
  snehaAnim: 'idle' | 'check_phone' | 'talk';
}

export const SNEHA_INDRAJITH_ENCOUNTER_BEATS: SnehaIndrajithEncounterBeat[] = [
  {
    id: 'cad_gearbox_impress',
    indrajithLine:
      'Oh hey Sneha! I just finished our 3D CAD gearbox assembly in Mechanical—thought you might like seeing how clean the tolerances came out.',
    snehaReply:
      'Looks neat, Indrajith. Good luck with the submission—I have to catch up with my CSE project group before lab starts.',
    indrajithAnim: 'talk',
    snehaAnim: 'idle',
  },
  {
    id: 'canteen_tea_offer',
    indrajithLine:
      'Heading to the canteen, Sneha? I can grab a table and tea for you so you don’t have to wait in the queue.',
    snehaReply:
      'That’s okay, thanks! I’m already meeting my friends from CSE in a few minutes.',
    indrajithAnim: 'wave',
    snehaAnim: 'talk',
  },
  {
    id: 'hardware_help_attempt',
    indrajithLine:
      'If your CSE mini-project ever needs a mechanical enclosure or soldering help, just say the word—I’m pretty quick at it.',
    snehaReply:
      'Appreciate it, Indrajith, though our project is purely software. Catch you around campus!',
    indrajithAnim: 'talk',
    snehaAnim: 'check_phone',
  },
  {
    id: 'clear_polite_boundary',
    indrajithLine:
      'Wait—are you free after afternoon labs? Thought maybe we could walk down to the garden area together.',
    snehaReply:
      'Honestly Indrajith, I’m really just focused on my own routine and friends here—I’m not interested in anything beyond being casual college mates.',
    indrajithAnim: 'talk',
    snehaAnim: 'talk',
  },
];

export const JYOTHI_SPECIAL_PROFILES: JyothiSpecialNpcProfile[] = [
  {
    id: 'jec_sneha',
    name: 'Sneha',
    department: 'CSE Department',
    roleTag: 'CSE Dept',
    gender: 'F',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/jec_sneha.glb',
    portraitPath: 'assets/textures/portraits/jec_sneha.png',
    eyeHeight: 1.54,
    legLen: 0.76,
    seatHipOffset: -0.36,
    hasSpectacles: false,
    accentColor: '#9ef0e4',
    personalityTrait: 'Friendly, stylish & independent CSE student · Sishna’s friend',
    outfitTopTints: [0xffffff, 0xf2c6b8, 0xd4d8f5, 0xf0dfba],
    schedule: ['dept_lab', 'shared_forecourt', 'canteen_break', 'library_study'],
    dialogue: {
      greeting:
        'Hey Sishna! So good to see you around Jyothi today! Are you exploring the Main Academic Block or heading to the canteen?',
      collegeLife:
        'Honestly, I love how lively the campus gets between classes—everyone hanging out near the forecourt, grabbing tea at the green-roofed canteen, or studying at the Central Library.',
      department:
        'Our CSE wing on the East side of the Main Block is always buzzing with coding labs, server racks, and project demos. Drop by anytime!',
      personalTopicLabel: 'About Indrajith',
      personalTopicReply:
        'Haha, Indrajith from Mechanical is a nice guy and Aswin’s classmate, and he keeps trying to impress me with his workshop projects—I just keep it polite and clear that I’m not interested romantically.',
      extraTopicLabel: 'Campus Plans',
      extraTopicReply:
        'After my CSE programming lab, I’m grabbing a quick snack with my friends and then finishing a few algorithms notes at the library.',
      goodbye:
        'Take care, Sishna! Catch up with me anytime you pass by the CSE wing or the forecourt.',
    },
  },
  {
    id: 'jec_indrajith',
    name: 'Indrajith',
    department: 'Mechanical Engineering',
    roleTag: 'Mechanical Engg',
    gender: 'M',
    bodyType: 'normal-fit',
    modelPath: 'assets/models/jec_indrajith.glb',
    portraitPath: 'assets/textures/portraits/jec_indrajith.png',
    eyeHeight: 1.63,
    legLen: 0.81,
    seatHipOffset: -0.38,
    hasSpectacles: true,
    accentColor: '#ffd994',
    personalityTrait: 'Friendly, enthusiastic Mechanical student · Aswin’s classmate',
    outfitTopTints: [0xffffff, 0xc8d8ea, 0xe8d0b8, 0xd2e4d0],
    schedule: ['dept_lab', 'shared_forecourt', 'canteen_break', 'dept_corridor'],
    dialogue: {
      greeting:
        'Hey Sishna! Good to see you on campus! Look, my glasses even survived the lathe workshop without a single scratch today.',
      collegeLife:
        'Jyothi never stays quiet for long—between Mechanical practicals, hanging out by the forecourt, and evening tea at the canteen, there’s always something happening.',
      department:
        'Mechanical Engineering is right here in the West Wing of the Main Block! We’ve got the heavy lathe benches, engine displays, and CAD drawings going full swing.',
      personalTopicLabel: 'Aswin & Mech',
      personalTopicReply:
        'Aswin and I go way back in Mechanical Engineering! We spent half our semesters trading workshop tips, sketching engine parts, and rushing to submit lab records before the bell.',
      extraTopicLabel: 'About Sneha',
      extraTopicReply:
        'Uh—Sneha from CSE? Yeah, she’s really smart and has great style. I try to chat or show off my CAD models when I bump into her, though she’s super independent and never seems too impressed, haha.',
      goodbye:
        'See you around, Sishna! Tell Aswin I saved him a spot near the Mechanical workshop bench!',
    },
  },
  {
    id: 'jec_anusree',
    name: 'Anusree',
    department: 'Civil Engineering',
    roleTag: 'Civil Engg',
    gender: 'F',
    bodyType: 'slightly-heavy',
    modelPath: 'assets/models/jec_anusree.glb',
    portraitPath: 'assets/textures/portraits/jec_anusree.png',
    eyeHeight: 1.52,
    legLen: 0.74,
    seatHipOffset: -0.36,
    hasSpectacles: false,
    accentColor: '#f6d27a',
    personalityTrait: 'Grounded, independent Civil Engineering student with her own routine',
    outfitTopTints: [0xffffff, 0xe8d6c2, 0xd8e2cf, 0xead0d8],
    schedule: ['dept_lab', 'dept_corridor', 'library_study', 'garden_hangout'],
    dialogue: {
      greeting:
        'Hi Sishna! Welcome to Jyothi Engineering College. I was just reviewing my structural drawing sheets for Civil Engineering.',
      collegeLife:
        'I mostly stick with my Civil batch—between surveying practicals, structural lab tests, and quiet study hours at the library, our schedule stays pleasantly packed.',
      department:
        'Our Civil Engineering wing is in the North-East section of the Main Academic Block. You should check out the timber truss bridge model and the yellow total-station tripod!',
      personalTopicLabel: 'Civil Projects',
      personalTopicReply:
        'My team is working on a concrete mix-design and load-bearing truss model this semester. Getting the structural calculations right is super satisfying.',
      extraTopicLabel: 'Daily Routine',
      extraTopicReply:
        'Mornings are usually lectures and drafting studio, afternoons are surveying or compression lab tests, and I like winding down at the Central Library or Garden Area 2.',
      goodbye:
        'Have a great time exploring Jyothi, Sishna! See you around the Civil wing.',
    },
  },
];
