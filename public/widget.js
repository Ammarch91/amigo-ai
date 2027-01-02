/*!
 * Amigo AI chat widget
 * Usage: <script src="https://<your-app>/widget.js" data-project="12" async></script>
 *
 * Optional attributes (override the workspace branding):
 *   data-position   right (default) | left
 *   data-vertical   bottom (default) | top
 *   data-label      accessible label / tooltip text
 *   data-accent     launcher background colour
 *   data-accent-2   launcher hover background colour
 */
(function () {
  "use strict";

  var script = document.currentScript;
  if (!script) {
    var candidates = document.querySelectorAll("script[data-project][src*='widget.js']");
    script = candidates[candidates.length - 1];
  }
  if (!script || script.getAttribute("data-amigo-loaded") === "1") return;
  script.setAttribute("data-amigo-loaded", "1");

  var projectId = script.getAttribute("data-project") || script.getAttribute("data-amigo-project");
  if (!projectId || !/^\d+$/.test(projectId)) {
    if (window.console) console.warn("[amigo] widget is missing a numeric data-project");
    return;
  }

  var origin;
  try {
    origin = new URL(script.src, window.location.href).origin;
  } catch {
    return;
  }

  var positionAttr = script.getAttribute("data-position");
  var verticalAttr = script.getAttribute("data-vertical");
  var side = positionAttr === "left" ? "left" : "right";
  var vertical = verticalAttr === "top" ? "top" : "bottom";

  var accentAttr = script.getAttribute("data-accent");
  var accent2Attr = script.getAttribute("data-accent-2");
  var labelAttr = script.getAttribute("data-label");
  var accent = accentAttr || "#c2410c";
  var accent2 = accent2Attr || "#ea580c";
  var label = labelAttr || "Chat with us";

  var DISMISS_KEY = "amigo:teaser:dismissed:" + projectId;
  var openedTracked = false;

  function trackOpen() {
    if (openedTracked) return;
    openedTracked = true;
    if (typeof window.fetch !== "function") return;
    try {
      window
        .fetch(origin + "/api/widget/events", {
          method: "POST",
          mode: "cors",
          credentials: "omit",
          keepalive: true,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            project: Number(projectId),
            type: "open",
            host: window.location.host,
          }),
        })
        .catch(function () {
          /* analytics must never break the widget */
        });
    } catch {
      /* ignore */
    }
  }

  function teaserDismissed() {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  }

  function markTeaserDismissed() {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* storage can be unavailable in private mode */
    }
  }

  function hex(value, fallback) {
    return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
  }

  function mount() {
    var host = document.createElement("div");
    host.setAttribute("data-amigo-widget", projectId);
    host.style.cssText = "position:fixed;z-index:2147483000;inset:0;pointer-events:none;";
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

    var style = document.createElement("style");
    root.appendChild(style);

    function renderStyles() {
      var edge = side === "left" ? "left" : "right";
      var verticalEdge = vertical === "top" ? "top" : "bottom";
      var enter = vertical === "top" ? "-14px" : "14px";
      var teaserEnter = vertical === "top" ? "-6px" : "6px";
      style.textContent = [
        ":host{all:initial;position:fixed;inset:0;z-index:2147483000;pointer-events:none}",
        "*{box-sizing:border-box}",
        ".launcher{position:fixed;" + verticalEdge + ":20px;" + edge + ":20px;width:56px;height:56px;border:0;border-radius:999px;",
        "background:" + accent + ";color:#fff;cursor:pointer;pointer-events:auto;",
        "display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,0,0,.35);",
        "overflow:hidden;transition:transform .18s ease,box-shadow .18s ease;}",
        ".launcher:hover{background:" + accent2 + ";transform:translateY(-2px) scale(1.04);box-shadow:0 16px 36px rgba(0,0,0,.45);}",
        ".launcher:focus-visible{outline:2px solid #fff;outline-offset:3px;}",
        ".launcher svg{width:26px;height:26px;display:block;}",
        ".launcher .logo-img{display:none;width:34px;height:34px;border-radius:999px;object-fit:contain;background:#fff;pointer-events:none;}",
        ".launcher[data-logo='true'] .logo-img{display:block}",
        ".launcher .close-icon{display:none}",
        ".launcher[data-logo='true']:not([aria-expanded='true']) .chat-icon{display:none}",
        ".launcher[aria-expanded='true'] .chat-icon{display:none}",
        ".launcher[aria-expanded='true'] .logo-img{display:none}",
        ".launcher[aria-expanded='true'] .close-icon{display:block}",
        ".teaser{position:fixed;" + verticalEdge + ":24px;" + edge + ":88px;max-width:230px;display:flex;align-items:flex-start;gap:4px;",
        "background:#1a1a1a;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:10px 8px 10px 12px;",
        "box-shadow:0 12px 30px rgba(0,0,0,.35);pointer-events:auto;opacity:0;transform:translateY(" + teaserEnter + ");",
        "transition:opacity .18s ease,transform .18s ease;}",
        ".teaser[hidden]{display:none}",
        ".teaser[data-show='true']{opacity:1;transform:translateY(0)}",
        ".teaser-text{margin:0;flex:1;font-size:13px;line-height:1.4;color:#fff;cursor:pointer;background:none;border:0;",
        "padding:0;text-align:left;font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;}",
        ".teaser-text:focus-visible{outline:2px solid #fff;outline-offset:2px;border-radius:6px;}",
        ".teaser-close{flex-shrink:0;background:none;border:0;color:rgba(255,255,255,.55);cursor:pointer;font:inherit;",
        "font-size:15px;line-height:1;padding:2px 3px;border-radius:6px;}",
        ".teaser-close:hover{color:#fff}",
        ".panel{position:fixed;" + verticalEdge + ":88px;" + edge + ":20px;width:390px;height:min(620px,calc(100vh - 120px));",
        "border-radius:18px;overflow:hidden;background:#1a1a1a;pointer-events:auto;",
        "border:1px solid rgba(255,255,255,.10);box-shadow:0 24px 60px rgba(0,0,0,.55);",
        "opacity:0;transform:translateY(" + enter + ") scale(.98);transition:opacity .2s ease,transform .2s ease;}",
        ".panel[data-open='true']{opacity:1;transform:translateY(0) scale(1);}",
        ".panel iframe{display:block;width:100%;height:100%;border:0;background:#1a1a1a;}",
        ".panel[hidden]{display:none}",
        "@media (prefers-reduced-motion: reduce){.launcher,.panel,.teaser{transition:none}}",
        "@media (max-width:480px){.panel{left:10px;right:10px;width:auto;" + verticalEdge + ":84px;height:calc(100vh - 104px);}",
        ".launcher{" + verticalEdge + ":16px;" + edge + ":16px;}",
        ".teaser{left:12px;right:12px;" + verticalEdge + ":84px;max-width:none;}}"
      ].join("");
    }

    renderStyles();

    var panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = true;
    panel.setAttribute("data-open", "false");

    var teaser = document.createElement("div");
    teaser.className = "teaser";
    teaser.hidden = true;
    teaser.setAttribute("role", "status");
    teaser.setAttribute("aria-live", "polite");

    var teaserText = document.createElement("button");
    teaserText.type = "button";
    teaserText.className = "teaser-text";

    var teaserClose = document.createElement("button");
    teaserClose.type = "button";
    teaserClose.className = "teaser-close";
    teaserClose.setAttribute("aria-label", "Dismiss welcome message");
    teaserClose.textContent = "\u00d7";

    teaser.appendChild(teaserText);
    teaser.appendChild(teaserClose);

    var button = document.createElement("button");
    button.type = "button";
    button.className = "launcher";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML =
      '<svg class="chat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
      '<svg class="close-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

    var iframe = null;
    var isOpen = false;
    var teaserTimer = null;

    function ensureFrame() {
      if (iframe) return iframe;
      iframe = document.createElement("iframe");
      iframe.title = label;
      iframe.setAttribute("allow", "clipboard-write");
      iframe.setAttribute("loading", "eager");
      if (panel.style.background) iframe.style.background = panel.style.background;
      iframe.src =
        origin +
        "/embed/" +
        encodeURIComponent(projectId) +
        "?host=" +
        encodeURIComponent(window.location.host);
      panel.appendChild(iframe);
      return iframe;
    }

    function hideTeaser(persist) {
      if (teaserTimer) {
        window.clearTimeout(teaserTimer);
        teaserTimer = null;
      }
      teaser.setAttribute("data-show", "false");
      teaser.hidden = true;
      if (persist) markTeaserDismissed();
    }

    function showTeaser() {
      teaserTimer = null;
      if (isOpen || teaserDismissed() || !teaserText.textContent) return;
      teaser.hidden = false;
      window.requestAnimationFrame(function () {
        teaser.setAttribute("data-show", "true");
      });
    }

    function setOpen(next) {
      isOpen = next;
      if (next) {
        hideTeaser(true);
        trackOpen();
        ensureFrame();
        panel.hidden = false;
        button.setAttribute("aria-expanded", "true");
        window.requestAnimationFrame(function () {
          panel.setAttribute("data-open", "true");
        });
      } else {
        button.setAttribute("aria-expanded", "false");
        panel.setAttribute("data-open", "false");
        window.setTimeout(function () {
          if (!isOpen) panel.hidden = true;
        }, 220);
      }
    }

    var DEFAULT_LOGO = origin + "/brand/amigo-ai-mark.png";

    function applyLogo(url, isDefault) {
      if (!url) return;
      var existing = button.querySelector(".logo-img");
      if (existing) {
        var existingIsDefault = existing.getAttribute("data-default") === "true";
        if (existingIsDefault === Boolean(isDefault)) return;
        button.removeChild(existing);
      }
      var img = document.createElement("img");
      img.className = "logo-img";
      if (isDefault) img.setAttribute("data-default", "true");
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.draggable = false;
      img.onerror = function () {
        if (img.parentNode) img.parentNode.removeChild(img);
        if (isDefault) {
          button.removeAttribute("data-logo");
        } else {
          applyLogo(DEFAULT_LOGO, true);
        }
      };
      img.src = url;
      button.insertBefore(img, button.firstChild);
      button.setAttribute("data-logo", "true");
    }

    function applyConfig(config) {
      if (!config || typeof config !== "object") return;

      if (!accentAttr) accent = hex(config.primaryColor, accent);
      if (!accent2Attr) accent2 = hex(config.accentColor, accent2);

      if (!positionAttr && (config.side === "left" || config.side === "right")) {
        side = config.side;
      }
      if (!verticalAttr && (config.vertical === "top" || config.vertical === "bottom")) {
        vertical = config.vertical;
      }
      renderStyles();

      if (!labelAttr && typeof config.label === "string" && config.label.trim()) {
        label = config.label.trim();
        button.setAttribute("aria-label", label);
        button.title = label;
        if (iframe) iframe.title = label;
      }

      var customLogo = typeof config.logoUrl === "string" ? config.logoUrl.trim() : "";
      if (customLogo) applyLogo(customLogo, false);

      var panelBackground = hex(config.panelBackground, "");
      if (panelBackground) {
        panel.style.background = panelBackground;
        teaser.style.background = panelBackground;
        if (iframe) iframe.style.background = panelBackground;
      }

      var borderColor = hex(config.borderColor, "");
      if (borderColor) {
        teaser.style.borderColor = borderColor;
        panel.style.borderColor = borderColor;
      }

      var textColor = hex(config.textColor, "");
      if (textColor) {
        teaserText.style.color = textColor;
        teaserClose.style.color = textColor;
      }

      if (typeof config.fontFamily === "string" && config.fontFamily) {
        teaser.style.fontFamily = config.fontFamily;
      }

      var copy = typeof config.teaser === "string" ? config.teaser.trim() : "";
      if (copy && !isOpen && !teaserDismissed()) {
        teaserText.textContent = copy;
        teaserTimer = window.setTimeout(showTeaser, 700);
      }
    }

    function loadConfig() {
      if (typeof window.fetch !== "function") return;
      var url =
        origin +
        "/api/widget/config?project=" +
        encodeURIComponent(projectId) +
        "&host=" +
        encodeURIComponent(window.location.host);
      window
        .fetch(url, { credentials: "omit", mode: "cors" })
        .then(function (response) {
          return response.ok ? response.json() : null;
        })
        .then(function (body) {
          if (body && body.ok && body.data) applyConfig(body.data);
        })
        .catch(function () {
          /* keep the default launcher if the config cannot be fetched */
        });
    }

    button.addEventListener("click", function () {
      setOpen(!isOpen);
    });

    teaserText.addEventListener("click", function () {
      setOpen(true);
    });

    teaserClose.addEventListener("click", function () {
      hideTeaser(true);
    });

    window.addEventListener("message", function (event) {
      if (event.origin !== origin) return;
      var data = event.data;
      if (data && data.type === "amigo:close") setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen) setOpen(false);
    });

    root.appendChild(panel);
    root.appendChild(teaser);
    root.appendChild(button);
    document.body.appendChild(host);

    window.AmigoWidget = {
      open: function () {
        setOpen(true);
      },
      close: function () {
        setOpen(false);
      },
      toggle: function () {
        setOpen(!isOpen);
      }
    };

    applyLogo(DEFAULT_LOGO, true);
    loadConfig();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
