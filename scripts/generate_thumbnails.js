import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const imagesDir = path.join(__dirname, '../static/images');
const mainPageImagesDir = path.join(__dirname, '../static/images/NewFrontPage');

async function processDirectory(dir, options = {}) {
    console.log('Scanning directory:', dir);
    try {
        if (!fs.existsSync(dir)) {
            console.log(`Directory not found: ${dir}`);
            return;
        }
        const files = fs.readdirSync(dir);

        for (const file of files) {
            const ext = path.extname(file).toLowerCase();
            if (['.jpg', '.jpeg', '.png'].includes(ext)) {
                if (file.includes('_web')) continue;
                if (file.includes('_thumb')) continue;

                const inputPath = path.join(dir, file);
                // For main page, use _web suffix to denote optimized but high quality
                const suffix = options.highQuality ? '_web' : '_thumb';
                const outputName = path.basename(file, ext) + suffix + '.webp';
                const outputPath = path.join(dir, outputName);

                if (fs.existsSync(outputPath)) {
                    continue;
                }

                console.log(`Processing ${file}...`);

                try {
                    const pipeline = sharp(inputPath);

                    if (!options.highQuality) {
                        pipeline.resize({ width: 600 });
                        pipeline.webp({ quality: 60 });
                    } else {
                        // High quality for main page: lossless or very high quality
                        pipeline.webp({ quality: 90, lossless: true });
                    }

                    await pipeline.toFile(outputPath);

                    console.log(`Created ${outputName}`);
                } catch (err) {
                    console.error(`Error processing ${file}:`, err);
                }
            }
        }
    } catch (err) {
        console.error('Error reading directory:', err);
    }
}

async function generateThumbnails() {
    // Process gallery images (thumbnails)
    await processDirectory(imagesDir, { highQuality: false });

    // Process main page images (high quality)
    await processDirectory(mainPageImagesDir, { highQuality: true });

    console.log('All image generation complete.');
}

generateThumbnails();
