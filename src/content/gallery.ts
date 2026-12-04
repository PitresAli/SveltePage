import propTestStick from "@/assets/gallery/prop-test-stick.webp";

/**
 * Bench photos with the notes written beside them. Notes are Ali's, verbatim.
 * Newest first. `project` links an entry to a case study so that page can show it too.
 */
export const gallery = [
  {
    slug: "argo-prop-test-stick",
    title: "Argo prop test stick",
    subtitle: "Propeller performance tester",
    date: "2026-12-01",
    project: "argo",
    image: propTestStick,
    alt: "A workbench with a 3D-printed belt-driven propeller test rig wired to a speed controller and a bench power supply.",
    note: "Designing a thruster prop rig. connects to a alu profile. We want to figure out the generate force x rpm curve. this design is augment of a different design, main thing is that we only had this long belt, so we needed to extend it. though to make it tight, you have to move you need to add slots for the motor to move. the top motor base quuite flexes, i mean alot. and at \"high\" idk what rpms, the belt oscilates crazy. so of course add ribs to the motor base. but we thinking also to add tightening pulleys on the sides. My concern is that this is 3d printed, petg, so its going to just deform, after some use, i local areas. the tightnening pulleys should have some springs to keep it tight, but dont want to really overcomplicate the design, for such a simple thing. I guess it wont be used too much, 1 test for us and then the hydraulics ustav, wants to test their propellers. the main prop bearings are quite bad, smooth but resist spinning, they were in water though. I have no idea what the setup at the ustav looks like and how it we mounted. With the data, we can know what rpms to run the prop, and how much kinda it will eat current, helpful for the experimental V2 thruster.",
  },
] as const;

export type GalleryEntry = (typeof gallery)[number];
