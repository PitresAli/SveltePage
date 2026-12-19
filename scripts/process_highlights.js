import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const imagesDir = path.resolve(__dirname, '../public/images/NewFrontPage');

const files = [
    { name: 'Highlight TL.png', suffix: 'TL', x: 0, y: 0 }, // Top-Left quadrant
    { name: 'Highlight TR.png', suffix: 'TR', x: 1, y: 0 }, // Top-Right quadrant
    { name: 'Highlight BL.png', suffix: 'BL', x: 0, y: 1 }, // Bottom-Left quadrant
    { name: 'Highlight BR.png', suffix: 'BR', x: 1, y: 1 }  // Bottom-Right quadrant
];

async function processHighlights() {
    console.log('Starting highlight processing...');

    for (const file of files) {
        const inputPath = path.join(imagesDir, file.name);
        const outputPath = path.join(imagesDir, `Highlight_${file.suffix}_trimmed.png`);

        if (!fs.existsSync(inputPath)) {
            console.error(`❌ File not found: ${file.name}`);
            continue;
        }

        try {
            const image = sharp(inputPath).rotate();
            const metadata = await image.metadata();

            // 1. Calculate Quadrant Dimensions
            const quadW = Math.floor(metadata.width / 2);
            const quadH = Math.floor(metadata.height / 2);
            const left = file.x * quadW;
            const top = file.y * quadH;

            // 2. Process: Extract Quadrant -> Trim Transparency -> Save
            try {
                // Attempt to extract quadrant
                await image
                    .clone()
                    .extract({ left, top, width: quadW, height: quadH })
                    .trim()
                    .toFile(outputPath);

                const newMeta = await sharp(outputPath).metadata();
                console.log(`✅ ${file.suffix}: Cropped & Trimmed -> ${newMeta.width}x${newMeta.height} px`);

            } catch (extractError) {
                console.warn(`⚠️  Extraction failed for ${file.name} (maybe already cropped?): ${extractError.message}`);
                console.log(`   Attempting to just trim the full image...`);

                // Fallback: Just trim the original image
                await sharp(inputPath)
                    .rotate()
                    .trim()
                    .toFile(outputPath);

                const newMeta = await sharp(outputPath).metadata();
                console.log(`✅ ${file.suffix}: Trimmed Only -> ${newMeta.width}x${newMeta.height} px`);
            }

        } catch (error) {
            console.error(` Error processing ${file.name}:`, error);
        }
    }
    console.log('Processing complete.');
}

processHighlights();
