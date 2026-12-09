import * as C from "cannon-es";

/** Física recreativa local: sus posiciones no representan telemetría real. */
export class TwinPlayground {
  constructor() {
    this.world = new C.World({
      gravity: new C.Vec3(0, -9.81, 0),
      allowSleep: true,
    });
    this.world.solver.iterations = 20;
    this.world.defaultContactMaterial.friction = 0.35;
    this.world.defaultContactMaterial.restitution = 0.05;
    this.world.defaultContactMaterial.contactEquationStiffness = 1e7;
    this.bounds = 1.1;
    this.time = 0;
    this.cooldown = 0;
    this.cones = [];
    this.barriers = [];
    const ground = new C.Body({
      mass: 0,
      shape: new C.Plane(),
      collisionFilterGroup: 1,
      collisionFilterMask: 4,
    });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(ground);
    const wall = (x, z, hx, hz) => {
      const body = new C.Body({
        mass: 0,
        shape: new C.Box(new C.Vec3(hx, 0.045, hz)),
        position: new C.Vec3(x, 0.045, z),
      });
      body.collisionFilterGroup = 16;
      this.world.addBody(body);
      this.barriers.push(body);
    };
    wall(0, -0.78, 1.08, 0.018);
    wall(0, 0.78, 1.08, 0.018);
    wall(-1.08, 0, 0.018, 0.78);
    wall(1.08, 0, 0.018, 0.78);
    wall(0.52, -0.35, 0.17, 0.025);
    wall(-0.6, 0.4, 0.18, 0.025);
    const positions = [
      [0.42, 0.18],
      [0.66, 0.18],
      [0.85, 0.18],
      [0.42, -0.18],
      [0.68, -0.18],
      [0.1, 0.46],
      [0.34, 0.52],
      [0.62, 0.49],
      [0.85, 0.55],
      [-0.18, 0.52],
      [-0.4, -0.4],
      [-0.65, -0.43],
      [-0.85, -0.45],
      [-0.87, 0.36],
      [-0.2, -0.56],
      [0.2, -0.56],
    ];
    for (const [x, z] of positions) {
      const b = new C.Body({
        mass: 0.055,
        position: new C.Vec3(x, 0.006, z),
        linearDamping: 0.18,
        angularDamping: 0.22,
        sleepSpeedLimit: 0.025,
      });
      b.addShape(new C.Box(new C.Vec3(0.028, 0.006, 0.028)));
      b.addShape(
        new C.Cylinder(0.004, 0.02, 0.07, 12),
        new C.Vec3(0, 0.041, 0),
      );
      b.collisionFilterGroup = 4;
      b.spawn = b.position.clone();
      this.world.addBody(b);
      this.cones.push(b);
    }
    this.vehicle = new C.Body({
      mass: 4,
      fixedRotation: true,
      linearDamping: 0,
      allowSleep: false,
      // Slow toy motion must wake resting cones on contact (engine threshold).
      sleepSpeedLimit: 0.005,
    });
    // Planar toy approximation: wheels supply vertical support; engine solves lateral contacts.
    this.vehicle.linearFactor.set(1, 0, 1);
    this.vehicle.collisionFilterGroup = 2;
    this.vehicle.collisionFilterMask = 4 | 8 | 16;
    this.vehicle.addShape(
      new C.Box(new C.Vec3(0.137, 0.05, 0.066)),
      new C.Vec3(-0.009, 0, 0),
    );
    this.vehicle.addShape(
      new C.Box(new C.Vec3(0.019, 0.14, 0.061)),
      new C.Vec3(0.135, 0.075, 0),
    );
    // Approximate wheel envelopes so side contacts match the visible tires.
    for (const z of [-0.064, 0.064]) {
      this.vehicle.addShape(
        new C.Box(new C.Vec3(0.037, 0.034, 0.013)),
        new C.Vec3(0.077, -0.038, z),
      );
      this.vehicle.addShape(
        new C.Box(new C.Vec3(0.03, 0.027, 0.012)),
        new C.Vec3(-0.097, -0.045, z),
      );
    }
    this.world.addBody(this.vehicle);
    this.trailer = new C.Body({
      mass: 0.45,
      linearDamping: 0.15,
      angularDamping: 0.3,
      allowSleep: false,
      // Slow toy motion must wake resting cones on contact (engine threshold).
      sleepSpeedLimit: 0.005,
    });
    this.trailer.angularFactor.set(0, 1, 0);
    this.trailer.linearFactor.set(1, 0, 1);
    this.trailer.collisionFilterGroup = 8;
    this.trailer.collisionFilterMask = 2 | 4 | 16;
    this.trailer.addShape(new C.Box(new C.Vec3(0.112, 0.014, 0.07)));
    this.trailer.addShape(
      new C.Box(new C.Vec3(0.047, 0.008, 0.012)),
      new C.Vec3(0.155, -0.01, 0),
    );
    const wheelMaterial = new C.Material({ friction: 0.025, restitution: 0 });
    for (const z of [-0.078, 0.078])
      this.trailer.addShape(
        new C.Box(new C.Vec3(0.02, 0.025, 0.008)),
        new C.Vec3(-0.035, -0.025, z),
      );
    this.trailer.material = wheelMaterial;
    this.world.addBody(this.trailer);
    this.pivotA = new C.Vec3(-0.188, -0.04, 0);
    this.pivotB = new C.Vec3(0.202, -0.015, 0);
    this.reset();
  }
  reset() {
    this.detach();
    this.cooldown = 0;
    this.time = 0;
    this.setVehiclePose({ x: 0, z: 0, yaw: 0 });
    this.setTrailerPose({ x: -0.59, z: 0, yaw: 0 });
    for (const b of this.cones) {
      b.position.copy(b.spawn);
      b.quaternion.set(0, 0, 0, 1);
      this.clearBody(b);
    }
  }
  clearBody(b) {
    b.velocity.setZero();
    b.angularVelocity.setZero();
    b.force.setZero();
    b.torque.setZero();
    b.aabbNeedsUpdate = true;
    b.wakeUp();
  }
  setVehiclePose(p) {
    this.vehicle.position.set(p.x, 0.075, p.z);
    this.vehicle.quaternion.setFromEuler(0, p.yaw, 0);
    this.clearBody(this.vehicle);
  }
  setTrailerPose(p) {
    this.trailer.position.set(p.x, 0.05, p.z);
    this.trailer.quaternion.setFromEuler(0, p.yaw, 0);
    this.clearBody(this.trailer);
  }
  hitchPoints() {
    return {
      vehicle: this.vehicle.pointToWorldFrame(this.pivotA),
      trailer: this.trailer.pointToWorldFrame(this.pivotB),
    };
  }
  get attached() {
    return !!this.constraint;
  }
  detach() {
    if (this.constraint) this.world.removeConstraint(this.constraint);
    this.constraint = null;
    this.cooldown = this.time + 1.5;
  }
  tryAttach(reverse) {
    if (this.attached || !reverse || this.time < this.cooldown) return false;
    const pts = this.hitchPoints(),
      vf = this.vehicle.vectorToWorldFrame(new C.Vec3(1, 0, 0)),
      tf = this.trailer.vectorToWorldFrame(new C.Vec3(1, 0, 0));
    if (
      pts.vehicle.distanceTo(pts.trailer) > 0.024 ||
      vf.dot(tf) < Math.cos(Math.PI / 6) ||
      this.vehicle.velocity.length() > 0.12
    )
      return false;
    this.constraint = new C.PointToPointConstraint(
      this.vehicle,
      this.pivotA,
      this.trailer,
      this.pivotB,
      100,
    );
    this.constraint.collideConnected = true;
    this.world.addConstraint(this.constraint);
    this.trailer.wakeUp();
    return true;
  }
  brake() {
    this.vehicle.velocity.setZero();
  }
  step(dt, previous, desired, { reverse = false } = {}) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const v = this.vehicle;
    v.velocity.set(
      (desired.x - previous.x) / dt,
      0,
      (desired.z - previous.z) / dt,
    );
    v.quaternion.setFromEuler(0, desired.yaw, 0);
    v.aabbNeedsUpdate = true;
    this.tryAttach(reverse);
    this.world.step(1 / 120, dt, 8);
    const wanted = Math.hypot(desired.x - previous.x, desired.z - previous.z);
    const actual = Math.hypot(
      v.position.x - previous.x,
      v.position.z - previous.z,
    );
    const ratio = wanted > 1e-8 ? Math.min(1, actual / wanted) : 0;
    const yaw = previous.yaw + (desired.yaw - previous.yaw) * ratio;
    v.quaternion.setFromEuler(0, yaw, 0);
    // Upright vehicle support is deliberately planar, not a suspension simulation.
    v.position.y = 0.075;
    v.velocity.y = 0;
    return { x: v.position.x, z: v.position.z, yaw };
  }
}
