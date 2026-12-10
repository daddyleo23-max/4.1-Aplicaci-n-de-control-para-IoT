/** Same-origin parent/child messaging: commands/events only; never credentials. */
export function twinBridge({ frame, context, onStop = () => {} }) {
  let ready = false;
  const post = (type, data = {}) => {
    if (ready)
      frame.contentWindow?.postMessage(
        { app: "CONTROL_TWIN_V1", type, ...data },
        location.origin,
      );
  };
  const listener = (event) => {
    if (
      event.origin !== location.origin ||
      event.source !== frame.contentWindow ||
      event.data?.app !== "CONTROL_TWIN_V1" ||
      !["ready", "request-stop"].includes(event.data.type)
    )
      return;
    if (event.data.type === "request-stop") {
      onStop();
      return;
    }
    ready = true;
    post("context", context());
  };
  const hello = () => {
    ready = false;
    frame.contentWindow?.postMessage(
      { app: "CONTROL_TWIN_V1", type: "hello" },
      location.origin,
    );
  };
  window.addEventListener("message", listener);
  frame.addEventListener("load", hello);
  hello();
  return {
    context: () => post("context", context()),
    local: (name, options) => post("local", { name, options }),
    stop: () => post("stop"),
    event: (data) => post("event", { event: data }),
    dispose: () => {
      window.removeEventListener("message", listener);
      ready = false;
    },
  };
}
