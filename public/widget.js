(() => {
  const script = document.currentScript;
  const business = script instanceof HTMLScriptElement ? script.dataset.business : null;
  if (!business || !/^[a-z0-9-]{3,120}$/i.test(business)) return;
  const appUrl = new URL(script.src).origin;
  const host = document.createElement("div");
  host.setAttribute("data-dacksoft-support", business);
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `:host{all:initial;position:fixed;z-index:2147483000;right:20px;bottom:20px;font-family:Arial,Helvetica,sans-serif}button{font:600 14px Arial,sans-serif;cursor:pointer}.launcher{width:58px;height:58px;border:0;border-radius:50%;background:#20489a;color:#fff;box-shadow:0 7px 25px #0e234d45;display:grid;place-items:center}.launcher:hover{background:#173b84}.launcher svg{width:25px;height:25px}.panel{position:absolute;right:0;bottom:72px;width:min(390px,calc(100vw - 32px));height:min(650px,calc(100dvh - 110px));background:#fff;border-radius:18px;box-shadow:0 18px 55px #1326473d;overflow:hidden;display:none}.panel.open{display:block}iframe{width:100%;height:100%;border:0;background:#fff}.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(max-width:480px){:host{right:12px;bottom:12px}.panel{position:fixed;inset:12px;width:auto;height:auto;border-radius:16px}.launcher{width:54px;height:54px}}`;
  const launcher = document.createElement("button");
  launcher.className = "launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-expanded", "false");
  launcher.setAttribute("aria-label", "Open customer support");
  launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg><span class="sr">Support</span>';
  const panel = document.createElement("div");
  panel.className = "panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Customer support");
  let frame;
  let loaded = false;
  launcher.addEventListener("click", async () => {
    const opening = !panel.classList.contains("open");
    panel.classList.toggle("open", opening);
    launcher.setAttribute("aria-expanded", String(opening));
    launcher.setAttribute("aria-label", opening ? "Close customer support" : "Open customer support");
    if (!opening || loaded) return;
    launcher.disabled = true;
    try {
      const response = await fetch(`${appUrl}/api/public/widget-token/${encodeURIComponent(business)}`, { method: "POST", mode: "cors", cache: "no-store" });
      const body = await response.json();
      if (!response.ok || typeof body.token !== "string") throw new Error("Support widget unavailable");
      frame = document.createElement("iframe");
      frame.title = "Business customer support";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = `${appUrl}/support/${encodeURIComponent(business)}?widget=${encodeURIComponent(body.token)}`;
      panel.append(frame);
      loaded = true;
    } catch {
      panel.classList.remove("open");
      launcher.setAttribute("aria-expanded", "false");
      launcher.setAttribute("aria-label", "Open customer support");
      console.warn("Dacksoft support widget could not start. Check the allowed website URL in Dacksoft.");
    } finally { launcher.disabled = false; }
  });
  shadow.append(style, panel, launcher);
  if (document.body) document.body.append(host);
  else document.addEventListener("DOMContentLoaded", () => document.body?.append(host), { once: true });
})();
