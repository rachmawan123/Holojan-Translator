import "./overlay.css";

function requiredElement<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error("Missing required overlay element: " + selector);
  return node;
}

const root = requiredElement<HTMLElement>("#overlay-root");
const patch = requiredElement<HTMLDivElement>("#calibration-patch");

let leftPercent = 50;
let topPercent = 45;
let dragging = false;
let pointerStartX = 0;
let pointerStartY = 0;
let leftStart = leftPercent;
let topStart = topPercent;

function applyPosition(): void {
  patch.style.left = leftPercent + "%";
  patch.style.top = topPercent + "%";
}

patch.addEventListener("pointerdown", (event: PointerEvent) => {
  dragging = true;
  pointerStartX = event.clientX;
  pointerStartY = event.clientY;
  leftStart = leftPercent;
  topStart = topPercent;
  patch.setPointerCapture(event.pointerId);
  event.preventDefault();
});

patch.addEventListener("pointermove", (event: PointerEvent) => {
  if (!dragging) return;
  const bounds = root.getBoundingClientRect();
  if (bounds.width <= 0 || bounds.height <= 0) return;
  leftPercent = Math.min(98, Math.max(2, leftStart + ((event.clientX - pointerStartX) / bounds.width) * 100));
  topPercent = Math.min(98, Math.max(2, topStart + ((event.clientY - pointerStartY) / bounds.height) * 100));
  applyPosition();
});

function stopDragging(event: PointerEvent): void {
  dragging = false;
  if (patch.hasPointerCapture(event.pointerId)) patch.releasePointerCapture(event.pointerId);
}

patch.addEventListener("pointerup", stopDragging);
patch.addEventListener("pointercancel", stopDragging);
patch.addEventListener("lostpointercapture", () => { dragging = false; });
