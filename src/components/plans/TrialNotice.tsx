import { Link } from "@tanstack/react-router";
import { usePlan } from "@/lib/use-plan";

/** Línea en Inicio mientras dura la prueba de Pro. */
export function TrialNotice() {
  const plan = usePlan();
  if (plan.access !== "trial") return null;
  const urgent = plan.trialDaysLeft <= 3;
  return (
    <p
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-4 py-3 text-[14px] ${
        urgent ? "bg-warning-bg" : "bg-surface-2"
      }`}
    >
      <span>
        <strong>
          Te {plan.trialDaysLeft === 1 ? "queda 1 día" : `quedan ${plan.trialDaysLeft} días`} de
          Pro.
        </strong>{" "}
        Después pasas a Gratis, sin perder tus ventas.
      </span>
      <Link to="/planes" className="h-9 content-center font-bold text-accent-text hover:underline">
        Ver planes
      </Link>
    </p>
  );
}
