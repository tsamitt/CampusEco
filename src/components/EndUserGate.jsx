import { useEffect, useState } from "react";
import { clearEndUserSession, endUserApi, getEndUserSession } from "../Api/trackingApi.js";
import EndUserAuth from "./EndUserAuth.jsx";
import "../css/operator.css";

// Wraps an End-User page so it only shows after sign-in, with an account bar and a Sign out button.
// Signing out unmounts the page, which also stops its 5 second refresh timers.
export function withEndUserGate(Page) {
  function Gated() {
    const [state, setState] = useState({ status: "checking", user: null, message: "" });

    // On load, check the saved token with the API. An expired token sends the person to the sign-in screen.
    useEffect(() => {
      let stopped = false;

      if (!getEndUserSession()) {
        setState({ status: "signedOut", user: null, message: "" });
        return undefined;
      }

      endUserApi
        .me()
        .then((user) => {
          if (!stopped) setState({ status: "in", user, message: "" });
        })
        .catch((error) => {
          if (stopped) return;
          if (error.status === 401) {
            clearEndUserSession();
            setState({ status: "signedOut", user: null, message: "" });
          } else {
            setState({ status: "error", user: null, message: error.message });
          }
        });

      return () => {
        stopped = true;
      };
    }, []);

    function signOut() {
      clearEndUserSession();
      setState({ status: "signedOut", user: null, message: "" });
    }

    if (state.status === "checking") {
      return (
        <main>
          <p role="status">Checking your account...</p>
        </main>
      );
    }

    if (state.status === "error") {
      return (
        <main>
          <p className="feedback error" role="alert">{state.message}</p>
          <button type="button" onClick={() => window.location.reload()}>Try again</button>
        </main>
      );
    }

    if (state.status === "signedOut") {
      return <EndUserAuth onAuthenticated={(user) => setState({ status: "in", user, message: "" })} />;
    }

    return (
      <>
        <div className="operator-account-bar">
          <div>
            <strong>Signed in as {state.user.name}</strong>
            <span>{state.user.email}</span>
          </div>
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
        <Page />
      </>
    );
  }

  Gated.displayName = "EndUserGate(" + (Page.displayName || Page.name || "Page") + ")";
  return Gated;
}
