import {
  areaIndex,
  itemById,
  type Location,
  type Outfit,
  type Sky,
} from "./catalog";
import { anchors, type MatchState } from "./rules";

type C = CanvasRenderingContext2D;
type ColorSet = readonly [string, string, string];
function seed(s: number) {
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function poly(c: C, color: string, ...pts: number[]) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function rect(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function line(c: C, color: string, width: number, ...pts: number[]) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function circle(c: C, color: string, x: number, y: number, r: number) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fill();
}
function curve(
  c: C,
  color: string,
  width: number,
  a: number,
  b: number,
  x: number,
  y: number,
  z: number,
  w: number,
) {
  c.beginPath();
  c.moveTo(a, b);
  c.quadraticCurveTo(x, y, z, w);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function grain(c: C, w: number, h: number, n: number, rand: () => number) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w,
      y = rand() * h;
    rect(
      c,
      i % 3 ? "rgba(50,50,35,.055)" : "rgba(255,252,220,.23)",
      x,
      y,
      rand() * 1.6 + 0.45,
      rand() * 1.9 + 0.35,
    );
  }
}
export function kite(
  c: C,
  x: number,
  y: number,
  size: number,
  angle: number,
  colors: ColorSet,
  t: number,
  tail = true,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  const [a, b, p] = colors;
  if (tail) {
    let px = 0,
      py = 0.82;
    for (let i = 1; i <= 28; i++) {
      const f = i / 28,
        nx = -f * 0.8 + Math.sin(f * 6 - t * 1.8) * f * 0.26,
        ny = 0.82 + f * 0.92;
      line(c, "#67584a", 0.012, px, py, nx, ny);
      if (i % 7 === 2) {
        c.save();
        c.translate(nx, ny);
        c.rotate(0.3 + Math.sin(t + f * 8) * 0.35);
        const r = 0.13 * (1 - f * 0.4);
        poly(c, i % 2 ? a : b, -r, -0.065, r, 0.062, r, -0.062, -r, 0.065);
        c.restore();
      }
      px = nx;
      py = ny;
    }
  }
  // Paper panels meet along the bamboo spine. The curved spar gives the sail its belly.
  poly(c, a, 0, -1, -0.94, -0.1, 0, 0.87, 0.94, -0.1);
  poly(c, b, 0, -1, 0.94, -0.1, 0, 0.87);
  poly(
    c,
    p,
    -0.8,
    -0.24,
    -0.58,
    -0.45,
    0,
    -0.03,
    0.6,
    -0.43,
    0.81,
    -0.23,
    0,
    0.32,
  );
  poly(c, a, -0.27, -0.72, 0, -1, 0.3, -0.71, 0, -0.49);
  poly(c, b, -0.21, 0.89, 0, 0.55, 0.21, 0.89);
  line(c, "#795f49", 0.012, 0, -1, 0, 0.87);
  curve(c, "rgba(68,58,44,.6)", 0.013, -0.94, -0.1, 0, -1.15, 0.94, -0.1);
  line(
    c,
    "rgba(85,65,52,.5)",
    0.009,
    0,
    -1,
    -0.94,
    -0.1,
    0,
    0.87,
    0.94,
    -0.1,
    0,
    -1,
  );
  line(c, "rgba(255,255,236,.6)", 0.013, 0, -0.97, -0.89, -0.1);
  if (size > 45) {
    line(
      c,
      "rgba(255,242,195,.65)",
      0.012,
      0,
      -0.939,
      -0.885,
      -0.092,
      0,
      0.79,
      0.885,
      -0.092,
      0,
      -0.939,
    );
    for (let j = 1; j <= 5; j++) {
      const f = j / 6;
      line(c, "rgba(130,56,30,.16)", 0.006, 0, 0.8, -0.9 * f, -0.97 + f * 0.87);
      line(
        c,
        "rgba(255,247,191,.25)",
        0.006,
        0,
        0.8,
        0.9 * f,
        -0.97 + f * 0.87,
      );
    }
    poly(c, "#763a35", 0, -0.16, -0.075, -0.08, 0, 0.005, 0.075, -0.08);
    poly(c, "#fff0ae", 0, -0.13, -0.043, -0.08, 0, -0.03, 0.043, -0.08);
  }
  c.restore();
}
function cloud(c: C, x: number, y: number, s: number, col: string) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-59, 7);
  c.quadraticCurveTo(-53, -1, -42, 0);
  c.bezierCurveTo(-40, -14, -28, -14, -22, -10);
  c.bezierCurveTo(-12, -38, 17, -33, 22, -12);
  c.bezierCurveTo(32, -18, 44, -10, 43, -3);
  c.quadraticCurveTo(62, -5, 68, 7);
  c.fill();
  c.restore();
}
function tank(c: C, x: number, y: number, w: number, color: string) {
  rect(c, color, x + w * 0.13, y - w * 0.12, w * 0.09, w * 0.12);
  rect(c, color, x + w * 0.8, y - w * 0.12, w * 0.09, w * 0.12);
  rect(c, color, x, y - w * 0.75, w, w * 0.65);
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x + w / 2, y - w * 0.75, w / 2, w * 0.12, 0, 0, Math.PI * 2);
  c.fill();
  for (let i = 1; i <= 3; i++)
    rect(
      c,
      "rgba(251,223,172,.25)",
      x,
      y - w * 0.77 + w * 0.15 * i,
      w,
      w * 0.032,
    );
  rect(c, color, x + w * 0.36, y - w * 0.91, w * 0.28, w * 0.09);
}
function building(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  front: string,
  side: string,
  light: string,
  jaipur: boolean,
  r: () => number,
) {
  const depth = w * 0.19;
  rect(c, front, x, y, w, h);
  poly(
    c,
    side,
    x + w,
    y,
    x + w + depth,
    y - w * 0.085,
    x + w + depth,
    y + h,
    x + w,
    y + h,
  );
  poly(
    c,
    light,
    x - 2,
    y,
    x + depth,
    y - w * 0.085,
    x + w + depth + 2,
    y - w * 0.085,
    x + w + 2,
    y,
  );
  rect(c, light, x - 2, y - 2, w + 4, 3.5);
  rect(c, side, x, y + 3, w, 2);
  const cols = Math.max(2, Math.floor(w / 19)),
    gap = w / cols;
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < cols; i++) {
      const wx = x + gap * (i + 0.25),
        wy = y + 11 + j * 25,
        ww = gap * 0.45;
      if (jaipur) {
        c.fillStyle = side;
        c.beginPath();
        c.moveTo(wx, wy + 10);
        c.lineTo(wx, wy);
        c.quadraticCurveTo(wx, wy - 5, wx + ww / 2, wy - 7);
        c.quadraticCurveTo(wx + ww, wy - 4, wx + ww, wy);
        c.lineTo(wx + ww, wy + 10);
        c.fill();
      } else {
        rect(c, side, wx, wy, ww, 12);
        rect(c, front, wx + ww * 0.45, wy, 1, 12);
        rect(c, light, wx - 1, wy + 12, ww + 2, 1);
      }
    }
  if (r() > 0.34) {
    rect(c, front, x + w * 0.17, y - 13, w * 0.36, 13);
    rect(c, light, x + w * 0.14, y - 14, w * 0.4, 3);
    rect(c, side, x + w * 0.25, y - 9, w * 0.11, 9);
  }
  if (jaipur) {
    if (r() > 0.57) {
      const cx = x + w * 0.72;
      const radius = Math.min(15, w * 0.16);
      rect(c, front, cx - radius * 0.72, y - radius, 3, radius);
      rect(c, front, cx + radius * 0.55, y - radius, 3, radius);
      c.fillStyle = front;
      c.beginPath();
      c.moveTo(cx - radius, y - radius);
      c.quadraticCurveTo(
        cx - radius * 0.8,
        y - radius * 1.7,
        cx,
        y - radius * 1.95,
      );
      c.quadraticCurveTo(
        cx + radius * 0.8,
        y - radius * 1.7,
        cx + radius,
        y - radius,
      );
      c.fill();
      rect(c, light, cx - radius - 1, y - radius, radius * 2 + 2, 2);
      line(c, side, 1, cx, y - radius * 1.9, cx, y - radius * 2.3);
    }
    for (let i = 0; i < cols * 2; i++)
      rect(c, light, x + (i * w) / (cols * 2), y - 5, 3, 4);
  } else if (r() > 0.34) tank(c, x + w * 0.68, y - 2, w * 0.23, side);
  if (r() > 0.71) {
    const ax = x + w * 0.55;
    line(c, side, 1.2, ax, y - 2, ax, y - 36);
    line(c, side, 1, ax - 8, y - 31, ax + 7, y - 28);
    line(c, side, 0.9, ax - 5, y - 34, ax + 8, y - 31);
  }
}
function skyline(c: C, w: number, h: number, loc: Location, home: boolean) {
  const r = seed(1220 + areaIndex(loc) * 203),
    pink = loc.city === "jaipur";
  const scale = Math.max(0.64, Math.min(1.5, w / 930)),
    vw = w / scale,
    vh = h / scale;
  c.save();
  c.scale(scale, scale);
  for (let layer = 0; layer < 3; layer++) {
    const pal = pink
      ? [
          ["#d3aa9e", "#c79890", "#e6bdac"],
          ["#d18f83", "#b77472", "#e5a394"],
          ["#c97b70", "#925d61", "#efad91"],
        ]
      : [
          ["#c4b8a1", "#b7ac96", "#d5c7ad"],
          ["#c6aa8e", "#ad927d", "#dfc2a2"],
          ["#c99573", "#9a7766", "#edbd91"],
        ];
    let x = -65;
    while (x < vw + 40) {
      const bw = 32 + r() * (35 + layer * 16),
        edge = Math.abs((x + bw * 0.5) / vw - 0.55);
      const y =
        vh * (home ? 0.82 : 0.87) +
        layer * vh * 0.046 -
        r() * vh * 0.063 -
        edge * vh * 0.05;
      building(
        c,
        x,
        y,
        bw,
        vh - y + 30,
        ...(pal[layer] as [string, string, string]),
        pink,
        r,
      );
      x += bw * (0.8 + r() * 0.3);
    }
  }
  // Close terraces frame the anchored lines, with roof rails, a tank and a drying line.
  for (const right of [false, true]) {
    const x = right ? vw * 0.75 : -vw * 0.19,
      bw = vw * (right ? 0.32 : 0.46),
      y = vh * (home ? (right ? 0.84 : 0.92) : 0.84);
    const f = pink ? "#b2746f" : right ? "#957a69" : "#bc876b",
      s = pink ? "#6b5458" : "#5f6461",
      l = pink ? "#e6aa97" : "#e2b79a";
    building(c, x, y, bw, vh - y + 60, f, s, l, pink, r);
    if (right && !pink) {
      tank(c, x + bw * 0.52, y - 2, Math.min(36, bw * 0.24), "#5b6764");
      line(
        c,
        "#626864",
        2,
        x + bw * 0.48,
        y,
        x + bw * 0.48,
        y - 23,
        x + bw * 0.52,
        y - 23,
      );
    }
    if (!right) {
      const ax = x + bw * 0.65;
      line(c, s, 1.8, ax, y, ax, y - 28);
      line(c, s, 1.8, ax + bw * 0.32, y, ax + bw * 0.32, y - 20);
      curve(
        c,
        s,
        1,
        ax,
        y - 24,
        ax + bw * 0.17,
        y - 11,
        ax + bw * 0.32,
        y - 17,
      );
      for (let i = 0; i < 5; i++) {
        const fx = ax + 9 + i * bw * 0.05,
          fy = y - 21 + Math.sin((i / 5) * Math.PI) * 5;
        poly(
          c,
          ["#de9c60", "#73928e", "#d57860", "#e5cc9f", "#778985"][i],
          fx,
          fy,
          fx + 7,
          fy + 1,
          fx + 6,
          fy + 10,
          fx - 2,
          fy + 9,
        );
      }
    }
  }
  c.restore();
}
export function background(
  c: C,
  w: number,
  h: number,
  loc: Location,
  home: boolean,
) {
  const pink = loc.city === "jaipur",
    r = seed(321 + areaIndex(loc));
  const g = c.createLinearGradient(0, 0, w * 0.23, h);
  g.addColorStop(0, pink ? "#a8c6cc" : "#99c6cb");
  g.addColorStop(0.55, pink ? "#e9d3ba" : "#c9ded5");
  g.addColorStop(1, pink ? "#f5c4ab" : "#f6dfb7");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const sx = w * (w < 600 ? 0.78 : 0.82),
    sy = h * 0.47,
    sr = Math.min(w * 0.12, h * 0.21);
  circle(c, "rgba(255,237,185,.37)", sx, sy, sr * 1.13);
  circle(c, "#ffe8ad", sx, sy, sr);
  for (let i = 0; i < 9; i++)
    rect(
      c,
      "rgba(255,243,201,.45)",
      sx - sr * (0.6 + r() * 0.4),
      sy + sr * (i / 7 - 0.22),
      sr * (1.3 + r() * 0.8),
      1 + r() * 2,
    );
  cloud(c, w * 0.1, h * 0.15, (w / 1000) * 0.83, "rgba(248,245,218,.54)");
  cloud(c, w * 0.91, h * 0.235, w / 1100, "rgba(255,246,216,.68)");
  cloud(c, w * 0.5, h * 0.52, (w / 1050) * 0.72, "rgba(255,245,218,.46)");
  for (let n = 0; n < 2; n++) {
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= 60; i++) {
      const f = i / 60;
      c.lineTo(
        w * f,
        h *
          (0.78 +
            n * 0.027 +
            0.024 * Math.sin(f * 15 + n) +
            0.016 * Math.sin(f * 33 + n)),
      );
    }
    c.lineTo(w, h);
    c.fillStyle = n ? "#c5bfa9" : "#d3ceaf";
    c.fill();
  }
  if (home) {
    for (let i = 0; i < 7; i++) {
      const x = w * (0.44 + r() * 0.47),
        y = h * (0.2 + r() * 0.37),
        s = 2 + r() * 2.7;
      curve(
        c,
        "#728585",
        1,
        x - s * 1.7,
        y - s * 0.55,
        x - s * 0.5,
        y - s * 0.9,
        x,
        y,
      );
      curve(
        c,
        "#728585",
        1,
        x,
        y,
        x + s * 0.5,
        y - s * 1.3,
        x + s * 1.5,
        y - s * 1.1,
      );
    }
  }
  skyline(c, w, h, loc, home);
  grain(c, w, h, w * h * (home ? 0.06 : 0.024), r);
}
export function winds(c: C, w: number, h: number, t: number, wind: number) {
  c.save();
  c.globalAlpha = 0.38;
  const sign = wind < 0 ? -1 : 1;
  for (let i = 0; i < 7; i++) {
    const fx = (((i * 0.227 + sign * t * 0.029) % 1) + 1) % 1,
      x = w * fx,
      y = h * (0.1 + ((i * 0.173) % 0.56));
    curve(c, "#ffffe9", 1.2, x, y, x + 10, y - 2, x + 29 + (i % 3) * 9, y - 3);
  }
  c.restore();
}
export function opening(
  c: C,
  w: number,
  h: number,
  t: number,
  colors: ColorSet,
  aim = { x: 0, y: 0 },
) {
  const small = w < 610,
    x =
      w * (small ? 0.76 : 0.73) +
      Math.sin(t * 0.66) * w * 0.012 +
      aim.x * w * 0.045,
    y = h * (small ? 0.205 : 0.31) + Math.cos(t * 0.85) * 6 + aim.y * h * 0.04;
  const size = Math.min(w * (small ? 0.13 : 0.105), h * 0.175);
  for (const [fx, fy, k, ang, col] of [
    [0.5, 0.48, 0.027, 0.37, "#d69c55"],
    [0.91, 0.41, 0.03, 0.32, "#4f878b"],
    [0.57, 0.14, 0.016, -0.31, "#b77664"],
  ] as const) {
    const px = w * fx + Math.sin(t * 0.75 + fx) * 4,
      py = h * fy + Math.cos(t * 0.72 + fy) * 3;
    curve(
      c,
      "rgba(94,108,98,.48)",
      0.8,
      px,
      py,
      px + w * 0.025,
      h * 0.68,
      w * (fx + 0.09),
      h * 0.83,
    );
    kite(
      c,
      px,
      py,
      Math.min(w * k, h * k * 2.5),
      ang,
      [col, col, "#e3d8b4"],
      t,
      false,
    );
  }
  c.beginPath();
  c.moveTo(x, y);
  c.bezierCurveTo(
    x + w * 0.05,
    h * 0.52,
    w * 0.83,
    h * 0.73,
    w * 0.9,
    h * 0.84,
  );
  c.strokeStyle = "#685452";
  c.lineWidth = 1.5;
  c.stroke();
  kite(c, x, y, size, 0.12 + Math.sin(t * 0.72) * 0.07, colors, t);
}
export function tintSky(c: C, w: number, h: number, sky: Sky) {
  if (sky === "sunset") return;
  const tint = c.createLinearGradient(0, 0, 0, h * 0.78);
  const rgb = sky === "blue" ? "87,170,214" : "94,67,141";
  tint.addColorStop(0, `rgba(${rgb},0.86)`);
  tint.addColorStop(0.62, `rgba(${rgb},0.62)`);
  tint.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = tint;
  c.fillRect(0, 0, w, h * 0.78);
}

export function rooftopPilot(
  c: C,
  x: number,
  y: number,
  size: number,
  rival: boolean,
  t: number,
  outfit: Outfit = "kurta",
) {
  c.save();
  c.translate(x, y);
  c.scale(rival ? -size : size, size);
  poly(c, "#c48b63", -200, 25, 17, 25, 28, 29, -200, 29);
  poly(c, "#744f4c", -200, 29, 28, 29, 28, 38, -200, 38);
  rect(c, "#a86f55", -200, 29, 228, 2);
  pilot(c, 0, 0, 1, rival, t, outfit);
  c.restore();
}

export function pilot(
  c: C,
  x: number,
  y: number,
  size: number,
  rival: boolean,
  t: number,
  outfit: Outfit,
) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  // The hand at the origin is also the physical string anchor.
  const vest = !rival && outfit === "banyan";
  const festive = !rival && outfit === "kediyu";
  const cloth = rival ? "#594a76" : festive ? "#bf4840" : "#355857",
    edge = rival ? "#c5909c" : festive ? "#ffcf66" : "#9bb79a";
  poly(c, vest ? "#c08967" : "#3f3337", -15, 10, -7, 10, -9, 24, -14, 25);
  poly(c, vest ? "#d19a70" : "#504044", -10, 10, -5, 11, -3, 23, -7, 24);
  line(c, vest ? "#cb9069" : "#393238", 2.8, -14, 24, -17, 24);
  line(c, vest ? "#cb9069" : "#393238", 2.8, -5, 24, -2, 24);
  if (!vest) {
    poly(c, cloth, -14, -5, -8, -6, -5, 0, -4, 12, -18, 12, -16, 0);
    poly(
      c,
      "rgba(29,35,40,.2)",
      -14,
      -4,
      -12,
      -2,
      -13,
      6,
      -12,
      11.5,
      -17.5,
      11.5,
    );
    line(c, edge, 0.4, -17.4, 10.9, -5, 10.9);
    poly(c, edge, -11, -5, -7, -5, -5, -1, -7, 1);
  }
  if (festive) {
    poly(
      c,
      "#f5dcb1",
      -16,
      7,
      -7,
      7,
      -3,
      15,
      -6,
      22,
      -10,
      17,
      -14,
      22,
      -19,
      15,
    );
    poly(c, cloth, -15, 0, -7, 0, -2, 8, -8, 10, -20, 8);
    line(c, "#c6a17b", 0.5, -13, 11, -15, 17, -14, 20);
    line(c, "#c6a17b", 0.5, -8, 10, -6, 15, -6, 19);
    for (let px = -16; px <= -6; px += 2.5) {
      poly(c, "#ffdd99", px, 5.3, px + 0.6, 5.9, px, 6.5, px - 0.6, 5.9);
    }
    line(c, edge, 1.3, -18, 7, -9, 8, -3, 7);
    line(c, edge, 1, -8, -4, -13, 1, -15, 5);
  }
  if (vest) {
    c.fillStyle = "#b98361";
    c.beginPath();
    c.moveTo(-14.8, -4.7);
    c.quadraticCurveTo(-11, -7.2, -8, -5);
    c.quadraticCurveTo(-6.7, -4, -5.8, -0.4);
    c.lineTo(-7, 4);
    c.lineTo(-15.8, 4);
    c.quadraticCurveTo(-16.4, 0, -14.8, -4.7);
    c.fill();
    poly(
      c,
      "#456074",
      -18,
      7,
      -5,
      7,
      -4,
      14,
      -9,
      14,
      -12,
      11,
      -13,
      14,
      -19,
      14,
    );
    c.fillStyle = "#eadfc6";
    c.beginPath();
    c.moveTo(-14, -5);
    c.quadraticCurveTo(-11.7, -1.6, -9, -5);
    c.lineTo(-8, -5);
    c.quadraticCurveTo(-9, -1.6, -5.8, -0.4);
    c.bezierCurveTo(-4.8, 2, -6.5, 4.8, -6, 7.3);
    c.quadraticCurveTo(-11.2, 8, -16.9, 7.3);
    c.bezierCurveTo(-16.2, 4, -16.5, 2.2, -15.4, 0);
    c.quadraticCurveTo(-14, -1.6, -14.8, -4.7);
    c.closePath();
    c.fill();
    for (const [x, y, r] of [
      [-13, 2, 1.2],
      [-9, 4, 0.8],
      [-15, 5, 0.6],
      [-7.3, 11.2, 1.15],
    ])
      poly(c, "#b98361", x - r, y, x, y - r, x + r, y - 0.3, x + 0.4, y + r);
  }
  circle(c, "#ae795d", -10, -10, 4.5);
  poly(
    c,
    "#cd9370",
    -11.6,
    -12,
    -6.7,
    -12.5,
    -5.9,
    -10.1,
    -4.7,
    -9.2,
    -5.9,
    -8.8,
    -6.3,
    -7,
    -8.5,
    -6,
    -11.3,
    -7.8,
  );
  circle(c, "#d29c78", -12.3, -9.6, 1);
  line(c, "#543b37", 0.45, -8.6, -11, -7.1, -11.3);
  circle(c, "#3d3433", -7.6, -10.5, 0.34);
  line(c, "#89594b", 0.35, -7.9, -7.9, -6.4, -8.1);
  poly(
    c,
    "#3c3434",
    -15,
    -11,
    -14,
    -15,
    -8,
    -16,
    -5,
    -13,
    -8,
    -11,
    -12,
    -10,
    -14,
    -7,
  );
  if (festive) {
    poly(c, "#e58a37", -15, -12, -16, -15, -11, -18, -6, -16, -5, -13);
    line(c, edge, 1, -14, -13, -7, -15);
  }
  line(c, vest ? "#d19a70" : cloth, 4.0, -11, -2, -7, 1, -1, -1);
  line(c, "#d19a70", 2.6, -6, 1, 0, 0);
  line(c, "#c99162", 2.2, -15, 2, -10, 5, -5, 4);
  if (!vest)
    poly(c, "#d9934e", -13, -5, -10, -4, -16, -1, -24, -3 + Math.sin(t * 2.3));
  c.restore();
}
export function arena(
  c: C,
  w: number,
  viewportHeight: number,
  s: MatchState,
  loadout: { kite: string; reel: string },
  outfit: Outfit,
) {
  const h =
    w < 680 && viewportHeight > w
      ? viewportHeight - Math.min(126, viewportHeight * 0.16)
      : viewportHeight;
  const solo = s.spec.mode === "free";
  for (const id of ["rival", "player"] as const) {
    if (solo && id === "rival") continue;
    const k = s[id],
      a = anchors[id],
      col =
        id === "player"
          ? itemById(loadout.kite).colors
          : (["#345d8e", "#80aed0", "#fbedd1"] as const);
    rooftopPilot(
      c,
      a.x * w,
      a.y * h,
      Math.max(0.72, Math.min(1.35, w / 950)),
      id === "rival",
      s.time,
      outfit,
    );
    const drift = s.lost === id ? (1.65 - s.drift) / 1.65 : 0;
    const x = (k.x + drift * 0.12) * w,
      y = (k.y + drift * drift * 0.25) * h;
    const rope = id === "player" ? itemById(loadout.reel).colors[0] : "#345980";
    line(
      c,
      "rgba(255,251,218,.78)",
      3.6,
      a.x * w,
      a.y * h,
      x + (a.x * w - x) * drift * 0.7,
      y + (a.y * h - y) * drift * 0.7,
    );
    line(
      c,
      rope,
      1.8,
      a.x * w,
      a.y * h,
      x + (a.x * w - x) * drift * 0.7,
      y + (a.y * h - y) * drift * 0.7,
    );
    circle(c, rope, a.x * w, a.y * h, 2.2);
    kite(
      c,
      x,
      y,
      Math.min(40, Math.max(21, w * 0.048)),
      k.vx * 0.85 + Math.sin(s.time * 1.4) * 0.07 + drift * 2,
      col,
      s.time,
    );
    if (drift > 0 && drift < 0.6) {
      for (let i = 0; i < 9; i++) {
        const ang = i * 2.4,
          r = 14 + drift * 55;
        line(
          c,
          i % 2 ? "#fffae0" : "#db633e",
          2,
          x + Math.cos(ang) * r,
          y + Math.sin(ang) * r,
          x + Math.cos(ang) * (r + 5),
          y + Math.sin(ang) * (r + 5),
        );
      }
    }
  }
  if (s.cross) {
    const x = s.cross.x * w,
      y = s.cross.y * h;
    circle(c, "#f9cb63", x, y, 6);
    circle(c, "#f9f3d6", x, y, 2.8);
  }
}
