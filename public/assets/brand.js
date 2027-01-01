// The site's name lives here, and only here. To rename the Hub, change these lines.
// Every page, the menu, the footer and the browser tab pick it up.
window.HUB_BRAND = {
  name: "Unity Nexus Hub",      // full name, as it shows in the browser tab
  word: "Unity",                // the word drawn in gold in the logo and headings
  tagline: "Play · Connect · Grow",   // shown above the home page heading, in the intro and the footer
  about: "A social lifestyle community",
  groupChat: "https://chat.whatsapp.com/HjHvp8PlMTMD5wuwi6lO3g"                 // link to the community group chat; when set, the Social card on the home page opens it
};

// Look switch (footer button, hub.js): players who pick the classic look get it on every page, before the page draws.
try { if (localStorage.getItem("unhLook") === "classic") document.documentElement.setAttribute("data-look", "classic"); } catch (e) {}
