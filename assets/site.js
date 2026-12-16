(() => {
  "use strict";

  const status = document.getElementById("copy-status");
  const resetTimers = new WeakMap();
  let announcementTimer;

  function announce(message, isError = false) {
    window.clearTimeout(announcementTimer);
    status.textContent = "";
    status.classList.toggle("has-error", isError);
    announcementTimer = window.setTimeout(() => {
      status.textContent = message;
    }, 20);
  }

  function fallbackCopy(text) {
    const previousFocus = document.activeElement;
    const selection = window.getSelection();
    const ranges = selection
      ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange())
      : [];
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.className = "clipboard-fallback";
    textarea.setAttribute("readonly", "");
    textarea.setAttribute("aria-label", "Text to copy");
    document.body.append(textarea);
    try {
      textarea.focus({ preventScroll: true });
      textarea.select();
      if (!document.execCommand("copy")) {
        throw new Error("The browser did not allow the copy command.");
      }
    } finally {
      textarea.remove();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
      if (selection) {
        selection.removeAllRanges();
        ranges.forEach((range) => selection.addRange(range));
      }
    }
  }

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const text = document.getElementById(button.dataset.copy).textContent;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          try {
            await navigator.clipboard.writeText(text);
          } catch (clipboardError) {
            console.info("Clipboard API unavailable; using the browser copy fallback.", clipboardError);
            fallbackCopy(text);
          }
        } else {
          fallbackCopy(text);
        }
        window.clearTimeout(resetTimers.get(button));
        button.textContent = "Copied";
        announce("Copied");
        resetTimers.set(button, window.setTimeout(() => {
          button.textContent = "Copy";
        }, 2000));
      } catch (error) {
        console.error("Could not copy the prompt.", error);
        announce("Could not copy. Select the prompt text and copy it manually.", true);
      }
    });
  });

  async function checkSlides() {
    const card = document.getElementById("slides-card");
    const link = document.getElementById("slides-download");
    try {
      const response = await fetch(link.getAttribute("href"), { method: "HEAD" });
      card.hidden = response.status !== 200;
    } catch (error) {
      card.hidden = true;
      console.warn("Session slides are not available.", error);
    }
  }

  async function loadVideos() {
    const section = document.getElementById("videos");
    const nav = document.getElementById("videos-nav");
    const grid = document.getElementById("video-grid");
    let videos;
    try {
      const response = await fetch("videos.json");
      if (!response.ok) throw new Error(`Video list returned HTTP ${response.status}.`);
      videos = await response.json();
      if (!Array.isArray(videos) || videos.some((item) =>
        !item || typeof item.file !== "string" ||
        typeof item.title !== "string" || typeof item.note !== "string"
      )) {
        throw new Error("Video list must contain file, title and note strings.");
      }
    } catch (error) {
      console.error("Could not load the demo video list.", error);
      announce("The demo video list could not be loaded. Reload the page to try again.", true);
      return;
    }
    const updateVisibility = () => {
      const empty = grid.childElementCount === 0;
      section.hidden = empty;
      nav.hidden = empty;
    };
    videos.forEach((item) => {
      const card = document.createElement("article");
      card.className = "card video-card";
      const video = document.createElement("video");
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      video.setAttribute("aria-label", item.title);
      const source = document.createElement("source");
      source.type = "video/mp4";
      const removeCard = () => {
        card.remove();
        updateVisibility();
      };
      source.addEventListener("error", removeCard);
      video.addEventListener("error", removeCard);
      source.src = item.file;
      video.append(source);
      const heading = document.createElement("h3");
      heading.textContent = item.title;
      const note = document.createElement("p");
      note.textContent = item.note;
      card.append(video, heading, note);
      grid.append(card);
      updateVisibility();
      video.load();
    });
    updateVisibility();
  }

  checkSlides();
  loadVideos();
})();
