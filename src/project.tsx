import { useRef, useState } from "react";
import {
  db,
  estados,
  money,
  path,
  prioridades,
  read,
  roles,
  text,
  workspace,
  type Audit,
  type Item,
  type Workspace,
} from "./data";
import { AuditList, Field, Form, opts, Pane, Pending, useResource } from "./ui";
import { Criterion, Story, StoryForm } from "./story";
import { Icon } from "./icons";

const projectSections = [
  ["historias", "Historias"],
  ["catalogos", "Sistemas y épicas"],
  ["disenos", "Diseños"],
  ["equipo", "Equipo"],
  ["historial", "Historial"],
  ["proyecto", "Proyecto"],
] as const;

function ProjectNavigation({ pid, tab }: { pid: string; tab: string }) {
  const active = ["hu", "ca", "nueva"].includes(tab) ? "historias" : tab;
  const detailLabels: Record<string, string> = {
    hu: "Historia de usuario",
    ca: "Criterio de aceptación",
    nueva: "Crear historia",
  };
  return (
    <nav className="projectNav" aria-label="Secciones del proyecto">
      <div className="sectionLinks">
        {projectSections.map(([key, label]) => (
          <a
            key={key}
            href={path(pid, key)}
            aria-current={
              active === key ? (tab === key ? "page" : "location") : undefined
            }
          >
            <Icon name={key} />
            {label}
          </a>
        ))}
      </div>
      <label className="field sectionPicker">
        <span>Sección del proyecto</span>
        <select
          value={projectSections.some(([key]) => key === tab) ? tab : ""}
          onChange={(event) => {
            location.hash = path(pid, event.target.value);
          }}
        >
          <option value="" disabled>
            {detailLabels[tab] || "Seleccionar sección"}
          </option>
          {projectSections.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}

export function ProjectArea({
  pid,
  tail,
  uid,
  departments,
  refreshProjects,
}: {
  pid: string;
  tail: string[];
  uid: string;
  departments: Item[];
  refreshProjects: () => void;
}) {
  const info = useResource(pid, () => workspace(pid));
  const [q, search] = useState(""),
    [epic, setEpic] = useState(""),
    [priority, setPriority] = useState(""),
    [status, setStatus] = useState(""),
    [filtersOpen, setFiltersOpen] = useState(false);
  const storySearch = useRef<HTMLInputElement>(null);
  const w = info.value;
  if (!w)
    return (
      <>
        <a className="back" href="#/">
          Volver a mis proyectos
        </a>
        <Pending error={info.error} reload={info.reload} />
      </>
    );
  const role = w.team.find((m) => m.usuario_id === uid)?.rol ?? "lector",
    po = role === "product_owner",
    tab = tail[0] || "historias",
    base = path(pid);
  const needle = q.trim().toLocaleLowerCase("es-CR");
  const includes = (s: string) => s.toLocaleLowerCase("es-CR").includes(needle);
  const rows = w.stories.filter(
    (h) =>
      (!epic || String(h.epica_id) === epic) &&
      (!priority || h.prioridad === priority) &&
      (!status || h.estado === status),
  );
  const matches = rows.filter(
    (h) => !needle || includes(h.codigo_historia) || includes(h.titulo),
  );
  const criteria = needle
    ? w.criteria.filter(
        (c) =>
          rows.some((h) => h.id === c.historia_id) &&
          (includes(c.codigo_criterio) || includes(c.enunciado)),
      )
    : [];
  const story =
    tab === "hu" ? w.stories.find((h) => h.id === Number(tail[1])) : undefined;
  const criterion =
    tab === "ca" ? w.criteria.find((c) => c.id === Number(tail[1])) : undefined;
  const detail = ["nueva", "hu", "ca"].includes(tab);
  const parentHref = criterion
    ? path(pid, "hu/" + criterion.historia_id)
    : detail
      ? base
      : "#/";
  const parentLabel = criterion
    ? "Volver a " + criterion.codigo_historia
    : detail
      ? "Volver a historias"
      : "Volver a mis proyectos";
  const filtered = Boolean(q || epic || priority || status);
  const activeFilterCount = [epic, priority, status].filter(Boolean).length;
  function clearFilters() {
    search("");
    setEpic("");
    setPriority("");
    setStatus("");
    storySearch.current?.focus();
  }
  return (
    <>
      <a className="back" href={parentHref}>
        {parentLabel}
      </a>
      <div className="projectTitle">
        <div>
          <p className="eyebrow">{w.project.codigo}</p>
          <h1>{w.project.nombre}</h1>
        </div>
        <span className="role">{roles[role]}</span>
      </div>
      <div className="workspace">
        <ProjectNavigation pid={pid} tab={tab} />
        <div className="projectContent">
          {tab === "historias" ? (
            <>
              <div className="sectionHead">
                <h2>Historias del proyecto</h2>
                {po && (
                  <a className="button" href={path(pid, "nueva")}>
                    <Icon name="plus" />
                    Crear historia
                  </a>
                )}
              </div>
              <div className="filters">
                <label className="field">
                  <span>Buscar historia o criterio</span>
                  <span className="searchInput">
                    <Icon name="search" />
                    <input
                      type="search"
                      ref={storySearch}
                      value={q}
                      onChange={(e) => search(e.target.value)}
                      placeholder="Código o texto"
                    />
                  </span>
                </label>
                <button
                  type="button"
                  className="secondary filterToggle"
                  aria-expanded={filtersOpen}
                  aria-controls="filtros-historias"
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  <Icon name="filters" />
                  Filtros{activeFilterCount > 0 && ` (${activeFilterCount})`}
                </button>
                <div
                  id="filtros-historias"
                  className="filterFields"
                  data-open={filtersOpen}
                >
                  {[
                    [epic, setEpic, "Épica", opts(w.epics)],
                    [
                      priority,
                      setPriority,
                      "Prioridad",
                      Object.entries(prioridades),
                    ],
                    [status, setStatus, "Estado", Object.entries(estados)],
                  ].map((entry) => {
                    const [v, set, l, list] = entry as [
                      string,
                      (v: string) => void,
                      string,
                      [string, string][],
                    ];
                    return (
                      <label className="field" key={l}>
                        <span>{l}</span>
                        <select value={v} onChange={(e) => set(e.target.value)}>
                          <option value="">Todas</option>
                          {list.map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              </div>
              {filtered && (
                <button
                  type="button"
                  className="plain clearFilters"
                  onClick={clearFilters}
                >
                  Limpiar filtros
                </button>
              )}
              {matches.length > 0 && (
                <div className="list">
                  <div className="listLabels" aria-hidden="true">
                    <span>Código</span>
                    <span>Historia</span>
                    <span>Prioridad</span>
                    <span>Estado</span>
                    <span>Puntos</span>
                  </div>
                  {matches.map((h) => (
                    <a href={path(pid, "hu/" + h.id)} key={h.id}>
                      <span className="code">{h.codigo_historia}</span>
                      <div>
                        <strong>{h.titulo}</strong>
                        <small>{h.epica || "Épica pendiente"}</small>
                      </div>
                      <span className="pill" data-priority={h.prioridad}>
                        <span className="srOnly">Prioridad </span>
                        {prioridades[h.prioridad]}
                      </span>
                      <span className="storyState" data-state={h.estado}>
                        <span className="srOnly">Estado </span>
                        {estados[h.estado]}
                      </span>
                      <span className="points">
                        {h.estimacion_puntos ?? "—"} pts
                      </span>
                    </a>
                  ))}
                </div>
              )}
              {criteria.length > 0 && (
                <Pane title="Criterios encontrados">
                  {criteria.map((c) => (
                    <p key={c.id}>
                      <a href={path(pid, "ca/" + c.id)}>
                        {c.codigo_criterio} · {c.enunciado}
                      </a>
                    </p>
                  ))}
                </Pane>
              )}
              {!matches.length && !criteria.length && (
                <p className="emptyState" role="status">
                  Sin resultados. Ajusta los filtros o registra la primera
                  historia.
                </p>
              )}
            </>
          ) : tab === "nueva" && po ? (
            <Pane title="Crear historia">
              {w.epics.length && w.actors.length ? (
                <StoryForm
                  w={w}
                  onSaved={(id) => {
                    info.reload();
                    location.hash = path(pid, "hu/" + id);
                  }}
                />
              ) : (
                <p>
                  Primero registra un sistema, una épica y un rol funcional en{" "}
                  <a href={path(pid, "catalogos")}>Sistemas y épicas</a>.
                </p>
              )}
            </Pane>
          ) : story ? (
            <Story
              key={tail[1]}
              w={w}
              h={story}
              role={role}
              reload={info.reload}
            />
          ) : criterion ? (
            <Criterion
              key={tail[1]}
              c={criterion}
              po={po}
              reload={info.reload}
            />
          ) : tab === "catalogos" ? (
            <Catalogs w={w} po={po} reload={info.reload} />
          ) : tab === "disenos" ? (
            <Designs w={w} po={po} reload={info.reload} />
          ) : tab === "equipo" ? (
            <Team w={w} po={po} reload={info.reload} />
          ) : tab === "historial" ? (
            <History pid={pid} />
          ) : tab === "proyecto" ? (
            <Pane title="Ficha del proyecto">
              <p>{w.project.descripcion}</p>
              <p>
                <b>Departamento</b> ·{" "}
                {
                  departments.find((d) => d.id === w.project.departamento_id)
                    ?.nombre
                }
              </p>
              <p>
                <b>Costo aprobado</b> · {money(w.project.costo_aprobado_crc)}
              </p>
              {po && (
                <details>
                  <summary>Editar proyecto</summary>
                  <Form
                    done={() => {
                      info.reload();
                      refreshProjects();
                    }}
                    submit={async (f) => {
                      await read(
                        db
                          .from("proyectos")
                          .update({
                            nombre: text(f, "nombre"),
                            descripcion: text(f, "descripcion"),
                            departamento_id: Number(f.get("dept")),
                            costo_aprobado_crc: Number(f.get("costo")),
                          })
                          .eq("id", pid)
                          .select("id")
                          .single(),
                      );
                    }}
                  >
                    <Field
                      name="nombre"
                      label="Nombre"
                      value={w.project.nombre}
                      required
                    />
                    <Field
                      name="descripcion"
                      label="Descripción"
                      area
                      value={w.project.descripcion}
                      required
                    />
                    <Field
                      name="dept"
                      label="Departamento"
                      options={opts(departments)}
                      value={w.project.departamento_id}
                      required
                    />
                    <Field
                      name="costo"
                      label="Costo aprobado en colones"
                      type="number"
                      min={0}
                      step="0.01"
                      value={w.project.costo_aprobado_crc}
                      required
                    />
                  </Form>
                </details>
              )}
            </Pane>
          ) : (
            <Pane title="Ficha no disponible">
              <a href={base}>Volver a las historias del proyecto</a>
            </Pane>
          )}
        </div>
      </div>
    </>
  );
}
type P = { w: Workspace; po: boolean; reload: () => void };
function Catalogs({ w, po, reload }: P) {
  return (
    <div className="columns">
      {[
        ["Sistemas", "sistemas", w.systems],
        ["Roles funcionales", "roles_funcionales", w.actors],
      ].map((entry) => {
        const [title, table, items] = entry as [string, string, Item[]];
        return (
          <Pane key={table} title={title}>
            <ul>
              {items.map((x) => (
                <li key={x.id}>{x.nombre}</li>
              ))}
            </ul>
            {po && (
              <Form
                clear
                done={reload}
                button={
                  table === "sistemas"
                    ? "Agregar sistema"
                    : "Agregar rol funcional"
                }
                submit={(f) =>
                  read(
                    db
                      .from(table)
                      .insert({
                        proyecto_id: w.project.id,
                        nombre: text(f, "nombre"),
                      }),
                  )
                }
              >
                <Field name="nombre" label="Nombre" required />
              </Form>
            )}
          </Pane>
        );
      })}
      <Pane title="Épicas">
        {w.epics.map((e) => (
          <article key={e.id}>
            <b>
              EP-{e.id} · {e.nombre}
            </b>
            <p>
              {w.systems.find((s) => s.id === e.sistema_id)?.nombre} ·{" "}
              {e.descripcion}
            </p>
          </article>
        ))}
        {po && (
          <Form
            clear
            done={reload}
            button="Agregar épica"
            submit={(f) =>
              read(
                db
                  .from("epicas")
                  .insert({
                    proyecto_id: w.project.id,
                    sistema_id: Number(f.get("sistema")),
                    nombre: text(f, "nombre"),
                    descripcion: text(f, "descripcion"),
                  }),
              )
            }
          >
            <Field
              name="sistema"
              label="Sistema"
              required
              options={opts(w.systems)}
            />
            <Field name="nombre" label="Nombre de la épica" required />
            <Field name="descripcion" label="Descripción" required area />
          </Form>
        )}
      </Pane>
    </div>
  );
}
function Designs({ w, po, reload }: P) {
  return (
    <Pane title="Diseños de pantallas">
      {w.designs.map((d) => (
        <article key={d.id}>
          <a rel="noreferrer" target="_blank" href={d.url}>
            {d.nombre}
          </a>{" "}
          · {d.tipo}
        </article>
      ))}
      {po && (
        <Form
          clear
          done={reload}
          button="Registrar diseño"
          submit={async (f) => {
            const url = new URL(text(f, "url"));
            if (url.protocol !== "https:")
              throw new Error("Indica una URL HTTPS.");
            await read(
              db
                .from("disenos_pantalla")
                .insert({
                  proyecto_id: w.project.id,
                  nombre: text(f, "nombre"),
                  url: url.href,
                  tipo: text(f, "tipo"),
                }),
            );
          }}
        >
          <Field name="nombre" label="Nombre del diseño" required />
          <Field name="url" label="URL HTTPS" required type="url" />
          <Field
            name="tipo"
            label="Tipo"
            value="wireframe"
            required
            options={["wireframe", "pantalla", "prototipo"].map((x) => [x, x])}
          />
        </Form>
      )}
    </Pane>
  );
}
function Team({ w, po, reload }: P) {
  const options = Object.entries(roles).filter(([k]) => k !== "product_owner");
  return (
    <Pane title="Equipo del proyecto">
      <div className="team">
        {w.team.map((m) => {
          const p = w.profiles.find((p) => p.id === m.usuario_id);
          return (
            <article key={m.usuario_id}>
              <b>
                {p?.nombre} {p?.apellidos}
              </b>{" "}
              · {roles[m.rol]}
              {po && m.rol !== "product_owner" && (
                <details>
                  <summary>Editar rol</summary>
                  <Form
                    done={reload}
                    submit={(f) =>
                      read(
                        db
                          .from("miembros_proyecto")
                          .update({ rol: text(f, "rol") })
                          .eq("proyecto_id", w.project.id)
                          .eq("usuario_id", m.usuario_id)
                          .select("usuario_id")
                          .single(),
                      )
                    }
                  >
                    <Field
                      name="rol"
                      label="Rol del integrante"
                      value={m.rol}
                      required
                      options={options}
                    />
                  </Form>
                </details>
              )}
            </article>
          );
        })}
      </div>
      {po && (
        <>
          <details>
            <summary>Agregar integrante</summary>
            <Form
              clear
              done={reload}
              button="Agregar al equipo"
              submit={(f) =>
                read(
                  db
                    .from("miembros_proyecto")
                    .insert({
                      proyecto_id: w.project.id,
                      usuario_id: text(f, "uuid"),
                      rol: text(f, "rol"),
                    }),
                )
              }
            >
              <Field
                name="uuid"
                label="ID que la persona copió desde Mi perfil"
                required
              />
              <Field
                name="rol"
                label="Rol en este proyecto"
                options={options}
                required
              />
            </Form>
          </details>
          {w.team.length > 1 && (
            <details>
              <summary>Transferir la función de Product Owner</summary>
              <Form
                done={reload}
                button="Transferir titularidad"
                submit={async (f) => {
                  if (
                    !window.confirm(
                      "La persona elegida será Product Owner y pasarás a Lector. ¿Continuar?",
                    )
                  )
                    throw new Error("Transferencia cancelada.");
                  await read(
                    db.rpc("transferir_product_owner", {
                      p_proyecto_id: w.project.id,
                      p_nuevo_po: text(f, "nuevo"),
                    }),
                  );
                }}
              >
                <Field
                  name="nuevo"
                  label="Nuevo Product Owner"
                  required
                  options={w.team
                    .filter((m) => m.rol !== "product_owner")
                    .map((m) => {
                      const p = w.profiles.find((p) => p.id === m.usuario_id);
                      return [
                        m.usuario_id,
                        [p?.nombre, p?.apellidos].join(" "),
                      ];
                    })}
                />
              </Form>
            </details>
          )}
        </>
      )}
    </Pane>
  );
}
export function History({ pid, hu }: { pid: string; hu?: number }) {
  const [page, set] = useState(0);
  const size = 30;
  const res = useResource(pid + "-" + hu + "-" + page, async () => {
    let q = db.from("auditoria_cambios").select("*").eq("proyecto_id", pid);
    if (hu) q = q.eq("historia_id", hu);
    return read<Audit[]>(
      q.order("id", { ascending: false }).range(page * size, (page + 1) * size),
    );
  });
  return (
    <Pane title="Historial de cambios">
      <button className="secondary" onClick={res.reload}>
        Actualizar historial
      </button>
      {res.value ? (
        <>
          <AuditList data={res.value.slice(0, size)} />
          <div className="actions">
            {page > 0 && (
              <button className="plain" onClick={() => set(page - 1)}>
                Más recientes
              </button>
            )}
            {res.value.length > size && (
              <button className="plain" onClick={() => set(page + 1)}>
                Más antiguos
              </button>
            )}
          </div>
        </>
      ) : (
        <Pending error={res.error} reload={res.reload} />
      )}
    </Pane>
  );
}
