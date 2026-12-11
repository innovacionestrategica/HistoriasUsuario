import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import {
  asset,
  configured,
  db,
  homeURL,
  message,
  money,
  path,
  read,
  text,
  type Item,
  type Profile,
  type Project,
} from "./data";
import { Field, Form, opts, Pending, useResource } from "./ui";
import { ProjectArea } from "./project";
import { Icon } from "./icons";
import googleMark from "./assets/google-g.png";
import {
  clearGoogleReturn,
  getGoogleAccess,
  googleReturn,
  rememberDestination,
  takeDestination,
} from "./auth-return";
import "./styles.css";

function Brand() {
  return (
    <img
      className="brand"
      src={asset("marca/cfia-esencial.png")}
      alt="CFIA y Esencial Costa Rica"
    />
  );
}
function Footer() {
  return (
    <footer>
      <div className="footerInner">
        <img
          src={asset("marca/colegios.png")}
          alt="Colegios miembros del CFIA en su orden institucional"
        />
        <small>
          Colegio Federado de Ingenieros y de Arquitectos de Costa Rica
        </small>
      </div>
    </footer>
  );
}
const googleAccessText = {
  disabled:
    "El acceso con Google está pendiente de activación. Si ya tienes cuenta, ingresa con tu correo y contraseña.",
  existing: "Puedes ingresar con una cuenta de Google que ya esté registrada.",
  signup:
    "La primera vez que ingreses con Google se creará tu cuenta en el gestor.",
};

function Login({ initialError }: { initialError: string }) {
  const [mode, setMode] = useState(false),
    [localError, fail] = useState<string | null>(null),
    [show, reveal] = useState(false),
    [openingGoogle, setOpeningGoogle] = useState(false);
  const loginHeading = useRef<HTMLHeadingElement>(null);
  function chooseMode(email: boolean) {
    fail("");
    setMode(email);
    requestAnimationFrame(() => loginHeading.current?.focus());
  }
  const googleAccess = useResource("google-access", () =>
    getGoogleAccess(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    ),
  );
  const googleReady =
    googleAccess.value === "signup" || googleAccess.value === "existing";
  const err = localError ?? initialError;
  async function google() {
    if (openingGoogle || !googleReady) return;
    fail("");
    setOpeningGoogle(true);
    try {
      rememberDestination(location.hash);
      const { error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: homeURL() },
      });
      if (error) throw error;
    } catch (e) {
      setOpeningGoogle(false);
      fail(message(e));
    }
  }
  return (
    <>
      <header className="publicHead">
        <div className="headInner">
          <Brand />
          <span className="productName">Gestor de historias</span>
        </div>
      </header>
      <main className="welcome">
        <div className="intro">
          <p className="eyebrow">Gestión de proyectos digitales</p>
          <h1>Historias de usuario</h1>
          <p className="lead">
            Registra lo que necesita cada persona, acuerda cómo verificarlo y
            consulta quién cambió la historia.
          </p>
          <div className="loginCard">
            <h2 ref={loginHeading} tabIndex={-1}>
              {mode ? "Ingresar con correo" : "Ingresar al gestor"}
            </h2>
            {mode ? (
              <>
                <p>Ingresa el correo y la contraseña de tu cuenta.</p>
                <Form
                  button="Ingresar"
                  submit={async (f) => {
                    if (!configured)
                      throw new Error(
                        "El servicio de acceso no está disponible. Inténtalo más tarde.",
                      );
                    rememberDestination(location.hash);
                    const { error } = await db.auth.signInWithPassword({
                      email: text(f, "email"),
                      password: String(f.get("password") || ""),
                    });
                    if (error) throw error;
                  }}
                >
                  <Field
                    label="Correo electrónico"
                    name="email"
                    required
                    type="email"
                    autoComplete="username"
                  />
                  <Field
                    label="Contraseña"
                    name="password"
                    required
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                  />
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={show}
                      onChange={(e) => reveal(e.target.checked)}
                    />
                    Mostrar contraseña
                  </label>
                </Form>
                <button className="plain" onClick={() => chooseMode(false)}>
                  Volver a las opciones de acceso
                </button>
              </>
            ) : (
              <>
                <p role="status">
                  {googleAccess.value
                    ? googleAccessText[googleAccess.value]
                    : googleAccess.error
                      ? "No se pudo comprobar la disponibilidad de Google."
                      : "Comprobando el acceso con Google…"}
                </p>
                <div className="access">
                  {googleReady && (
                    <button
                      className="google"
                      onClick={google}
                      disabled={openingGoogle}
                      aria-busy={openingGoogle}
                    >
                      <img src={googleMark} alt="" width="20" height="20" />
                      {openingGoogle
                        ? "Abriendo Google…"
                        : "Continuar con Google"}
                    </button>
                  )}
                  <button
                    className={googleReady ? "secondary" : undefined}
                    onClick={() => chooseMode(true)}
                    disabled={openingGoogle}
                  >
                    <Icon name="mail" />
                    Ingresar con correo
                  </button>
                </div>
                {(googleAccess.error || googleAccess.value === "disabled") && (
                  <button className="plain" onClick={googleAccess.reload}>
                    Volver a comprobar Google
                  </button>
                )}
              </>
            )}
            {err && (
              <p className="error" role="alert">
                {err}
              </p>
            )}
          </div>
        </div>
        <aside className="example">
          <div className="recordHead">
            <span>
              <Icon name="projects" />
              App CFIA
            </span>
            <span>Caso de ejemplo</span>
          </div>
          <div className="paper">
            <p className="eyebrow">
              <Icon name="historias" />
              Identidad profesional
            </p>
            <h2>Consultar mi carné digital</h2>
            <p>
              Como <strong>persona colegiada</strong>, quiero ver mi carné para
              identificarme al solicitar un servicio.
            </p>
            <div className="rule"></div>
            <h3>
              <Icon name="check" />
              Criterio de aceptación
            </h3>
            <p>
              El carné muestra el nombre, el número de colegiado y un código QR.
            </p>
            <div className="tags">
              <span className="pill" data-priority="alta">
                <Icon name="tag" />
                Prioridad alta
              </span>
              <span className="pill">3 puntos</span>
            </div>
          </div>
        </aside>
      </main>
      <Footer />
    </>
  );
}
function ProfileForm({
  p,
  deps,
  done,
  user,
}: {
  p: Profile;
  deps: Item[];
  done: () => void;
  user: Session["user"];
}) {
  const [copied, set] = useState("");
  const google = user.identities?.find(
    (identity) => identity.provider === "google",
  )?.identity_data;
  const given = typeof google?.given_name === "string" ? google.given_name : "";
  const family =
    typeof google?.family_name === "string" ? google.family_name : "";
  const firstName =
    given && family && !p.apellidos && p.nombre === google?.full_name
      ? given
      : p.nombre || given;
  return (
    <section className="pane profilePane">
      <h1>Mi perfil</h1>
      <p>
        Revisa tu nombre y apellidos y selecciona tu departamento para trabajar
        en tus proyectos.
      </p>
      <Form
        done={done}
        submit={async (f) => {
          await read(
            db
              .from("perfiles")
              .update({
                nombre: text(f, "nombre"),
                apellidos: text(f, "apellidos"),
                departamento_id: Number(f.get("dept")),
              })
              .eq("id", p.id)
              .select("id")
              .single(),
          );
        }}
      >
        <Field
          name="nombre"
          label="Nombre"
          required
          value={firstName}
          autoComplete="given-name"
        />
        <Field
          name="apellidos"
          label="Apellidos"
          required
          value={p.apellidos || family}
          autoComplete="family-name"
        />
        <Field
          name="dept"
          label="Departamento"
          required
          value={p.departamento_id}
          options={opts(deps)}
        />
      </Form>
      <div className="id">
        <span>ID de integrante</span>
        <code>{p.id}</code>
        <button
          className="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(p.id);
              set("Copiado.");
            } catch {
              set("Selecciona y copia el ID que aparece arriba.");
            }
          }}
        >
          Copiar mi ID de integrante
        </button>
        <small role="status">{copied}</small>
      </div>
      {!deps.length && (
        <p>
          El catálogo de departamentos está vacío. La administración debe
          registrar un departamento.
        </p>
      )}
    </section>
  );
}
function SignedIn({ session }: { session: Session }) {
  const [route, setRoute] = useState(location.hash),
    [term, filter] = useState(""),
    [err, fail] = useState("");
  const main = useRef<HTMLElement>(null);
  const projectSearch = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const change = () => {
      setRoute(location.hash);
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    const previous = takeDestination();
    if (previous) location.hash = previous;
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const meta = useResource(session.user.id, async () => {
    const [p, deps, projects] = await Promise.all([
      read<Profile>(
        db.from("perfiles").select("*").eq("id", session.user.id).single(),
      ),
      read<Item[]>(db.from("departamentos").select("*").order("nombre")),
      read<Project[]>(db.from("proyectos").select("*").order("nombre")),
    ]);
    return { p, deps, projects };
  });
  const data = meta.value;
  const parts = route.replace(/^#\/?/, "").split("/");
  const inProject = parts[0] === "p" && !!parts[1];
  const complete =
    data?.p.nombre && data?.p.apellidos && data?.p.departamento_id;
  const profilePage = parts[0] === "perfil" || Boolean(data && !complete);
  const creatingProject = parts[0] === "nuevo";
  const visibleProjects =
    data?.projects.filter((p) =>
      (p.codigo + " " + p.nombre)
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
    ) ?? [];
  return (
    <>
      <a
        className="skipLink"
        href="#contenido"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Saltar al contenido
      </a>
      <header className="appHead">
        <div className="headInner">
          <a href="#/" aria-label="Mis proyectos">
            <Brand />
          </a>
          <span className="productName">Gestor de historias</span>
          <nav aria-label="Navegación principal">
            <a
              href="#/"
              aria-current={
                !profilePage
                  ? inProject || creatingProject
                    ? "location"
                    : "page"
                  : undefined
              }
            >
              <Icon name="projects" />
              Mis proyectos
            </a>
            <a href="#/perfil" aria-current={profilePage ? "page" : undefined}>
              <Icon name="profile" />
              Mi perfil
            </a>
            <button
              className="signOut"
              onClick={async () => {
                const { error } = await db.auth.signOut({ scope: "local" });
                if (error) fail(message(error));
                else location.hash = "/";
              }}
            >
              <Icon name="exit" />
              Salir
            </button>
          </nav>
        </div>
      </header>
      <main className="appMain" id="contenido" ref={main} tabIndex={-1}>
        {err && (
          <p role="alert" className="error">
            {err}
          </p>
        )}
        {!data ? (
          <Pending error={meta.error} reload={meta.reload} />
        ) : !complete || parts[0] === "perfil" ? (
          <ProfileForm
            key={data.p.id}
            p={data.p}
            user={session.user}
            deps={data.deps}
            done={meta.reload}
          />
        ) : inProject ? (
          <ProjectArea
            key={parts[1]}
            pid={parts[1]}
            tail={parts.slice(2)}
            uid={session.user.id}
            departments={data.deps}
            refreshProjects={meta.reload}
          />
        ) : (
          <>
            {creatingProject && (
              <a className="back" href="#/">
                Volver a mis proyectos
              </a>
            )}
            <div className="pageTitle">
              <div>
                <p className="eyebrow">Cartera de proyectos</p>
                <h1>{creatingProject ? "Crear proyecto" : "Mis proyectos"}</h1>
              </div>
              {!creatingProject && (
                <a className="button" href="#/nuevo">
                  <Icon name="plus" />
                  Crear proyecto
                </a>
              )}
            </div>
            {creatingProject ? (
              <section
                className="pane createPane"
                aria-label="Datos del proyecto"
              >
                <Form
                  button="Crear proyecto"
                  submit={async (f) => {
                    const id = await read<string>(
                      db.rpc("crear_proyecto", {
                        p_codigo: text(f, "codigo").toUpperCase(),
                        p_nombre: text(f, "nombre"),
                        p_descripcion: text(f, "descripcion"),
                        p_departamento_id: Number(f.get("dept")),
                        p_costo_aprobado_crc: Number(f.get("costo")),
                      }),
                    );
                    meta.reload();
                    location.hash = path(id);
                  }}
                >
                  <Field
                    name="codigo"
                    label="Código (letras, números y guion bajo)"
                    required
                    maxLength={20}
                  />
                  <Field name="nombre" label="Nombre" required />
                  <Field name="descripcion" label="Descripción" required area />
                  <Field
                    name="dept"
                    label="Departamento"
                    required
                    options={opts(data.deps)}
                  />
                  <Field
                    name="costo"
                    label="Costo aprobado en colones"
                    required
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </Form>
              </section>
            ) : (
              <>
                <label className="field search">
                  <span>Buscar proyecto</span>
                  <span className="searchInput">
                    <Icon name="search" />
                    <input
                      type="search"
                      ref={projectSearch}
                      value={term}
                      onChange={(e) => filter(e.target.value)}
                      placeholder="Nombre o código"
                    />
                  </span>
                </label>
                <div className="cards">
                  {visibleProjects.map((p) => (
                    <a className="projectCard" href={path(p.id)} key={p.id}>
                      <span className="cardHead">
                        <span className="folderMark">
                          <Icon name="projects" />
                        </span>
                        <span className="code">{p.codigo}</span>
                      </span>
                      <h2>{p.nombre}</h2>
                      <p>{p.descripcion}</p>
                      <span className="budget">
                        <span>Costo aprobado</span>
                        <strong>{money(p.costo_aprobado_crc)}</strong>
                      </span>
                    </a>
                  ))}
                </div>
                {data.projects.length > 0 && !visibleProjects.length && (
                  <div className="emptyState">
                    <p role="status">
                      Ningún proyecto coincide con tu búsqueda.
                    </p>
                    <button
                      className="secondary"
                      onClick={() => {
                        filter("");
                        projectSearch.current?.focus();
                      }}
                    >
                      Limpiar búsqueda
                    </button>
                  </div>
                )}
                {!data.projects.length && (
                  <p className="emptyState">
                    Aún no tienes proyectos. Puedes crear uno o compartir tu ID
                    de integrante con un Product Owner.
                  </p>
                )}
              </>
            )}
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
function App() {
  const [session, set] = useState<Session | null | undefined>(undefined),
    [initialError, fail] = useState("");
  useEffect(() => {
    if (!configured) {
      set(null);
      return;
    }
    const callback = googleReturn(new URL(location.href));
    let live = true;
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, s) => {
      if (live) set(s);
    });
    // The SDK exchanges the PKCE code during initialization. Read its result once.
    db.auth
      .initialize()
      .then(({ error }) => {
        if (!live) return;
        if (!callback) {
          if (error) fail(message(error));
          return;
        }
        const current = new URL(location.href);
        const problem =
          callback.notice ||
          (error || current.searchParams.has("code")
            ? "El enlace de acceso venció o se abrió en otro navegador. Vuelve a ingresar con Google desde esta ventana."
            : "");
        const clean = clearGoogleReturn(current);
        if (problem) {
          fail(problem);
          const destination = takeDestination();
          if (destination) clean.hash = destination;
        }
        history.replaceState(history.state, "", clean);
      })
      .catch(() => {
        if (!live) return;
        fail("No se pudo verificar la sesión. Vuelve a intentarlo.");
        set(null);
      });
    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, []);
  if (session === undefined)
    return (
      <main className="appMain" role="status">
        Verificando sesión…
      </main>
    );
  return session ? (
    <SignedIn session={session} key={session.user.id} />
  ) : (
    <Login initialError={initialError} />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
