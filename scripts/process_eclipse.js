import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const imagesDir = path.resolve(__dirname, '../public/images/NewFrontPage');
const inputFile = 'Ellipse.png';
const outputFile = 'Ellipse_cropped.png';

async function processEclipse() {
    console.log('Starting Eclipse processing...');

    const inputPath = path.join(imagesDir, inputFile);
    const outputPath = path.join(imagesDir, outputFile);

    if (!fs.existsSync(inputPath)) {
        console.error(`❌ File not found: ${inputFile}`);
        return;
    }

    try {
        const image = sharp(inputPath);
        const metadata = await image.metadata();
        console.log(`Original size: ${metadata.width}x${metadata.height}`);

        // Simple trim: automatically removes transparency from all sides
        await image
            .trim()
            .toFile(outputPath);

        const newMetadata = await sharp(outputPath).metadata();
        console.log(`✅ ${inputFile}: Trimmed -> ${newMetadata.width}x${newMetadata.height} px`);
        console.log(`Saved to: ${outputFile}`);

    } catch (error) {
        console.error(`❌ Error processing ${inputFile}:`, error);
    }
}

processEclipse();
