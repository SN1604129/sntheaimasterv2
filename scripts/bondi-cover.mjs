import sharp from "sharp";
const layout = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="#f8f9f6"/>
<g font-family="Arial,sans-serif" font-weight="bold" fill="#14213d">
<text x="64" y="105" fill="#126b6d" font-size="20" letter-spacing="2">CRACK AI INTERVIEWS  /  WEEK 1</text>
<text x="60" y="243" font-size="108" letter-spacing="-5">Bond to</text>
<text x="60" y="350" font-size="108" letter-spacing="-5">Bondi</text>
<text x="64" y="423" font-size="28" font-weight="normal">Sydney rents, rainfall and regression.</text>
<text x="64" y="552" font-size="22">Sudipta Nath</text>
<text x="64" y="584" font-size="20" font-weight="normal">sntheaimaster.com</text>
</g></svg>`;
const art = await sharp("public/bond-to-bondi.svg", { density: 180 })
  .resize(540)
  .png()
  .toBuffer();
await sharp(Buffer.from(layout))
  .composite([{ input: art, left: 598, top: 127 }])
  .png()
  .toFile("public/bond-to-bondi.png");
