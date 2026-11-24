import { StudentWorkspaceShell } from "../components/StudentWorkspaceShell";
function StudentDashboardPage() {
  return (
    <StudentWorkspaceShell>
      <section
        id="overview"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold">
          Welcome to CareerMatch AI
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          Build your career profile, manage your CV
          and discover suitable job opportunities.
        </p>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          {
            title: "My Profile",
            description: "Manage your career information.",
          },
          {
            title: "My CVs",
            description: "Upload and manage your CV documents.",
          },
          {
            title: "Job Discovery",
            description: "Explore suitable career opportunities.",
          },
        ].map((item) => (
          <article
            key={item.title}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h3 className="font-semibold">
              {item.title}
            </h3>

            <p className="mt-2 text-sm text-slate-600">
              {item.description}
            </p>
          </article>
        ))}
      </section>
    </StudentWorkspaceShell>
  );
}

export { StudentDashboardPage };