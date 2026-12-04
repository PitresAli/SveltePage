/**
 * ARGO case study. Challenges and design passes are listed in display order;
 * add an entry to either list and the page lays it out.
 */
export const argo = {
  title: "ARGO",
  description: "Underwater ROV, team project",
  lead: "Underwater ROV being developed as a platform for exploration, research, tracking.",
  body: [
    "ARGO is the underwater ROV our team designs, builds, and breaks in the water. It started as a pile of frames and motors, and every decision on it has been fought over at a pool, in a tank, or under a deadline.",
    "It is built to go deep into the Hranice Abyss. It doesn't have a rooted design, so it was a great challenge to design how it looked and worked, and I'm still working on new iterations, from the construction to the electronics.",
  ],
  statement: "This page holds the work being done and challenges being solved. mostly by me :^)",
  hull: {
    model: "/models/argo-hull.glb",
    version: "v0.5",
    /** Bounding box of the CAD export, in millimetres: length, width, height. */
    size: "604 × 441 × 209 mm",
  },
  challenges: [
    {
      id: "ballast-trim",
      title: "Ballast and trim",
      area: "buoyancy",
      body: "Getting the ROV to sit level in the water — no nose-down, no corking. Weight placement plus foam, tuned until it holds a hover with the cameras level.",
    },
    {
      id: "electronics-bay-seal",
      title: "Sealing the electronics bay",
      area: "sealing",
      body: "The bay that holds the brain has to survive the pressure it is rated for. O-rings, dry-testing, and one very tense pool test before it stayed dry.",
    },
    {
      id: "thruster-placement",
      title: "Thruster placement",
      area: "propulsion",
      body: "Where the thrusters sit decides how the ROV moves. Vectoring them so it can strafe and hold position without fighting its own wash.",
    },
    {
      id: "hull-structure",
      title: "Hull structure",
      area: "construction",
      body: "The frame has to be light enough to fly and tough enough to take a bad landing. Rebuilt twice — the second frame survives pool walls.",
    },
    {
      id: "camera-feed",
      title: "Camera and live feed",
      area: "electronics",
      body: "A camera that sees underwater, and a feed that reaches the surface without lagging. Shielding, grounding, and a lot of cable routing.",
    },
    {
      id: "control-loop",
      title: "Control loop",
      area: "software",
      body: "The ROV holds depth and heading by itself now. A PID that was tuned in the pool, re-tuned after every hull change, and is due another pass.",
    },
    {
      id: "acoustic-telemetry",
      title: "Acoustic telemetry",
      area: "software",
      body: "Wireless underwater link communicating over ultrasonic frequencies to receive depth and heading telemetry without a physical tether snagging on seabed topography.",
    },
    {
      id: "power-distribution",
      title: "Power distribution",
      area: "electronics",
      body: "Managing high-surge thruster currents alongside noise-isolated 5V logic rails to eliminate ground bounce and brownouts during aggressive vertical maneuvers.",
    },
  ],
  designs: [
    {
      id: "first-hull-sketch",
      title: "First hull sketch",
      date: "2026-01-15",
      body: "The very first idea of the frame, drawn before anything was bought. Most of it was thrown away — a few angles survived.",
    },
    {
      id: "thruster-layout",
      title: "Thruster layout pass",
      date: "2026-02-02",
      body: "Deciding the vectoring layout. This pass moved the rear pair outward for stability, and it worked on the first pool test.",
    },
    {
      id: "sealing-pass",
      title: "Sealing pass",
      date: "2026-03-11",
      body: "The electronics bay layout with the seal surfaces called out. This pass moved the connectors so the O-rings had a continuous seat.",
    },
    {
      id: "final-assembly-layout",
      title: "Final assembly layout",
      date: "2026-04-30",
      body: "Everything as it fits today. Not final — just the newest arrangement, likely to change after the next competition.",
    },
  ],
} as const;
