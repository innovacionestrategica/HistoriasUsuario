import { useState } from "react";
import {
  db,
  estados,
  estadosCa,
  numeric,
  optional,
  path,
  prioridades,
  read,
  text,
  type Criterio,
  type Historia,
  type Workspace,
} from "./data";
import { Field, Form, opts, Pane } from "./ui";
import { History } from "./project";
type Card = { w: Workspace; h: Historia; role: string; reload: () => void };
export function StoryForm({
  w,
  h,
  onSaved,
}: {
  w: Workspace;
  h?: Historia;
  onSaved: (id: number) => void;
}) {
  return (
    <Form
      button={h ? "Guardar definición" : "Crear historia"}
      submit={async (f) => {
        const fields = {
          titulo: text(f, "titulo"),
          epica_id: numeric(f, "epica"),
          rol_usuario_id: numeric(f, "actor"),
          quiero: text(f, "quiero"),
          para: text(f, "para"),
          descripcion: text(f, "descripcion"),
          prioridad: text(f, "prioridad"),
          estado: text(f, "estado"),
          estimacion_puntos: numeric(f, "estimacion"),
          notas: optional(f, "notas"),
        };
        const op = h
          ? db
              .from("historias_usuario")
              .update(fields)
              .eq("id", h.id)
              .eq("actualizada_en", h.actualizada_en)
          : db
              .from("historias_usuario")
              .insert({ ...fields, proyecto_id: w.project.id });
        const row = await read<{ id: number }>(op.select("id").single());
        onSaved(row.id);
      }}
    >
      <Field name="titulo" label="Título" value={h?.titulo} required />
      <div className="pair">
        <Field
          name="epica"
          label="Historia épica"
          value={h?.epica_id}
          required
          options={opts(w.epics)}
        />
        <Field
          name="actor"
          label="Como usuario"
          value={h?.rol_usuario_id}
          required
          options={opts(w.actors)}
        />
      </div>
      <Field name="quiero" label="Quiero" value={h?.quiero} required />
      <Field name="para" label="Para" value={h?.para} required />
      <Field
        name="descripcion"
        label="Descripción"
        value={h?.descripcion}
        required
        area
      />
      <div className="pair">
        <Field
          name="prioridad"
          label="Prioridad"
          value={h?.prioridad ?? "media"}
          required
          options={Object.entries(prioridades)}
        />
        <Field
          name="estado"
          label="Estado"
          value={h?.estado ?? "borrador"}
          required
          options={Object.entries(estados)}
        />
      </div>
      <Field
        name="estimacion"
        label="Estimación en puntos"
        type="number"
        min={0}
        step="any"
        value={h?.estimacion_puntos}
      />
      <Field name="notas" label="Notas" value={h?.notas} area />
    </Form>
  );
}
function CriterionForm({
  hu,
  c,
  done,
}: {
  hu: number;
  c?: Criterio;
  done: (id: number) => void;
}) {
  return (
    <Form
      button={c ? "Guardar criterio" : "Agregar criterio"}
      clear={!c}
      submit={async (f) => {
        const dado = optional(f, "dado"),
          cuando = optional(f, "cuando"),
          entonces = optional(f, "entonces");
        const n = [dado, cuando, entonces].filter(Boolean).length;
        if (n !== 0 && n !== 3)
          throw new Error(
            "Completa Dado, Cuando y Entonces, o deja los tres vacíos.",
          );
        const fields = {
          orden: numeric(f, "orden"),
          enunciado: text(f, "enunciado"),
          estado: text(f, "estado"),
          dado,
          cuando,
          entonces,
        };
        const query = c
          ? db.from("criterios_aceptacion").update(fields).eq("id", c.id)
          : db
              .from("criterios_aceptacion")
              .insert({ ...fields, historia_id: hu });
        const row = await read<{ id: number }>(query.select("id").single());
        done(row.id);
      }}
    >
      <Field
        name="enunciado"
        label="Enunciado del criterio"
        value={c?.enunciado}
        area
        required
      />
      <div className="pair">
        <Field
          name="orden"
          label="Orden dentro de la historia"
          type="number"
          min={1}
          step="1"
          required
          value={c?.orden}
        />
        <Field
          name="estado"
          label="Estado del criterio"
          value={c?.estado ?? "pendiente"}
          required
          options={Object.entries(estadosCa)}
        />
      </div>
      <Field name="dado" label="Dado" value={c?.dado} />
      <Field name="cuando" label="Cuando" value={c?.cuando} />
      <Field name="entonces" label="Entonces" value={c?.entonces} />
    </Form>
  );
}
export function Criterion({
  w,
  c,
  po,
  reload,
}: {
  w: Workspace;
  c: Criterio;
  po: boolean;
  reload: () => void;
}) {
  return (
    <>
      <a className="back" href={path(w.project.id, "hu/" + c.historia_id)}>
        Volver a {c.codigo_historia}
      </a>
      <Pane title={c.codigo_criterio + " · Criterio de aceptación"}>
        <p className="lead">{c.enunciado}</p>
        <p>
          Orden {c.orden} · {estadosCa[c.estado]}
        </p>
        {c.dado && (
          <dl>
            <div>
              <dt>Dado</dt>
              <dd>{c.dado}</dd>
            </div>
            <div>
              <dt>Cuando</dt>
              <dd>{c.cuando}</dd>
            </div>
            <div>
              <dt>Entonces</dt>
              <dd>{c.entonces}</dd>
            </div>
          </dl>
        )}
        {po && (
          <details>
            <summary>Editar criterio</summary>
            <CriterionForm c={c} hu={c.historia_id} done={reload} />
          </details>
        )}
      </Pane>
    </>
  );
}
export function Story({ w, h, role, reload }: Card) {
  const [edit, setEdit] = useState(false),
    [audit, setAudit] = useState(false),
    [notice, setNotice] = useState("");
  const po = role === "product_owner",
    canEstimate = ["scrum_master", "desarrollador"].includes(role),
    pid = w.project.id;
  const readyDesigns = w.designs.filter(
      (d) => !h.disenos.some((x) => x.id === d.id),
    ),
    readyPrev = w.stories.filter(
      (s) => s.id !== h.id && !h.dependencias.some((x) => x.id === s.id),
    );
  return (
    <>
      <a className="back" href={path(pid)}>
        Volver a historias
      </a>
      <div className="sectionHead">
        <div>
          <p className="eyebrow">
            {h.codigo_historia} · {h.epica || "Épica pendiente"}
          </p>
          <h2>{h.titulo}</h2>
        </div>
        {(po || canEstimate) && (
          <button className="secondary" onClick={() => setEdit(!edit)}>
            {edit
              ? "Cerrar edición"
              : po
                ? "Editar historia"
                : "Editar estimación y notas"}
          </button>
        )}
      </div>
      {notice && (
        <p role="status" className="success">
          {notice}
        </p>
      )}
      {edit &&
        (po ? (
          <Pane title="Definición de la historia">
            <StoryForm
              h={h}
              w={w}
              onSaved={() => {
                setEdit(false);
                setNotice("Historia actualizada.");
                reload();
              }}
            />
          </Pane>
        ) : (
          <Pane title="Planificación">
            <Form
              button="Guardar estimación y notas"
              submit={async (f) => {
                const points = numeric(f, "estimacion"),
                  notes = optional(f, "notas");
                const changes: {
                  estimacion_puntos?: number | null;
                  notas?: string | null;
                } = {};
                if (points !== h.estimacion_puntos)
                  changes.estimacion_puntos = points;
                if (notes !== h.notas) changes.notas = notes;
                if (Object.keys(changes).length)
                  await read(
                    db
                      .from("historias_usuario")
                      .update(changes)
                      .eq("id", h.id)
                      .eq("actualizada_en", h.actualizada_en)
                      .select("id")
                      .single(),
                  );
                setEdit(false);
                setNotice("Planificación guardada.");
                reload();
              }}
            >
              <Field
                name="estimacion"
                label="Estimación en puntos"
                type="number"
                min={0}
                step="any"
                value={h.estimacion_puntos}
              />
              <Field name="notas" label="Notas" area value={h.notas} />
            </Form>
          </Pane>
        ))}
      <div className="detailGrid">
        <div>
          <Pane title="Historia de usuario">
            <p className="storyline">
              Como <strong>{h.como}</strong>, quiero {h.quiero} para {h.para}.
            </p>
            <p>{h.descripcion}</p>
          </Pane>
          <Pane title="Criterios de aceptación">
            {h.criterios.length ? (
              <ul>
                {h.criterios.map((c) => (
                  <li key={c.id}>
                    <a href={path(pid, "ca/" + c.id)}>
                      {c.codigo} · {c.enunciado}
                    </a>{" "}
                    <small>{estadosCa[c.estado]}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aún no se han registrado criterios.</p>
            )}
            {po && (
              <details>
                <summary>Nuevo criterio</summary>
                <CriterionForm
                  hu={h.id}
                  done={(id) => {
                    setNotice("Criterio guardado · CA-" + id);
                    reload();
                  }}
                />
              </details>
            )}
          </Pane>
        </div>
        <Pane title="Planificación">
          <dl>
            <div>
              <dt>Prioridad</dt>
              <dd>{prioridades[h.prioridad]}</dd>
            </div>
            <div>
              <dt>Estado</dt>
              <dd>{estados[h.estado]}</dd>
            </div>
            <div>
              <dt>Estimación</dt>
              <dd>
                {h.estimacion_puntos == null
                  ? "Sin estimar"
                  : h.estimacion_puntos + " puntos"}
              </dd>
            </div>
            <div>
              <dt>Notas</dt>
              <dd>{h.notas || "Sin notas"}</dd>
            </div>
            <div>
              <dt>Sistema</dt>
              <dd>{h.sistema || "Pendiente"}</dd>
            </div>
          </dl>
        </Pane>
      </div>
      <Pane title="Wireframes y diseños">
        {h.disenos.length ? (
          <ul>
            {h.disenos.map((d) => (
              <li key={d.id}>
                <a target="_blank" rel="noreferrer" href={d.url}>
                  {d.nombre}
                </a>{" "}
                · {d.tipo}
              </li>
            ))}
          </ul>
        ) : (
          <p>Sin diseños vinculados.</p>
        )}
        {po && (
          <>
            <a href={path(pid, "disenos")}>Registrar un diseño</a>
            {readyDesigns.length > 0 && (
              <details>
                <summary>Vincular diseño existente</summary>
                <Form
                  clear
                  done={reload}
                  button="Vincular diseño"
                  submit={(f) =>
                    read(
                      db
                        .from("historia_diseno")
                        .insert({
                          proyecto_id: pid,
                          historia_id: h.id,
                          diseno_id: numeric(f, "diseno"),
                        }),
                    )
                  }
                >
                  <Field
                    name="diseno"
                    label="Diseño"
                    options={opts(readyDesigns)}
                    required
                  />
                </Form>
              </details>
            )}
          </>
        )}
      </Pane>
      <Pane title="Depende de">
        {h.dependencias.length ? (
          <ul>
            {h.dependencias.map((d) => (
              <li key={d.id}>
                <a href={path(pid, "hu/" + d.id)}>
                  {d.codigo} · {d.titulo}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p>Sin historias previas.</p>
        )}
        {po && readyPrev.length > 0 && (
          <details>
            <summary>Agregar dependencia</summary>
            <Form
              clear
              done={reload}
              button="Vincular historia previa"
              submit={(f) =>
                read(
                  db
                    .from("dependencias_historia")
                    .insert({
                      proyecto_id: pid,
                      historia_id: h.id,
                      depende_de_id: numeric(f, "previa"),
                    }),
                )
              }
            >
              <Field
                name="previa"
                label="Historia previa"
                options={readyPrev.map((d) => [
                  String(d.id),
                  d.codigo_historia + " · " + d.titulo,
                ])}
                required
              />
            </Form>
          </details>
        )}
      </Pane>
      <button className="secondary" onClick={() => setAudit(!audit)}>
        {audit ? "Cerrar historial" : "Ver historial de la historia"}
      </button>
      {audit && <History key={h.actualizada_en} pid={pid} hu={h.id} />}
    </>
  );
}
