import fs from 'node:fs'
import sharp from 'sharp'

fs.mkdirSync('assets', { recursive: true })
fs.mkdirSync('public', { recursive: true })

// PocketWise Play Pip sprout badge vector (centered for adaptive icon safe zone)
const pipVector = `
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="M60 36V20" stroke="#263B30" stroke-width="3.4" />
    <path d="M60 25C52 13 38 15 39 24C40 31 52 32 60 27Z" fill="#58A86C" stroke="#263B30" stroke-width="3" />
    <path d="M60 24C67 11 82 14 80 23C79 30 68 31 60 26Z" fill="#367E50" stroke="#263B30" stroke-width="3" />
    <ellipse cx="46" cy="100" rx="8.5" ry="5.5" fill="#A4DFB3" stroke="#263B30" stroke-width="3" />
    <ellipse cx="74" cy="100" rx="8.5" ry="5.5" fill="#A4DFB3" stroke="#263B30" stroke-width="3" />
    <path d="M60 35C79 35 93 49 94 69C95 88 81 101 60 101C39 101 25 88 26 69C27 49 41 35 60 35Z" fill="#B9EBC5" stroke="#263B30" stroke-width="3.4" />
    <ellipse cx="60" cy="83" rx="20" ry="12" fill="#D4F5DC" />
    <ellipse cx="38" cy="70" rx="6.2" ry="3.8" fill="#FFB8A9" />
    <ellipse cx="82" cy="70" rx="6.2" ry="3.8" fill="#FFB8A9" />
    <circle cx="46" cy="62" r="4.8" fill="#263B30" />
    <circle cx="47.6" cy="60.2" r="1.7" fill="#FFFFFF" />
    <circle cx="74" cy="62" r="4.8" fill="#263B30" />
    <circle cx="75.6" cy="60.2" r="1.7" fill="#FFFFFF" />
    <path d="M52.5 70.5C55.5 76 64.5 76 67.5 70.5" fill="none" stroke="#263B30" stroke-width="3" />
  </g>
`

const iconOnlySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#367E50" />
  <circle cx="512" cy="512" r="380" fill="#FFF9F0" />
  <g transform="translate(182, 182) scale(5.5)">${pipVector}</g>
</svg>`

const iconBgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#367E50" />
</svg>`

const iconFgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <circle cx="512" cy="512" r="290" fill="#FFF9F0" />
  <g transform="translate(248, 248) scale(4.4)">${pipVector}</g>
</svg>`

const splashSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">
  <rect width="2732" height="2732" fill="#FFF9F0" />
  <circle cx="1366" cy="1230" r="280" fill="#B9EBC5" stroke="#9ADCA9" stroke-width="8" />
  <g transform="translate(1126, 990) scale(4)">${pipVector}</g>
  <text x="1366" y="1640" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="112" letter-spacing="-2">
    <tspan fill="#263B30">Pocket</tspan><tspan fill="#367E50">Wise</tspan>
  </text>
  <text x="1366" y="1715" text-anchor="middle" font-family="sans-serif" font-weight="600" font-size="44" fill="#4D6357">
    PocketWise Play · Personal Finance Companion
  </text>
</svg>`

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <rect width="120" height="120" rx="28" fill="#367E50" />
  <circle cx="60" cy="60" r="48" fill="#FFF9F0" />
  <g transform="translate(14, 14) scale(0.76)">${pipVector}</g>
</svg>`

fs.writeFileSync('public/favicon.svg', faviconSvg)
await sharp(Buffer.from(iconOnlySvg)).png().toFile('assets/icon-only.png')
await sharp(Buffer.from(iconBgSvg)).png().toFile('assets/icon-background.png')
await sharp(Buffer.from(iconFgSvg)).png().toFile('assets/icon-foreground.png')
await sharp(Buffer.from(splashSvg)).png().toFile('assets/splash.png')
await sharp(Buffer.from(splashSvg)).png().toFile('assets/splash-dark.png')
console.log('Generated PocketWise Play source icon & splash assets.')
