window.JCFirebaseConfig = {
  apiKey: "AIzaSyC0lp04PMl8odE1c2jm6s0LlR5RwbNSJQc",
  authDomain: "jehowa-e7ff7.firebaseapp.com",
  databaseURL: "https://jehowa-e7ff7-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "jehowa-e7ff7",
  storageBucket: "jehowa-e7ff7.firebasestorage.app",
  messagingSenderId: "808327755793",
  appId: "1:808327755793:web:ebfd65e1af21087437d9b0"
};


(function () {
  const cfg = window.JCFirebaseConfig;
  const configured =
    cfg &&
    cfg.apiKey &&
    cfg.apiKey !== "WKLEJ_API_KEY" &&
    cfg.databaseURL &&
    cfg.databaseURL.indexOf("TWOJ_PROJEKT") === -1 &&
    typeof firebase !== "undefined";

  let rtdb = null;
  if (configured) {
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(cfg);
      }
      rtdb = firebase.database();
    } catch {
      rtdb = null;
    }
  }

  window.JCFirebase = {
    isEnabled: () => Boolean(rtdb),
    ref: (path) => (rtdb ? rtdb.ref(path) : null),
    get: async (path) => {
      if (!rtdb) return null;
      const snap = await rtdb.ref(path).once("value");
      return snap.val();
    },
    set: async (path, value) => {
      if (!rtdb) return;
      await rtdb.ref(path).set(value);
    },
    update: async (path, value) => {
      if (!rtdb) return;
      await rtdb.ref(path).update(value);
    },
    remove: async (path) => {
      if (!rtdb) return;
      await rtdb.ref(path).remove();
    },
    subscribe: (path, callback) => {
      if (!rtdb) return () => {};
      const ref = rtdb.ref(path);
      const handler = (snap) => callback(snap.val());
      ref.on("value", handler);
      return () => ref.off("value", handler);
    }
  };
})();