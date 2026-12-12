/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from "react";
import { EmptyState } from "./components/EmptyState";
import { Footer } from "./components/Footer";
import { MockBanner } from "./components/MockBanner";
import { Navbar } from "./components/Navbar";
import { ToastProvider } from "./components/ui/Toast";
import { isMockModeEnabled } from "./lib/api";
import { RouterProvider, useRouter } from "./lib/router";
import { DevStatesPage } from "./pages/DevStatesPage";
import { DocsPage } from "./pages/DocsPage";
import { LandingPage } from "./pages/LandingPage";
import { RegistryPage } from "./pages/RegistryPage";
import { SellerDetailPage } from "./pages/SellerDetailPage";
import { SettlementsPage } from "./pages/SettlementsPage";

function AppShell() {
  const { pathname } = useRouter();
  const [mockDataSeen, setMockDataSeen] = useState(false);

  const mockActive = isMockModeEnabled();

  useEffect(() => {
    setMockDataSeen(false);
  }, [pathname]);

  const handleMockDetected = useCallback((isMock: boolean) => {
    setMockDataSeen(isMock);
  }, []);

  // Mock mode means every API call is served from lib/mock-data.ts, so the
  // banner must not depend on a page remembering to report it. `mockDataSeen`
  // is kept as a secondary signal for pages that surface mock records late.
  const showBanner = mockActive || mockDataSeen;

  let content: React.ReactNode;
  if (pathname === "/" || pathname === "") {
    content = <LandingPage onMockDetected={handleMockDetected} />;
  } else if (pathname === "/registry") {
    content = <RegistryPage onMockDetected={handleMockDetected} />;
  } else if (pathname.startsWith("/registry/")) {
    const id = decodeURIComponent(pathname.slice("/registry/".length).replace(/\/+$/, ""));
    content = <SellerDetailPage sellerId={id} onMockDetected={handleMockDetected} />;
  } else if (pathname === "/settlements") {
    content = <SettlementsPage onMockDetected={handleMockDetected} />;
  } else if (pathname === "/docs") {
    content = <DocsPage />;
  } else if (pathname === "/dev-states") {
    content = <DevStatesPage />;
  } else {
    content = (
      <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8">
        <EmptyState
          heading="Page not found."
          body="The route you requested does not exist on Waypoint."
          action={{ label: "Return home →", href: "/" }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[var(--bg)] text-[var(--text)]">
      <MockBanner visible={showBanner} />
      <Navbar bannerOffset={showBanner} />
      <main id="main-content" className="w-full min-w-0 overflow-x-clip">
        {content}
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </ToastProvider>
  );
}
