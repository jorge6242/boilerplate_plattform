import { getAppName } from "@/shared/config/app-config";

export function DashboardView() {
  return (
    <main className="dashboard-page">
      <section aria-labelledby="dashboard-title">
        <p className="eyebrow">{getAppName()}</p>
        <h1 id="dashboard-title">Panel principal</h1>
        <p>Tu sesión está activa.</p>
      </section>
    </main>
  );
}
