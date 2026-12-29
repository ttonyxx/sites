// The training plan: phases, sessions, exercises, and the rules that adjust them.
// Pure data and functions, no DOM, so it can be checked from Node.
//
// Loads are stored in pounds relative to bodyweight: -10 = a pulley takes 10 lb off, +40 = 40 lb added.

export const WEEKS = 18;
export const LIGHT_WEEKS = [5, 9, 13];

export const PHASES = [
  {
    id: "test", name: "Test", from: 1, to: 1,
    goal: "Get your numbers. They set the starting weights for everything after.",
    feel: "Two short, hard sessions and one easy one. You should finish the week fresh.",
  },
  {
    id: "base", name: "Base", from: 2, to: 5,
    goal: "Climb a lot of good boulders in your weak styles, and build finger and pulling strength to sharpen later.",
    feel: "Tired but never wrecked. Hard moves may feel a little dull until week 5, which is an easier week.",
  },
  {
    id: "strength", name: "Strength", from: 6, to: 9,
    goal: "Fewer tries on harder moves, with long rests. This is where the one-arm hang gets its main push.",
    feel: "Strong and a bit restless between tries. Week 9 is easier and ends in a retest.",
  },
  {
    id: "power", name: "Power", from: 10, to: 13,
    goal: "Use the strength faster: bigger moves, quicker catches, full commitment on the first try.",
    feel: "Snappy. If you are slow, stop early. Week 13 is easier.",
  },
  {
    id: "links", name: "Link-ups", from: 14, to: 15,
    goal: "Hold tension through the last moves of a long boulder. Two weeks is enough.",
    feel: "Pumped, for the only time in the plan.",
  },
  {
    id: "peak", name: "Peak", from: 16, to: 18,
    goal: "Do less, rest more, and send your projects.",
    feel: "Fresh and impatient. Resist adding work.",
  },
];

export const STYLES = ["Crimps", "Slopers", "Pinches", "Compression", "Big moves", "Tension, bad feet", "Heels and toes"];
export const GRADES = ["V3", "V4", "V5", "V6", "V7", "V8", "V9", "V10", "V11", "V12", "V13"];

export const phaseOf = (week) => PHASES.find((p) => week >= p.from && week <= p.to) || PHASES[0];

// ------------------------------------------------------------------ exercises

const warmFingers = {
  id: "warm", kind: "check", name: "Warm-up", min: 12,
  steps: [
    "5 minutes of anything that gets you warm",
    "Shoulder-blade pulls on a bar, 2 × 8",
    "20 mm edge with your feet on the floor: 5 pulls of 7 seconds, building from light to fairly hard",
  ],
  how: ["If your fingers still feel stiff after the last pull, change the check-in to Stiff and the session adjusts."],
};

const warmBoard = {
  ...warmFingers, min: 20,
  steps: [...warmFingers.steps, "4 to 6 easy boulders, each a little harder, 2 minutes apart"],
};

export const HIPS = {
  id: "hips", kind: "check", name: "Hip mobility", min: 10,
  steps: [
    "90/90 stretch, pushing into the floor: 2 × 30 seconds a side",
    "Frog position, lifting one foot at a time: 2 × 8 a side",
    "High step against the wall without using your hands: 3 × 10 seconds a side",
    "Cossack squats with a pause at the bottom: 2 × 8 a side",
  ],
  how: ["Work at the end of your range. Do not just hang there."],
};

export const EASY_HANGS = {
  id: "easyhangs", kind: "hang", name: "Easy hangs", noLoad: true, sets: 1, on: 10, off: 50, reps: 10, rest: 0, min: 10, easy: true,
  how: [
    "20 mm edge or bigger, feet on the floor the whole time. If you are hanging, you are pulling too hard.",
    "10 seconds on, 50 off, 10 times. Change grip as you like.",
  ],
};

const testHC = {
  id: "t-hc", kind: "test", key: "hc", name: "One-arm hang, half crimp", sides: true, on: 7, rest: 180, min: 18, finger: true,
  how: [
    "20 mm edge, 7 seconds, elbow slightly bent, no swinging.",
    "Take weight off with a pulley if you need it. Start easy and make each try about 5 lb harder.",
    "Stop at 5 tries an arm, or when you slip. Enter the best one.",
  ],
};
const testOpen = {
  id: "t-open", kind: "test", key: "open", name: "One-arm hang, open hand", sides: true, on: 7, rest: 180, min: 14, finger: true,
  how: ["Same edge and time, three fingers, relaxed grip.", "Three or four tries an arm is enough."],
};
const testPull = {
  id: "t-pull", kind: "test", key: "pull", name: "Two-rep max pull-up", rest: 180, min: 16,
  how: ["Two strict reps from a dead hang to chin over the bar.", "Add weight each try. Enter the most you added for two clean reps."],
};

const repeaters = (sets) => ({
  id: "rep", kind: "hang", key: "rep", name: "Repeaters, both hands", sets, on: 7, off: 3, reps: 6, rest: 180, min: sets * 3 + 4, finger: true,
  target: { test: "hc", pct: 1.26, two: true }, step: { lb: 5, kg: 2.5 },
  how: [
    "20 mm edge. 7 seconds on, 3 off, 6 times is one set.",
    "Half crimp for the first half of the sets, open hand for the rest.",
    "The last hang should be hard but never in doubt.",
  ],
});

const oneArm = (sets, note) => ({
  id: "hc", kind: "hang", key: "hc", name: "One-arm hangs, half crimp", sides: true, sets, on: 7, off: 0, reps: 1, rest: 150, min: Math.round(sets * 3.6) + 1, finger: true,
  target: { test: "hc", pct: 0.92 }, step: { lb: 2.5, kg: 1 },
  how: [
    "20 mm edge, 7 seconds an arm, elbow slightly bent, shoulder pulled down.",
    "Finish each hang sure you had 2 more seconds in you.",
    note || "Weaker arm first. If it is more than 5% behind, give it one extra set.",
  ],
});

const openHand = (sets) => ({
  id: "open", kind: "hang", key: "open", name: "One-arm hangs, open hand", sides: true, sets, on: 7, off: 0, reps: 1, rest: 150, min: sets * 4, finger: true,
  target: { test: "open", pct: 0.9 }, step: { lb: 2.5, kg: 1 },
  how: ["Same edge, three fingers, relaxed grip.", "Two good sets, then move on."],
});

const fastPulls = (sets) => ({
  id: "fast", kind: "hang", key: "fast", name: "Fast finger pulls", noLoad: true, sides: true, sets, on: 3, off: 12, reps: 3, rest: 120, min: sets * 4, finger: true,
  how: [
    "20 mm edge you can pull on with your feet on the floor.",
    "Go from nothing to everything as fast as you can, hold 3 seconds, let go.",
    "Three pulls a hand is one set. Stop when they feel slower.",
  ],
});

const pull6 = (sets, keep) => ({
  id: "pull6", kind: "load", key: "pull6", name: "Weighted pull-ups", sets, reps: 6, rest: 180, min: sets * 4,
  target: { test: "pull", rm: 0.78 }, step: { lb: 5, kg: 2.5 },
  how: ["Dead hang to chin over the bar.", "Leave 2 reps in the tank.", ...(keep ? ["You are past your pull-up goal, so this is just enough to hold it."] : [])],
});
const pull3 = (sets, keep) => ({
  id: "pull3", kind: "load", key: "pull3", name: "Heavy pull-ups", sets, reps: 3, rest: 210, min: sets * 4,
  target: { test: "pull", rm: 0.87 }, step: { lb: 5, kg: 2.5 },
  how: ["Strict reps, as fast as the weight lets you.", "Leave 1 or 2 reps in the tank.", ...(keep ? ["You are past your pull-up goal, so this is just enough to hold it."] : [])],
});
const contrast = (sets) => ({
  id: "contrast", kind: "load", key: "pull3", name: "Heavy, then fast pull-ups", sets, reps: 3, rest: 240, min: sets * 5,
  target: { test: "pull", rm: 0.84 }, step: { lb: 5, kg: 2.5 },
  how: ["3 heavy reps. Rest 45 seconds. Then 3 bodyweight reps as fast and high as you can.", "That is one set. Stop when the fast ones slow down."],
});

const dips = (sets, reps) => ({
  id: "dips" + reps, kind: "load", key: "push" + reps, name: "Dips or overhead press", sets, reps, rest: 120, min: sets * 3,
  step: { lb: 5, kg: 2.5 },
  how: ["Pick one and stay with it so the numbers mean something.", "Leave 2 reps in the tank. Good for mantles and happy shoulders."],
});
const legRaise = (sets) => ({
  id: "raise", kind: "load", key: "raise", name: "Hanging leg raises", noLoad: true, sets, reps: 8, rest: 90, min: sets * 2,
  how: ["Toes to the bar if you can, knees to elbows if not. No swinging."],
});
const lever = (sets) => ({
  id: "lever", kind: "load", key: "lever", name: "Front lever hold", noLoad: true, sets, secs: 8, rest: 120, min: sets * 3,
  how: ["The hardest version you can hold flat for 8 seconds: tuck, one leg, straddle or full."],
});
const legs = (sets) => ({
  id: "split", kind: "load", key: "split", name: "Split squats", sets, reps: 6, eachSide: true, rest: 90, min: sets * 3, step: { lb: 5, kg: 2.5 }, opt: true,
  how: ["Back foot on a bench. Slow down, fast up."],
});
const hams = (sets) => ({
  id: "hams", kind: "load", key: "hams", name: "Hamstring curls", noLoad: true, sets, reps: 6, rest: 90, min: sets * 2, opt: true,
  how: ["Slow Nordic lowers or curls with your heels on a ball. This is your heel-hook strength."],
});
const shoulders = {
  id: "cuff", kind: "load", key: "cuff", name: "Band external rotations", noLoad: true, sets: 2, reps: 15, eachSide: true, rest: 45, min: 4, opt: true,
  how: ["Light band, elbow at your side, slow."],
};
const lockoff = (sets) => ({
  id: "lock", kind: "load", key: "lock", name: "One-arm lock-offs", sides: true, sets, secs: 5, rest: 150, min: sets * 3, step: { lb: 5, kg: 2.5 },
  how: ["Hold 5 seconds with the elbow at 90 degrees, on a bar. Use a pulley to take weight off."],
});
const pinch = (sets) => ({
  id: "pinch", kind: "hang", key: "pinch", name: "Pinch block lifts", sides: true, sets, on: 7, off: 0, reps: 1, rest: 90, min: sets * 3, finger: true, step: { lb: 2.5, kg: 1 }, opt: true, abs: true,
  how: ["Wide block, thumb working, 7 seconds a hand just off the floor."],
});
const jumps = (sets) => ({
  id: "jump", kind: "load", key: "jump", name: "Box jumps", noLoad: true, sets, reps: 4, rest: 90, min: sets * 2, opt: true,
  how: ["From sitting, jump as high as you can. Step down."],
});

// Charlie Schreiber's six drills, free in the Crimpd app.
export const DRILLS = {
  project: {
    name: "Tension project", min: 15,
    how: ["Make up a boulder on open-hand holds that spits you off the moment your feet stop working.", "Load your feet before you reach."],
  },
  footwork: {
    name: "Footwork project", min: 20,
    how: ["Off the board, on a normal wall. Make a boulder using at least two of: heel by your hand, heel upside down, deep drop knee, pressing with the feet.", "Repeat until it feels controlled, not just sent."],
  },
  activation: {
    name: "Tension activation", min: 15,
    how: ["Find a long move where your foot cuts. Shorten the reach until it stays on.", "Then work back out to the full distance."],
  },
  trainers: {
    name: "Tension trainers", min: 15,
    how: ["Three steep boulders of your own, each harder, that need your toes pulling the whole time.", "Repeat them each week. When they feel easy, make harder ones."],
  },
  velocity: {
    name: "Fast deadpoints", min: 15,
    how: ["Start with both hands on a jug and drive from the legs to a hold near your full reach.", "4 or 5 a side, 3 minutes apart. Stop the moment you lose speed."],
  },
  heels: {
    name: "Heel trainers", min: 20,
    how: ["Three boulders built around heel hooks, at different distances and angles, each harder.", "Pull with the hamstring. Do not just rest on the rubber."],
  },
};
const drill = (id) => ({ id: "d-" + id, kind: "drill", rest: 180, ...DRILLS[id] });

const climb = (o) => ({ id: "climb", kind: "climb", board: true, ...o });

// --------------------------------------------------------------------- sessions

// Grades move with the "hardest TB2 grade you have sent lately" setting (level).
function sessionsForWeek(week, ctx) {
  const L = ctx.level;
  const g = (a, b) => (b === undefined ? `V${L + a}` : `V${L + a} to V${L + b}`);
  const phase = phaseOf(week);
  const i = week - phase.from;
  const at = (arr) => arr[Math.min(i, arr.length - 1)];
  const keep = ctx.pullTrack === "keep";
  const P = (n) => (keep ? 2 : n);

  switch (phase.id) {
    case "test":
      return {
        a: { title: "Test fingers and pull", rpe: 8, type: "fingers", aim: "Find your best numbers while you are fresh.", blocks: [warmFingers, testHC, testOpen, testPull] },
        b: {
          title: "Test every style", rpe: 8, type: "board", aim: "Find out which kinds of climbing hold you back.",
          blocks: [warmBoard, climb({
            name: "One boulder per style", grade: g(-2, 0), count: 7, tries: 3, rest: 180, min: 50,
            how: ["Pick one boulder for each of the seven styles, all at the same grade.", "Log each one with its style, sent or not.", "Your two weakest styles become the focus of the next four weeks."],
          })],
        },
        c: {
          title: "Easy climbing", rpe: 5, type: "board", aim: "Move well, stay fresh for week 2.",
          blocks: [warmFingers, climb({ name: "Easy boulders", grade: g(-5, -3), count: 10, tries: 1, rest: 90, min: 30, how: ["Quiet feet, relaxed hands. Nothing that makes you try hard."] }), HIPS],
        },
      };

    case "base": {
      const s = {
        a: {
          title: "Weak-style board", rpe: 7, type: "board", weak: true, aim: "Good repeats in the styles you avoid.",
          blocks: [warmBoard, climb({
            name: "Boulders in your weak styles", grade: g(-3, -1), count: at([6, 7, 8, 5]), tries: 3, rest: 150, min: 50,
            how: ["Choose boulders you can do in one to three tries.", "On a mirrored board, do each one on both sides.", "If a foot cuts by accident, do it again clean."],
          })],
        },
        b: {
          title: "Fingers and pulling", rpe: 8, type: "fingers", aim: "Build finger and pulling strength with plenty of sets.",
          blocks: [warmFingers, repeaters(at([3, 4, 4, 3])), pull6(P(at([3, 4, 4, 3])), keep), dips(at([3, 3, 3, 2]), 8), legRaise(at([3, 3, 3, 2]))],
        },
        c: {
          title: "Board intervals", rpe: 7, type: "board", aim: "Recover faster between hard boulders.",
          blocks: [warmBoard, drill(at(["activation", "trainers", "trainers", "trainers"])), {
            id: "emom", kind: "interval", board: true, name: "One boulder every 2:30", every: 150, sets: at([12, 14, 16, 10]), grade: g(-4, -2), min: Math.round(at([12, 14, 16, 10]) * 2.5),
            how: ["Start a new boulder each time the timer sounds. The rest is whatever time is left.", "Mix styles. Hold on only as hard as you need to.", "Falling a lot? Drop a grade."],
          }],
        },
      };
      if (!LIGHT_WEEKS.includes(week)) s.d = {
        title: "Footwork and project tries", rpe: 8, type: "board", aim: "The things a flat board never teaches, then a few hard tries.",
        blocks: [warmBoard, drill(at(["footwork", "heels", "footwork"])), climb({
          name: "Hard boulders", grade: g(-1, 0), count: 3, tries: 5, rest: 240, min: 35,
          how: ["Two or three boulders, up to five tries each.", "Stop when your tries get worse, even if there is time left."],
        }), legs(3), hams(3), shoulders],
      };
      return s;
    }

    case "strength":
      if (week === 9) return {
        a: { title: "Easy board", rpe: 6, type: "board", aim: "Shed fatigue before the retest.", blocks: [warmBoard, climb({ name: "Smooth boulders", grade: g(-3, -1), count: 5, tries: 2, rest: 180, min: 25, how: ["Boulders you know you can do. Leave wanting more."] })] },
        b: { title: "Retest fingers and pull", rpe: 8, type: "fingers", aim: "See what the first half gave you. New numbers set the second half.", blocks: [warmFingers, testHC, testOpen, testPull] },
        c: { title: "Short limit board", rpe: 8, type: "board", aim: "A few very good tries while you are rested.", blocks: [warmBoard, climb({ name: "Limit boulders", grade: g(0, 1), count: 2, tries: 4, rest: 300, min: 35, how: ["Two boulders, four tries each at most.", "Full rests. Walk away while you still feel strong."] })] },
      };
      return {
        a: {
          title: "Limit board", rpe: 9, type: "board", aim: "The most important session of the week: very hard moves, fully rested.",
          blocks: [warmBoard, climb({
            name: "Limit boulders", grade: g(0, 1), count: 3, tries: 5, rest: 300, min: 55,
            how: ["Two or three boulders you cannot do yet, up to five tries each.", "Rest the full 5 minutes. It will feel too long.", "Stop when you get worse at moves you had already done."],
          })],
        },
        b: {
          title: "One-arm hangs and heavy pulling", rpe: 8, type: "fingers", aim: "Push the one-arm hang and your top-end pull.",
          blocks: [warmFingers, oneArm(at([4, 5, 5])), openHand(2), pull3(P(4), keep), dips(3, 5), lever(3)],
        },
        c: {
          title: "Two to four hard moves", rpe: 8, type: "board", aim: "Moves harder than any whole boulder you can climb.",
          blocks: [warmBoard, drill("project"), climb({
            name: "Short sequences", grade: "your limit", count: 4, tries: 4, rest: 240, min: 40,
            how: ["Make up three or four sequences of 2 to 4 moves. Copy the crux of an outdoor project if you have one.", "Up to four tries each. Your feet stay on, or it does not count."],
          })],
        },
        d: {
          title: "Steady climbing and lock-offs", rpe: 7, type: "board", aim: "Climb well under your limit, then fill gaps.",
          blocks: [warmBoard, climb({ name: "Clean boulders", grade: g(-2, -1), count: 7, tries: 2, rest: 180, min: 35, how: ["First or second try, with quiet feet."] }), lockoff(3), pinch(3), hams(3), shoulders],
        },
      };

    case "power": {
      const s = {
        a: {
          title: "Fast board", rpe: 9, type: "board", aim: "Big moves at full speed.",
          blocks: [warmBoard, drill("velocity"), climb({
            name: "Dynamic boulders", grade: g(0, 2), count: at([3, 3, 3, 2]), tries: 4, rest: 300, min: at([40, 40, 40, 28]),
            how: ["Pick boulders with one big or fast move.", "Go all in on the first try. No feeler tries.", "Four tries each at most, 5 minutes apart."],
          })],
        },
        b: {
          title: "Fast fingers and pulling", rpe: 8, type: "fingers", aim: "Turn strength into speed, and hold on to the one-arm hang.",
          blocks: [warmFingers, fastPulls(at([4, 4, 4, 3])), oneArm(2, "Two good sets keep what you built. Do not chase more here."), contrast(at([3, 4, 4, 2])), jumps(3)],
        },
        c: {
          title: "Project day", rpe: 9, type: "board", aim: "One or two boulders you really want.",
          blocks: [warmBoard, climb({
            name: "Projects", grade: `${g(1)} and up`, count: 2, tries: at([6, 6, 6, 4]), rest: 360, min: at([55, 55, 55, 35]),
            how: ["One or two projects. Six minutes between real tries.", "Film two or three tries. Look at hip height, when your feet push, and where your eyes are.", "Stop fresh."],
          })],
        },
      };
      if (!LIGHT_WEEKS.includes(week)) s.d = {
        title: "First-try day", rpe: 7, type: "board", aim: "Read, commit, send.",
        blocks: [warmBoard, climb({
          name: "New boulders", grade: g(-2, 0), count: 7, tries: 2, rest: 240, min: 45,
          how: ["Boulders you have never tried. Two tries each, then move on.", "Take a minute to picture every hand and foot before you start."],
        }), dips(2, 8), shoulders],
      };
      return s;
    }

    case "links":
      return {
        a: {
          title: "Four-by-fours", rpe: 8, type: "board", aim: "Keep your feet on when your arms are done.",
          blocks: [warmBoard, {
            id: "4x4", kind: "load", key: "4x4", board: true, noLoad: true, name: "Four boulders in a row", sets: at([3, 4]), reps: 4, unit: "boulders", rest: 300, grade: g(-4, -3), min: at([30, 40]),
            how: ["Four boulders back to back with almost no rest. That is one set.", "Pick ones you could do on a bad day, in different styles.", "If you fall apart in set 2, drop a grade."],
          }],
        },
        b: { title: "Short strength", rpe: 7, type: "fingers", aim: "Just enough to hold on to your strength.", blocks: [warmFingers, oneArm(3, "Short and crisp. You should leave with energy."), fastPulls(2), pull3(2, keep), lever(3)] },
        c: {
          title: "Long boulders", rpe: 8, type: "board", aim: "Finish 8 to 12 move boulders tired.",
          blocks: [warmBoard, climb({ name: "Long boulders", grade: g(-2, -1), count: at([6, 7]), tries: 2, rest: 180, min: 45, how: ["Boulders of 8 to 12 moves, or two linked together.", "Only 3 minutes between them. Breathe out on the last moves."] })],
        },
        d: {
          title: "Project or go outside", rpe: 8, type: "board", aim: "Find out what your projects feel like now.",
          blocks: [warmBoard, climb({ name: "Projects", grade: g(0, 1), count: 2, tries: 5, rest: 300, min: 50, how: ["Pick the projects you want to send in the last three weeks."] })],
        },
      };

    default: { // peak
      const send = (min, aim) => ({
        title: "Send day", rpe: 8, type: "board", aim,
        blocks: [warmBoard, climb({
          name: "Your projects", grade: `${g(1)} and up`, count: 2, tries: 5, rest: 420, min: min - 25,
          how: ["One or two boulders, 7 minutes between real tries.", "Stop after an hour, sent or not. Fresh skin is worth more than another try."],
        })],
      });
      const primer = {
        title: "Short primer", rpe: 5, type: "fingers", aim: "Stay sharp without getting tired. Skip it if you feel flat.",
        blocks: [warmFingers, fastPulls(2), oneArm(2, "Only two sets."), climb({ name: "Easy boulders", grade: g(-5, -3), count: 5, tries: 1, rest: 120, min: 12, how: ["Smooth and quick."] })],
      };
      if (week === 18) return {
        a: send(80, "Your best shot. Rest two days before it if you can."),
        b: send(75, "One more go, or something new."),
        c: { title: "Final test", rpe: 8, type: "fingers", aim: "See how far you came. Then take a week off.", blocks: [warmFingers, testHC, testOpen, testPull] },
      };
      return { a: send(80, "Less climbing, better tries."), b: primer, c: send(80, "Outside if the weather is good.") };
    }
  }
}

export function outdoorSession(ctx, slot) {
  return {
    ...(slot || {}), outdoor: true, type: "outside", title: "Climb outside", min: 150, rpe: 8,
    aim: "Counts as your board session.",
    blocks: [
      { ...warmBoard, steps: ["Walk in, then 5 minutes of easy movement", "A few pulls on a portable edge, or on good holds with your feet on the ground", "4 to 6 easy boulders, each a little harder"] },
      climb({
        name: "Outside", grade: "anything", rest: 300, min: 120, where: "Outside",
        how: ["Hardest thing first, while your skin is good.", "Film the move that stops you, so you can copy it on the board.", "Stop when your skin or your tries get worse."],
      }),
    ],
  };
}

// The whole program in order. perWeek 3 leaves out every fourth session.
export function buildProgram(ctx = {}) {
  const c = { level: 9, perWeek: 4, pullTrack: "build", ...ctx };
  const out = [];
  for (let week = 1; week <= WEEKS; week++) {
    const s = sessionsForWeek(week, c);
    for (const slot of ["a", "b", "c", "d"]) {
      if (!s[slot] || (slot === "d" && c.perWeek === 3)) continue;
      const min = Math.round((s[slot].blocks.reduce((a, b) => a + (b.min || 0), 0) * 1.08) / 5) * 5; // a little extra for changing over
      out.push({ id: `w${week}${slot}`, week, slot, phase: phaseOf(week).id, light: LIGHT_WEEKS.includes(week), ...s[slot], min });
    }
  }
  return out;
}

// --------------------------------------------------------------------- check-in

const NO_FINGER_WORK = [dips(3, 8), legs(3), legRaise(3), HIPS].map((b) => ({ ...b, id: "alt-" + b.id, opt: false }));

// Changes today's blocks to match how you feel. These are common-sense rules, not measured thresholds.
export function adapt(blocks, check = {}) {
  const { fingers, energy } = check;
  let out = blocks.map((b) => ({ ...b }));
  if (energy === "flat") {
    out = out.map((b) => {
      if (b.kind === "climb" && b.count > 2) return { ...b, count: Math.max(2, Math.round(b.count * 0.67)), note: "Fewer boulders today" };
      if (b.kind === "interval") return { ...b, sets: Math.round(b.sets * 0.7), note: "Fewer rounds today" };
      if ((b.kind === "load" || b.kind === "hang") && b.sets > 2) return { ...b, sets: b.sets - 1, note: "One set less today" };
      return b;
    });
  }
  if (fingers === "stiff") {
    let swapped = false;
    out = out.flatMap((b) => {
      if (b.kind === "test" && b.finger) return [{ ...b, dropped: "Test when your fingers feel good" }];
      if (b.finger) {
        if (swapped) return [{ ...b, dropped: "Stiff fingers" }];
        swapped = true;
        return [{ ...b, dropped: "Swapped for easy hangs" }, { ...EASY_HANGS, id: "alt-hangs", note: "In place of today's hangs" }];
      }
      if (b.kind === "climb" || b.kind === "interval" || b.board) return [{ ...b, note: "One grade easier, open hands, no small crimps" }];
      return [b];
    });
  }
  if (fingers === "sore") {
    const have = new Set(out.map((b) => b.key));
    out = out.map((b) => (b.finger || b.board || b.kind === "drill" ? { ...b, dropped: "Sore fingers" } : b));
    out = out.map((b) => (b.id === "warm" ? { ...b, steps: ["5 minutes of anything that gets you warm", "Shoulder-blade pulls on a bar, 2 × 8"], how: [] } : b));
    out.push(...NO_FINGER_WORK.filter((b) => !b.key || !have.has(b.key)));
  }
  return out;
}

// --------------------------------------------------------------- loads and tests

export const KG = 0.45359237;
export const stepLb = (step, unit) => (unit === "kg" ? (step?.kg ?? 1) / KG : step?.lb ?? 2.5);
export function roundLoad(lb, step, unit) {
  const s = stepLb(step, unit);
  return Math.round(lb / s) * s;
}

export const latestTest = (tests, key) => tests.filter((t) => t.key === key).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.at || 0) - (a.at || 0)))[0];
export const pctBW = (load, bw) => (bw > 0 && Number.isFinite(load) ? ((bw + load) / bw) * 100 : null);

// First load for an exercise, worked out from your latest test.
export function loadFromTest(block, tests, bw, unit) {
  const t = block.target;
  if (!t || !(bw > 0)) return null;
  const test = latestTest(tests, t.test);
  if (!test) return null;
  const tbw = test.bw || bw;
  const r = (x) => roundLoad(x, block.step, unit);
  if (t.rm) return { w: r(((tbw + test.w) / 0.95) * t.rm - bw) }; // 2-rep max is roughly 95% of a single
  const arms = [test.l, test.r].filter(Number.isFinite);
  if (!arms.length) return null;
  if (t.two) return { w: Math.max(0, r((tbw + arms.reduce((a, b) => a + b, 0) / arms.length) * t.pct - bw)) };
  const side = (v) => (Number.isFinite(v) ? r((tbw + v) * t.pct - bw) : null);
  return { l: side(test.l), r: side(test.r) };
}

// What to use today, given earlier sessions. history: newest first, [{ sets:[{l,r,w}], feel }]
export function suggestLoad(block, history, tests, bw, unit) {
  if (block.noLoad) return { source: "none" };
  const last = history[0];
  if (last && last.sets?.length) {
    const top = last.sets[last.sets.length - 1];
    const prev = history[1]?.sets?.at(-1);
    const same = prev && ["l", "r", "w"].every((k) => (prev[k] ?? null) === (top[k] ?? null));
    let dir = 0;
    if (last.feel === "easy") dir = 1;
    else if (last.feel === "hard") dir = -1;
    else if (last.feel === "right" && same && history[1].feel === "right") dir = 1;
    const s = stepLb(block.step, unit) * dir;
    const mv = (v) => (Number.isFinite(v) ? v + s : v ?? null);
    return { l: mv(top.l), r: mv(top.r), w: mv(top.w), source: "last", dir };
  }
  const t = loadFromTest(block, tests, bw, unit);
  return t ? { ...t, source: "test", dir: 0 } : { source: "none" };
}

export function pullTrack(tests, bw, goal) {
  const t = latestTest(tests, "pull");
  if (!t || !goal) return "build";
  return pctBW(t.w, t.bw || bw) >= goal ? "keep" : "build";
}

// -------------------------------------------------------------------- schedule

export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parse = (s) => new Date(s + "T12:00:00");
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

// Dates for the sessions still to do. A missed day never breaks anything: the next session just moves to today.
export function project(program, done, { today, startDate, lastDate, rhythm }) {
  const left = program.filter((s) => !done[s.id]);
  const max = (a, b) => (a > b ? a : b);
  const days = rhythm?.type === "days" && rhythm.days?.length ? rhythm.days : null;
  const onDay = (d) => { if (!days) return d; let x = d; while (!days.includes(parse(x).getDay())) x = addDays(x, 1); return x; };
  let cur = max(today, startDate || today);
  if (lastDate) cur = max(cur, addDays(lastDate, days ? 1 : 2));
  const out = {};
  for (const s of left) {
    cur = onDay(cur);
    out[s.id] = cur;
    cur = addDays(cur, days ? 1 : 2);
  }
  return out;
}

// ---------------------------------------------------------------------- timers

// Turns an exercise into a list of timed steps. mark = the set that is finished when the step ends.
export function hangSteps(block, fromSet = 0) {
  const out = [];
  const sides = block.sides ? ["Left", "Right"] : [null];
  for (let s = fromSet; s < block.sets; s++) {
    sides.forEach((side, si) => {
      out.push({ t: "ready", s: s === fromSet && si === 0 ? 8 : si ? 15 : 5, label: "Get ready", side });
      for (let r = 0; r < block.reps; r++) {
        const lastRep = r === block.reps - 1;
        const step = { t: "work", s: block.on, label: block.easy ? "Pull gently" : "Hang", side, sub: block.reps > 1 ? `${r + 1} of ${block.reps}` : "" };
        if (lastRep && si === sides.length - 1) step.mark = s;
        out.push(step);
        if (!lastRep && block.off) out.push({ t: "rest", s: block.off, label: "Off", side, short: block.off <= 5 });
      }
    });
    if (s < block.sets - 1 && block.rest) out.push({ t: "rest", s: Math.max(5, block.rest - 5), label: "Rest", sub: `Set ${s + 2} of ${block.sets} next` });
  }
  return out;
}

export function intervalSteps(block, fromSet = 0) {
  const out = [{ t: "ready", s: 5, label: "Get ready" }];
  for (let s = fromSet; s < block.sets; s++) out.push({ t: "work", s: block.every, label: "Climb, then rest", sub: `Round ${s + 1} of ${block.sets}`, mark: s, long: true });
  return out;
}
