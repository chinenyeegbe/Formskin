const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

async function generateAssets() {
    const inputSvg = path.join(__dirname, 'client', 'public', 'favicon.svg');
    const publicDir = path.join(__dirname, 'client', 'public');

    if (!fs.existsSync(inputSvg)) {
        console.error('favicon.svg not found at', inputSvg);
        return;
    }

    const svgBuffer = fs.readFileSync(inputSvg);

    console.log('Generating favicon.png (32x32)...');
    await sharp(svgBuffer)
        .resize(32, 32)
        .png()
        .toFile(path.join(publicDir, 'favicon.png'));

    console.log('Generating apple-touch-icon.png (180x180)...');
    await sharp(svgBuffer)
        .resize(180, 180)
        .png()
        .toFile(path.join(publicDir, 'apple-touch-icon.png'));

    console.log('Generating logo.png (512x512)...');
    await sharp(svgBuffer)
        .resize(512, 512)
        .png()
        .toFile(path.join(publicDir, 'logo.png'));

    console.log('Generating og-image.png (1200x630) with Quiet Authority theme...');

    // Create a 1200x630 background matching the new brand background (#FAFAF7)
    // We'll composite the logo in the center
    await sharp({
        create: {
            width: 1200,
            height: 630,
            channels: 4,
            background: { r: 250, g: 250, b: 247, alpha: 1 } // #FAFAF7 Off-White
        }
    })
        .composite([
            {
                input: await sharp(svgBuffer).resize(400, 400, { fit: 'inside' }).png().toBuffer(),
                gravity: 'center'
            }
        ])
        .png()
        .toFile(path.join(publicDir, 'og-image.png'));

    console.log('Successfully generated all brand assets!');
}

generateAssets().catch(console.error);
