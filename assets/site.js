(() => {
  "use strict";

  const status = document.getElementById("copy-status");
  const resetTimers = new WeakMap();
  let announcementTimer;

  const COPY_ICON = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="5" y="2.5" width="8.5" height="10" rx="1.5" stroke="currentColor" stroke-width="1.4"/><path d="M3.5 5.5H3a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 3 14.5h6a1.5 1.5 0 0 0 1.5-1.5v-.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  const CHECK_ICON = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function announce(message, isError = false) {
    if (!status) return;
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
    button.innerHTML = `${COPY_ICON}<span>Copy</span>`;
    button.addEventListener("click", async () => {
      const target = document.getElementById(button.dataset.copy);
      if (!target) return;
      const text = target.textContent;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          try {
            await navigator.clipboard.writeText(text);
          } catch {
            fallbackCopy(text);
          }
        } else {
          fallbackCopy(text);
        }
        window.clearTimeout(resetTimers.get(button));
        button.classList.add("is-copied");
        button.innerHTML = `${CHECK_ICON}<span>Copied</span>`;
        announce("Prompt copied to clipboard");
        resetTimers.set(
          button,
          window.setTimeout(() => {
            button.classList.remove("is-copied");
            button.innerHTML = `${COPY_ICON}<span>Copy</span>`;
          }, 2000)
        );
      } catch (error) {
        console.error("Could not copy the prompt.", error);
        announce("Could not copy automatically. Select the prompt text and copy it manually.", true);
      }
    });
  });

  /* App filter tabs in Prompts section */
  const appTabs = Array.from(document.querySelectorAll(".app-tab[data-app]"));
  const promptGroups = Array.from(document.querySelectorAll(".prompt-group[data-group]"));

  function selectAppTab(appKey) {
    appTabs.forEach((tab) => {
      const active = tab.dataset.app === appKey;
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    promptGroups.forEach((group) => {
      group.hidden = appKey !== "all" && group.dataset.group !== appKey;
    });
  }

  appTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      selectAppTab(tab.dataset.app);
    });
  });

  /* Journey card quick-jump into specific app tab */
  document.querySelectorAll("[data-jump-app]").forEach((link) => {
    link.addEventListener("click", () => {
      const appKey = link.dataset.jumpApp;
      if (appKey) selectAppTab(appKey);
    });
  });

  /* Interactive Agent Builder checklist */
  const stepInputs = Array.from(document.querySelectorAll(".step-check-input"));
  const progressText = document.getElementById("agent-progress-text");
  const progressFill = document.getElementById("agent-progress-fill");

  function updateChecklistProgress() {
    const total = stepInputs.length;
    const done = stepInputs.filter((input) => input.checked).length;
    if (progressText) progressText.textContent = `${done} of ${total} complete`;
    if (progressFill) progressFill.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
    stepInputs.forEach((input) => {
      const label = input.closest(".step-check-label");
      if (label) label.classList.toggle("is-done", input.checked);
    });
  }

  stepInputs.forEach((input) => {
    input.addEventListener("change", updateChecklistProgress);
  });
  updateChecklistProgress();

  /* Topnav scroll spy */
  const navLinks = Array.from(document.querySelectorAll(".topnav a[href^='#']"));
  const observedSections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && observedSections.length) {
    const setActiveNav = (id) => {
      navLinks.forEach((link) => {
        if (link.getAttribute("href") === `#${id}`) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActiveNav(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 }
    );

    observedSections.forEach((section) => observer.observe(section));
  }

  /* Optional slides PDF detection */
  async function checkSlides() {
    const card = document.getElementById("slides-card");
    const link = document.getElementById("slides-download");
    if (!card || !link || window.location.protocol === "file:") return;
    try {
      const response = await fetch(link.getAttribute("href"), { method: "HEAD" });
      card.hidden = response.status !== 200;
    } catch {
      card.hidden = true;
    }
  }

  /* Optional demo videos loader */
  const VIDEO_ICONS = [
    { match: "outlook", icon: "assets/icons/outlook.png" },
    { match: "excel", icon: "assets/icons/excel.png" },
    { match: "word", icon: "assets/icons/word.png" },
    { match: "powerpoint", icon: "assets/icons/powerpoint.png" },
    { match: "copilot", icon: "assets/icons/copilot.png" },
  ];

  function pickVideoIcon(file) {
    const lower = file.toLowerCase();
    const found = VIDEO_ICONS.find((entry) => lower.includes(entry.match));
    return found ? found.icon : "assets/icons/copilot.png";
  }

  async function loadVideos() {
    const section = document.getElementById("videos");
    const nav = document.getElementById("videos-nav");
    const grid = document.getElementById("video-grid");
    if (!section || !nav || !grid || window.location.protocol === "file:") return;
    let videos;
    try {
      const response = await fetch("videos.json");
      if (!response.ok) return;
      videos = await response.json();
      if (
        !Array.isArray(videos) ||
        videos.some(
          (item) =>
            !item ||
            typeof item.file !== "string" ||
            typeof item.title !== "string" ||
            typeof item.note !== "string"
        )
      ) {
        return;
      }
    } catch {
      return;
    }

    const updateVisibility = () => {
      const empty = grid.childElementCount === 0;
      section.hidden = empty;
      nav.hidden = empty;
    };

    videos.forEach((item) => {
      const card = document.createElement("article");
      card.className = "video-card";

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

      const head = document.createElement("div");
      head.className = "video-card-head";
      const icon = document.createElement("img");
      icon.src = pickVideoIcon(item.file);
      icon.alt = "";
      icon.width = 22;
      icon.height = 22;
      const heading = document.createElement("h3");
      heading.textContent = item.title;
      head.append(icon, heading);

      const note = document.createElement("p");
      note.textContent = item.note;

      card.append(video, head, note);
      grid.append(card);
      updateVisibility();
      video.load();
    });

    updateVisibility();
  }

  checkSlides();
  loadVideos();
})();
