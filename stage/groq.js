import { Bus } from "../packages/core/src/bus.js";
import { Character } from "../packages/core/src/character.js";
import { Annie } from "../packages/core/src/annie.js";
import { FloorDecider } from "../packages/core/src/decide.js";
import { createStage } from "./scene.js";
import { tuneSprings } from "../packages/core/src/cloth.js";

const ROOT = new URL("../", import.meta.url).href;

const canvas = document.querySelector("#scene");
const messagesEl = document.querySelector("#messages");
const form = document.querySelector("#chat-form");
const input = document.querySelector("#chat-input");
const sendButton = document.querySelector("#send-button");
const voiceButton = document.querySelector("#voice-button");
const statusEl = document.querySelector("#status");

const messages = [];
let busy = false;
let voiceRecognition = null;
let voiceListening = false;
let voiceSubmitting = false;
let speechActive = false;
let speechStartedAt = 0;

function setStatus(text) {
  statusEl.textContent = text;
}

function addMessage(role, text) {
  const item = document.createElement("div");
  item.className = `message ${role}`;
  item.textContent = text;
  messagesEl.appendChild(item);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return item;
}


function cleanSpeechText(value) {
  return String(value ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/[*_~`]/g, "")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0E\uFE0F\u200D\u{1F1E6}-\u{1F1FF}\u20E3]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}



function getSavedUserProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem("annieUserProfile") || "{}");
    const allowedPronouns = ["", "he/him", "she/her", "they/them", "prefer-not-to-say"];
    return {
      name: typeof saved.name === "string" ? saved.name.slice(0, 40) : "",
      pronouns: allowedPronouns.includes(saved.pronouns) ? saved.pronouns : ""
    };
  } catch {
    return { name: "", pronouns: "" };
  }
}

function getUserProfile() {
  const profile = getSavedUserProfile();
  return {
    name: profile.name.trim().slice(0, 40),
    pronouns: profile.pronouns
  };
}

function getSavedSpeechLanguage() {
  try {
    return localStorage.getItem("annieSpeechLanguage") || "auto";
  } catch {
    return "auto";
  }
}

function getSavedSpeechVoice() {
  try {
    return localStorage.getItem("annieSpeechVoice") || "";
  } catch {
    return "";
  }
}

function saveSpeechPreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn("Could not save speech preference:", error);
  }
}

function normalizeSpeechLanguage(language) {
  return String(language || "").replace(/_/g, "-").toLowerCase();
}

function getVoicesForLanguage(voices, language) {
  const target = normalizeSpeechLanguage(language);
  if (!target) return [];

  const exactMatches = voices.filter(
    (voice) => normalizeSpeechLanguage(voice.lang) === target
  );
  if (exactMatches.length) return exactMatches;

  const baseLanguage = target.split("-")[0];
  return voices.filter(
    (voice) => normalizeSpeechLanguage(voice.lang).split("-")[0] === baseLanguage
  );
}

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    setStatus("Voice is not supported in this browser");
    return;
  }

  const spokenText = cleanSpeechText(text);
  if (!spokenText) return;

  const synthesis = window.speechSynthesis;
  synthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(spokenText);
  utterance.rate = 0.92;
  utterance.pitch = 1.18;
  utterance.volume = 1;

  const voices = synthesis.getVoices();
  const savedLanguage = getSavedSpeechLanguage();
  const targetLanguage = savedLanguage === "auto"
    ? (navigator.language || "en-US")
    : savedLanguage;
  const selectedVoiceURI = getSavedSpeechVoice();
  const matchingVoices = getVoicesForLanguage(voices, targetLanguage);

  const chosenVoice =
    matchingVoices.find((voice) => voice.voiceURI === selectedVoiceURI) ||
    matchingVoices.find((voice) => voice.default) ||
    matchingVoices[0] ||
    voices.find((voice) => voice.voiceURI === selectedVoiceURI) ||
    voices.find((voice) => voice.default) ||
    voices[0] ||
    null;

  if (chosenVoice) {
    utterance.voice = chosenVoice;
    utterance.lang = chosenVoice.lang;
  } else {
    utterance.lang = targetLanguage;
  }

  utterance.onstart = () => {
    speechActive = true;
    speechStartedAt = performance.now() / 1000;
    setStatus("Annie is speaking...");
  };

  const stopSpeech = () => {
    speechActive = false;
    const character = avatarSystem?.character;
    if (character) {
      character.setMouth({
        aa: 0, ih: 0, ou: 0, ee: 0, oh: 0, open: 0
      }, false);
    }
    setStatus("Annie is ready");
  };

  utterance.onend = stopSpeech;
  utterance.onerror = stopSpeech;
  synthesis.speak(utterance);
}

function updateSpeechMouth(time) {
  const character = avatarSystem?.character;
  if (!character || !speechActive) return;

  const elapsed = Math.max(0, time - speechStartedAt);
  const phase = elapsed * Math.PI * 2 * 3.4;
  const opening = Math.max(0, Math.sin(phase));
  const variation = 0.55 + 0.45 * Math.sin(elapsed * 2.1);
  const amount = opening * variation * 0.8;
  const shape = 0.5 + 0.5 * Math.sin(elapsed * 2.7);

  character.setMouth({
    aa: amount * (1 - shape) * 0.9,
    ih: amount * 0.18,
    ou: amount * shape * 0.45,
    ee: amount * shape * 0.35,
    oh: amount * shape * 0.65,
    open: amount
  }, true);
}

async function startAvatar() {
  setStatus("Loading Annie...");

  const { renderer, scene, camera, adopt } =
    createStage(canvas, { capture: false, transparentBackground: true });

camera.position.set(0, 1.17, 3.2);
camera.lookAt(0, 1.10, 0);

  const avatarList = await fetch(
    new URL("assets/avatars/index.json", ROOT)
  ).then((r) => {
    if (!r.ok) throw new Error("Avatar list load nahi hui.");
    return r.json();
  });

  const avatar =
    avatarList.find((item) => item.default) || avatarList[0];

  if (!avatar) throw new Error("Koi avatar available nahi hai.");

  const character = await Character.load({
    url: new URL(avatar.path, ROOT).href,
    scene,
    camera,
    seed: 11,
    motion: {},
    hide: avatar.hide,
  });

  character.vrm.scene.position.x = 0;
  adopt(character.vrm.scene);
  tuneSprings(character.vrm, { enabled: true });

  const bus = new Bus();
  const clock = {
    now: () => performance.now() / 1000,
  };

  const annie = new Annie({
    bus,
    character,
    decider: new FloorDecider(),
    clock,
  });

  let previous = performance.now();

  function animate(now) {
    const time = now / 1000;
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;

    annie.update(time);

    // Subtle conversational head movement while Annie speaks.
    if (speechActive) {
      const elapsed = Math.max(0, time - speechStartedAt);
      const nod = Math.sin(elapsed * 2.2) * 0.018;
      const tilt = Math.sin(elapsed * 1.15) * 0.012;

      const head = character.vrm?.humanoid?.getNormalizedBoneNode("head");
      if (head) {
        head.rotation.x += nod;
        head.rotation.z += tilt;
      }
    }

    updateSpeechMouth(time);
    character.update(time, dt);
    renderer.render(scene, camera);

    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);

  setStatus("Annie is ready");
  return { bus, character };
}

let avatarSystem = null;

async function sendMessage(text) {
  if (busy || !text.trim()) return;

  busy = true;
  input.disabled = true;
  sendButton.disabled = true;
  if (voiceButton) voiceButton.disabled = true;

  addMessage("user", text);
  messages.push({ role: "user", content: text });

  if (messages.length > 20) messages.splice(0, 2);

  setStatus("Annie is thinking...");

  try {
    avatarSystem.bus.emit("user.final", { text });

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, profile: getUserProfile() }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Server error: ${response.status}`);
    }

    if (!data.reply) throw new Error("Annie ka reply empty hai.");

    messages.push({ role: "assistant", content: data.reply });
    if (messages.length > 20) messages.splice(0, 2);

    avatarSystem.bus.emit("assistant.audio.start");
    avatarSystem.bus.emit("assistant.partial", { text: data.reply });
    avatarSystem.bus.emit("assistant.final", { text: data.reply });

    if (data.emotion) {
      avatarSystem.character.setFace(data.emotion, 0.9);
    }

    addMessage("assistant", data.reply);
    speakText(data.reply);
    setStatus("Annie is ready");
  } catch (error) {
    addMessage("assistant", `Error: ${error.message}`);
    setStatus("Connection error");
  } finally {
    busy = false;
    input.disabled = false;
    sendButton.disabled = false;
    if (voiceButton) voiceButton.disabled = false;
    voiceSubmitting = false;
    input.focus();
  }
}

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

const voiceStopButton = document.querySelector("#voice-stop-button");

let voiceSilenceTimer = null;
const VOICE_SILENCE_DELAY = 1400;

function resetVoiceControls() {
  voiceListening = false;
  voiceButton?.classList.remove("is-listening");

  if (voiceButton) {
    voiceButton.disabled = false;
    voiceButton.title = "Start voice chat";
    voiceButton.setAttribute("aria-label", "Start voice chat");
  }

  if (voiceStopButton) {
    voiceStopButton.hidden = true;
  }

  if (voiceSilenceTimer) {
    clearTimeout(voiceSilenceTimer);
    voiceSilenceTimer = null;
  }
}

if (voiceButton) {
  if (!SpeechRecognition) {
    voiceButton.disabled = true;
    voiceButton.title = "Speech recognition is not supported by this browser";
  } else {
    voiceButton.addEventListener("click", () => {
      if (busy || voiceListening) return;

      const recognition = new SpeechRecognition();
      voiceRecognition = recognition;

      let finalTranscript = "";
      let interimTranscript = "";
      let recognitionError = "";

      const recognitionLanguage = getSavedSpeechLanguage();
      recognition.lang = recognitionLanguage === "auto"
        ? (navigator.language || "en-US")
        : recognitionLanguage;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        window.speechSynthesis?.cancel();

        voiceListening = true;
        voiceButton.classList.add("is-listening");
        voiceButton.title = "Voice chat is active";
        voiceButton.setAttribute("aria-label", "Voice chat is active");

        if (voiceStopButton) {
          voiceStopButton.hidden = false;
        }

        setStatus("Listening...");
      };

      recognition.onresult = (event) => {
        const finalParts = [];
        const interimParts = [];

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript?.trim();

          if (!transcript) continue;

          if (result.isFinal) {
            finalParts.push(transcript);
          } else {
            interimParts.push(transcript);
          }
        }

        finalTranscript = finalParts.join(" ").trim();
        interimTranscript = interimParts.join(" ").trim();

        if (finalTranscript || interimTranscript) {
          if (voiceSilenceTimer) {
            clearTimeout(voiceSilenceTimer);
          }

          setStatus("Speech detected. Processing soon...");

          voiceSilenceTimer = setTimeout(() => {
            if (voiceRecognition === recognition && voiceListening) {
              setStatus("Processing your speech...");
              recognition.stop();
            }
          }, VOICE_SILENCE_DELAY);
        }
      };

      recognition.onerror = (event) => {
        recognitionError = event.error;
        setStatus(`Microphone error: ${event.error}`);
      };

      recognition.onend = () => {
        const transcript = (finalTranscript || interimTranscript).trim();

        resetVoiceControls();

        if (voiceRecognition === recognition) {
          voiceRecognition = null;
        }

        if (transcript && !busy) {
          input.value = transcript;
          voiceSubmitting = true;
          setStatus("Annie is thinking...");
          form.requestSubmit();
          return;
        }

        voiceSubmitting = false;

        if (recognitionError) {
          setStatus(`Microphone error: ${recognitionError}`);
        } else {
          setStatus("Annie is ready");
        }
      };

      try {
        recognition.start();
      } catch (error) {
        resetVoiceControls();
        voiceRecognition = null;
        setStatus(`Could not start microphone: ${error.message}`);
      }
    });

    voiceStopButton?.addEventListener("click", () => {
      if (voiceRecognition && voiceListening) {
        setStatus("Stopping voice chat...");
        voiceRecognition.stop();
      }
    });
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const text = input.value.trim();
  if (!text || busy) return;

  input.value = "";
  sendMessage(text);
});

startAvatar()
  .then((system) => {
    avatarSystem = system;
  })
  .catch((error) => {
    console.error(error);
    setStatus("Avatar load failed");
    addMessage("assistant", `Avatar error: ${error.message}`);
  });


// Annie glass menu controls
const menuButton = document.querySelector("#annie-menu-button");
const menuPanel = document.querySelector("#annie-menu-panel");
const menuClose = document.querySelector("#annie-menu-close");
const menuBackdrop = document.querySelector("#menu-backdrop");
const menuContent = menuPanel?.querySelector(".menu-panel-content");

if (menuContent) {
  menuContent.innerHTML = `
    <section class="profile-settings">
      <h3>My Profile</h3>
      <p class="profile-settings-note">
        These optional details help Annie address you respectfully.
      </p>

      <label for="annie-profile-name">Name</label>
      <input
        id="annie-profile-name"
        type="text"
        maxlength="40"
        autocomplete="nickname"
        placeholder="Enter your name"
      >

      <label for="annie-profile-pronouns">Pronouns</label>
      <select id="annie-profile-pronouns">
        <option value="">Not specified</option>
        <option value="he/him">He/Him</option>
        <option value="she/her">She/Her</option>
        <option value="they/them">They/Them</option>
        <option value="prefer-not-to-say">Prefer not to say</option>
      </select>

      <button id="annie-profile-save" type="button">Save Profile</button>
      <p class="profile-settings-note profile-save-status" id="annie-profile-status" role="status">
        Your profile is optional and stays saved in this browser.
      </p>
    </section>

    <section class="speech-settings">
      <h3>Speech Settings</h3>
      <p class="speech-settings-note">
        Choose Annie's speaking language and device voice.
      </p>

      <label for="annie-speech-language">Language</label>
      <select id="annie-speech-language"></select>

      <label for="annie-speech-voice">Voice</label>
      <select id="annie-speech-voice"></select>

      <p class="speech-settings-note" id="annie-voice-info">
        Detecting voices available on this device...
      </p>
    </section>

    <section class="support-section">
      <h3>Support</h3>
      <p class="support-note">Connect with us and stay in touch.</p>

      <div class="support-links">
        <a class="support-link support-instagram"
           href="https://www.instagram.com/_happy_3_?bqrl=Ynk1c3FpOXFyZmZ3"
           target="_blank" rel="noopener noreferrer"
           aria-label="Open Instagram profile">
          <span class="support-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="5"/>
              <circle cx="12" cy="12" r="4"/>
              <circle class="support-dot" cx="17.5" cy="6.5" r="1"/>
            </svg>
          </span>
          <span>Instagram</span>
        </a>

        <a class="support-link support-discord"
           href="https://discord.gg/KS6fxVr5kR"
           target="_blank" rel="noopener noreferrer"
           aria-label="Join Discord server">
          <span class="support-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M7 6.5A15 15 0 0 1 17 6.5L19.5 17a14 14 0 0 1-4 2l-.9-1.5M7 6.5 4.5 17a14 14 0 0 0 4 2l.9-1.5M7 6.5l1.5 1M17 6.5l-1.5 1M9 13h.01M15 13h.01M9 13a3 3 0 0 0 6 0"/>
            </svg>
          </span>
          <span>Discord</span>
        </a>

        <a class="support-link support-gmail"
           href="mailto:h7395557@gmail.com"
           aria-label="Send an email">
          <span class="support-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="5" width="18" height="14" rx="2"/>
              <path d="m4 7 8 6 8-6"/>
            </svg>
          </span>
          <span>Gmail</span>
        </a>
      </div>
    </section>
  `;
}

const profileNameInput = document.querySelector("#annie-profile-name");
const profilePronounsSelect = document.querySelector("#annie-profile-pronouns");
const profileSaveButton = document.querySelector("#annie-profile-save");
const profileStatus = document.querySelector("#annie-profile-status");

const savedUserProfile = getSavedUserProfile();
if (profileNameInput) profileNameInput.value = savedUserProfile.name;
if (profilePronounsSelect) profilePronounsSelect.value = savedUserProfile.pronouns;

profileSaveButton?.addEventListener("click", () => {
  const profile = {
    name: (profileNameInput?.value || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 40),
    pronouns: profilePronounsSelect?.value || ""
  };

  const allowedPronouns = ["", "he/him", "she/her", "they/them", "prefer-not-to-say"];
  if (!allowedPronouns.includes(profile.pronouns)) {
    if (profileStatus) { profileStatus.classList.remove("is-saved"); profileStatus.textContent = "Please choose a valid pronoun option."; }
    return;
  }

  try {
    localStorage.setItem("annieUserProfile", JSON.stringify(profile));
    if (profileStatus) {
      profileStatus.replaceChildren();

      const icon = document.createElement("span");
      icon.className = "profile-save-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "✓";

      const label = document.createElement("span");
      label.textContent = "Profile Saved";

      profileStatus.append(icon, label);
      profileStatus.classList.add("is-saved");
    }
  } catch {
    if (profileStatus) profileStatus.textContent = "Could not save profile in this browser.";
  }
});

const speechLanguageSelect =
  document.querySelector("#annie-speech-language");
const speechVoiceSelect =
  document.querySelector("#annie-speech-voice");
const speechVoiceInfo =
  document.querySelector("#annie-voice-info");

function refreshSpeechSettings() {
  if (!speechLanguageSelect || !speechVoiceSelect ||
      !("speechSynthesis" in window)) return;

  const voices = window.speechSynthesis.getVoices();
  const savedLanguage = getSavedSpeechLanguage();
  const languages = [...new Set([
    ...voices.map((voice) => voice.lang).filter(Boolean),
    navigator.language || "en-US",
    "en-US",
    "hi-IN"
  ])].sort((a, b) => a.localeCompare(b));

  const currentLanguage = savedLanguage === "auto" ||
    languages.some((language) =>
      normalizeSpeechLanguage(language) === normalizeSpeechLanguage(savedLanguage)
    )
    ? savedLanguage
    : "auto";

  speechLanguageSelect.innerHTML = "";

  const automaticLanguageOption = document.createElement("option");
  automaticLanguageOption.value = "auto";
  automaticLanguageOption.textContent = "Automatic (Device language)";
  speechLanguageSelect.appendChild(automaticLanguageOption);

  for (const language of languages) {
    const option = document.createElement("option");
    option.value = language;

    let languageName = language;
    try {
      const displayNames = new Intl.DisplayNames(
        [navigator.language || "en"], { type: "language" }
      );
      languageName = displayNames.of(language.replace(/_/g, "-")) || language;
    } catch {}

    option.textContent = `${languageName} (${language})`;
    speechLanguageSelect.appendChild(option);
  }

  speechLanguageSelect.value = currentLanguage;
  saveSpeechPreference("annieSpeechLanguage", currentLanguage);

  const targetLanguage = currentLanguage === "auto"
    ? (navigator.language || "en-US")
    : currentLanguage;
  const matchingVoices = getVoicesForLanguage(voices, targetLanguage);
  const savedVoice = getSavedSpeechVoice();

  speechVoiceSelect.innerHTML = "";

  const automaticVoiceOption = document.createElement("option");
  automaticVoiceOption.value = "";
  automaticVoiceOption.textContent = "Automatic voice";
  speechVoiceSelect.appendChild(automaticVoiceOption);

  for (const voice of matchingVoices) {
    const option = document.createElement("option");
    option.value = voice.voiceURI;
    option.textContent = `${voice.name} — ${voice.lang}${voice.default ? " (Default)" : ""}`;
    speechVoiceSelect.appendChild(option);
  }

  speechVoiceSelect.value = matchingVoices.some(
    (voice) => voice.voiceURI === savedVoice
  ) ? savedVoice : "";

  if (matchingVoices.length) {
    speechVoiceInfo.textContent =
      `${matchingVoices.length} voice(s) available. Automatic voice is selected by default.`;
  } else {
    speechVoiceInfo.textContent =
      "No matching voice found. The device default voice will be used automatically.";
  }
}

speechLanguageSelect?.addEventListener("change", () => {
  saveSpeechPreference("annieSpeechLanguage", speechLanguageSelect.value);
  saveSpeechPreference("annieSpeechVoice", "");
  refreshSpeechSettings();
  window.speechSynthesis?.cancel();
});

speechVoiceSelect?.addEventListener("change", () => {
  saveSpeechPreference("annieSpeechVoice", speechVoiceSelect.value);
  window.speechSynthesis?.cancel();
});

if ("speechSynthesis" in window) {
  refreshSpeechSettings();
  window.speechSynthesis.addEventListener?.(
    "voiceschanged", refreshSpeechSettings
  );
  window.speechSynthesis.onvoiceschanged = refreshSpeechSettings;
}

function setAnnieMenuOpen(open) {
  document.body.classList.toggle("annie-menu-open", open);
  menuButton?.setAttribute("aria-expanded", String(open));
  menuPanel?.setAttribute("aria-hidden", String(!open));
}

menuButton?.addEventListener("click", () => setAnnieMenuOpen(true));
menuClose?.addEventListener("click", () => setAnnieMenuOpen(false));
menuBackdrop?.addEventListener("click", () => setAnnieMenuOpen(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setAnnieMenuOpen(false);
});
