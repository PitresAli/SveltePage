// Converts a binary STL exported from CAD into a small, web-ready GLB:
// welds duplicate vertices, simplifies, smooths normals and meshopt-compresses.
//
//   node scripts/convert-model.mjs <input.stl> <output.glb> [--ratio=0.5]
//
// Run it again whenever a new hull iteration is exported, e.g.
//   node scripts/convert-model.mjs ~/cad/V0P6.stl public/models/argo-hull.glb
import { readFile } from "node:fs/promises";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { meshopt, simplify, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [input, output] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const ratio = Number(process.argv.find((arg) => arg.startsWith("--ratio="))?.split("=")[1] ?? 0.5);

if (!input || !output || !(ratio > 0 && ratio <= 1)) {
  console.error("usage: node scripts/convert-model.mjs <input.stl> <output.glb> [--ratio=0.5]");
  console.error("--ratio is the share of triangles to keep, above 0 and up to 1.");
  process.exit(1);
}

/** Binary STL: 80-byte header, uint32 triangle count, then 50 bytes per triangle. */
function readStlPositions(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const triangles = buffer.byteLength >= 84 ? view.getUint32(80, true) : 0;
  if (triangles === 0 || 84 + triangles * 50 !== buffer.byteLength) {
    throw new Error("Not a binary STL with triangles in it (ASCII STL is not supported, re-export as binary).");
  }
  const positions = new Float32Array(triangles * 9);
  for (let tri = 0; tri < triangles; tri++) {
    const offset = 84 + tri * 50 + 12; // skip the facet normal
    for (let i = 0; i < 9; i++) positions[tri * 9 + i] = view.getFloat32(offset + i * 4, true);
  }
  if (!positions.every(Number.isFinite)) throw new Error("The STL contains coordinates that are not numbers.");
  if (!hasSurface(positions)) throw new Error("The STL has no surface: every triangle is collapsed to a line or point.");
  return positions;
}

/** True if at least one triangle has area (its two edges are not parallel). */
function hasSurface(positions) {
  for (let i = 0; i < positions.length; i += 9) {
    const ab = [0, 1, 2].map((k) => positions[i + 3 + k] - positions[i + k]);
    const ac = [0, 1, 2].map((k) => positions[i + 6 + k] - positions[i + k]);
    const cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    if (Math.hypot(...cross) > 0) return true;
  }
  return false;
}

/** Centre the model on the origin and scale its longest side to 2 units. */
function normalise(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const axis = i % 3;
    min[axis] = Math.min(min[axis], positions[i]);
    max[axis] = Math.max(max[axis], positions[i]);
  }
  const size = max.map((value, axis) => value - min[axis]);
  if (Math.max(...size) === 0) throw new Error("The STL has no extent: every vertex is in the same place.");
  const scale = 2 / Math.max(...size);
  for (let i = 0; i < positions.length; i++) {
    const axis = i % 3;
    positions[i] = (positions[i] - (min[axis] + max[axis]) / 2) * scale;
  }
  return size;
}

/**
 * Area-weighted smooth vertex normals. gltf-transform's own `normals()` only
 * produces flat shading, which makes a curved hull look faceted.
 */
function smoothNormals() {
  return (document) => {
    for (const mesh of document.getRoot().listMeshes()) {
      for (const primitive of mesh.listPrimitives()) {
        const position = primitive.getAttribute("POSITION").getArray();
        const indices = primitive.getIndices().getArray();
        const normal = new Float32Array(position.length);
        for (let i = 0; i < indices.length; i += 3) {
          const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
          const ab = [0, 1, 2].map((k) => position[b + k] - position[a + k]);
          const ac = [0, 1, 2].map((k) => position[c + k] - position[a + k]);
          const face = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
          for (const vertex of [a, b, c]) for (let k = 0; k < 3; k++) normal[vertex + k] += face[k];
        }
        for (let i = 0; i < normal.length; i += 3) {
          const length = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
          for (let k = 0; k < 3; k++) normal[i + k] /= length;
        }
        const buffer = document.getRoot().listBuffers()[0];
        primitive.setAttribute("NORMAL", document.createAccessor().setType("VEC3").setArray(normal).setBuffer(buffer));
      }
    }
  };
}

const positions = readStlPositions(await readFile(input));
const size = normalise(positions);

const document = new Document();
const buffer = document.createBuffer();
const position = document.createAccessor().setType("VEC3").setArray(positions).setBuffer(buffer);
const primitive = document.createPrimitive().setAttribute("POSITION", position);
const mesh = document.createMesh("hull").addPrimitive(primitive);
document.createScene().addChild(document.createNode("hull").setMesh(mesh));

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
document.createExtension(EXTMeshoptCompression).setRequired(true);

await document.transform(
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.0005 }),
  smoothNormals(),
  meshopt({ encoder: MeshoptEncoder, level: "high" }),
);

// Check the result before touching the output file, so a bad export never replaces a good model.
const triangles = (mesh.listPrimitives()[0]?.getIndices()?.getCount() ?? 0) / 3;
if (triangles === 0) throw new Error("Nothing was left after simplifying. Try a higher --ratio.");

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
await io.write(output, document);

console.log(
  `${output}: ${triangles.toLocaleString()} triangles, source size ${size.map((v) => v.toFixed(1)).join(" × ")}`,
);
