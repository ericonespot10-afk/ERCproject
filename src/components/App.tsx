"use client";

import { useCallback, useEffect, useState } from "react";
import AdminDashboard from "./admin/AdminDashboard";
import AdminPinPrompt from "./AdminPinPrompt";
import Kiosk from "./Kiosk";
import PrintArea, { type PrintJob } from "./PrintArea";
import { useAppData } from "@/lib/store";
import { THEMES } from "@/lib/themes";
import { brandOf } from "@/lib/types";

export default function App() {
  const data = useAppData();
  const [view, setView] = useState<"kiosk" | "admin">("kiosk");
  const [prompt, setPrompt] = useState(false);
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);

  const closePrompt = useCallback(() => setPrompt(false), []);
  const exitAdmin = useCallback(() => setView("kiosk"), []);
  const theme = data?.settings.theme ?? "emerald";

  // Mirror the theme onto <html> (page background behind overscroll) and the browser UI colour.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const t = THEMES.find((x) => x.id === theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && t) meta.setAttribute("content", t.header === "#ffffff" ? t.brand : t.header);
  }, [theme]);

  const tabTitle = data ? brandOf(data.settings).title : null;
  useEffect(() => {
    if (tabTitle) document.title = tabTitle;
  }, [tabTitle]);

  if (!data) {
    return (
      <div className="flex h-dvh items-center justify-center bg-ink-50 text-2xl font-semibold text-ink-500">
        Loading attendance…
      </div>
    );
  }

  return (
    <div data-theme={theme} className="min-h-dvh bg-ink-50 text-ink-900">
      <div className="print:hidden">
        {view === "kiosk" ? (
          <Kiosk data={data} paused={prompt} onAdmin={() => setPrompt(true)} />
        ) : (
          <AdminDashboard data={data} onExit={exitAdmin} onPrint={setPrintJob} />
        )}
      </div>
      {prompt && view === "kiosk" && (
        <AdminPinPrompt
          adminPin={data.settings.adminPin}
          onCancel={closePrompt}
          onSuccess={() => {
            setPrompt(false);
            setView("admin");
          }}
        />
      )}
      <PrintArea job={printJob} />
    </div>
  );
}
