import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRightIcon,
  CaretDownIcon,
  CheckIcon,
  HandCoinsIcon,
  ShareNetworkIcon,
  ChartBarIcon,
  NotebookIcon,
  CalculatorIcon,
} from "@phosphor-icons/react";
import { Logo } from "@/components/ui/logo";
import { buttonClass } from "@/components/ui/button-styles";
import { OAUTH_PENDING_KEY, useAuth } from "@/core/auth/auth-context";
import { useReveal } from "@/lib/use-reveal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Grofit — Tus ventas, sin libreta" },
      {
        name: "description",
        content:
          "Registra ventas, cobra lo pendiente y manda tickets por WhatsApp desde tu celular. Para quien produce y vende: pan, salsas, velas, joyería, miel y más. Empieza gratis.",
      },
    ],
  }),
  component: LandingPage,
});

const TRADES = [
  "Pan",
  "Salsas",
  "Velas",
  "Joyería",
  "Miel",
  "Cerámica",
  "Café",
  "Jabones",
  "Ropa",
  "Conservas",
  "Repostería",
  "Cosmética natural",
];

const FEATURES = [
  {
    icon: ChartBarIcon,
    title: "Cuánto te queda, sin hacer cuentas.",
    copy: "Lo cobrado, lo que te costó y tu ganancia del día, en una sola vista.",
    img: "/landing/dash-desktop.webp",
    alt: "Inicio de Grofit: ganancia bruta del día, cuánto te queda de lo cobrado y lo que falta por cobrar",
    w: 2880,
    h: 1130,
    wide: true,
  },
  {
    icon: HandCoinsIcon,
    title: "Cobra lo que te deben.",
    copy: "Consignaciones y por cobrar en una lista. Si te regresaron piezas, ajustas la nota antes de cobrar.",
    img: "/landing/por-cobrar.webp",
    alt: "Lista de ventas por cobrar en Grofit con el total pendiente",
    w: 780,
    h: 666,
  },
  {
    icon: NotebookIcon,
    title: "Tu libreta, día por día.",
    copy: "Cada venta con su total del día. Busca por cliente o producto y toca una para ver su ticket.",
    img: "/landing/ventas.webp",
    alt: "Ventas de Grofit agrupadas por día, con lo vendido y lo que falta por cobrar",
    w: 780,
    h: 1688,
  },
  {
    icon: ShareNetworkIcon,
    title: "Ticket por WhatsApp.",
    copy: "Claro, con folio y forma de pago. Tu cliente lo recibe al instante.",
    img: "/landing/ticket-whatsapp.webp",
    alt: "Ticket de venta en Grofit con el botón para mandarlo por WhatsApp",
    w: 780,
    h: 1688,
  },
];

const STEPS = ["Crea tu cuenta", "Registra tu primera venta", "Manda el ticket"];

const FAQS = [
  {
    q: "¿Cuánto cuesta?",
    a: "Registrar ventas es gratis y no pedimos tarjeta. Pro sale en enero: costará $149 al mes, y los primeros 50 negocios pagarán $99 durante su primer año.",
  },
  {
    q: "¿Qué pasa con mi cuenta cuando salga Pro?",
    a: "Sigues en Gratis con todo lo que ya registraste. Además te damos 14 días de Pro para que lo pruebes, sin tarjeta. Si no lo eliges, regresas a Gratis sin perder ninguna venta.",
  },
  {
    q: "¿Tengo que capturar todo mi inventario?",
    a: "No. El inventario es opcional: puedes vender sin contar existencias y activarlo cuando quieras.",
  },
  {
    q: "¿Sirve si dejo producto a consignación?",
    a: "Sí. La venta queda por cobrar hasta que te paguen. Si te regresan piezas, ajustas la nota antes de cobrar.",
  },
  {
    q: "¿Hay que descargar algo?",
    a: "No. Funciona en el navegador del celular o la compu. Puedes agregarlo a tu pantalla de inicio.",
  },
  {
    q: "¿Puedo cancelar Pro?",
    a: "Sí, cuando quieras y desde la app. No hay plazos forzosos.",
  },
];

type Plan = {
  name: string;
  description: string;
  price: string;
  period: string;
  priceNote?: string;
  tag?: string;
  soon: boolean;
  featured?: boolean;
  includesLabel?: string;
  features: string[];
};

const PLANS: Plan[] = [
  {
    name: "Gratis",
    description: "Para anotar cada venta sin libreta ni Excel.",
    price: "$0",
    period: "para siempre",
    soon: false,
    features: [
      "Ventas y tickets sin límite",
      "Hasta 25 productos",
      "Hasta 3 tiendas",
      "Tus últimos 30 días en Inicio y Ventas",
      "Calculadora de costo real en 2 productos",
    ],
  },
  {
    name: "Pro",
    description: "Para saber cuánto te deja cada producto y cada tienda.",
    price: "$99",
    period: "al mes durante tu primer año",
    priceNote: "Después, $149. Solo para los primeros 50 negocios.",
    tag: "Precio fundador",
    soon: true,
    featured: true,
    includesLabel: "Todo lo de Gratis, y además:",
    features: [
      "Calculadora de costo real en todos tus productos",
      "Todo tu historial, desde tu primera venta",
      "Productos y tiendas sin límite",
      "Qué tienda te regresa más producto",
      "Exportar a Excel",
      "Ayuda por WhatsApp",
    ],
  },
  {
    name: "Negocio",
    description: "Para cuando vendes con más personas o en varios lugares.",
    price: "$299",
    period: "al mes",
    soon: true,
    includesLabel: "Todo lo de Pro, y además:",
    features: [
      "Hasta 5 personas, cada una con su acceso",
      "Varios eventos a la vez, cada uno con su corte",
      "Reportes por punto de venta y por vendedor",
    ],
  },
];

const COST_ROWS: [string, string][] = [
  ["Harina y levadura", "$9.40"],
  ["Aceite y sal", "$1.80"],
  ["Empaque", "$2.50"],
  ["Gas y luz", "$3.10"],
  ["Tu tiempo", "$5.20"],
];

function LandingPage() {
  const { user, startGuestDemo } = useAuth();
  const navigate = useNavigate();
  const tryDemo = () => {
    startGuestDemo();
    navigate({ to: "/app" });
  };

  // Al volver de iniciar sesión con Google, ir directo al panel y no dejar a la persona en la landing.
  const [returningFromAuth] = useState(() => {
    if (typeof window === "undefined") return false;
    let pending = false;
    try {
      const startedAt = Number(window.sessionStorage.getItem(OAUTH_PENDING_KEY));
      // Solo cuenta si el inicio de sesión empezó hace menos de 10 minutos.
      pending = startedAt > 0 && Date.now() - startedAt < 10 * 60 * 1000;
    } catch {
      // sin almacenamiento
    }
    return pending || /[?&#](code|access_token)=/.test(window.location.href);
  });
  useEffect(() => {
    if (!returningFromAuth || !user) return;
    try {
      window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
    } catch {
      // sin almacenamiento
    }
    navigate({ to: "/app", replace: true });
  }, [returningFromAuth, user, navigate]);

  const ctaTo = user ? "/app" : "/login";
  const ctaSearch = user ? undefined : { modo: "registro" };
  const ctaLabel = user ? "Abrir mi panel" : "Crear mi cuenta gratis";
  useReveal();

  // Barra fija en móvil: aparece al pasar el hero y se esconde al llegar al cierre.
  const heroRef = useRef<HTMLElement | null>(null);
  const finalRef = useRef<HTMLElement | null>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  const [finalVisible, setFinalVisible] = useState(false);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.target === heroRef.current) setHeroVisible(e.isIntersecting);
        if (e.target === finalRef.current) setFinalVisible(e.isIntersecting);
      });
    });
    if (heroRef.current) io.observe(heroRef.current);
    if (finalRef.current) io.observe(finalRef.current);
    return () => io.disconnect();
  }, []);
  const showStickyCta = !heroVisible && !finalVisible;

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-text-primary selection:bg-cta selection:text-cta-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="Grofit, inicio">
            <Logo className="h-8 w-auto" />
          </Link>
          <nav
            aria-label="Secciones"
            className="ml-8 mr-auto hidden gap-7 text-[15px] text-text-secondary md:flex"
          >
            <a href="#que-hace" className="hover:text-text-primary">
              Qué hace
            </a>
            <a href="#precios" className="hover:text-text-primary">
              Precios
            </a>
            <a href="#preguntas" className="hover:text-text-primary">
              Preguntas
            </a>
          </nav>
          <span className="mr-auto md:hidden" />
          {!user && (
            <Link to="/login" className={buttonClass({ variant: "ghost", size: "sm" })}>
              Entrar
            </Link>
          )}
          <Link
            to={ctaTo}
            search={ctaSearch}
            className={buttonClass({ variant: "primary", size: "sm" })}
          >
            {user ? "Abrir panel" : "Crear cuenta"}
          </Link>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section ref={heroRef} className="border-b border-text-primary">
          <div className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pt-16">
            <div className="lg:pb-24">
              <h1 className="landing-in font-display text-[52px] font-black leading-[0.9] tracking-[-0.04em] sm:text-[80px] lg:text-[96px]">
                Tus ventas,
                <br />
                <span className="relative inline-block">
                  sin libreta.
                  <span
                    aria-hidden
                    className="landing-underline absolute -bottom-1 left-0 h-2 w-full origin-left bg-cta sm:h-3"
                  />
                </span>
              </h1>
              <p className="landing-in landing-delay-1 mt-6 max-w-[440px] text-[18px] leading-snug text-text-secondary sm:text-[20px]">
                Registra, cobra y manda tickets por WhatsApp desde tu celular. Y ve cuánto te queda.
              </p>
              <div className="landing-in landing-delay-2 mt-7 flex flex-col gap-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    to={ctaTo}
                    search={ctaSearch}
                    className={buttonClass({
                      variant: "cta",
                      size: "lg",
                      className: "group w-full sm:w-auto",
                    })}
                  >
                    {ctaLabel}
                    <ArrowRightIcon
                      className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1"
                      weight="bold"
                    />
                  </Link>
                  {!user && (
                    <button
                      type="button"
                      onClick={tryDemo}
                      className={buttonClass({
                        variant: "secondary",
                        size: "lg",
                        className: "w-full sm:w-auto",
                      })}
                    >
                      Pruébalo sin registrarte
                    </button>
                  )}
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-text-muted">
                  {["Sin tarjeta", "Listo en 1 minuto"].map((t) => (
                    <li key={t} className="flex items-center gap-1.5">
                      <CheckIcon className="h-4 w-4 text-success" weight="bold" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Producto real: celular + ticket */}
            <div className="relative mx-auto w-full max-w-[460px] lg:mr-0">
              <div className="landing-phone relative mx-auto w-[78%] max-w-[330px] overflow-hidden rounded-t-[34px] border-[9px] border-b-0 border-text-primary bg-surface">
                <img
                  src="/landing/dash-mobile.webp"
                  alt="Inicio de Grofit en el celular: ganancia bruta del día y lo que falta por cobrar"
                  width={780}
                  height={1688}
                  className="block h-auto w-full"
                  fetchPriority="high"
                />
              </div>
              <img
                src="/landing/ticket.webp"
                alt=""
                aria-hidden
                width={700}
                height={976}
                className="landing-ticket absolute -right-1 bottom-10 w-[40%] max-w-[180px] border border-text-primary bg-surface sm:-right-6"
              />
            </div>
          </div>
        </section>

        {/* Para quién: marquesina */}
        <section aria-label="Para quién es Grofit" className="overflow-hidden bg-text-primary py-4">
          <div className="landing-marquee flex w-max gap-10 whitespace-nowrap font-display text-[22px] font-bold text-primary-foreground sm:text-[26px]">
            {[...TRADES, ...TRADES].map((t, i) => (
              <span
                key={`${t}-${i}`}
                className="flex items-center gap-10"
                aria-hidden={i >= TRADES.length}
              >
                {t}
                <span className="h-2.5 w-2.5 bg-cta" aria-hidden />
              </span>
            ))}
          </div>
        </section>

        {/* Origen: lo hicimos para nuestro negocio */}
        <section data-reveal className="border-b border-border">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-16">
            <h2 className="font-display text-[34px] font-black leading-[1.02] tracking-[-0.03em] sm:text-[44px]">
              Vendes todos los días. ¿Sabes cuánto te queda?
            </h2>
            <div>
              <p className="text-[19px] leading-relaxed sm:text-[21px]">
                “Vendíamos todos los días, pero no sabíamos si ganábamos. Las ventas iban de
                WhatsApp a una hoja de cálculo y muchas se perdían en el camino. Por eso hice
                Grofit.”
              </p>
              <p className="mt-4 text-[15px] text-text-muted">
                <strong className="font-semibold text-text-primary">Guillermo Moreno</strong> ·
                cofundador de Almara Cocina Artesanal
              </p>
            </div>
          </div>
        </section>

        {/* Qué hace: imágenes reales */}
        <section id="que-hace" className="mx-auto max-w-6xl scroll-mt-20 px-4 sm:px-6">
          <div data-reveal className="pt-14 sm:pt-20">
            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-text-secondary">
              Qué hace
            </p>
            <h2 className="mt-2 max-w-[720px] font-display text-[36px] font-black leading-[1.02] tracking-[-0.03em] sm:text-[48px]">
              Todo lo de tu libreta, y lo que tu libreta no te decía.
            </h2>
          </div>
          {FEATURES.map((f, i) => {
            const FIcon = f.icon;
            const flip = i % 2 === 1;
            return (
              <div
                key={f.title}
                data-reveal
                className={`grid items-center gap-8 border-b border-border py-14 sm:py-20 lg:gap-16 ${
                  f.wide ? "lg:grid-cols-[1fr_1.6fr]" : "lg:grid-cols-2"
                }`}
              >
                <div className={flip ? "lg:order-2" : undefined}>
                  <FIcon className="h-8 w-8 text-cta" weight="fill" />
                  <h3 className="mt-4 font-display text-[32px] font-black leading-[0.98] tracking-[-0.03em] sm:text-[44px]">
                    {f.title}
                  </h3>
                  <p className="mt-3 max-w-[400px] text-[18px] text-text-secondary">{f.copy}</p>
                </div>
                <div
                  className={`landing-shot overflow-hidden rounded-lg border border-text-primary bg-surface ${
                    f.wide ? "" : "mx-auto w-full max-w-[380px]"
                  } ${flip ? "lg:order-1" : ""}`}
                >
                  <img
                    src={f.img}
                    alt={f.alt}
                    width={f.w}
                    height={f.h}
                    loading="lazy"
                    className="block h-auto w-full"
                  />
                </div>
              </div>
            );
          })}

          {/* Pro: calculadora de costo real */}
          <div
            data-reveal
            className="grid items-center gap-8 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16"
          >
            <div className="lg:order-2">
              <span className="inline-flex items-center gap-2 rounded-sm bg-text-primary px-2 py-0.5 text-[12px] font-bold uppercase tracking-[0.04em] text-primary-foreground">
                Pro · Sale en enero
              </span>
              <h3 className="mt-4 font-display text-[32px] font-black leading-[0.98] tracking-[-0.03em] sm:text-[44px]">
                El costo real de cada producto.
              </h3>
              <p className="mt-3 max-w-[420px] text-[18px] text-text-secondary">
                Suma ingredientes, empaque, gas y tu tiempo. Grofit te dice cuánto te deja cada
                pieza y si tu precio alcanza.
              </p>
            </div>
            <div className="mx-auto w-full max-w-[400px] rounded-lg border border-text-primary bg-surface p-6 lg:order-1">
              <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.06em] text-text-secondary">
                <CalculatorIcon className="h-4 w-4" weight="bold" aria-hidden />
                Costo real · Pan pita (paquete)
              </p>
              <dl className="mt-3 tabular-nums">
                {COST_ROWS.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between border-b border-border-soft py-2 text-[15px]"
                  >
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between pt-3">
                  <dt className="font-bold">Te cuesta</dt>
                  <dd className="font-display text-[24px] font-black">$22.00</dd>
                </div>
              </dl>
              <p className="mt-3 flex items-baseline justify-between rounded-md bg-surface-2 px-3 py-2.5">
                <span className="font-semibold">Lo vendes en $55 · te deja</span>
                <span className="font-display text-[22px] font-black text-accent-text">$33</span>
              </p>
            </div>
          </div>
        </section>

        {/* Precios */}
        <section id="precios" data-reveal className="scroll-mt-16 bg-surface-2">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-text-secondary">
              Precios
            </p>
            <h2 className="mt-2 font-display text-[36px] font-black leading-[1.02] tracking-[-0.03em] sm:text-[48px]">
              Vende gratis. Crece con Pro.
            </h2>
            <p className="mt-3 max-w-[560px] text-[18px] text-text-secondary">
              Gratis ya está disponible. Pro y Negocio salen en enero, y si ya tienes cuenta te
              damos 14 días de Pro para probarlo, sin tarjeta.
            </p>

            <div className="mt-10 grid items-start gap-5 lg:grid-cols-3 lg:items-stretch">
              {PLANS.map((plan) => (
                <PlanCard
                  key={plan.name}
                  plan={plan}
                  cta={
                    plan.soon ? null : (
                      <Link
                        to={ctaTo}
                        search={ctaSearch}
                        className={buttonClass({ variant: "cta", size: "lg", block: true })}
                      >
                        {ctaLabel}
                      </Link>
                    )
                  }
                />
              ))}
            </div>
            <p className="mt-6 text-[14px] text-text-secondary">
              Precios en pesos mexicanos, con IVA incluido. Si pagas el año completo, te regalamos 2
              meses. Cancelas cuando quieras, sin plazos forzosos.
            </p>
          </div>
        </section>

        {/* Preguntas */}
        <section
          id="preguntas"
          data-reveal
          className="mx-auto grid max-w-6xl scroll-mt-16 gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr]"
        >
          <h2 className="font-display text-[30px] font-black tracking-[-0.02em] sm:text-[40px]">
            Preguntas
          </h2>
          <div className="border-t-2 border-text-primary">
            {FAQS.map((f) => (
              <details key={f.q} className="group border-b border-border">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <CaretDownIcon className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="pb-5 text-[16px] text-text-secondary">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Cierre + pie */}
      <footer ref={finalRef} className="bg-text-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 border-b border-white/15 py-16 sm:py-20 sm:grid-cols-3 lg:grid-cols-[2.2fr_1fr_1fr_1fr]">
            <div className="flex flex-col items-start gap-6 sm:col-span-3 lg:col-span-1">
              <h2 className="font-display text-[44px] font-black leading-[0.92] tracking-[-0.035em] sm:text-[64px] lg:text-[52px]">
                Tu primera venta,
                <br />
                <span className="text-cta">en un minuto.</span>
              </h2>
              <p className="text-[16px] text-white/75">Empieza gratis. Sin tarjeta.</p>
              <Link
                to={ctaTo}
                search={ctaSearch}
                className={buttonClass({ variant: "cta", size: "lg", className: "group" })}
              >
                {ctaLabel}
                <ArrowRightIcon
                  className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1"
                  weight="bold"
                />
              </Link>
            </div>
            <FooterColumn title="Grofit">
              <a href="#que-hace">Qué hace</a>
              <a href="#precios">Precios</a>
              <a href="#preguntas">Preguntas</a>
              {user ? <Link to="/app">Abrir mi panel</Link> : <Link to="/login">Entrar</Link>}
              {!user && (
                <button type="button" onClick={tryDemo} className="text-left">
                  Pruébalo sin registrarte
                </button>
              )}
            </FooterColumn>
            <FooterColumn title="Ayuda">
              <a href="mailto:hola@guillermoml.com">hola@guillermoml.com</a>
            </FooterColumn>
            <FooterColumn title="Legal">
              <Link to="/privacidad">Privacidad</Link>
              <Link to="/terminos">Términos</Link>
              <Link to="/cookies">Cookies</Link>
            </FooterColumn>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-6 pb-28 text-[13px] text-white/60 sm:pb-6">
            <p className="flex items-center gap-2">
              <span className="h-3 w-3 bg-cta" aria-hidden />
              <strong className="text-[16px] font-black text-primary-foreground">Grofit</strong>
              <span>· Hecho en Zapotlanejo, Jalisco</span>
            </p>
            <p>© {new Date().getFullYear()} Grofit · Imágenes con datos de ejemplo</p>
          </div>
        </div>
      </footer>

      {/* CTA fija en móvil */}
      <div
        className={`fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 transition-[transform,opacity] duration-300 sm:hidden ${
          showStickyCta
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0"
        }`}
        aria-hidden={!showStickyCta}
      >
        <Link
          to={ctaTo}
          search={ctaSearch}
          tabIndex={showStickyCta ? 0 : -1}
          className={buttonClass({ variant: "cta", size: "lg", block: true })}
        >
          {ctaLabel}
          <ArrowRightIcon className="h-5 w-5" weight="bold" />
        </Link>
      </div>
    </div>
  );
}

function PlanCard({ plan, cta }: { plan: Plan; cta: ReactNode }) {
  return (
    <div
      className={`relative flex flex-col gap-5 rounded-lg bg-surface p-6 ${
        plan.featured ? "border-2 border-cta" : "border border-border"
      }`}
    >
      {plan.tag && (
        <span className="absolute -top-3 left-5 rounded-sm bg-cta px-2.5 py-0.5 text-[12px] font-extrabold uppercase tracking-[0.04em] text-cta-foreground">
          {plan.tag}
        </span>
      )}
      <div>
        <h3 className="flex items-center gap-2 text-[21px] font-extrabold">
          {plan.name}
          {plan.soon && (
            <span className="rounded-sm border border-border px-2 py-0.5 text-[12px] font-bold text-text-secondary">
              Próximamente
            </span>
          )}
        </h3>
        <p className="mt-1 text-[14px] text-text-secondary">{plan.description}</p>
      </div>
      <div>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-[42px] font-black tracking-[-0.02em]">
            {plan.price}
          </span>
          <span className="text-[15px] text-text-secondary">{plan.period}</span>
        </p>
        {plan.priceNote && <p className="mt-1 text-[13px] text-text-muted">{plan.priceNote}</p>}
      </div>
      {cta ?? (
        <p className="flex h-13 items-center justify-center rounded-md bg-surface-2 text-[15px] font-semibold text-text-secondary">
          Sale en enero
        </p>
      )}
      <div>
        {plan.includesLabel && <p className="mb-3 text-[13px] font-bold">{plan.includesLabel}</p>}
        <ul className="flex flex-col gap-2.5">
          {plan.features.map((feat) => (
            <li key={feat} className="flex gap-2.5 text-[14px] leading-snug text-text-secondary">
              <CheckIcon
                className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? "text-cta" : "text-text-primary"}`}
                weight="bold"
                aria-hidden
              />
              {feat}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-4 text-[12px] font-bold uppercase tracking-[0.08em] text-white/55">
        {title}
      </p>
      <div className="flex flex-col items-start gap-2.5 text-[15px] text-white/85 [&>*:hover]:text-white">
        {children}
      </div>
    </div>
  );
}
