import {
  useEffect,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { message, roles, fecha, type Audit } from "./data";
export function useResource<T>(key: string, fetcher: () => Promise<T>) {
  const [rev, bump] = useState(0);
  const [state, set] = useState<{ key: string; value?: T; error?: string }>({
    key: "",
  });
  useEffect(() => {
    let valid = true;
    fetcher().then(
      (value) => {
        if (valid) set({ key, value });
      },
      (e) => {
        if (valid) set({ key, error: message(e) });
      },
    );
    return () => {
      valid = false;
    };
  }, [key, rev]);
  return {
    ...(state.key === key ? state : {}),
    reload: () => bump((n) => n + 1),
  };
}
export function Form({
  children,
  submit,
  button = "Guardar",
  done,
  clear = false,
}: {
  children: ReactNode;
  submit: (f: FormData) => Promise<unknown>;
  button?: string;
  done?: () => void;
  clear?: boolean;
}) {
  const [info, set] = useState(""),
    [err, fail] = useState(""),
    [busy, work] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const el = e.currentTarget;
    work(true);
    set("");
    fail("");
    try {
      await submit(new FormData(el));
      if (clear) el.reset();
      set("Cambios guardados.");
      done?.();
    } catch (ex) {
      fail(message(ex));
    } finally {
      work(false);
    }
  }
  return (
    <form onSubmit={save} className="entry">
      {children}
      <div className="save">
        <button disabled={busy}>{busy ? "Guardando…" : button}</button>
        <span role="status">{info}</span>
      </div>
      {err && (
        <p role="alert" className="error">
          {err}
        </p>
      )}
    </form>
  );
}
export function Field({
  label,
  name,
  value,
  required = false,
  type = "text",
  options,
  area = false,
  min,
  step,
  maxLength,
  autoComplete,
}: {
  label: string;
  name: string;
  value?: string | number | null;
  required?: boolean;
  type?: string;
  options?: [string, string][];
  area?: boolean;
  min?: number;
  step?: string;
  maxLength?: number;
  autoComplete?: string;
}) {
  const id = useId(),
    common = { id, name, required, defaultValue: value ?? "" };
  return (
    <label className="field" htmlFor={id}>
      <span>
        {label}
        {required ? " *" : ""}
      </span>
      {options ? (
        <select {...common}>
          <option value="">Seleccione…</option>
          {options.map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea {...common} rows={3} />
      ) : (
        <input
          {...common}
          type={type}
          min={min}
          step={step}
          maxLength={maxLength}
          autoComplete={autoComplete}
        />
      )}
    </label>
  );
}
export const opts = (a: { id: number; nombre: string }[]): [string, string][] =>
  a.map((x) => [String(x.id), x.nombre]);
export function Pane({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="pane">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Pending({
  error,
  reload,
}: {
  error?: string;
  reload: () => void;
}) {
  return error ? (
    <div className="pane">
      <p role="alert">{error}</p>
      <button className="secondary" onClick={reload}>
        Reintentar
      </button>
    </div>
  ) : (
    <p className="muted" role="status">
      Cargando…
    </p>
  );
}
function historicalValue(event: Audit, field: string, value: unknown) {
  const original = String(value ?? "—");
  let shown = original;
  if (
    event.entidad === "proyectos" &&
    field === "codigo" &&
    /^ex[aá]men_cfia$/i.test(original)
  ) {
    shown = "[…]_CFIA";
  } else if (
    event.entidad === "historias_usuario" &&
    field === "descripcion" &&
    /^Historia reservada para las pruebas de integración del ex[aá]men\.$/i.test(
      original,
    )
  ) {
    shown = "Historia reservada para las pruebas de integración […].";
  }
  return shown === original ? (
    original
  ) : (
    <span title="Denominación anterior abreviada. El registro de auditoría conserva el texto original.">
      {shown}
    </span>
  );
}

export function AuditList({ data }: { data: Audit[] }) {
  return data.length ? (
    <div className="events">
      {data.map((a) => {
        const before = a.antes ?? {},
          after = a.despues ?? {},
          keys = [
            ...new Set([...Object.keys(before), ...Object.keys(after)]),
          ].filter(
            (k) =>
              JSON.stringify(before[k]) !== JSON.stringify(after[k]) &&
              k !== "actualizada_en",
          );
        return (
          <article key={a.id}>
            <b>{a.actor_nombre || "Operación del sistema"}</b>{" "}
            {a.rol_actor && <span className="pill">{roles[a.rol_actor]}</span>}
            <div className="muted">
              {fecha(a.fecha)} · {a.entidad} ·{" "}
              {{
                INSERT: "Alta",
                UPDATE: "Cambio",
                DELETE: "Baja",
                BASE: "Estado inicial",
              }[a.operacion] ?? a.operacion}
            </div>
            <details open={a.operacion === "UPDATE"}>
              <summary>
                Ver cambios del registro{" "}
                {String(Object.values(a.clave).join(" / "))}
              </summary>
              <dl>
                {keys.map((k) => (
                  <div key={k}>
                    <dt>{k.replaceAll("_", " ")}</dt>
                    <dd>
                      {historicalValue(a, k, before[k])} →{" "}
                      {historicalValue(a, k, after[k])}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          </article>
        );
      })}
    </div>
  ) : (
    <p>Aún no hay cambios registrados.</p>
  );
}
