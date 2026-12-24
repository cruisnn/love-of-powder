// Every line a player can read in "A day on the mountain", and where each one came from.
//
//   S  read from shared/safety.js when the page runs. Never retyped here, so it cannot drift.
//   C  read from shared/content.js when the page runs.
//   R  a practical fact from a named public source. The number is that source's place in the project's source list.
//   P  stage directions and small talk with no factual claim. The wording gets refined later.
//
// Rules, same as shared/safety.js:
//   - No avalanche advice is written in this file. If a beat needs one, it reads it from shared/safety.js.
//   - The mountain has no name. The rider is "you". The partner is a stand-in called by PARTNER below.
//   - Nothing here describes a real person's day. Those words come from that person or not at all.
//   - HELD lists lines the research suggests but shared/safety.js does not carry yet. They are not shown.
//
// Open the page with ?words to see every line beside its tag, and whether each S and C line still matches its file.

export const PARTNER = "Jo";            // a stand-in name
const J = PARTNER;

const P = (t) => ({ t, from: "P" });
const R = (t, n) => ({ t, from: "R", n });

export const HELD = [
  { beat: 4, about: "Keeping a camera, phone or radio away from a transceiver, with distances.", why: "Avalanche advice. Research source 31 (avalanche.org) has it, shared/safety.js does not." },
  { beat: 8, about: "Hear every worry. Any one person can say no.", why: "Group decision advice from an avalanche course field book (research source 34). shared/safety.js does not carry it." },
  { beat: 9, about: "The group check: everyone sends, everyone searches, leader last.", why: "Avalanche advice. Research sources 29 and 30 have it, shared/safety.js does not." },
  { beat: 10, about: "Cracks shooting out from your skis as a warning sign.", why: "Avalanche advice. Research source 33 has it, shared/safety.js does not." },
  { beat: 3, about: "A transceiver is worn on the body, not packed.", why: "No sourced line yet." }
];

export function words(safety, content) {
  const S = (t) => ({ t, from: "S" }), C = (t) => ({ t, from: "C" });
  const st = Object.fromEntries(safety.STATIONS.map((s) => [s.id, s]));
  const H = safety.HONEST;

  return {
    ui: {
      name: P("A day on the mountain"),
      sub: P("You and a partner, one January day, a volcano with no name on the sign."),
      rule: P("The day is a success when everyone gets home. The top is optional."),
      start: P("Start the day"), resume: P("Pick the day back up"), again: P("Start a new day"),
      skip: P("Skip this bit"), on: P("Carry on"), out: P("Village"), stampNew: P("New stamp on your card"),
      stampHad: P("You already had this stamp"), stampNone: P("No stamp this time. The hut will still be there."),
      minutes: P("About 15 minutes with the ride down. It saves after every part, and every part can be skipped."),
      rideName: P("The ride down"), rideOut: P("Back to the day"), rideWait: P("Goggles down. The mountain is on its way.")
    },
    kinds: {
      clear: P("clear"), closing: P("cloud coming in"), knee: P("clear, and a sore knee")
    },
    1: {
      title: P("The kettle"), intro: [P("Half past four. The stove is out and the window is black.")],
      ask: P("Three small jobs before anyone speaks."),
      stove: P("The stove catches. The kettle starts to tick."), skins: P("Skins off the rail. Dry, and warm from the night."),
      partner: P(`${J}, one eye open: "Is it still snowing?"`), done: [P("Tea first. Then the plan.")],
      hot: { stove: P("Light the stove"), skins: P("Take the skins off the rail"), partner: P(`Wake ${J}, gently`) }
    },
    2: {
      title: P("Last night's news"), intro: [P("Yesterday's bulletin is still on the table.")],
      head: P("Yesterday's bulletin"), made: S(H.made),
      wind: { clear: P("Wind: light, north-west. Cloud lifting through the morning."), closing: P("Wind: north-west and building. Cloud lowering onto the upper mountain from late morning."), knee: P("Wind: light, north-west. Cloud lifting through the morning.") },
      today: S(st.forecast.points[0]),
      ask: P("Pencil in a turn-back time."), times: ["11:00", "12:00"], vague: P("We'll see how we feel"),
      vagueSay: P(`${J} taps the table. "Pick a time now, while we're warm and thinking straight."`),
      planB: P("Plan B, in pencil: if the top is in cloud, we turn at the powder line and ride the trees."),
      done: [S(st.forecast.points[1])]
    },
    3: {
      title: P("Pack the bag"), intro: [P("The bag is by the door."), S(st.kit.ask)],
      open: P("Pack the bag"), done: [P("Packed. Zip, clip, done.")]
    },
    4: {
      title: P("The camera's share"), intro: [P("What's left of the bag belongs to the camera, and to whatever you can't do without.")],
      ask: P("Room for three more."),
      items: [
        { id: "lens", name: P("Second lens"), why: P("For the close shot, later.") },
        { id: "flask", name: P("Flask of tea"), why: P("Heavy. Worth it.") },
        { id: "gloves", name: P("Spare gloves"), why: P("Somebody's hands always get wet.") },
        { id: "tripod", name: P("Small tripod"), why: P("For the shot with both of you in it.") },
        { id: "battery", name: P("Spare battery"), why: P("Inside pocket, next to you.") },
        { id: "onigiri", name: P("Four onigiri"), why: P("Two each. Non-negotiable, some would say.") }
      ],
      full: P("That's three. The bag will not take a fourth."), isIn: P("In the bag"), done: [P("It closes. Just.")]
    },
    5: {
      title: P("Dig out the car"), intro: [P("The car is a white shape where the car was.")],
      ask: P("Eight good scoops. Where do you start?"),
      hot: { exhaust: P("The exhaust"), doors: P("The doors"), roof: P("The roof") },
      first: R(`${J}: "Exhaust first. A blocked pipe sends the fumes into the car."`, 41),
      left: P("scoops left"), clear: P("clear"), done: [P("Engine on. The heater has opinions.")]
    },
    6: {
      title: P("A window of dawn"), intro: [P("The glass is frosted solid.")],
      ask: P("Scrape it. Wide strokes. Drag, tap, or press Scrape."), scrape: P("Scrape"), pour: P("Pour the flask over it"),
      poured: P("It freezes white before it reaches the wipers."),
      why: R("Hot water on frozen glass can crack it, and what runs off freezes again. Scrape.", 39),
      done: [P("There's the mountain. No name on any sign from here.")]
    },
    7: {
      title: P("The drive"), intro: [P("Blown snow across the road. The arrows overhead mark its edge.")],
      ask: P("Roll on when you can see the next arrow. Wait when you can't."), roll: P("Roll on"),
      see: P("You can see the arrow."), white: P("White. You can't see it."), wait: P("Ease off. Wait for the arrow."),
      // No closed gate board on this drive. Showing "closed" and then carrying on up a mountain would teach the wrong thing.
      bulletin: P("Car park. Today's bulletin has just come in."), read: P("Read today's bulletin"),
      rope: P("And the rope by the road."), rules: P("Read the rope rules"),
      done: [P("Read. Folded. In the door pocket.")]
    },
    8: {
      title: P("Say it out loud"), intro: [P("Boots on. Before anyone moves: the route, the turn-back time, and who gets the message."), S(st.partner.points[3])],
      quiet: P(`${J} has gone quiet.`), askJ: P(`Ask ${J}`), move: P("Get moving"),
      moveSay: P(`${J}: "Hang on. Can I say something first?"`),
      fine: P(`${J}: "Nothing. Just cold. Thanks for asking."`),
      knee: P(`${J}: "My knee's not right. I'm fine for the trees. I'm not sure about the top."`),
      veto: P(`You: "Then the plan is the trees, unless you say otherwise."`),
      open: P("Talk it through"), done: [P("Said, heard, agreed.")]
    },
    9: {
      title: P("The check"), intro: [P("Last thing before the skin track."), P(`${J} has hidden a transceiver in the snow by the car.`)],
      open: P("Find it"), done: [S(st.beacon.points[2])]
    },
    10: {
      title: P("The long climb"), intro: [P("Skins on. Hours of this, and it's the best part.")],
      ask: P("Keep a pace you could talk at. Tap with the breath, or press Steady."), step: P("Step"), steady: P("Steady"), steadyOn: P("Steady, on"),
      looks: [
        [P("Birches. Snow slides off a branch somewhere behind you.")],
        [S(st.partner.points[2])],
        [P("The trees thin out. The wind finds you.")]
      ],
      gloves: { yes: P(`${J}'s gloves are soaked through. You hand over the spare pair.`), no: P(`${J}'s gloves are soaked through. You swap one each. Cold hands, both of you.`) },
      fast: P("Too quick. Your back is damp, and the next stop will be colder."),
      names: [P("In the birches"), P("Thinning trees"), P("Open slope")],
      done: [P("Drink. Eat something. Look up.")]
    },
    11: {
      title: P("The powder line"), intro: [P("Above here, the snow in this game goes hard and wind-scoured. The good snow is below you.")],
      ask: P("Up, or home?"), up: P("Up, to the rim"), home: P("Home, by the good snow"),
      clock: P("The clock"), sky: P("The sky"), partner: P(J), now: "11:20",
      early: P("before your turn-back time"), late: P("past your turn-back time"),
      skyClear: P("Clear to the top."), skyClosing: P("The top has gone into cloud."),
      jFine: P("Moving well."), jKnee: P("Favouring that knee."),
      noCloud: P("The top has gone into cloud. Plan B was written for this."),
      noKnee: [P(`${J} looks at the top, then at you. "Not on this knee."`), S(st.partner.points[0])],
      noLate: P(`${J} holds up a watch. You both wrote the time down this morning.`),
      goUp: [P("An hour more, on crampons for the last of it.")], goHome: [P("Skins off here. Nobody argues.")]
    },
    12: {
      rim: { title: P("The rim"), intro: [P("The rim, and a crater full of quiet."), P("Nobody says anything for a while.")] },
      turn: { title: P("The turn"), intro: [P("The better snow is right here.")] },
      tea: { yes: P("Tea from the flask, too hot to drink."), no: P(`No flask today. ${J} shares a cold onigiri.`) },
      damp: P("Your damp back goes cold fast. Jacket on."),
      look: P("Take it in"), back: P("Tap anywhere to come back"), done: [P("Then down.")]
    },
    13: {
      title: P("The way down"), intro: [S(st.partner.points[1]), P(`${J} drops first. You film.`)],
      ask: P("Pick your angle, then press the shutter."),
      angles: [
        { id: "wide", name: P("Wide, from above") },
        { id: "below", name: P("From below") },
        { id: "close", name: P("Close"), needs: "lens", locked: P("Needs the second lens") }
      ],
      shutter: P("Shutter"), got: P("Got it."), swap: P(`Then you ride, and ${J} films you. Same rule.`),
      headline: C(content.CREDIT.headline), template: content.CREDIT.template.map(C),
      credit: { rider: P(J), filmed: P("You"), where: P("A mountain with no name on the sign") },
      // Your own run is the real mountain. The deep snow opens to a full stamp card, the same rule as the gate.
      stamps: P("stamps on your card"),
      rideFull: P("Every stamp is on your card, so the deep snow is open to you."),
      ridePart: P("The deep snow stays shut until the card is full, so today you take the marked way down."),
      on: {
        ski: P("You ride on skis. The Town square in the village has a snowboard and your colours, if you would rather."),
        board: P("You ride on your snowboard, the way you set it up in the Town square.")
      },
      drop: P("Drop in"), noRide: P("Skip the ride"),
      runs: { gate: P("The deep snow"), groomed: P("The marked way") },
      rode: P(`Down. ${J} got all of it.`), rideCut: P("You pulled up early. The day carries on."),
      stats: { head: P("Down"), time: P("Time"), top: P("Top speed"), drop: P("Dropped") },
      done: [P("Both names on it.")]
    },
    14: {
      title: P("Home"), intro: [P("Down. Boots off. Three last things.")],
      hot: { message: P(`Message "We're down"`), skins: P("Hang the wet skins"), camera: P("Leave the camera in its bag") },
      message: [P(`Sent: "We're down."`), S(st.partner.points[3])], skins: P("Wet skins back on the rail."),
      camera: R("The camera stays in its bag until it warms up. Cold glass fogs in a warm room.", 47),
      done: [P("That's the day.")]
    },
    end: {
      title: P("Everyone came home"), rim: P("You stood on the rim."), turn: P("You turned at the powder line."),
      same: P("Neither is the better day."),
      honest: [S(H.game), S(H.course), S(H.made)], never: S(H.never),
      training: P("Real training"), diary: P("Today"),
      labels: { kind: P("The day"), time: P("Turn-back time"), bag: P("In the bag"), shot: P("The shot"), ride: P("Your run"), none: P("nothing extra"), on: { ski: P("on skis"), board: P("on a snowboard") } },
      stamps: P("stamps on your card"), hut: P("The rest are in the hut by the gate.")
    }
  };
}

// Walks every line and checks each S and C line is still word for word in its file.
export function audit(W, safety, content) {
  const texts = (mod) => { const out = new Set(); const walk = (v) => { if (typeof v === "string") out.add(v); else if (v && typeof v === "object") Object.values(v).forEach(walk); }; walk(mod); return out; };
  const inS = texts(safety), inC = texts(content), rows = [];
  const walk = (v, path) => {
    if (!v || typeof v !== "object") return;
    if (typeof v.t === "string" && v.from) { rows.push({ path, t: v.t, from: v.from, n: v.n, ok: v.from === "S" ? inS.has(v.t) : v.from === "C" ? inC.has(v.t) : true }); return; }
    for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(W, "");
  return rows;
}
