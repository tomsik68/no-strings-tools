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

const cameraBox = document.getElementById("camera-box");
const cameraButton = document.getElementById("camera-button");

function showError(msg) {
  permissionMessage.textContent = msg;
  cameraBox.hidden = !msg || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
}

// Camera fallback: average brightness of tiny frames. Auto-exposure makes it relative, not lux.
async function startCamera() {
  cameraButton.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    permissionMessage.textContent = "";
    cameraBox.hidden = true;
    setInterval(() => {
      ctx.drawImage(video, 0, 0, 32, 32);
      const px = ctx.getImageData(0, 0, 32, 32).data;
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      showCameraLevel(sum / (px.length / 4) / 255);
    }, 500);
  } catch (error) {
    cameraButton.disabled = false;
    permissionMessage.textContent = error.name === "NotAllowedError"
      ? "Camera access was denied. Allow the camera in this site's settings, then try again."
      : "The camera couldn't start: " + error.message;
  }
}

function showCameraLevel(brightness) {
  const pct = Math.round(brightness * 100);
  const [level, className] = pct < 15 ? ["Very Dark", "dim"] : pct < 35 ? ["Dim", "dim"] : pct < 65 ? ["Normal", "normal"] : ["Bright", "bright"];
  lightValue.textContent = pct + "%";
  levelText.textContent = "camera estimate, not lux";
  lightLabel.textContent = level;
  lightDisplay.className = "light-display " + className;
  lightIndicator.style.left = pct + "%";
}

cameraButton.addEventListener("click", startCamera);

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
