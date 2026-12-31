/*!
 * Amigo AI chat widget
 * Usage: <script src="https://<your-app>/widget.js" data-project="12" async></script>
 *
 * Optional attributes:
 *   data-position   right (default) | left
 *   data-label      accessible label / tooltip text
 *   data-accent     launcher gradient start colour
 *   data-accent-2   launcher gradient end colour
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

  var position = (script.getAttribute("data-position") || "right").toLowerCase() === "left" ? "left" : "right";
  var accent = script.getAttribute("data-accent") || "#7c3aed";
  var accent2 = script.getAttribute("data-accent-2") || "#d946ef";
  var label = script.getAttribute("data-label") || "Chat with us";

  function mount() {
    var host = document.createElement("div");
    host.setAttribute("data-amigo-widget", projectId);
    host.style.cssText = "position:fixed;z-index:2147483000;inset:0;pointer-events:none;";
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

    var style = document.createElement("style");
    style.textContent = [
      ":host{all:initial;position:fixed;inset:0;z-index:2147483000;pointer-events:none}",
      "*{box-sizing:border-box}",
      ".launcher{position:fixed;bottom:20px;" + position + ":20px;width:56px;height:56px;border:0;border-radius:999px;",
      "background:linear-gradient(135deg," + accent + "," + accent2 + ");color:#fff;cursor:pointer;pointer-events:auto;",
      "display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,0,0,.35);",
      "transition:transform .18s ease,box-shadow .18s ease;}",
      ".launcher:hover{transform:translateY(-2px) scale(1.04);box-shadow:0 16px 36px rgba(0,0,0,.45);}",
      ".launcher:focus-visible{outline:2px solid #fff;outline-offset:3px;}",
      ".launcher svg{width:26px;height:26px;display:block;}",
      ".launcher .close-icon{display:none}",
      ".launcher[aria-expanded='true'] .chat-icon{display:none}",
      ".launcher[aria-expanded='true'] .close-icon{display:block}",
      ".panel{position:fixed;bottom:88px;" + position + ":20px;width:390px;height:min(620px,calc(100vh - 120px));",
      "border-radius:18px;overflow:hidden;background:#0b0913;pointer-events:auto;",
      "border:1px solid rgba(255,255,255,.10);box-shadow:0 24px 60px rgba(0,0,0,.55);",
      "opacity:0;transform:translateY(14px) scale(.98);transition:opacity .2s ease,transform .2s ease;}",
      ".panel[data-open='true']{opacity:1;transform:translateY(0) scale(1);}",
      ".panel iframe{display:block;width:100%;height:100%;border:0;background:#0b0913;}",
      ".panel[hidden]{display:none}",
      "@media (prefers-reduced-motion: reduce){.launcher,.panel{transition:none}}",
      "@media (max-width:480px){.panel{left:10px;right:10px;width:auto;bottom:84px;height:calc(100vh - 104px);}",
      ".launcher{bottom:16px;" + position + ":16px;}}"
    ].join("");
    root.appendChild(style);

    var panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = true;
    panel.setAttribute("data-open", "false");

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

    function ensureFrame() {
      if (iframe) return iframe;
      iframe = document.createElement("iframe");
      iframe.title = label;
      iframe.setAttribute("allow", "clipboard-write");
      iframe.setAttribute("loading", "eager");
      iframe.src =
        origin +
        "/embed/" +
        encodeURIComponent(projectId) +
        "?host=" +
        encodeURIComponent(window.location.host);
      panel.appendChild(iframe);
      return iframe;
    }

    function setOpen(next) {
      isOpen = next;
      if (next) {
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

    button.addEventListener("click", function () {
      setOpen(!isOpen);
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
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
