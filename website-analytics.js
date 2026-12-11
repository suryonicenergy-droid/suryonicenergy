/* SURYONIC ENERGY anonymous website analytics. No personal form data or IP is collected. */
(function () {
  try {
    if (!window.supabase || !window.SURYONIC_SUPABASE_URL || !window.SURYONIC_SUPABASE_ANON_KEY) return;
    var path = location.pathname || "/";
    if (/\/(admin(?:-[^/]*)?|site-visits|payment-receipts|customer-portal)(?:\.html)?$/i.test(path)) return;
    var makeId = function () {
      if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
      return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0;
        return (c === "x" ? r : (r & 3 | 8)).toString(16);
      });
    };
    var getId = function (key) {
      var value = localStorage.getItem(key);
      if (!value || value.length < 16 || value.length > 80) {
        value = makeId();
        localStorage.setItem(key, value);
      }
      return value;
    };
    var visitorId = getId("se_analytics_visitor");
    var sessionId = sessionStorage.getItem("se_analytics_session");
    if (!sessionId) {
      sessionId = makeId();
      sessionStorage.setItem("se_analytics_session", sessionId);
    }
    var client = window.supabase.createClient(
      window.SURYONIC_SUPABASE_URL,
      window.SURYONIC_SUPABASE_ANON_KEY,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    );
    client.from("website_analytics").insert({
      visitor_id: visitorId,
      session_id: sessionId,
      page_path: path.slice(0, 300),
      page_title: (document.title || "").slice(0, 200),
      referrer: document.referrer ? document.referrer.slice(0, 500) : null,
      event_type: "page_view"
    }).then(function (result) {
      if (result && result.error && window.console) console.warn("Website analytics unavailable:", result.error.message);
    }).catch(function () {});
  } catch (e) {
    /* Analytics must never interfere with the website's existing features. */
  }
})();
