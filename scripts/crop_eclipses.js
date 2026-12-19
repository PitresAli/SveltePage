import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputDir = path.resolve(__dirname, '../public/images/eclipses');

async function processImages() {
    try {
        if (!fs.existsSync(inputDir)) {
            console.error(`Directory not found: ${inputDir}`);
            return;
        }

        const files = fs.readdirSync(inputDir);
        const images = files.filter(f =>
            (f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg')) &&
            !f.includes('_cropped')
        );

        if (images.length === 0) {
            console.log("No images to process in public/images/eclipses");
            return;
        }

        for (const file of images) {
            const inputPath = path.join(inputDir, file);
            const ext = path.extname(file);
            const name = path.basename(file, ext);
            const outputPath = path.join(inputDir, `${name}_cropped.png`);

            console.log(`Processing ${file}...`);
            const image = sharp(inputPath);
            await image.trim().toFile(outputPath);
            console.log(`Saved to ${name}_cropped.png`);
        }
    } catch (error) {
        console.error("Error processing images:", error);
    }
}

processImages();
