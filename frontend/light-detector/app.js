const lightDisplay = document.getElementById("light-display");
const lightValue = document.getElementById("light-value");
const lightLabel = document.getElementById("light-label");
const lightIndicator = document.getElementById("light-indicator");
const levelText = document.getElementById("level-text");
const permissionMessage = document.getElementById("permission-message");

function handleLightLevel(event) {
  const lux = event.illuminance;

  lightValue.textContent = Math.round(lux);
  levelText.textContent = Math.round(lux) + " lux";

  // Determine light level
  let level = "Dark";
  let className = "dim";

  if (lux < 50) {
    level = "Very Dark";
    className = "dim";
  } else if (lux < 500) {
    level = "Dim";
    className = "dim";
  } else if (lux < 5000) {
    level = "Normal";
    className = "normal";
  } else {
    level = "Bright";
    className = "bright";
  }

  lightLabel.textContent = level;
  lightDisplay.className = "light-display " + className;

  // Position indicator on bar (0-20000 lux typical range)
  const percentage = Math.min(lux / 20000, 1) * 100;
  lightIndicator.style.left = percentage + "%";
}

function showError(msg) {
  permissionMessage.textContent = msg;
}

function flagsPrefix() {
  const ua = navigator.userAgent;
  if (navigator.brave) return "brave";
  if (/Edg\//.test(ua)) return "edge";
  if (/OPR\//.test(ua)) return "opera";
  return "chrome";
}

function unsupportedMessage() {
  const ua = navigator.userAgent;
  if (!window.isSecureContext) return "The light sensor only works over https. Open this page via https://nostrings.tools/light-detector/.";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPhone and iPad browsers can't read the light sensor. Try Chrome on Android or a computer.";
  if (/Firefox\//.test(ua)) return "Firefox-based browsers can't read the light sensor. Try Chrome, Edge or Opera.";
  if (/Chrome\/|Chromium\//.test(ua)) return "Turn on " + flagsPrefix() + "://flags/#enable-experimental-web-platform-features, restart the browser, then reload.";
  if (/Safari\//.test(ua)) return "Safari can't read the light sensor. Try Chrome, Edge or Opera.";
  return "This browser can't read the light sensor. Try Chrome, Edge or Opera.";
}

function sensorErrorMessage(error) {
  if (error.name === "NotAllowedError" || error.name === "SecurityError") return "Access to sensors is blocked. Allow motion sensors in this site's settings, then reload.";
  if (error.name === "NotReadableError") return "This device doesn't have a light sensor.";
  return "The light sensor couldn't start: " + error.message;
}

if ("AmbientLightSensor" in window) {
  try {
    const sensor = new AmbientLightSensor();
    sensor.addEventListener("reading", () => {
      showError("");
      handleLightLevel(sensor);
    });
    sensor.addEventListener("error", (event) => showError(sensorErrorMessage(event.error)));
    sensor.start();
  } catch (error) {
    showError(sensorErrorMessage(error));
  }
} else {
  showError(unsupportedMessage());
}
