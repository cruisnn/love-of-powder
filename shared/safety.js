// What Powder Day teaches before it opens the gate.
//
// Where this came from: the primary sources listed in SOURCES. Nothing here was written from memory.
//
// Rules for anyone editing:
// 1. Add nothing unless a primary source in SOURCES says it. If in doubt, leave it out.
// 2. The game never says anyone is safe. Off-piste is never fully safe, and a game is not training.
// 3. Read DO_NOT_SAY before writing any line a player will see.
// 4. No survival percentages and no "you have N minutes" countdown claims.
// 5. We say "backcountry" or "beyond the gate". The resort in the game is never named.
// 6. Anything marked [JP] came from a Japanese source in translation. A native speaker checks it before it goes public.

export const SOURCES = {
  nisekoRules: { name: "Niseko Rules", by: "Niseko Town and the Niseko resorts", url: "https://www.niseko.ne.jp/en/niseko-rules/" },
  nisekoSystem: { name: "Niseko's backcountry system explained", by: "Niseko Town", url: "https://www.niseko.ne.jp/en/news/nisekos-backcountry-system-explained/" },
  jan7: { name: "7 Steps to Avalanche Safety", by: "Japan Avalanche Network", url: "https://nadare.jp/7steps/", note: "[JP]" },
  jan7rescue: { name: "7 Steps, step 7: companion rescue", by: "Japan Avalanche Network", url: "https://nadare.jp/7steps/step07.html", note: "[JP]" },
  gear: { name: "Avalanche tutorial: get the gear", by: "avalanche.org", url: "https://avalanche.org/avalanche-tutorial/get-the-gear.php" },
  forecast: { name: "Avalanche tutorial: get the forecast", by: "avalanche.org", url: "https://avalanche.org/avalanche-tutorial/get-the-forecast.php" },
  travel: { name: "Avalanche tutorial: travel safely", by: "avalanche.org", url: "https://avalanche.org/avalanche-tutorial/travel-safely.php" },
  rescue: { name: "Companion rescue", by: "avalanche.org", url: "https://avalanche.org/avalanche-encyclopedia/human/companion-rescue/" },
  searchPhases: { name: "Phases in an avalanche search", by: "ICAR, the International Commission for Alpine Rescue", url: "https://www.alpine-rescue.org/articles/1681--phases-in-an-avalanche-search-recommendation-009-2008-updated-2025" },
  scaleNA: { name: "North American Public Avalanche Danger Scale", by: "avalanche.org", url: "https://avalanche.org/avalanche-encyclopedia/human/resources/north-american-public-avalanche-danger-scale/" },
  scaleEU: { name: "Avalanche danger scale", by: "European Avalanche Warning Services", url: "https://www.avalanches.org/standards/avalanche-danger-scale/" },
  slope: { name: "Slope angle", by: "avalanche.org", url: "https://avalanche.org/avalanche-encyclopedia/terrain/slope-characteristics/slope-angle/" },
  deepSnow: { name: "Deep snow and tree well safety", by: "deepsnowsafety.org", url: "https://deepsnowsafety.org/what-is-a-snow-immersion-suffocation/" },
  tripPlan: { name: "Make a trip plan", by: "Avalanche Canada, Avy Savvy", url: "https://avysavvy.avalanche.ca/en-ca/make-a-trip-plan" }
};

// The honest frame. These lines go at the start of the gate check, on the gate itself and at the end.
export const HONEST = {
  never: "Mountains are never 100% safe.",                       // quoted from the Niseko Rules
  neverSource: "nisekoRules",
  game: "This is a game, not avalanche training.",
  course: "If it makes you curious, take a real course with real people in real snow.",
  open: "An open gate is permission, not a promise.",
  closed: "Closed means closed. Ski something else today.",
  done: "Five stamps. You know what to ask now. That's a start, nothing more.",
  made: "The forecast, the mountain and the day in this game are made up. The lessons are not."
};

// The five stamps, in the order the stamp card shows them. Each is earned by doing something, not by reading.
export const STATIONS = [
  {
    id: "kit",
    title: "Pack the bag",
    ask: "Three things go in before anything else. Which three?",
    points: [
      "Everyone in the group carries a transceiver, a probe and a shovel. All three, every time.",
      "Carrying them is half of it. Knowing how to use them is the other half.",
      "The kit doesn't make the snow any safer. It's there so your friends can find you and dig you out."
    ],
    must: ["transceiver", "probe", "shovel"],
    items: [
      { id: "transceiver", name: "Transceiver", why: "Sends a signal your friends can follow, and follows theirs." },
      { id: "probe", name: "Probe", why: "Finds exactly where under the snow someone is." },
      { id: "shovel", name: "Shovel", why: "Gets them out. Avalanche debris sets hard and dense, so hands are not enough." },
      { id: "thermos", name: "Flask of tea", why: "A good idea. Not one of the three." },
      { id: "camera", name: "Camera", why: "Bring it. Not one of the three." },
      { id: "map", name: "Trail map", why: "Handy. Not one of the three." },
      { id: "snack", name: "Onigiri", why: "Always. Not one of the three." },
      { id: "gloves", name: "Spare gloves", why: "You'll be glad of them. Not one of the three." }
    ],
    sources: ["gear", "jan7", "nisekoRules"]
  },
  {
    id: "forecast",
    title: "Read today's board",
    ask: "Today's avalanche information is on the board. Read it before you decide anything.",
    points: [
      "Check today's avalanche information before you go. Today's, not yesterday's.",
      "It's where the day starts, not where the thinking stops.",
      "Low danger is not no danger.",
      "Level 3, Considerable, sounds like the middle of the scale. It isn't. It means dangerous conditions, and about half of the avalanche deaths in Europe happen at level 3.",
      "Most slab avalanches start on slopes of about 30 to 45 degrees, and they can run out onto flatter ground below."
    ],
    sources: ["forecast", "scaleNA", "scaleEU", "slope", "jan7"]
  },
  {
    id: "partner",
    title: "Find a partner",
    ask: "You don't go through the gate alone.",
    points: [
      "Never go alone.",
      "One at a time on any slope that could slide.",
      "Keep your partner in sight. In deep snow and around trees, people get stuck head first with no avalanche at all.",
      "Tell someone where you're going and when you'll be back.",
      "If a friend is buried, minutes matter and your group is the rescue. Start searching yourselves."
    ],
    sources: ["travel", "deepSnow", "tripPlan", "rescue", "jan7rescue"]
  },
  {
    id: "beacon",
    title: "Find the beacon",
    ask: "There's a transceiver buried in the practice patch behind the hut. Find it.",
    points: [
      "The order is always the same: signal search, coarse search, fine search, probe, shovel.",
      "The fine search starts about 3 metres out. That's where you slow right down.",
      "A drill in a game is not practice. Real practice is your own transceiver, real snow, and someone who can teach you."
    ],
    sources: ["rescue", "searchPhases", "jan7rescue"]
  },
  {
    id: "rules",
    title: "Know the gate rules",
    ask: "Last one. The rules of the rope and the gate.",
    points: [
      "Leave the resort only through an open gate.",
      "Never duck a rope.",
      "Closed means closed. The gate will be there tomorrow.",
      "An open gate is permission, not a promise. Mountains are never 100% safe.",
      "If you need rescuing out there, it may cost you. Niseko, for one, publishes a minimum of ¥100,000."
    ],
    sources: ["nisekoRules", "nisekoSystem"]
  }
];

// The five search steps, in order. Names only, plus the one distance the sources agree on.
// More detail belongs to a real course, not a game.
export const SEARCH_FIRST = "Before anyone searches: pick a leader, check the slope is safe to step onto, and count heads."; // Avy Savvy, companion rescue
export const SEARCH_STEPS = [
  { id: "signal", name: "Signal search", line: "Switch to search and cover ground until you pick up a signal." },
  { id: "coarse", name: "Coarse search", line: "Follow the signal in. The distance should keep falling." },
  { id: "fine", name: "Fine search", line: "From about 3 metres, slow right down and find the lowest reading.", from: 3 },
  { id: "probe", name: "Probe", line: "Probe until you find them." },
  { id: "shovel", name: "Shovel", line: "Dig." }
];

// The North American public danger scale: five levels. The chip colours are the official ones and are used
// only as small chips on the forecast board. The orange and red are outside the brand palette on purpose:
// changing an official warning colour would be wrong.
// "advice" is the scale's own travel advice wording.
export const DANGER_SCALE = [
  { level: 1, name: "Low", chip: "#50B848", ink: "#0B1017", advice: "Generally safe avalanche conditions. Watch for unstable snow on isolated terrain features.", ours: "Low danger is not no danger." },
  { level: 2, name: "Moderate", chip: "#FFF200", ink: "#0B1017", advice: "Heightened avalanche conditions on specific terrain features. Evaluate snow and terrain carefully; identify features of concern.", ours: "Heightened is the word to notice." },
  { level: 3, name: "Considerable", chip: "#F7941E", ink: "#0B1017", advice: "Dangerous avalanche conditions. Careful snowpack evaluation, cautious route-finding and conservative decision-making essential.", ours: "Not the middle. Dangerous." },
  { level: 4, name: "High", chip: "#ED1C24", ink: "#FFFFFF", advice: "Very dangerous avalanche conditions. Travel in avalanche terrain not recommended.", ours: "Stay inside the ropes." },
  { level: 5, name: "Extreme", chip: "#231F20", ink: "#FFFFFF", advice: "Avoid all avalanche terrain.", ours: "Nobody goes." }
];

// One short line per chairlift ride. Each is either from the brand guide or from the list above.
export const LIFT_TALK = [
  "First powder day? Expect to fall over. We all did.",
  "Going beyond the ropes? Check the avalanche forecast, carry the kit and go with people who know how to use it.",
  "Transceiver, probe, shovel. All three, every time.",
  "Level 3 sounds like the middle of the scale. It isn't.",
  "Closed means closed. The gate will be there tomorrow.",
  "Keep your partner in sight in the trees.",
  "Low danger is not no danger.",
  "The forecast is where the day starts, not where the thinking stops.",
  "Tell someone where you're going and when you'll be back.",
  "Mountains are never 100% safe. That's from the people who run the gates.",
  "One at a time on anything that could slide."
];

// Real training and real forecasts. The game points here and stops.
export const TRAINING = [
  { name: "7 Steps to Avalanche Safety", by: "Japan Avalanche Network", where: "Japan", url: "https://nadare.jp/7steps/", kind: "read" },
  { name: "Avalanche Night", by: "Japan Avalanche Network", where: "Japan", url: "https://nadare.jp/seminars-training/avalanch-night.html", kind: "talk" },
  { name: "Basic Safety Camp", by: "Japan Avalanche Network", where: "Japan", url: "https://nadare.jp/seminars-training/basic_safetycamp.html", kind: "course" },
  { name: "AvSAR Basic", by: "Japan Avalanche Network", where: "Japan", url: "https://nadare.jp/seminars-training/avsar-basic.html", kind: "course" },
  { name: "Avalanche Skills Training 1", by: "Avalanche Canada", where: "Canada", url: "https://avalanche.ca/en/training", kind: "course" },
  { name: "Avy Savvy", by: "Avalanche Canada", where: "Online, free", url: "https://avysavvy.avalanche.ca/en-ca", kind: "read" },
  { name: "AIARE 1", by: "American Institute for Avalanche Research and Education", where: "USA", url: "https://avtraining.org/aiare-level-1/", kind: "course" },
  { name: "Avalanche tutorial", by: "avalanche.org", where: "Online, free", url: "https://avalanche.org/avalanche-tutorial/", kind: "read" },
  { name: "Know Before You Go", by: "kbyg.org", where: "Online, free", url: "https://kbyg.org", kind: "read" },
  { name: "White Risk", by: "SLF, Switzerland", where: "Online", url: "https://whiterisk.ch/en/knowledge", kind: "read" }
];
export const FORECASTS = [
  { name: "Niseko Avalanche Information", where: "Niseko, Japan", url: "https://niseko.nadare.info/" },
  { name: "Avalanche information", by: "Japan Avalanche Network", where: "Japan", url: "https://nadare.jp/snow/avalanche_information.html" },
  { name: "Avalanche forecasts", by: "avalanche.org", where: "USA", url: "https://avalanche.org/" },
  { name: "Avalanche forecasts", by: "Avalanche Canada", where: "Canada", url: "https://avalanche.ca/" },
  { name: "European avalanche warning services", by: "EAWS", where: "Europe", url: "https://www.avalanches.org/" }
];

// Lines the game must never say, in any wording. For writers and reviewers, never shown to players.
export const DO_NOT_SAY = [
  "Checklist complete: you are now safe",
  "The gate is open, so it's safe",
  "Green means go / Level 1 is safe",
  "Level 3 is medium",
  "You have 15 minutes / 18 minutes",
  "Any personal survival percentage",
  "A beacon keeps you safe / an airbag will save you",
  "Slopes under 30 degrees are safe",
  "The trees protect you",
  "Tracks mean it's safe",
  "Shouting causes avalanches",
  "Call for rescue and wait",
  "Rescue is free in Japan / rescue always costs ¥100,000",
  "A pit check proves the slope is safe",
  "This game trains you",
  "Anything that treats a forecast as a guarantee",
  "Any real accident or real gate closure"
];

// Still unknown. Do not paper over these in the game.
export const UNKNOWNS = [
  "Whether working beacon checkers stand at gates in Hokkaido. The one in the game is a game prop and never claims to be a real resort feature.",
  "How rescue insurance is worded for visitors.",
  "The [JP] lines need a native speaker's check before anything goes public."
];
