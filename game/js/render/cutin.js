/**
 * The close-up of a pair of eyes that flashes past before a secret art, or when a captain arrives.
 */
import { STYLE } from './style.js';

/** The outline of one eye. The other is the same path, mirrored. */
const LID = 'M-84 14Q-44 -30 62 -34Q92 -10 96 -6Q50 34 -10 34Q-60 34 -84 14Z';

/** The ninja's eyes in close-up, for the moment before a secret art. The irises burn in its colour. A captain glares from under its horns instead. */
export function paintEyes(canvas, color, demon = false) {
  const w = canvas.width = 1200, h = canvas.height = 300;
  const ctx = canvas.getContext('2d');
  const { cloth, clothLight, skin, sash, metal, dark, vermilion, vermilionDark, hair, bone, boneShade, eye, white } = STYLE.sprites;
  const shape = (fill, path) => { ctx.fillStyle = fill; ctx.fill(new Path2D(path)); };
  const stroke = (color2, width, path) => { ctx.strokeStyle = color2; ctx.lineWidth = width; ctx.stroke(new Path2D(path)); };
  ctx.lineCap = ctx.lineJoin = 'round';
  shape(color, `M0 0H${w}V${h}H0Z`);
  for (let k = 0; k < 40; k++) { // speed lines
    const y = ((k * 0.618) % 1) * h, x = ((k * 0.377) % 1) * w;
    shape(k % 3 ? 'rgba(27,26,24,.32)' : 'rgba(251,247,238,.6)', `M${x - 300} ${y}L${x + 360} ${y - 2 - (k % 4)}V${y + 2 + (k % 4)}Z`);
  }
  ctx.translate(150, 0);
  if (demon) {
    shape(hair, 'M-60 300L-90 180L-30 170L-80 60L0 80L-10 -10H650L640 80L720 60L670 170L730 180L700 300Z');
    shape(vermilion, 'M10 300Q0 120 90 40H550Q640 120 630 300Z');
    shape(vermilionDark, 'M250 40Q320 150 390 40ZM60 214Q190 262 268 214L262 252Q170 282 70 246ZM580 214Q450 262 372 214L378 252Q470 282 570 246Z');
    for (const side of [-1, 1]) {
      shape(bone, `M${320 + side * 60} 64Q${320 + side * 120} 30 ${320 + side * 104} -20H${320 + side * 200}Q${320 + side * 210} 50 ${320 + side * 160} 84Z`);
      shape(boneShade, `M${320 + side * 130} 74Q${320 + side * 176} 40 ${320 + side * 170} -20H${320 + side * 200}Q${320 + side * 210} 50 ${320 + side * 160} 84Z`);
    }
    shape(white, 'M196 300L222 236L252 300ZM388 300L418 236L444 300Z');
    stroke(dark, 9, 'M286 236Q320 214 354 236');
  } else ninja();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(320 + side * 148, demon ? 160 : 172);
    ctx.scale(side, 1);
    if (demon) ctx.rotate(-0.16);
    shape(demon ? '#ffd9a0' : '#fbf7ee', LID);
    ctx.save();
    ctx.clip(new Path2D(LID));
    for (const [r, fill] of demon ? [[27, dark], [22, eye], [8, dark]] : [[37, dark], [31, color], [14, dark]]) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(2, 0, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fbf7ee';
    ctx.beginPath();
    ctx.arc(-10 * side, -10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    stroke(dark, 13, 'M-90 16Q-44 -34 64 -38Q90 -20 104 -10');
    stroke(dark, 5, 'M-60 28Q0 46 74 14');
    stroke(dark, demon ? 30 : 17, 'M-92 -20Q-40 -46 96 -66'); // brow
    ctx.restore();
  }

  function ninja() {
    shape(dark, 'M-10 300L30 -10H610L660 300Z');
    shape(cloth, 'M6 300L44 -10H596L642 300Z');
    shape(skin, 'M34 118Q320 78 606 118L614 216Q320 250 26 216Z');
    shape('rgba(120,70,40,.28)', 'M34 118Q320 78 606 118L608 146Q320 108 31 146Z');
    shape('rgba(120,70,40,.3)', 'M300 150Q320 200 296 238Q330 244 352 236Q336 196 344 150Z');
    shape(clothLight, 'M26 216Q320 250 614 216L616 232Q320 268 24 232Z');
    shape(sash, 'M40 26Q320 -14 600 26L606 100Q320 60 34 100Z');
    stroke(dark, 5, 'M40 26Q320 -14 600 26M34 100Q320 60 606 100M34 118Q320 78 606 118M26 216Q320 250 614 216');
    shape(metal, 'M212 12Q320 0 428 12L432 74Q320 60 208 74Z');
    stroke(dark, 5, 'M212 12Q320 0 428 12L432 74Q320 60 208 74Z');
    stroke(dark, 7, 'M290 38a30 20 0 1 1 30 20M320 58q-16 -4 -14 -16');
  }
}
