import sharp from 'sharp';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputPath = path.resolve(__dirname, '../public/images/NewFrontPage/Ellipse.png');
const outputPath = path.resolve(__dirname, '../public/images/NewFrontPage/Ellipse_cropped.png');

async function cropImage() {
    try {
        const image = sharp(inputPath);
        const metadata = await image.metadata();
        console.log(`Original size: ${metadata.width}x${metadata.height}`);

        await image
            .trim() // Trims transparent pixels from all sides
            .toFile(outputPath);

        const newMetadata = await sharp(outputPath).metadata();
        console.log(`Cropped size: ${newMetadata.width}x${newMetadata.height}`);
    } catch (error) {
        console.error("Error processing image:", error);
    }
}

cropImage();
