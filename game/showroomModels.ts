import * as T from "three";
import type { Outfit, ShopItem } from "./catalog";

export type ModelSelection = Outfit | ShopItem;
type Point = [number, number, number];

class Model {
  group = new T.Group();
  private materials = new Map<string, T.MeshStandardMaterial>();

  mesh(geometry: T.BufferGeometry, color: string, position: Point = [0, 0, 0]) {
    let material = this.materials.get(color);
    if (!material) {
      material = new T.MeshStandardMaterial({
        color,
        roughness: 0.78,
        side: T.DoubleSide,
      });
      this.materials.set(color, material);
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(...position);
    this.group.add(mesh);
    return mesh;
  }

  oval(color: string, position: Point, radii: Point) {
    const mesh = this.mesh(new T.SphereGeometry(1, 24, 16), color, position);
    mesh.scale.set(...radii);
    return mesh;
  }

  rod(color: string, from: Point, to: Point, bottom: number, top = bottom) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    const mesh = this.mesh(
      new T.CylinderGeometry(top, bottom, a.distanceTo(b), 20),
      color,
    );
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      b.sub(a).normalize(),
    );
    return mesh;
  }

  cord(color: string, points: Point[], radius: number, segments = 24) {
    const path = new T.CatmullRomCurve3(
      points.map((point) => new T.Vector3(...point)),
    );
    return this.mesh(
      new T.TubeGeometry(path, segments, radius, 6, false),
      color,
    );
  }

  panel(color: string, points: Point[]) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(points.flat(), 3),
    );
    geometry.setIndex(points.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
    geometry.computeVertexNormals();
    return this.mesh(geometry, color);
  }

  // Lathe a garment around its vertical axis, then flatten it to fit the body.
  cloth(color: string, rings: [number, number][], depth: number) {
    const mesh = this.mesh(
      new T.LatheGeometry(
        rings.map(([r, y]) => new T.Vector2(r, y)),
        32,
      ),
      color,
    );
    mesh.scale.z = depth;
    return mesh;
  }
}

function cutTear(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.moveTo(x - width, y + height * 0.4);
  c.lineTo(x - width * 0.2, y - height);
  c.lineTo(x + width, y - height * 0.3);
  c.lineTo(x + width * 0.35, y + height);
  c.closePath();
  c.fill();
  c.restore();
}

function cutoutFabric(canvas: HTMLCanvasElement, color = "#ffffff") {
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = T.RepeatWrapping;
  return new T.MeshStandardMaterial({
    color,
    map: texture,
    roughness: 0.95,
    alphaTest: 0.5,
    alphaToCoverage: true,
    side: T.DoubleSide,
  });
}

// Unwrap the vest around the torso with the texture seam down the middle of the back.
function fittedVest(m: Model, skin: string) {
  const profile = [
    [0.275, 1.035],
    [0.295, 1.065],
    [0.298, 1.13],
    [0.29, 1.23],
    [0.304, 1.36],
    [0.335, 1.49],
    [0.345, 1.56],
    [0.335, 1.62],
    [0.298, 1.67],
    [0.236, 1.71],
    [0.163, 1.737],
    [0.115, 1.745],
  ].map(([radius, y]) => new T.Vector2(radius, y));
  const geometry = new T.LatheGeometry(profile, 64, -Math.PI);
  const torso = m.mesh(geometry, skin);
  torso.scale.z = 0.62;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#eee3c8";
  c.beginPath();
  c.moveTo(0, 70);
  c.bezierCurveTo(90, 70, 122, 5, 183, 5);
  c.lineTo(354, 5);
  c.bezierCurveTo(426, 5, 429, 135, 512, 135);
  c.bezierCurveTo(595, 135, 598, 5, 670, 5);
  c.lineTo(841, 5);
  c.bezierCurveTo(902, 5, 934, 70, 1024, 70);
  c.lineTo(1024, 493);
  c.quadraticCurveTo(768, 488, 512, 493);
  c.quadraticCurveTo(256, 498, 0, 493);
  c.closePath();
  c.fill();

  c.globalCompositeOperation = "destination-out";
  for (const x of [256, 768]) {
    c.beginPath();
    c.ellipse(x, 112, 104, 102, 0, 0, 2 * Math.PI);
    c.fill();
  }
  for (const [x, y, width, height] of [
    [454, 256, 26, 20],
    [607, 374, 20, 14],
    [489, 414, 12, 9],
    [66, 235, 35, 23], // Back, just off the centre seam.
  ])
    cutTear(c, x, y, width, height);

  const cloth = geometry.clone();
  const { position, uv } = cloth.attributes;
  const bottom = profile[0].y,
    height = profile[profile.length - 1].y - bottom;
  for (let i = 0; i < position.count; i++)
    uv.setY(i, (position.getY(i) - bottom) / height);
  const shirt = new T.Mesh(cloth, cutoutFabric(canvas));
  shirt.scale.set(1.018, 1, 0.636);
  m.group.add(shirt);
}

function dressPilot(m: Model, outfit: Outfit) {
  const vest = outfit === "banyan";
  const festive = outfit === "kediyu";
  const fabric = festive ? "#b93836" : "#296460",
    trim = festive ? "#ffce6a" : "#a0c8a2";
  const skin = "#b97951",
    hair = "#342827",
    cream = "#f0dfb6";
  for (const side of [-1, 1]) {
    const x = side * 0.21;
    m.rod(
      vest ? skin : festive ? cream : "#38464b",
      [x, 0.13, 0],
      [x, vest || festive ? 0.94 : 0.78, 0],
      0.108,
      0.14,
    );
    if (vest) {
      const shorts = m.rod("#486074", [x, 0.64, 0], [x, 1.04, 0], 0.152, 0.177);
      if (side === 1) {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 256;
        const c = canvas.getContext("2d")!;
        c.fillStyle = "white";
        c.fillRect(0, 0, canvas.width, canvas.height);
        cutTear(c, 298, 172, 28, 17);
        // Put the UV seam behind the leg so the tear sits on the outer front thigh.
        shorts.geometry.rotateY(Math.PI);
        // Cylinder caps use their own UV layout. Keep the hem and top solid.
        const leg: T.Mesh = shorts;
        leg.material = [
          cutoutFabric(canvas, "#486074"),
          shorts.material,
          shorts.material,
        ];
      }
    }
    if (festive) m.oval(cream, [x, 0.62, 0], [0.202, 0.36, 0.175]);
    m.oval(vest ? skin : "#573933", [x, 0.115, 0.078], [0.142, 0.11, 0.243]);
    if (!vest) m.oval("#70483a", [x, 0.09, 0.227], [0.125, 0.067, 0.137]);
  }
  if (vest) {
    m.oval("#486074", [0, 0.98, 0], [0.34, 0.21, 0.205]);
    m.cloth(
      "#d8c8a7",
      [
        [0.329, 1.037],
        [0.323, 1.052],
        [0.311, 1.068],
        [0.301, 1.081],
      ],
      0.625,
    );
    fittedVest(m, skin);
  } else {
    const hem = festive ? 0.88 : 0.7;
    const flare = festive ? 0.51 : 0.423;
    m.cloth(
      fabric,
      [
        [0.01, hem],
        [flare, hem],
        [flare - 0.018, hem + 0.07],
        [0.32, 1.25],
        [0.378, 1.49],
        [0.37, 1.64],
        [0.2, 1.75],
        [0.15, 1.75],
      ],
      0.72,
    );
    m.cloth(
      trim,
      [
        [flare + 0.004, hem + 0.02],
        [flare - 0.005, hem + 0.054],
      ],
      0.723,
    );
    if (festive) {
      for (let i = 0; i < 26; i++) {
        const angle = (i * 2 * Math.PI) / 26;
        const jewel = m.oval(
          i % 2 ? cream : trim,
          [0.465 * Math.sin(angle), hem + 0.12, 0.335 * Math.cos(angle)],
          [0.026, 0.032, 0.012],
        );
        jewel.rotation.y = angle;
      }
      m.cord(
        trim,
        [
          [0.16, 1.7, 0.115],
          [-0.04, 1.54, 0.268],
          [-0.26, 1.35, 0.175],
        ],
        0.015,
      );
    } else {
      m.cord(
        trim,
        [
          [0, 1.44, 0.266],
          [0, 1.5, 0.275],
          [0, 1.64, 0.27],
          [0, 1.72, 0.183],
        ],
        0.012,
      );
      for (const [y, z] of [
        [1.49, 0.278],
        [1.56, 0.277],
        [1.63, 0.273],
      ])
        m.oval("#e4ba68", [0.014, y, z], [0.015, 0.015, 0.01]);
    }
  }
  // The reel hand rests low; the other arm lifts to guide the flying line.
  for (const side of [-1, 1]) {
    const shoulder: Point = [side * 0.34, 1.59, 0];
    const elbow: Point = [side * 0.5, side === 1 ? 1.36 : 1.23, 0.075];
    const wrist: Point = [side * 0.5, side === 1 ? 1.48 : 1.12, 0.31];
    m.oval(vest ? skin : fabric, shoulder, [0.145, 0.145, 0.145]);
    m.rod(vest ? skin : fabric, shoulder, elbow, 0.143, 0.11);
    m.oval(vest ? skin : fabric, elbow, [0.11, 0.11, 0.11]);
    m.rod(vest ? skin : fabric, elbow, wrist, 0.11, 0.08);
    m.oval(vest ? skin : trim, wrist, [0.084, 0.084, 0.057]);
    m.oval(skin, [wrist[0], wrist[1], 0.38], [0.083, 0.089, 0.104]);
    m.oval(
      skin,
      [wrist[0] - side * 0.065, wrist[1] + 0.034, 0.39],
      [0.037, 0.058, 0.05],
    );
  }

  m.rod(skin, [0, 1.69, 0], [0, 1.89, 0], 0.13);
  if (!vest)
    m.cloth(
      trim,
      [
        [0.184, 1.69],
        [0.16, 1.78],
      ],
      0.82,
    );
  m.oval(skin, [0, 2.03, 0.012], [0.26, 0.321, 0.235]);
  for (const side of [-1, 1]) {
    m.oval(skin, [side * 0.251, 2.03, 0], [0.053, 0.079, 0.05]);
    m.oval("#915e49", [side * 0.267, 2.03, 0.036], [0.019, 0.041, 0.015]);
    const x = side * 0.098;
    m.oval("#fff0d8", [x, 2.058, 0.22], [0.052, 0.026, 0.014]);
    m.oval(hair, [x + 0.007, 2.059, 0.232], [0.019, 0.023, 0.011]);
    m.oval("#fffaf3", [x + 0.012, 2.067, 0.244], [0.006, 0.006, 0.003]);
    m.cord(
      hair,
      [
        [x - 0.049, 2.113, 0.215],
        [x, 2.125, 0.223],
        [x + 0.046, 2.115, 0.212],
      ],
      0.011,
      8,
    );
  }
  m.oval("#c4835a", [0, 2.005, 0.241], [0.043, 0.053, 0.045]);
  m.cord(
    "#824c40",
    [
      [-0.058, 1.938, 0.219],
      [0, 1.929, 0.231],
      [0.057, 1.94, 0.218],
    ],
    0.009,
    10,
  );
  m.oval(hair, [0, 2.168, -0.026], [0.273, 0.214, 0.244]);
  m.oval(hair, [-0.117, 2.18, 0.154], [0.163, 0.08, 0.105]).rotation.z = 0.28;
  if (festive) {
    m.oval("#e98830", [0, 2.286, -0.013], [0.296, 0.141, 0.267]);
    m.oval("#ffc468", [0, 2.263, -0.011], [0.3, 0.051, 0.267]).rotation.z =
      -0.13;
    m.oval("#cc542e", [0.04, 2.32, -0.024], [0.253, 0.06, 0.231]).rotation.z =
      0.17;
    m.oval("#f5a340", [-0.2, 2.239, -0.15], [0.094, 0.084, 0.088]);
    m.oval("#e38a36", [-0.211, 2.1, -0.18], [0.05, 0.128, 0.034]).rotation.z =
      -0.25;
  }
}

function paperKite(m: Model, colors: ShopItem["colors"]) {
  const [paper, accent, ivory] = colors;
  const top: Point = [0, 1.1, 0],
    left: Point = [-1, 0.1, 0],
    right: Point = [1, 0.1, 0];
  const bottom: Point = [0, -0.97, 0],
    fold: Point = [0, 0.12, 0.15];
  m.panel(paper, [top, left, fold]);
  m.panel(accent, [top, fold, right]);
  m.panel(accent, [left, bottom, fold]);
  m.panel(paper, [fold, bottom, right]);
  // Lay the chevrons directly on the two lower sail facets.
  for (const side of [-1, 1]) {
    const wing = side < 0 ? left : right;
    const onSail = (u: number, v: number): Point => [
      wing[0] * u,
      wing[1] * u + bottom[1] * v + fold[1] * (1 - u - v),
      fold[2] * (1 - u - v) + 0.003,
    ];
    m.panel(ivory, [
      onSail(0.77, 0.04),
      onSail(0.7, 0.15),
      onSail(0, 0.46),
      onSail(0, 0.32),
    ]);
    m.rod("#ad8651", wing, top, 0.009);
    m.rod("#ad8651", wing, bottom, 0.009);
  }
  m.cord(
    "#986839",
    [
      [0, 1.1, -0.018],
      [0, 0.12, 0.123],
      [0, -0.97, -0.018],
    ],
    0.016,
  );
  m.cord(
    "#ba8e51",
    [
      [-1, 0.1, -0.014],
      [-0.51, 0.36, 0.035],
      [0, 0.43, 0.065],
      [0.51, 0.36, 0.035],
      [1, 0.1, -0.014],
    ],
    0.014,
  );
  m.cord(
    "#e1c68c",
    [
      [0, 0.73, 0.047],
      [0, 0.1, -0.37],
      [0, -0.65, 0.019],
    ],
    0.008,
  );
  const tail: Point[] = [
    [0, -0.97, 0],
    [-0.07, -1.16, 0],
    [-0.2, -1.35, 0.02],
    [-0.16, -1.57, 0.06],
  ];
  m.cord("#9c784e", tail, 0.009);
  for (const [x, y, z] of tail.slice(1)) {
    m.panel(accent, [
      [x - 0.11, y + 0.055, z],
      [x, y, z + 0.012],
      [x - 0.1, y - 0.045, z],
    ]);
    m.panel(paper, [
      [x, y, z + 0.012],
      [x + 0.11, y + 0.05, z],
      [x + 0.1, y - 0.05, z],
    ]);
  }
}

function manjhaReel(m: Model, colors: ShopItem["colors"]) {
  const [thread, highlight, rim] = colors;
  const axle = (color: string, x1: number, x2: number, radius: number) =>
    m.rod(color, [x1, 0, 0], [x2, 0, 0], radius);
  axle("#93623b", -1.32, 1.32, 0.09);
  axle(thread, -0.66, 0.66, 0.46);
  // A continuous helix remains visible from either end of the reel.
  const turns = 25,
    points: Point[] = [];
  for (let i = 0; i <= turns * 8; i++) {
    const t = i / (turns * 8),
      a = t * turns * Math.PI * 2;
    points.push([-0.65 + 1.3 * t, 0.466 * Math.sin(a), 0.466 * Math.cos(a)]);
  }
  m.cord(highlight, points, 0.015, turns * 12);
  for (const side of [-1, 1]) {
    const x = side * 0.72;
    const ring = m.mesh(new T.TorusGeometry(0.59, 0.056, 12, 48), rim, [
      x,
      0,
      0,
    ]);
    ring.rotation.y = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      m.rod(
        "#c48d51",
        [x, 0, 0],
        [x, 0.575 * Math.sin(a), 0.575 * Math.cos(a)],
        0.044,
      );
    }
    axle("#cd955c", x - 0.05, x + 0.05, 0.16);
    m.oval("#b07a46", [side * 1.14, 0, 0], [0.24, 0.123, 0.123]);
  }
  m.group.rotation.z = 0.14;
}

export function makeModel(selection: ModelSelection) {
  const model = new Model();
  if (typeof selection === "string") dressPilot(model, selection);
  else if (selection.kind === "kite") paperKite(model, selection.colors);
  else manjhaReel(model, selection.colors);
  return model.group;
}

export function disposeModel(group: T.Group) {
  const materials = new Set<T.Material>();
  group.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      for (const material of Array.isArray(obj.material)
        ? obj.material
        : [obj.material])
        materials.add(material);
    }
  });
  materials.forEach((material) => {
    if (material instanceof T.MeshStandardMaterial) material.map?.dispose();
    material.dispose();
  });
}
