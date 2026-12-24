// Love of Powder: the real content, in one place.
// Both concept sites (powder-day/ and opening-day/) import from here so the words stay identical.
// Rules that apply to everything in this file are in BRAND-GUIDELINES.md.

export const TOKENS = {
  powderWhite: "#FFFFFF",
  morningSnow: "#F3F7FB",
  birchFrost: "#E2EEF7",
  sprayCyan: "#5CC8F2",
  glacierBluebird: "#1496D4",
  alpineSlate: "#475B70",
  hokkaidoNight: "#0D1E31",
  obsidianPeak: "#0B1017",
  greenCruiser: "#1F8A57" // only ever on the green trail symbol
};

export const BIO = "Snow obsessed content curators, genuine enthusiasts bringing powder to the people";

// The approved story. Marlene's own words. Quote whole sentences, exactly as written. Never edit.
export const STORY_LEAD = "Born from a love of skiing. Connected by a love of powder.";
export const STORY = [
  "Love of Powder began in 2018 with a simple idea: share the extraordinary feeling of powder snow and celebrate the people, places and experiences that make skiing and snowboarding so addictive.",
  "Founded by Marlene Kelly, an avid skier with more than 50 resorts around the world behind her, Love of Powder grew from a small Instagram community into an international gathering place for people who share a passion for the mountains.",
  "From the beginning, the vision has been about more than spectacular skiing footage. It's about recognising the talent, creativity and adventures of the people behind it, giving creators a wider audience and celebrating the global snow community.",
  "That vision has since expanded to include original mountain storytelling and video content, with Blaize Kelly bringing his own passion for powder skiing and experiences in Japan to the Love of Powder platform.",
  "Today, Love of Powder is evolving into an independent global brand celebrating powder culture in all its forms.",
  "From deep mountain lines and unforgettable destinations to the people who live for their next snowfall, we're here to share the moments that remind us why we love it.",
  "Wherever there's powder, there's a story worth sharing.",
  "Welcome to Love of Powder."
];

export const LINKS = {
  instagram: { label: "Instagram", handle: "@loveofpowder", url: "https://www.instagram.com/loveofpowder/", note: "Other people's best days, credited every time" },
  facebook: { label: "Facebook", handle: "Love of Powder", url: "https://www.facebook.com/loveofpowder/", note: "Snow stories and community highlights" },
  threads: { label: "Threads", handle: "@loveofpowder", url: "https://www.threads.net/@loveofpowder", note: "Chairlift chat" },
  youtube: { label: "YouTube", handle: "@BlaizeKelly", url: "https://www.youtube.com/@BlaizeKelly", note: "Blaize Kelly's Hokkaido films" },
  linktree: { label: "Linktree", handle: "blaize2k", url: "https://linktr.ee/blaize2k", note: "Everything else from Blaize" }
};

// Films by Blaize Kelly. Always credited "Filmed by Blaize Kelly". The player loads only when someone presses play.
export const FILM_KINDS = { all: "All films", movies: "Full films", storm: "Storm days", trees: "Tree runs", backcountry: "Backcountry" };
export const FILMS = [
  ["2_Iuedf7pn8", "UTSUROI - A Hokkaido Winter (Full Ski Film)", "55:35", "Hokkaido, Japan", "movies"],
  ["2qT3k-gRvTk", "Japan Has THIS Much Snow Already?!", "16:55", "Asahidake, Hokkaido", "storm"],
  ["SuWZCNWakAk", "Are These Japan's Best Tree Runs? | Rusutsu", "35:41", "Rusutsu, Hokkaido", "trees"],
  ["QWxxZeUl7gc", "What Skiing in Niseko Looks Like Right Now", "10:10", "Niseko, Japan", "storm"],
  ["XFl0ioJY_EE", "Skiing Into a Complete Whiteout on Hokkaido's Highest Mountain", "17:11", "Asahidake, Hokkaido", "backcountry"],
  ["HngMKdx2_3g", "What Super El Nino? Skiing Deep Powder in Niseko, Japan", "16:06", "Niseko, Japan", "storm"],
  ["4ifS0euHgJA", "This Mt. Yotei Tour Was a Grind... But Worth It", "14:12", "Mt. Yotei, Hokkaido", "backcountry"],
  ["mZ8K7YCFDDw", "My Fifth Winter Begins in Niseko, Japan", "12:43", "Niseko, Japan", "movies"]
].map(([id, title, length, where, kind]) => ({
  id, title, length, where, kind,
  url: "https://www.youtube.com/watch?v=" + id,
  embed: "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0",
  thumb: "https://i.ytimg.com/vi/" + id + "/maxresdefault.jpg",
  thumbFallback: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
  credit: "Filmed by Blaize Kelly"
}));

export const REGIONS = { japan: "Japan", namerica: "North America", europe: "Europe", ausnz: "Australia & NZ" };
export const RESORTS = [
  ["niseko", "Niseko United", "Hokkaido, Japan", "japan", 1308, "Four resorts around one mountain, night skiing under the lights, and a noodle stop halfway."],
  ["rusutsu", "Rusutsu", "Hokkaido, Japan", "japan", 994, "Three mountains of well-spaced birch and some of the friendliest tree skiing anywhere."],
  ["kiroro", "Kiroro", "Hokkaido, Japan", "japan", 1180, "First in line when the storms roll in off the Sea of Japan."],
  ["furano", "Furano", "Hokkaido, Japan", "japan", 1074, "Colder, drier inland snow, with a proper town at the bottom."],
  ["asahidake", "Asahidake", "Hokkaido, Japan", "japan", 2291, "One ropeway up Hokkaido's highest mountain, steaming vents and no grooming to speak of."],
  ["hakuba", "Hakuba Happo-One", "Nagano, Japan", "japan", 1831, "Big alpine terrain and the 1998 Olympic downhill course."],
  ["nozawa", "Nozawa Onsen", "Nagano, Japan", "japan", 1650, "Ski all day, then walk the village between free public hot springs."],
  ["whistler", "Whistler Blackcomb", "British Columbia, Canada", "namerica", 2284, "Two mountains, one very long gondola between them, and bowls for days."],
  ["revelstoke", "Revelstoke", "British Columbia, Canada", "namerica", 2225, "1,713 metres top to bottom. Your legs will write to you about it."],
  ["sunshine", "Banff Sunshine", "Alberta, Canada", "namerica", 2730, "Skiing along the Continental Divide, with a season that runs into May."],
  ["bigwhite", "Big White", "British Columbia, Canada", "namerica", 2319, "Snow ghosts at the top and a village you ski straight into."],
  ["alta", "Alta", "Utah, USA", "namerica", 3216, "Skiers only, famously light snow, and people who have been coming for forty years."],
  ["jackson", "Jackson Hole", "Wyoming, USA", "namerica", 3185, "The red tram, Corbet's Couloir, and a waffle at the top while you decide."],
  ["palisades", "Palisades Tahoe", "California, USA", "namerica", 2758, "Home of the 1960 Winter Olympics and plenty of steep Sierra character."],
  ["vail", "Vail", "Colorado, USA", "namerica", 3527, "The Back Bowls on a powder morning. Follow the whooping."],
  ["chamonix", "Chamonix", "Haute-Savoie, France", "europe", 3842, "The Aiguille du Midi cable car, then the Vallée Blanche with a guide."],
  ["valdisere", "Val d'Isère and Tignes", "Savoie, France", "europe", 3456, "Miles of high terrain, and lunch that starts earlier than planned."],
  ["zermatt", "Zermatt", "Valais, Switzerland", "europe", 3883, "The Matterhorn in every photo, whether you aimed at it or not."],
  ["verbier", "Verbier", "Valais, Switzerland", "europe", 3330, "Mont Fort from the top, itineraries off the sides."],
  ["engelberg", "Engelberg", "Obwalden, Switzerland", "europe", 3238, "Titlis overhead and the Laub, one enormous open face."],
  ["stanton", "St. Anton am Arlberg", "Tyrol, Austria", "europe", 2811, "A cradle of alpine skiing with a lively walk home."],
  ["are", "Åre", "Jämtland, Sweden", "europe", 1420, "Nordic light, a proper mountain town and waffles in the wind."],
  ["thredbo", "Thredbo", "New South Wales, Australia", "ausnz", 2037, "Australia's highest lifted point and long runs down to the village."],
  ["perisher", "Perisher", "New South Wales, Australia", "ausnz", 2054, "Four resorts joined together, and a train through the mountain to get there."],
  ["fallscreek", "Falls Creek", "Victoria, Australia", "ausnz", 1842, "Snow gums, ski-in lodges and the walk to supper on skis."],
  ["hotham", "Mt Hotham", "Victoria, Australia", "ausnz", 1861, "The village sits on top, so the day starts by skiing down."],
  ["buller", "Mt Buller", "Victoria, Australia", "ausnz", 1805, "Close enough to Melbourne to go because you woke up early."],
  ["treblecone", "Treble Cone", "Wānaka, New Zealand", "ausnz", 2088, "Long, steep and open, with a lake view that ruins concentration."],
  ["mthutt", "Mt Hutt", "Canterbury, New Zealand", "ausnz", 2086, "When the storm lets you up the road, it is worth every bend."]
].map(([id, name, where, region, high, note]) => ({ id, name, where, region, high, note }));

// How Love of Powder shares other people's work. From the brand guide.
export const CREDIT = {
  headline: "The skier gets the credit. Always.",
  rules: [
    "Ask first. Every time.",
    "Name the skier or rider, the person who filmed it and the place.",
    "Say it was shared with permission, because it was.",
    "The logo never goes over someone else's shot."
  ],
  template: ["Skier or rider: @name", "Filmed by: @name", "Where: resort, country", "Shared with permission"]
};

export const BEYOND_THE_ROPES = "Going beyond the ropes? Check the avalanche forecast, carry the kit and go with people who know how to use it.";

// The family trophy. Every trip, one shot glass, chosen because it matches the place.
export const TROPHY = {
  ask: "What's your trophy?",
  story: [
    "Every trip, we bring home one shot glass.",
    "The one that matches the place and tells its story.",
    "There's a long line of them at home now."
  ],
  invite: "Tick the mountains you've skied and start your own shelf.",
  empty: "Not yet. One day.",
  home: { id: "home", name: "Powder Day", where: "The mountain in this game", note: "Earned at the gate, one stamp at a time." },
  draft: true
};

// Words you see on signs at a Japanese ski hill. Used as small labels beside the English, never on their own.
// Standard signage terms, but a native speaker checks them before anything goes public.
export const SIGNS_JA = {
  lift: "リフト",
  gate: "ゲート",
  park: "パーク",
  groomed: "圧雪",
  ungroomed: "非圧雪",
  summit: "山頂",
  closed: "閉鎖中",
  avalancheInfo: "雪崩情報",
  needsNativeCheck: true
};

// The town square: your rider, and how you ride. Every choice is free and none of them changes the riding.
// The colour names and the kit are made up. No brand, no real person's outfit.
export const KIT = {
  rides: [["ski", "Skis"], ["board", "Snowboard"]],
  stances: [["regular", "Left foot forward"], ["goofy", "Right foot forward"]],
  parts: [["jacket", "Jacket"], ["pants", "Trousers"], ["helmet", "Helmet"], ["deck", "Skis", "Board"]],
  colours: [
    ["bluebird", "Bluebird", "#1496D4"], ["torii", "Torii red", "#C2372B"], ["larch", "Larch gold", "#E2A420"], ["moss", "Moss", "#4C7A45"],
    ["plum", "Plum", "#74407A"], ["blossom", "Blossom", "#E78FA9"], ["snow", "Snow", "#EEF3F8"], ["night", "Night", "#111A26"]
  ],
  words: {
    ride: "Choose how you ride",
    same: "Same mountain, your way down.",
    stance: "Which foot leads",
    either: "Neither one is the right one. Go with what feels natural.",
    free: "Every colour is free. None of them makes you faster.",
    quiet: "The square is quiet for now. This game has no chat and no accounts, and your rider lives in this browser only."
  }
};

export const SIGN_OFF = "See you at the next snowfall.";
export const HASHTAGS = ["#loveofpowder", "#powdertothepeople", "#snowobsessed"];
