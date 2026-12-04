import type { StaticImageData } from "next/image";
import backStudy from "@/assets/noid/back-study.webp";
import chestFirstSketches from "@/assets/noid/chest-first-sketches.webp";
import chestIteration from "@/assets/noid/chest-iteration.webp";
import chestSketches from "@/assets/noid/chest-sketches.webp";
import feet from "@/assets/noid/feet.webp";
import filmPoster from "@/assets/noid/film-poster.webp";
import finalPose from "@/assets/noid/final-pose.webp";
import firstPose from "@/assets/noid/first-pose.webp";
import hands from "@/assets/noid/hands.webp";
import headCover from "@/assets/noid/head-cover.webp";
import headVariants from "@/assets/noid/head-variants.webp";
import heroWalking from "@/assets/noid/hero-walking.webp";
import hero from "@/assets/noid/hero.webp";
import poster from "@/assets/noid/poster.webp";
import sculptReview from "@/assets/noid/sculpt-review.webp";

export type Plate = {
  image: StaticImageData;
  alt: string;
  caption?: string;
  /** How much of the row the plate takes on wide screens. Defaults to half. */
  span?: "full" | "half" | "third";
};

export type Clip = { src: string; poster: string; label: string };

type Chapter = {
  id: string;
  title: string;
  body: string;
  plates: readonly Plate[];
  clips?: readonly Clip[];
};

const chapters: readonly Chapter[] = [
  {
    id: "sketch",
    title: "inspired sketch",
    body: "I collected the designs that would steer the idea first: the geometric, utilitarian build of Boston Dynamics' Atlas, the glass and reflections of Apple Vision Pro, the curves in Tesla and Porsche body panels, and the shape of the human body. The first sketch avoids a human face, so that people seeing it for the first time don't feel uneasy. Round eyes make it easier to communicate with and comfortable to look at.",
    plates: [
      {
        image: firstPose,
        alt: "Line drawing of the first NOID concept, standing, with exposed joints and a ribbed abdomen.",
        caption: "Early NOID sketch and pose exploration.",
        span: "half",
      },
    ],
  },
  {
    id: "refine",
    title: "final sketches",
    body: "Ten head variants, then chest after chest that never felt homogeneous. I rethought the basics and settled on simplicity, elegance, homogeneity and a human shape. The new chest first came out too muscular and oversized, so the final sketch is simpler and rounder, and narrower to look more welcoming.",
    plates: [
      {
        image: chestFirstSketches,
        alt: "Three early line drawings of the chest with hard edges and segmented ribs.",
        caption: "Chest and body sketches from the refinement process.",
        span: "full",
      },
      {
        image: chestSketches,
        alt: "Three later line drawings of the chest, rounder and simpler.",
        span: "half",
      },
      {
        image: chestIteration,
        alt: "Line drawing of the chest and shoulders from the front, with a small logo under the sternum.",
        caption: "Chest, one iteration before last.",
        span: "half",
      },
      {
        image: headVariants,
        alt: "Ten shaded studies of the head, each with a different visor and jaw shape.",
        caption: "Head variants.",
        span: "third",
      },
      {
        image: backStudy,
        alt: "Line drawing of the back, with ventilation slots and attachment ports near the shoulders.",
        caption: "Back study: ventilation, and ports for add-ons such as a battery extender.",
        span: "third",
      },
      {
        image: finalPose,
        alt: "Line drawing of the resolved NOID design, standing, with smooth continuous body panels.",
        caption: "The resolved NOID pose.",
        span: "third",
      },
    ],
  },
  {
    id: "sculpt",
    title: "sculpting",
    body: "My drawing couldn't carry the form in space any further, so I moved into ZBrush. The chest was the first part finished. The forearm leaves room for two linear motors that give the wrist two degrees of freedom, the thighs grew to fit theirs, and the knees became almost aerodynamic while housing the two motors that drive the ankle. ZRemesher then took millions of polygons down to a mesh Cinema 4D could open.",
    plates: [
      {
        image: sculptReview,
        alt: "Three stages of the grey ZBrush sculpt side by side, from rough to refined.",
        caption: "NOID's shape developed and reviewed in three dimensions.",
        span: "full",
      },
    ],
  },
  {
    id: "build",
    title: "materializing",
    body: "In Cinema 4D I rebuilt the topology and split the surfaces where parts would join. The head got an interior that fits the main display and sensors, and a second camera at the back. The speaker moved from the neck to the sides of the head, which solved a shape I couldn't model and made the head better. Every finger segment carries a small pad with a tactile sensor.",
    plates: [
      {
        image: headCover,
        alt: "The head without its glass cover: a dark display with radiating light strips around a ring-shaped eye.",
        caption: "Inside the glass head cover.",
        span: "third",
      },
      {
        image: hands,
        alt: "Both hands, palm and back, in brushed metal with dark finger pads.",
        caption: "Hands.",
        span: "third",
      },
      {
        image: feet,
        alt: "The feet from a low angle, each with a separate front and rear sole.",
        caption: "Feet, with separate front and rear soles.",
        span: "third",
      },
    ],
  },
  {
    id: "mechanism",
    title: "mechanism",
    body: "To pose and animate it, I modelled simplified mechanisms for nearly every joint and motor and linked them with inverse kinematics.",
    plates: [],
    clips: [
      {
        src: "/media/noid-mechanism-1.mp4",
        poster: "/media/noid-mechanism-1.jpg",
        label: "Thigh mechanism.",
      },
      {
        src: "/media/noid-mechanism-2.mp4",
        poster: "/media/noid-mechanism-2.jpg",
        label: "Two-motor mechanism in the abdomen.",
      },
    ],
  },
  {
    id: "render",
    title: "rendering",
    body: "Animating and rendering the final humanoid.",
    plates: [
      {
        image: heroWalking,
        alt: "NOID mid-stride, full height.",
        span: "half",
      },
      {
        image: poster,
        alt: "NOID poster: the robot in black against a pale planet, with the N logo and the line “By Pitres Ali”.",
        caption: "The assembled NOID design in its final presentation.",
        span: "half",
      },
    ],
  },
];

/**
 * NOID case study. The chapter text is condensed from Ali's graduation thesis
 * (Czech original), so every claim here is one he made himself.
 */
export const noid = {
  title: "NOID",
  description: "Humanoid robot concept and design",
  facts: [
    { label: "year", value: "2024" },
    { label: "context", value: "Secondary-school graduation thesis" },
    { label: "tools", value: "Photoshop, ZBrush, Cinema 4D" },
  ],
  hero: {
    image: hero,
    alt: "NOID standing, full height: pale grey body panels, black midsection and a black glass face.",
  },
  intro:
    "The goal was to design and model a humanoid robot. NOID is short for humanoid, the name of a fictional company I invented to stand behind it. Before drawing anything I wrote down what that company would value: considered products over quick ones, products as works of art, products that try to show the future.",
  film: {
    src: "/media/noid-film.mp4",
    poster: filmPoster,
    alt: "Title frame of the film: the NOID logo and “Model 1” beside the standing robot.",
    duration: "1:12",
  },
  chapters,
  closing:
    "From the first sketch to the final rendered form, each stage tests how a humanoid can feel intentional without imitating a person. The finished NOID brings those decisions together in a clear, distinctive character.",
};
