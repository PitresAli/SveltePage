import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const imagesDir = path.resolve(__dirname, '../public/images/NewFrontPage');

const files = [
    { name: 'Highlight TL.png', suffix: 'TL', x: 0, y: 0 },
    { name: 'Highlight TR.png', suffix: 'TR', x: 1, y: 0 },
    { name: 'Highlight BL.png', suffix: 'BL', x: 0, y: 1 },
    { name: 'Highlight BR.png', suffix: 'BR', x: 1, y: 1 }
];

async function processImages() {
    for (const file of files) {
        const inputPath = path.join(imagesDir, file.name);
        if (!fs.existsSync(inputPath)) {
            console.error(`File not found: ${inputPath}`);
            continue;
        }

        const image = sharp(inputPath);
        const metadata = await image.metadata();
        const w = metadata.width;
        const h = metadata.height;

        const quadW = Math.floor(w / 2);
        const quadH = Math.floor(h / 2);

        const left = file.x * quadW;
        const top = file.y * quadH;

        const outputPath = path.join(imagesDir, `Highlight_${file.suffix}_cropped.png`);

        await image
            .extract({ left, top, width: quadW, height: quadH })
            .toFile(outputPath);

        console.log(`Processed ${file.name} -> ${path.basename(outputPath)}`);
    }
}

processImages().catch(console.error);
