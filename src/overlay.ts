import { invoke } from "@tauri-apps/api/core";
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

function publishInteractionState(isDragging: boolean): void {
  const bounds = patch.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  void invoke("update_overlay_interaction", {
    left: Math.round(bounds.left * scale),
    top: Math.round(bounds.top * scale),
    width: Math.max(1, Math.round(bounds.width * scale)),
    height: Math.max(1, Math.round(bounds.height * scale)),
    dragging: isDragging
  }).catch((error: unknown) => {
    console.error("Could not update overlay hitbox:", error);
  });
}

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
  publishInteractionState(true);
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
  publishInteractionState(false);
}

patch.addEventListener("pointerup", stopDragging);
patch.addEventListener("pointercancel", stopDragging);
patch.addEventListener("lostpointercapture", () => {
  if (dragging) {
    dragging = false;
    publishInteractionState(false);
  }
});

window.addEventListener("resize", () => {
  requestAnimationFrame(() => publishInteractionState(dragging));
});
new ResizeObserver(() => publishInteractionState(dragging)).observe(patch);
requestAnimationFrame(() => publishInteractionState(false));
