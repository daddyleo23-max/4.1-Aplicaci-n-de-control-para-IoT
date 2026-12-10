import test from "node:test";
import assert from "node:assert/strict";
import {
  anatomy,
  angle,
  interpret,
  calibrate,
} from "../js/inputs/vision/gesture-engine.js";
function hand(side = "Left", extended = [true, true, true, true, true]) {
  const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.9, z: 0 }));
  [
    [1, 0.42, 0.8],
    [2, 0.34, 0.7],
    [3, 0.26, 0.6],
    [4, 0.18, 0.5],
  ].forEach(([i, x, y]) => (points[i] = { x, y, z: 0 }));
  if (!extended[0]) {
    points[3] = { x: 0.4, y: 0.8, z: 0 };
    points[4] = { x: 0.48, y: 0.85, z: 0 };
  }
  for (let f = 0; f < 4; f++) {
    const base = 5 + 4 * f,
      x = 0.35 + f * 0.1;
    points[base] = { x, y: 0.65, z: 0 };
    points[base + 1] = { x, y: 0.5, z: 0 };
    points[base + 2] = { x, y: 0.37, z: 0 };
    points[base + 3] = { x, y: 0.24, z: 0 };
    if (!extended[f + 1]) {
      points[base + 1] = { x: x + 0.03, y: 0.56, z: 0 };
      points[base + 2] = { x: x + 0.04, y: 0.73, z: 0 };
      points[base + 3] = { x, y: 0.79, z: 0 };
    }
  }
  return { side, points };
}
const pair = () => [hand("Left"), hand("Right")];
const calibration = () => {
  const a = anatomy(hand().points);
  return { roll: a.roll, pitch: a.pitch };
};
test("21 puntos y ángulos; rechaza inválidos y palma degenerada", () => {
  assert.equal(angle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }), Math.PI);
  assert.equal(anatomy([]), null);
  assert.equal(anatomy(Array(21).fill({ x: 0, y: 0 })), null);
  assert.deepEqual(anatomy(hand().points).fingers, [
    true,
    true,
    true,
    true,
    true,
  ]);
});
test("palmas neutrales calibradas y ausencia de calibración", () => {
  assert.equal(interpret(pair(), calibration()).kind, "neutral");
  assert.equal(interpret(pair(), null).kind, "uncalibrated");
});
test("ambos puños detienen incluso sin calibración", () => {
  const r = interpret(
    [hand("Left", Array(5).fill(false)), hand("Right", Array(5).fill(false))],
    null,
  );
  assert.equal(r.kind, "stop");
});
test("pérdida, lateralidad duplicada y puntos NaN se rechazan", () => {
  assert.equal(interpret([hand()], calibration()).kind, "lost");
  assert.equal(interpret([hand(), hand()], calibration()).kind, "lost");
  const p = pair();
  p[0].points[4].x = NaN;
  assert.equal(interpret(p, calibration()).kind, "lost");
});
test("índice, dos dedos y pulgar se asignan a mecanismos", () => {
  for (const [f, command] of [
    [[false, true, false, false, false], "SUBIR_HORQUILLA"],
    [[false, true, true, false, false], "BAJAR_HORQUILLA"],
    [[true, false, false, false, false], "VELOCIDAD"],
  ])
    assert.equal(
      interpret([hand(), hand("Right", f)], calibration()).command,
      command,
    );
});
test("pinza normalizada activa claxon, no sonido largo", () => {
  const hands = pair();
  hands[1].points[4] = {
    ...hands[1].points[8],
    x: hands[1].points[8].x + 0.02,
  };
  assert.equal(interpret(hands, calibration()).command, "SONIDO");
});
test("inclinación, inversión y conflicto entre manos", () => {
  const hands = pair(),
    c = calibration();
  c.roll -= 0.4;
  assert.equal(interpret(hands, c).command, "GIRAR_DERECHA");
  assert.equal(
    interpret(hands, c, { invertSteering: true }).command,
    "GIRAR_IZQUIERDA",
  );
  hands[1] = hand("Right", [false, true, false, false, false]);
  assert.equal(interpret(hands, c).kind, "ambiguous");
});
test("histéresis conserva desplazamiento hasta umbral de salida", () => {
  const c = calibration();
  c.roll -= 0.25;
  assert.equal(interpret(pair(), c).kind, "neutral");
  assert.equal(
    interpret(pair(), c, { previousDrive: "GIRAR_DERECHA" }).command,
    "GIRAR_DERECHA",
  );
});
test("calibración estable, muestra insuficiente y movimiento", () => {
  const samples = Array.from({ length: 20 }, pair);
  assert.ok(Number.isFinite(calibrate(samples).roll));
  assert.throws(() => calibrate([]));
  samples[0][0].points[9].x += 0.5;
  assert.throws(() => calibrate(samples));
});
test("motor puro, no modifica puntos de entrada", () => {
  const h = pair(),
    before = JSON.stringify(h);
  interpret(h, calibration());
  assert.equal(JSON.stringify(h), before);
});
test("puños con pulgares rectos sobre nudillos también detienen", () => {
  const hands = [
    hand("Left", [true, false, false, false, false]),
    hand("Right", [true, false, false, false, false]),
  ];
  assert.equal(anatomy(hands[0].points).fist, true);
  assert.equal(interpret(hands, null).kind, "stop");
  // Una palma abierta no se convierte en puño porque falle el pulgar.
  assert.equal(
    anatomy(hand("Left", [false, true, true, true, true]).points).fist,
    false,
  );
});
test("los giros siguen la vista espejo y el ajuste manual es independiente", () => {
  const c = calibration();
  c.roll -= 0.4;
  assert.equal(
    interpret(pair(), c, { mirrorView: false }).command,
    "GIRAR_DERECHA",
  );
  assert.equal(
    interpret(pair(), c, { mirrorView: true }).command,
    "GIRAR_IZQUIERDA",
  );
  assert.equal(
    interpret(pair(), c, { mirrorView: true, invertSteering: true }).command,
    "GIRAR_DERECHA",
  );
  assert.equal(
    interpret(pair(), calibration(), { mirrorView: true }).kind,
    "neutral",
  );
});
test("horquilla permite el pulgar libre en ambos mecanismos", () => {
  for (const thumb of [false, true]) {
    assert.equal(
      interpret(
        [hand(), hand("Right", [thumb, true, false, false, false])],
        calibration(),
      ).command,
      "SUBIR_HORQUILLA",
    );
    assert.equal(
      interpret(
        [hand(), hand("Right", [thumb, true, true, false, false])],
        calibration(),
      ).command,
      "BAJAR_HORQUILLA",
    );
  }
});
test("avance tiene umbral propio y espejo no invierte avance/retroceso", () => {
  const c = calibration();
  c.pitch -= 0.26;
  assert.equal(interpret(pair(), c, { mirrorView: false }).command, "ATRAS");
  assert.equal(interpret(pair(), c, { mirrorView: true }).command, "ATRAS");
  assert.equal(interpret(pair(), c, { pitchEnter: 0.3 }).kind, "neutral");
  assert.equal(interpret(pair(), c, { invertDrive: true }).command, "ADELANTE");
});
test("puños no dependen de la escala de los puntos", () => {
  const h = [
    hand("Left", [true, false, false, false, false]),
    hand("Right", [false, false, false, false, false]),
  ];
  const scaled = h.map((v) => ({
    ...v,
    points: v.points.map((p) => ({
      x: p.x * 0.5 + 0.1,
      y: p.y * 0.5 + 0.1,
      z: p.z * 0.5,
    })),
  }));
  assert.equal(interpret(scaled, null).kind, "stop");
});
