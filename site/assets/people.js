/* Little people, drawn once each on small canvases and then stamped. */
const SKIN = ["#ffd9b8", "#f1b98c", "#c98552", "#8d5630", "#5f371f"];
const HAIR = ["#1f1230", "#5b2c12", "#d9962b", "#b5402a", "#efe9f7", "#3b2a6b"];
const TOP = ["#ff4f36", "#ffd02e", "#ffffff", "#00a88f", "#ff8fb8", "#2b1150", "#ff9a2e", "#7a4be0"];
const LEG = ["#2b1150", "#3d5a80", "#6a4a3a", "#1f6f66"];
export const BOX = { w: 64, h: 100, foot: 92 }; // sprite size, and where the feet are

function rounded(x, l, t, w, h, r, c) { x.fillStyle = c; x.beginPath(); x.roundRect(l, t, w, h, r); x.fill(); }
function limb(x, pts, c, w) {
  x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = "round";
  x.beginPath(); pts.forEach(([a, b], i) => x[i ? "lineTo" : "moveTo"](a, b)); x.stroke();
}

// pose: 0 stand, 1 and 2 walking, 3 shouting
function draw(x, v, pose, mono) {
  const pick = (a, k) => a[(v * k + (v >> 2)) % a.length];
  const skin = mono ?? pick(SKIN, 3), hair = mono ?? pick(HAIR, 5), top = mono ?? pick(TOP, 7), leg = mono ?? pick(LEG, 3), shoe = mono ?? "#1a0c30";
  const wide = 11 + (v % 3), style = v % 6;
  if (pose === 1) { limb(x, [[28, 66], [21, 88]], leg, 9); limb(x, [[36, 66], [42, 84]], leg, 9); limb(x, [[20, 90], [17, 90]], shoe, 6); limb(x, [[43, 85], [40, 88]], shoe, 6); }
  else if (pose === 2) { limb(x, [[28, 66], [33, 88]], leg, 9); limb(x, [[36, 66], [29, 85]], leg, 9); limb(x, [[33, 90], [29, 90]], shoe, 6); }
  else { limb(x, [[27, 66], [26, 88]], leg, 9); limb(x, [[37, 66], [38, 88]], leg, 9); limb(x, [[26, 90], [23, 90]], shoe, 6); limb(x, [[38, 90], [41, 90]], shoe, 6); }
  const armsUp = pose === 3;
  if (armsUp) {
    limb(x, [[22, 47], [12, 34], [10, 20]], top, 7); limb(x, [[42, 47], [52, 34], [54, 20]], top, 7);
    limb(x, [[10, 17], [10, 16]], skin, 7); limb(x, [[54, 17], [54, 16]], skin, 7);
  } else {
    const s = pose === 1 ? 4 : pose === 2 ? -4 : 0;
    limb(x, [[22, 47], [17, 58], [18 + s, 66]], top, 7); limb(x, [[42, 47], [47, 58], [46 + s, 66]], top, 7);
    limb(x, [[18 + s, 69], [18 + s, 69]], skin, 6); limb(x, [[46 + s, 69], [46 + s, 69]], skin, 6);
  }
  rounded(x, 32 - wide, 40, wide * 2, 31, [10, 10, 6, 6], top);
  if (!mono && style === 2) { x.fillStyle = "#0000001f"; for (let y = 47; y < 68; y += 8) x.fillRect(32 - wide, y, wide * 2, 4); }
  if (!mono && style === 4) rounded(x, 27, 50, 10, 10, 3, "#ffffff66");
  if (style === 1 || style === 5) rounded(x, 19, 14, 26, style === 1 ? 30 : 22, 12, hair); // long hair, behind
  rounded(x, 28, 34, 8, 9, 3, skin);
  x.fillStyle = skin; x.beginPath(); x.arc(32, 25, 12, 0, 7); x.fill();
  x.fillStyle = hair; x.beginPath();
  if (style === 3 && !mono) { x.fillStyle = top; x.arc(32, 23, 12.6, Math.PI, 0); x.fill(); rounded(x, 18, 20, 30, 4, 2, top); } // cap
  else { x.arc(32, 23, 12.6, Math.PI * 0.98, Math.PI * 0.02); x.quadraticCurveTo(34, 15 + style, 19.5, 24); x.fill(); }
  if (style === 0) { x.beginPath(); x.arc(32, 9.5, 5.5, 0, 7); x.fill(); } // bun
  if (mono) return;
  x.fillStyle = "#1a0c30";
  x.beginPath(); x.arc(27.5, 26, 1.7, 0, 7); x.arc(36.5, 26, 1.7, 0, 7); x.fill();
  if (armsUp) {
    x.beginPath(); x.ellipse(32, 32, 3.6, 3.4, 0, 0, 7); x.fill();
    limb(x, [[24.5, 21.5], [29, 23]], "#1a0c30", 1.5); limb(x, [[39.5, 21.5], [35, 23]], "#1a0c30", 1.5);
  } else limb(x, [[29.5, 32], [34.5, 32]], "#1a0c30", 1.5);
  if (style === 5) { x.strokeStyle = "#1a0c30"; x.lineWidth = 1.3; x.beginPath(); x.arc(27.5, 26, 4, 0, 7); x.moveTo(40.5, 26); x.arc(36.5, 26, 4, 0, 7); x.stroke(); }
}

const cache = new Map();
export const LOOKS = 24;
export function person(v, pose, mono) {
  const key = v + "|" + pose + "|" + (mono ?? "");
  let c = cache.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = BOX.w * 3; c.height = BOX.h * 3;
    const x = c.getContext("2d"); x.scale(3, 3); draw(x, v, pose, mono);
    cache.set(key, c);
  }
  return c;
}

/* What each crowd is about, drawn in a 24 by 24 box. */
const pi2 = Math.PI * 2;
export const ICON = {
  Uber(x) { x.fillStyle = "#c98552"; x.beginPath(); x.arc(12, 12, 10, 0, pi2); x.fill(); x.fillStyle = "#ff8fb8"; x.beginPath(); x.arc(12, 12, 8.4, 0, pi2); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(12, 12, 3.2, 0, pi2); x.fill(); for (let i = 0; i < 8; i++) limb(x, [[12 + Math.cos(i * 0.8) * 5.8, 12 + Math.sin(i * 0.8) * 5.8], [12 + Math.cos(i * 0.8 + 0.2) * 6.6, 12 + Math.sin(i * 0.8 + 0.2) * 6.6]], ["#ffd02e", "#2b1150", "#fff", "#00a88f"][i % 4], 1.3); },
  Spotify(x) { limb(x, [[7.5, 11], [7.5, 7.5], [9, 4.5], [12, 3.2], [15, 4.5], [16.5, 7.5]], "#2b1150", 2.6); rounded(x, 4, 10.5, 16, 11.5, 3, "#00a88f"); x.fillStyle = "#fff"; x.beginPath(); x.arc(12, 15, 2, 0, pi2); x.fill(); x.fillRect(11, 15, 2, 4); },
  Apple(x) { rounded(x, 5.5, 1.5, 13, 21, 3, "#2b1150"); rounded(x, 7, 4, 10, 15, 1, "#cbbcff"); for (let i = 0; i < 8; i++) { x.globalAlpha = 0.25 + i * 0.1; limb(x, [[12 + Math.cos(i * 0.785) * 2, 11.5 + Math.sin(i * 0.785) * 2], [12 + Math.cos(i * 0.785) * 3.8, 11.5 + Math.sin(i * 0.785) * 3.8]], "#2b1150", 1.2); } x.globalAlpha = 1; },
  Xbox(x) { x.fillStyle = "#2b1150"; x.beginPath(); x.moveTo(7, 6); x.lineTo(17, 6); x.bezierCurveTo(22, 6, 24, 19, 20, 19.5); x.bezierCurveTo(17.5, 20, 17, 15.5, 15, 15.5); x.lineTo(9, 15.5); x.bezierCurveTo(7, 15.5, 6.5, 20, 4, 19.5); x.bezierCurveTo(0, 19, 2, 6, 7, 6); x.fill(); limb(x, [[5.5, 10.5], [9.5, 10.5]], "#fff", 1.6); limb(x, [[7.5, 8.5], [7.5, 12.5]], "#fff", 1.6); x.fillStyle = "#ff4f36"; x.beginPath(); x.arc(17.5, 9, 1.5, 0, pi2); x.fill(); x.fillStyle = "#ffd02e"; x.beginPath(); x.arc(15.4, 12, 1.5, 0, pi2); x.fill(); },
  Amazon(x) { rounded(x, 2.5, 5, 19, 16, 1.6, "#d99a55"); x.fillStyle = "#b97a38"; x.fillRect(2.5, 5, 19, 4); x.fillStyle = "#fff3"; x.fillStyle = "#ffe2b0"; x.fillRect(10, 5, 4, 16); limb(x, [[5, 18], [7, 18]], "#2b1150", 1.4); },
  Delta(x) { x.save(); x.translate(12, 12); x.rotate(0.75); x.fillStyle = "#ff4f36"; x.beginPath(); x.moveTo(0, -11); x.quadraticCurveTo(2.2, -9, 2, -4); x.lineTo(11, 3); x.lineTo(11, 5.4); x.lineTo(2, 2.6); x.lineTo(1.4, 7.6); x.lineTo(4.2, 9.8); x.lineTo(4.2, 11.4); x.lineTo(0, 10.2); x.lineTo(-4.2, 11.4); x.lineTo(-4.2, 9.8); x.lineTo(-1.4, 7.6); x.lineTo(-2, 2.6); x.lineTo(-11, 5.4); x.lineTo(-11, 3); x.lineTo(-2, -4); x.quadraticCurveTo(-2.2, -9, 0, -11); x.fill(); x.restore(); },
};
export function icon(name, size) {
  const key = "icon" + name + size; let c = cache.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d"); x.scale(size / 24, size / 24); ICON[name](x); cache.set(key, c); }
  return c;
}
