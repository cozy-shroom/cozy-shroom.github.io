/*
 * Cozy Shroom Games feedback form, used by /feedback/.
 * Copied from the feedback Worker repo (public/feedback.js) with the site's wording.
 * The page holds <div data-cozy-feedback data-endpoint="https://...workers.dev">.
 * Styles live in site.css under "feedback form".
 *
 * Reads ?game=, ?v=, ?platform= and ?from=game from the page URL so a game can
 * open the page with its name and version already filled in.
 * No cookies, no tracking, nothing stored in the browser.
 */
(function () {
  "use strict";

  var TYPES = [
    { value: "bug", label: "Bug" },
    { value: "idea", label: "Idea" },
    { value: "praise", label: "Love it" },
    { value: "other", label: "Other" }
  ];
  var MAX = 4000;

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "className") node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (window.__cozyTurnstile) return window.__cozyTurnstile;
    window.__cozyTurnstile = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = function () { resolve(window.turnstile); };
      s.onerror = function () { reject(new Error("turnstile-load")); };
      document.head.appendChild(s);
    });
    return window.__cozyTurnstile;
  }

  function mount(root) {
    var endpoint = (root.getAttribute("data-endpoint") || "").replace(/\/+$/, "");
    if (!endpoint) return;
    var params = new URLSearchParams(window.location.search);
    var openedAt = Date.now();
    var token = "";
    var widgetId = null;

    var status = el("p", { className: "csf-status", role: "status", "aria-live": "polite" });
    var gameSelect = el("select", { id: "csf-game", name: "game", required: "required" });
    var typeGroup = el("div", { className: "csf-types", role: "radiogroup", "aria-labelledby": "csf-type-label" });
    TYPES.forEach(function (t, i) {
      var id = "csf-type-" + t.value;
      var input = el("input", { type: "radio", id: id, name: "type", value: t.value });
      if (i === 0) input.required = true;
      typeGroup.appendChild(el("span", { className: "csf-chip" }, [input, el("label", { for: id, text: t.label })]));
    });
    var message = el("textarea", {
      id: "csf-message", name: "message", rows: "5", maxlength: String(MAX), required: "required",
      placeholder: "Where did you get stuck, bored or hooked?"
    });
    var counter = el("span", { className: "csf-counter", "aria-hidden": "true", text: "0 / " + MAX });
    var contact = el("input", {
      id: "csf-contact", name: "contact", type: "text", maxlength: "200", autocomplete: "email",
      placeholder: "Email or a handle, only if you want a reply"
    });
    // Honeypot: hidden from people and screen readers, bots fill it in.
    var trap = el("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    var check = el("div", { className: "csf-check" });
    var button = el("button", { type: "submit", className: "csf-submit", text: "Send feedback" });

    var form = el("form", { className: "csf-form", novalidate: "novalidate" }, [
      el("div", { className: "csf-field" }, [el("label", { for: "csf-game", text: "Game" }), gameSelect]),
      el("div", { className: "csf-field" }, [el("span", { id: "csf-type-label", className: "csf-label", text: "What kind of feedback?" }), typeGroup]),
      el("div", { className: "csf-field" }, [el("label", { for: "csf-message", text: "Your feedback" }), message, counter]),
      el("div", { className: "csf-field" }, [el("label", { for: "csf-contact", text: "Contact (optional)" }), contact]),
      el("div", { className: "csf-trap", "aria-hidden": "true" }, [el("label", { text: "Leave this empty" }), trap]),
      check,
      button,
      status
    ]);

    var thanks = el("div", { className: "csf-thanks", hidden: "hidden" }, [
      el("p", { className: "csf-thanks-title", text: "Thank you!" }),
      el("p", { text: "It reached me, and I read every one." }),
      el("button", { type: "button", className: "csf-again", text: "Send another" })
    ]);

    root.textContent = "";
    root.classList.add("csf");
    root.appendChild(form);
    root.appendChild(thanks);

    message.addEventListener("input", function () { counter.textContent = message.value.length + " / " + MAX; });

    function setStatus(text, isError) {
      status.textContent = text || "";
      status.classList.toggle("csf-error", !!isError);
    }

    function fillGames(games) {
      gameSelect.textContent = "";
      gameSelect.appendChild(el("option", { value: "", text: "Pick a game" }));
      games.forEach(function (g) { gameSelect.appendChild(el("option", { value: g.slug, text: g.name })); });
      var wanted = params.get("game");
      if (wanted && games.some(function (g) { return g.slug === wanted; })) gameSelect.value = wanted;
    }

    function resetCheck() {
      token = "";
      if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
    }

    fetch(endpoint + "/config", { credentials: "omit" })
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        fillGames(cfg.games || []);
        return loadTurnstile().then(function (ts) {
          widgetId = ts.render(check, {
            sitekey: cfg.turnstileSiteKey,
            appearance: "interaction-only",
            theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
            action: "feedback",
            callback: function (t) { token = t; },
            "expired-callback": resetCheck,
            "error-callback": function () { token = ""; }
          });
        });
      })
      .catch(function () {
        setStatus("The feedback form couldn't load. Please try again in a bit.", true);
        button.disabled = true;
      });

    thanks.querySelector(".csf-again").addEventListener("click", function () {
      message.value = "";
      counter.textContent = "0 / " + MAX;
      thanks.hidden = true;
      form.hidden = false;
      openedAt = Date.now();
      resetCheck();
      message.focus();
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var type = form.querySelector('input[name="type"]:checked');
      if (!gameSelect.value) { setStatus("Pick a game first.", true); gameSelect.focus(); return; }
      if (!type) { setStatus("Pick what kind of feedback this is.", true); typeGroup.querySelector("input").focus(); return; }
      if (message.value.trim().length < 5) { setStatus("Tell me a little more.", true); message.focus(); return; }
      if (!token) { setStatus("One moment, finishing a quick check. Try again in a few seconds.", true); return; }

      button.disabled = true;
      setStatus("Sending…");
      fetch(endpoint + "/feedback", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: gameSelect.value,
          type: type.value,
          message: message.value,
          contact: contact.value,
          version: params.get("v") || "",
          platform: params.get("platform") || "",
          source: params.get("from") === "game" ? "game" : "site",
          website: trap.value,
          elapsedMs: Date.now() - openedAt,
          turnstileToken: token
        })
      })
        .then(function (r) { return r.json().then(function (body) { return { ok: r.ok, body: body }; }); })
        .then(function (res) {
          if (res.ok) {
            setStatus("");
            form.hidden = true;
            thanks.hidden = false;
          } else {
            setStatus((res.body && res.body.error) || "That didn't go through. Please try again.", true);
          }
        })
        .catch(function () { setStatus("That didn't go through. Check your connection and try again.", true); })
        .then(function () { button.disabled = false; resetCheck(); });
    });
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-cozy-feedback]"), mount);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
