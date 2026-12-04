export type ColorGrade =
  | "morning-gold"
  | "classroom-natural"
  | "dusk-amber"
  | "twilight-blue"
  | "stage-spotlight"
  | "sunset-finale";

export type ScoreMood = "gentle" | "tense" | "dark" | "sorrow" | "triumph" | "grace";

export type AmbienceType =
  | "courtyard"
  | "classroom"
  | "silent-dusk"
  | "hall-applause"
  | "compound-applause";

export type SfxCue = "bell" | "paper-tear" | "applause-burst";

export interface DialogueBeat {
  id: string;
  speaker: "Grace" | "Vanessa" | "Brian" | "Teacher Mary" | "Classmate";
  voiceName: "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";
  voiceStyle: string;
  /** Clean text shown as film subtitles */
  subtitleText: string;
  /** Text sent to Gemini 3.8 Flash TTS with breath/emotion pacing */
  ttsText: string;
  /** Absolute timestamp in seconds when line begins */
  startTime: number;
  /** Estimated visual subtitle hold duration in seconds */
  duration: number;
  actingNote: string;
}

export interface CameraMotion {
  startScale: number;
  endScale: number;
  startX: number;
  endX: number;
  startY: number;
  endY: number;
  blurStart?: number;
  blurEnd?: number;
  tiltStart?: number;
  tiltEnd?: number;
}

export interface FilmShot {
  id: string;
  actNumber: number;
  actTitle: string;
  shotTitle: string;
  locationTag: string;
  startTime: number;
  endTime: number;
  imageSrc: string;
  imageAlt: string;
  camera: CameraMotion;
  colorGrade: ColorGrade;
  mood: ScoreMood;
  ambience: AmbienceType;
  particles: "dust" | "sunset" | "none";
  transition: "fade-in" | "dissolve" | "cut";
  sfx?: { cue: SfxCue; atTime: number };
  openingTitle?: boolean;
  closingCredits?: boolean;
}

export interface CharacterProfile {
  name: string;
  role: string;
  ageOrTitle: string;
  summary: string;
  keyQuote: string;
  portraitSrc: string;
  portraitFocus: string;
}

export const TOTAL_FILM_DURATION = 230; // 3 minutes 50 seconds

export const FILM_SCENES = {
  arrival: "/src/assets/images/film_scene_arrival_1796404690324.jpg",
  classroomMockery: "/src/assets/images/film_scene_classroom_mockery_1796404691047.jpg",
  betrayalTheft: "/src/assets/images/film_scene_betrayal_theft_1796404691684.jpg",
  despairBrian: "/src/assets/images/film_scene_despair_brian_1796404692334.jpg",
  competitionTriumph: "/src/assets/images/film_scene_competition_triumph_1796404693337.jpg",
  compoundApology: "/src/assets/images/film_scene_compound_apology_1796404693559.jpg",
} as const;

export const CHARACTERS: CharacterProfile[] = [
  {
    name: "Grace Wanjiku",
    role: "Protagonist · Form 3 Scholar",
    ageOrTitle: "16 years old · Boarding Scholarship Student",
    summary:
      "Quiet, observant, and fiercely disciplined. Raised by a struggling single mother, Grace arrives each term in a faded sweater—yet stays awake in the dormitory reading by corridor light, dreaming of solving clean-water shortages.",
    keyQuote: "Being better than someone doesn't mean making them feel smaller.",
    portraitSrc: FILM_SCENES.arrival,
    portraitFocus: "object-[55%_25%]",
  },
  {
    name: "Vanessa Achieng",
    role: "Antagonist · Head Girl Contender",
    ageOrTitle: "16 years old · Wealthy Day & Boarding Elite",
    summary:
      "Popular, poised, and accustomed to effortless admiration. Beneath her tailored blazer and sharp mockery lies an unspoken fear of being ordinary—driving a reckless betrayal that forces her to confront who she has become.",
    keyQuote: "I let my pride blind me... please, forgive me.",
    portraitSrc: FILM_SCENES.classroomMockery,
    portraitFocus: "object-[38%_20%]",
  },
  {
    name: "Brian Kamau",
    role: "Confidant · Science Club Member",
    ageOrTitle: "16 years old · Form 3 Classmate",
    summary:
      "Warm, grounded, and quietly attentive. While the rest of the class laughs or looks away, Brian notices the quiet brilliance behind Grace's silence—and shows up in the empty dusk classroom when she is ready to quit.",
    keyQuote: "They tore the paper, not what's inside your head.",
    portraitSrc: FILM_SCENES.despairBrian,
    portraitFocus: "object-[70%_25%]",
  },
  {
    name: "Teacher Mary",
    role: "Mentor · Senior Science Mistress",
    ageOrTitle: "42 years old · Academic Patron",
    summary:
      "Strict with standards, tender with character. Teacher Mary grades papers without looking at uniforms or family names—and refuses to let cruelty go unaddressed when truth comes to light.",
    keyQuote: "Jealousy and cruelty shrink only the heart that carries them.",
    portraitSrc: FILM_SCENES.competitionTriumph,
    portraitFocus: "object-[64%_42%]",
  },
];

export const FILM_SHOTS: FilmShot[] = [
  // ACT I — MORNING CORRIDOR (0:00 - 0:38)
  {
    id: "shot-1",
    actNumber: 1,
    actTitle: "The Girl in the Faded Sweater",
    shotTitle: "Morning Gate & East Corridor",
    locationTag: "School Corridor · 7:15 AM",
    startTime: 0,
    endTime: 13,
    imageSrc: FILM_SCENES.arrival,
    imageAlt: "Grace walking quietly through the sunlit red-brick school corridor in a worn uniform",
    camera: {
      startScale: 1.02,
      endScale: 1.11,
      startX: 0,
      endX: -1,
      startY: 0,
      endY: -1,
      blurStart: 1.8,
      blurEnd: 0,
    },
    colorGrade: "morning-gold",
    mood: "gentle",
    ambience: "courtyard",
    particles: "dust",
    transition: "fade-in",
    openingTitle: true,
  },
  {
    id: "shot-2",
    actNumber: 1,
    actTitle: "The Girl in the Faded Sweater",
    shotTitle: "Whispers Behind Her Back",
    locationTag: "Lockers · Morning Assembly",
    startTime: 13,
    endTime: 26,
    imageSrc: FILM_SCENES.arrival,
    imageAlt: "Students whispering and laughing behind Grace in the corridor",
    camera: {
      startScale: 1.18,
      endScale: 1.28,
      startX: 7,
      endX: 2,
      startY: 2,
      endY: 1,
      blurStart: 1.2,
      blurEnd: 0,
    },
    colorGrade: "morning-gold",
    mood: "gentle",
    ambience: "courtyard",
    particles: "dust",
    transition: "dissolve",
  },
  {
    id: "shot-3",
    actNumber: 1,
    actTitle: "The Girl in the Faded Sweater",
    shotTitle: "Quiet Dignity",
    locationTag: "East Corridor",
    startTime: 26,
    endTime: 38,
    imageSrc: FILM_SCENES.arrival,
    imageAlt: "Close framing on Grace's calm expression as she keeps walking",
    camera: {
      startScale: 1.35,
      endScale: 1.48,
      startX: -4,
      endX: -6,
      startY: 5,
      endY: 6,
    },
    colorGrade: "morning-gold",
    mood: "gentle",
    ambience: "courtyard",
    particles: "dust",
    transition: "dissolve",
    sfx: { cue: "bell", atTime: 36 },
  },

  // ACT II — CLASSROOM MOCKERY & SILENT BRILLIANCE (0:38 - 1:20)
  {
    id: "shot-4",
    actNumber: 2,
    actTitle: "Silence Over Noise",
    shotTitle: "Vanessa's Public Mockery",
    locationTag: "Form 3 Classroom · Morning",
    startTime: 38,
    endTime: 55,
    imageSrc: FILM_SCENES.classroomMockery,
    imageAlt: "Vanessa smirking beside Grace's desk as classmates laugh",
    camera: {
      startScale: 1.04,
      endScale: 1.15,
      startX: 2,
      endX: 0,
      startY: 1,
      endY: 2,
    },
    colorGrade: "classroom-natural",
    mood: "tense",
    ambience: "classroom",
    particles: "none",
    transition: "cut",
  },
  {
    id: "shot-5",
    actNumber: 2,
    actTitle: "Silence Over Noise",
    shotTitle: "Focus on the Work",
    locationTag: "Form 3 Classroom · Desk 4",
    startTime: 55,
    endTime: 68,
    imageSrc: FILM_SCENES.classroomMockery,
    imageAlt: "Grace looking calmly down at her science textbook while ignoring insults",
    camera: {
      startScale: 1.34,
      endScale: 1.46,
      startX: -6,
      endX: -9,
      startY: -7,
      endY: -10,
      blurStart: 2.0,
      blurEnd: 0,
    },
    colorGrade: "classroom-natural",
    mood: "gentle",
    ambience: "classroom",
    particles: "dust",
    transition: "dissolve",
  },
  {
    id: "shot-6",
    actNumber: 2,
    actTitle: "Silence Over Noise",
    shotTitle: "The National Selection",
    locationTag: "Form 3 Classroom · Afternoon",
    startTime: 68,
    endTime: 82,
    imageSrc: FILM_SCENES.classroomMockery,
    imageAlt: "Class reaction as Teacher Mary announces Grace's selection for nationals",
    camera: {
      startScale: 1.22,
      endScale: 1.06,
      startX: -8,
      endX: 2,
      startY: 2,
      endY: 0,
    },
    colorGrade: "classroom-natural",
    mood: "tense",
    ambience: "classroom",
    particles: "none",
    transition: "dissolve",
  },

  // ACT III — JEALOUSY & BETRAYAL (1:22 - 1:58)
  {
    id: "shot-7",
    actNumber: 3,
    actTitle: "Shadows After Prep",
    shotTitle: "Alone in the Dusk Classroom",
    locationTag: "Boarding Wing Classroom · 5:45 PM",
    startTime: 82,
    endTime: 98,
    imageSrc: FILM_SCENES.betrayalTheft,
    imageAlt: "Vanessa alone in the late afternoon classroom staring at Grace's project notebook",
    camera: {
      startScale: 1.03,
      endScale: 1.16,
      startX: 0,
      endX: -4,
      startY: 0,
      endY: 2,
      tiltStart: 0,
      tiltEnd: -0.9,
    },
    colorGrade: "dusk-amber",
    mood: "dark",
    ambience: "silent-dusk",
    particles: "dust",
    transition: "dissolve",
  },
  {
    id: "shot-8",
    actNumber: 3,
    actTitle: "Shadows After Prep",
    shotTitle: "Torn Pages",
    locationTag: "Boarding Wing Classroom · Dusk",
    startTime: 98,
    endTime: 118,
    imageSrc: FILM_SCENES.betrayalTheft,
    imageAlt: "Vanessa angrily tearing pages out of Grace's spiral-bound science project notebook",
    camera: {
      startScale: 1.28,
      endScale: 1.44,
      startX: -6,
      endX: -9,
      startY: -7,
      endY: -10,
      tiltStart: -0.7,
      tiltEnd: 0,
    },
    colorGrade: "dusk-amber",
    mood: "dark",
    ambience: "silent-dusk",
    particles: "dust",
    transition: "cut",
    sfx: { cue: "paper-tear", atTime: 103 },
  },

  // ACT IV — DESPAIR & A FRIEND'S ENCOURAGEMENT (1:58 - 2:40)
  {
    id: "shot-9",
    actNumber: 4,
    actTitle: "Don't Give Up Tonight",
    shotTitle: "Empty Classroom Tears",
    locationTag: "Form 3 Classroom · Evening",
    startTime: 118,
    endTime: 136,
    imageSrc: FILM_SCENES.despairBrian,
    imageAlt: "Grace weeping beside torn notebook scraps in the twilight classroom",
    camera: {
      startScale: 1.28,
      endScale: 1.42,
      startX: 11,
      endX: 12,
      startY: 2,
      endY: 3,
    },
    colorGrade: "twilight-blue",
    mood: "sorrow",
    ambience: "silent-dusk",
    particles: "dust",
    transition: "dissolve",
  },
  {
    id: "shot-10",
    actNumber: 4,
    actTitle: "Don't Give Up Tonight",
    shotTitle: "Brian Offers Hope",
    locationTag: "Form 3 Classroom · Evening",
    startTime: 136,
    endTime: 152,
    imageSrc: FILM_SCENES.despairBrian,
    imageAlt: "Brian leaning gently toward Grace and handing her a clean pen",
    camera: {
      startScale: 1.28,
      endScale: 1.05,
      startX: 8,
      endX: 0,
      startY: 2,
      endY: 0,
    },
    colorGrade: "twilight-blue",
    mood: "sorrow",
    ambience: "silent-dusk",
    particles: "dust",
    transition: "dissolve",
  },
  {
    id: "shot-11",
    actNumber: 4,
    actTitle: "Don't Give Up Tonight",
    shotTitle: "The Pen & The Promise",
    locationTag: "Dormitory Study · Night",
    startTime: 152,
    endTime: 162,
    imageSrc: FILM_SCENES.despairBrian,
    imageAlt: "Close detail of Brian handing Grace a pen beside her torn notes",
    camera: {
      startScale: 1.32,
      endScale: 1.42,
      startX: 1,
      endX: -1,
      startY: -4,
      endY: -6,
      blurStart: 1.5,
      blurEnd: 0,
    },
    colorGrade: "twilight-blue",
    mood: "gentle",
    ambience: "silent-dusk",
    particles: "dust",
    transition: "dissolve",
  },

  // ACT V — NATIONAL FINALS & EXPOSURE (2:42 - 3:20)
  {
    id: "shot-12",
    actNumber: 5,
    actTitle: "From Memory Alone",
    shotTitle: "Standing Before the Judges",
    locationTag: "Main Assembly Hall · Finals Day",
    startTime: 162,
    endTime: 181,
    imageSrc: FILM_SCENES.competitionTriumph,
    imageAlt: "Grace presenting passionately from memory at the wooden podium under spotlights",
    camera: {
      startScale: 1.14,
      endScale: 1.28,
      startX: 7,
      endX: 10,
      startY: 3,
      endY: 4,
    },
    colorGrade: "stage-spotlight",
    mood: "triumph",
    ambience: "hall-applause",
    particles: "sunset",
    transition: "dissolve",
  },
  {
    id: "shot-13",
    actNumber: 5,
    actTitle: "From Memory Alone",
    shotTitle: "First Place & Teacher Mary's Pride",
    locationTag: "Main Assembly Hall · Front Row",
    startTime: 181,
    endTime: 191,
    imageSrc: FILM_SCENES.competitionTriumph,
    imageAlt: "Teacher Mary watching with tears of pride as the hall celebrates Grace's victory",
    camera: {
      startScale: 1.24,
      endScale: 1.04,
      startX: -6,
      endX: 0,
      startY: -2,
      endY: 0,
    },
    colorGrade: "stage-spotlight",
    mood: "triumph",
    ambience: "hall-applause",
    particles: "sunset",
    transition: "dissolve",
    sfx: { cue: "applause-burst", atTime: 182 },
  },
  {
    id: "shot-14",
    actNumber: 5,
    actTitle: "From Memory Alone",
    shotTitle: "Truth & Teacher Mary's Lesson",
    locationTag: "Form 3 Classroom · After Assembly",
    startTime: 191,
    endTime: 204,
    imageSrc: FILM_SCENES.classroomMockery,
    imageAlt: "Vanessa confronted in the classroom as Teacher Mary teaches about jealousy and kindness",
    camera: {
      startScale: 1.18,
      endScale: 1.26,
      startX: 6,
      endX: 3,
      startY: 2,
      endY: 1,
    },
    colorGrade: "classroom-natural",
    mood: "sorrow",
    ambience: "classroom",
    particles: "none",
    transition: "cut",
  },

  // ACT VI — FINAL SCENE IN THE COMPOUND (3:24 - 3:50)
  {
    id: "shot-15",
    actNumber: 6,
    actTitle: "Grace in Golden Light",
    shotTitle: "Vanessa's Apology",
    locationTag: "School Compound · Golden Hour",
    startTime: 204,
    endTime: 215,
    imageSrc: FILM_SCENES.compoundApology,
    imageAlt: "Grace holding her first-place trophy as Vanessa approaches in tears",
    camera: {
      startScale: 1.08,
      endScale: 1.20,
      startX: -1,
      endX: 0,
      startY: 0,
      endY: 2,
    },
    colorGrade: "sunset-finale",
    mood: "grace",
    ambience: "compound-applause",
    particles: "sunset",
    transition: "dissolve",
  },
  {
    id: "shot-16",
    actNumber: 6,
    actTitle: "Grace in Golden Light",
    shotTitle: "The Reply",
    locationTag: "School Compound · Golden Hour",
    startTime: 215,
    endTime: 222,
    imageSrc: FILM_SCENES.compoundApology,
    imageAlt: "Close emotional framing as Grace responds gently to Vanessa",
    camera: {
      startScale: 1.22,
      endScale: 1.28,
      startX: 3,
      endX: 1,
      startY: 2,
      endY: 2,
    },
    colorGrade: "sunset-finale",
    mood: "grace",
    ambience: "compound-applause",
    particles: "sunset",
    transition: "dissolve",
  },
  {
    id: "shot-17",
    actNumber: 6,
    actTitle: "Grace in Golden Light",
    shotTitle: "Slow Zoom-Out & Applause",
    locationTag: "School Compound · Sunset",
    startTime: 222,
    endTime: 230,
    imageSrc: FILM_SCENES.compoundApology,
    imageAlt: "Camera slowly zooming out across the sunlit compound as students applaud Grace",
    camera: {
      startScale: 1.26,
      endScale: 1.0,
      startX: 1,
      endX: 0,
      startY: 2,
      endY: 0,
    },
    colorGrade: "sunset-finale",
    mood: "grace",
    ambience: "compound-applause",
    particles: "sunset",
    transition: "dissolve",
    sfx: { cue: "applause-burst", atTime: 222 },
    closingCredits: true,
  },
];

export const DIALOGUE_SCRIPT: DialogueBeat[] = [
  {
    id: "line-01",
    speaker: "Classmate",
    voiceName: "Puck",
    voiceStyle: "Teenage East African high school student, quiet mocking whisper",
    subtitleText: "Look at her sweater again... didn't she wear that faded one all last term?",
    ttsText: "Look at her sweater again... didn't she wear that faded one all last term?",
    startTime: 14,
    duration: 5.5,
    actingNote: "Muffled corridor snickering from wealthier students.",
  },
  {
    id: "line-02",
    speaker: "Vanessa",
    voiceName: "Zephyr",
    voiceStyle: "Confident, arrogant 16-year-old wealthy African schoolgirl, condescending and sharp",
    subtitleText:
      "Honestly, Grace, did your family borrow that uniform from the lost-and-found? It's embarrassing sitting next to you.",
    ttsText:
      "Honestly, Grace, did your family borrow that uniform from the lost-and-found? It's embarrassing sitting next to you.",
    startTime: 40,
    duration: 7.5,
    actingNote: "Vanessa leans over Grace's desk; nearby students laugh.",
  },
  {
    id: "line-03",
    speaker: "Grace",
    voiceName: "Kore",
    voiceStyle: "Quiet, soft-spoken 16-year-old East African girl, composed inner strength",
    subtitleText: "Let them laugh. Noise cannot write my future.",
    ttsText: "<breath> Let them laugh. Noise cannot write my future.",
    startTime: 56,
    duration: 5.0,
    actingNote: "Eyes lowered calmly onto her chemistry equations.",
  },
  {
    id: "line-04",
    speaker: "Teacher Mary",
    voiceName: "Charon",
    voiceStyle: "Warm yet authoritative 42-year-old East African female teacher, clear classroom projection",
    subtitleText:
      "Class, quiet please. On merit alone, Grace Wanjiku will represent our school at the National Academic Finals.",
    ttsText:
      "Class, quiet please. On merit alone, Grace Wanjiku will represent our school at the National Academic Finals.",
    startTime: 69,
    duration: 7.5,
    actingNote: "Stunned silence spreads across the classroom.",
  },
  {
    id: "line-05",
    speaker: "Vanessa",
    voiceName: "Zephyr",
    voiceStyle: "Jealous, bitter 16-year-old African schoolgirl whispering angrily in an empty room",
    subtitleText: "Grace? Represent the whole school? No. Not her. Not over me.",
    ttsText: "Grace? Represent the whole school? <gasp> No. Not her. Not over me.",
    startTime: 85,
    duration: 6.0,
    actingNote: "Vanessa stares at Grace's thick research notebook in the dusk light.",
  },
  {
    id: "line-06",
    speaker: "Grace",
    voiceName: "Kore",
    voiceStyle: "16-year-old East African girl, heartbroken, trembling voice fighting tears",
    subtitleText:
      "Three months of research... every night in the dormitory... it's all torn apart.",
    ttsText:
      "<breath> Three months of research... every night in the dormitory... it's all torn apart.",
    startTime: 120,
    duration: 6.8,
    actingNote: "Grace breaks down crying over the crumpled pages.",
  },
  {
    id: "line-07",
    speaker: "Brian",
    voiceName: "Puck",
    voiceStyle: "Gentle, sincere 16-year-old East African schoolboy, warm and deeply reassuring",
    subtitleText:
      "Grace, look at me. They tore the paper, not what's inside your head. You know every word of that project. Don't give up.",
    ttsText:
      "Grace, look at me. They tore the paper, not what's inside your head. You know every word of that project. Don't give up.",
    startTime: 137,
    duration: 8.5,
    actingNote: "Brian sits beside her desk and hands her a clean blue pen.",
  },
  {
    id: "line-08",
    speaker: "Grace",
    voiceName: "Kore",
    voiceStyle: "Poised, passionate 16-year-old East African student speaking clearly at a microphone",
    subtitleText:
      "Honourable judges, clean water should never depend on wealth. Every model and calculation lives in my mind—let me show you.",
    ttsText:
      "Honourable judges, clean water should never depend on wealth. Every model and calculation lives in my mind—let me show you.",
    startTime: 164,
    duration: 8.5,
    actingNote: "Grace stands tall without notes; Teacher Mary wipes a proud tear.",
  },
  {
    id: "line-09",
    speaker: "Teacher Mary",
    voiceName: "Charon",
    voiceStyle: "Firm, sorrowful yet compassionate 42-year-old African teacher addressing a student and class",
    subtitleText:
      "Vanessa, someone else's light never dims your own. Jealousy and bullying only shrink the heart that carries them. Choose kindness.",
    ttsText:
      "Vanessa, someone else's light never dims your own. Jealousy and bullying only shrink the heart that carries them. Choose kindness.",
    startTime: 192,
    duration: 8.8,
    actingNote: "After another student exposes the theft, Teacher Mary confronts Vanessa.",
  },
  {
    id: "line-10",
    speaker: "Vanessa",
    voiceName: "Zephyr",
    voiceStyle: "Tearful, humbled 16-year-old African schoolgirl speaking softly with sincere regret",
    subtitleText:
      "Grace... I'm so sorry. I tried to break you because I was afraid of being second. Please forgive me.",
    ttsText:
      "Grace... <breath> I'm so sorry. I tried to break you because I was afraid of being second. Please forgive me.",
    startTime: 205,
    duration: 7.5,
    actingNote: "Tears fall down Vanessa's cheeks as the compound watches quietly.",
  },
  {
    id: "line-11",
    speaker: "Grace",
    voiceName: "Kore",
    voiceStyle: "Warm, gentle, forgiving 16-year-old East African girl with quiet wisdom and poise",
    subtitleText: "Being better than someone doesn't mean making them feel smaller.",
    ttsText: "Being better than someone doesn't mean making them feel smaller.",
    startTime: 215.5,
    duration: 5.5,
    actingNote: "Grace smiles softly holding her award; students burst into applause.",
  },
];
