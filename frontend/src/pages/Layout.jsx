import React, { useEffect } from "react";
import { Outlet } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import GlobalPopupLayer from "../components/popups/GlobalPopupLayer";
import { loadAppearance } from "../styles/theme";
import useProfileStore from "../store/ProfileStore";
import NewProfile from "./NewProfile";
import { ParchmentSheet } from "../styles/parchment";

// The user's theme and colours (Settings → Appearance), applied once as
// the app loads so the first paint is already in the right look.
loadAppearance();

/* The frame around every page: the header, the page on the dark desk
   (desk-deep — dark leather brown in parchment, slate in classic), the
   card windows, and the footer.

   It also fetches the profile in use (/me) once when the app starts. The
   pages, card windows and footer only show once there is one: a new app
   asks for a profile first (NewProfile). */
function Layout() {
  const fetchUser = useProfileStore((s) => s.fetchUser);
  const status = useProfileStore((s) => s.userStatus);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const ready = status === "ready";

  return (
    <div>
      <header>
        <Header />
      </header>
      <div className="min-h-screen bg-desk-deep">
        {ready && (
          <>
            <Outlet />
            <GlobalPopupLayer />
          </>
        )}
        {status === "none" && <NewProfile />}
        {status === "error" && <NoServer onRetry={fetchUser} />}
      </div>
      {ready && (
        <footer>
          <Footer />
        </footer>
      )}
    </div>
  );
}

// The backend isn't answering (not started, or it crashed).
function NoServer({ onRetry }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center py-10">
      <div className="w-full max-w-md">
        <ParchmentSheet>
          <p className="text-center text-[17px] text-ink">The app's server isn't answering.</p>
          <p className="mt-2 text-center text-sm italic text-ink-faded">Is the backend running? Then try again.</p>
          <div className="mt-4 flex justify-center">
            <button type="button" onClick={onRetry} className="rounded-md border border-rubric/60 px-5 py-1.5 text-rubric transition hover:bg-rubric hover:text-page-light">
              Try again
            </button>
          </div>
        </ParchmentSheet>
      </div>
    </div>
  );
}

export default Layout;