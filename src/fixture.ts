import "./fixture.css";

const clickButton = document.querySelector<HTMLButtonElement>("#click-through-button");
const clickCount = document.querySelector<HTMLOutputElement>("#click-count");
const fixtureStatus = document.querySelector<HTMLElement>("#fixture-status");

if (!clickButton || !clickCount || !fixtureStatus) {
  throw new Error("Capture fixture controls are missing");
}

let clicksReceived = 0;

clickButton.addEventListener("click", () => {
  clicksReceived += 1;
  clickCount.textContent = "Clicks received: " + clicksReceived;
  fixtureStatus.textContent = "Underlying click received · " + new Date().toLocaleTimeString();
});
