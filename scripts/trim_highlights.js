import sharp from 'sharp';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const imagesDir = path.resolve(__dirname, '../public/images/NewFrontPage');
const corners = ['TL', 'TR', 'BL', 'BR'];

async function trimImages() {
    for (const corner of corners) {
        const inputName = `Highlight_${corner}_cropped.png`;
        const outputName = `Highlight_${corner}_trimmed.png`;
        const inputPath = path.join(imagesDir, inputName);
        const outputPath = path.join(imagesDir, outputName);

        try {
            const image = sharp(inputPath);
            const metadata = await image.metadata();

            await image
                .trim()
                .toFile(outputPath);

            const newMetadata = await sharp(outputPath).metadata();
            console.log(`${corner}: ${metadata.width}x${metadata.height} -> ${newMetadata.width}x${newMetadata.height}`);
        } catch (error) {
            console.error(`Error processing ${inputName}:`, error);
        }
    }
}

trimImages();
