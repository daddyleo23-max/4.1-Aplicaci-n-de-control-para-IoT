/** Renewable held input. One request at a time; cancellation never schedules replay. */
export class HeldCommand {
  constructor(emit, { intervalMs = 300, onFault = () => {} } = {}) {
    Object.assign(this, { emit, intervalMs, onFault });
    this.generation = 0;
  }
  start(value) {
    this.cancel();
    const generation = this.generation;
    const tick = () => {
      if (generation !== this.generation) return;
      let result;
      try {
        result = this.emit(value);
      } catch (error) {
        this.fail(generation, error);
        return;
      }
      Promise.resolve(result).then(
        (ok) => {
          if (generation !== this.generation) return;
          if (ok === false) {
            this.fail(
              generation,
              new Error("No se confirmó la renovación del mando."),
            );
            return;
          }
          this.timer = setTimeout(tick, this.intervalMs);
        },
        (error) => this.fail(generation, error),
      );
    };
    tick();
  }
  fail(generation, error) {
    if (generation !== this.generation) return;
    this.cancel();
    this.onFault(error);
  }
  cancel() {
    this.generation++;
    clearTimeout(this.timer);
    this.timer = null;
  }
}
