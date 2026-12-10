import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);
export const db = createClient(
  url || "http://localhost:54321",
  key || "sin-configurar",
  { auth: { flowType: "pkce", detectSessionInUrl: true } },
);
export const homeURL = () => new URL("./", location.href.split("#")[0]).href;
export const asset = (name: string) => new URL(name, homeURL()).href;
export const roles: Record<string, string> = {
  product_owner: "Product Owner",
  scrum_master: "Scrum Máster",
  desarrollador: "Desarrollador",
  lector: "Lector",
};
export const estados: Record<string, string> = {
  borrador: "Borrador",
  lista: "Lista",
  en_desarrollo: "En desarrollo",
  en_revision: "En revisión",
  aceptada: "Aceptada",
};
export const prioridades: Record<string, string> = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};
export const estadosCa: Record<string, string> = {
  pendiente: "Pendiente",
  cumplido: "Cumplido",
  no_cumplido: "No cumplido",
};
export const money = (x: number | null) =>
  x == null
    ? "Pendiente"
    : new Intl.NumberFormat("es-CR", {
        style: "currency",
        currency: "CRC",
        maximumFractionDigits: 2,
      }).format(x);
export const fecha = (s: string) =>
  new Intl.DateTimeFormat("es-CR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Costa_Rica",
  }).format(new Date(s));
export const path = (project: string, tail = "") =>
  "#/p/" + project + (tail ? "/" + tail : "");
export const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const optional = (f: FormData, k: string) => text(f, k) || null;
export const numeric = (f: FormData, k: string) =>
  text(f, k) === "" ? null : Number(text(f, k));
export function message(e: unknown) {
  const x = e as { message?: string; code?: string };
  if (x.code === "23505")
    return "Ya existe un registro con ese código, nombre, orden o vínculo.";
  if (x.code === "23503")
    return "El registro vinculado debe existir y pertenecer al proyecto.";
  if (x.code === "42501")
    return "Tu rol no permite este cambio. Comprueba los permisos del proyecto.";
  if (x.code === "23514" && x.message?.includes("check constraint"))
    return "Revisa los valores del formulario y completa el escenario entero si lo utilizas.";
  if (x.code === "PGRST116")
    return "El registro cambió o dejó de estar disponible. Recarga la ficha.";
  if (x.message?.includes("Invalid login credentials"))
    return "Revisa el correo electrónico y la contraseña.";
  if (
    x.message?.includes("not enabled") ||
    x.message?.includes("Unsupported provider")
  )
    return "El acceso con Google está pendiente de activación.";
  if (e instanceof TypeError && /fetch|network/i.test(e.message))
    return "No se pudo contactar al servicio. Comprueba tu conexión y vuelve a intentarlo.";
  return x.message || "No se pudo completar la operación.";
}
export type Item = { id: number; nombre: string };
export type Project = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  departamento_id: number;
  costo_aprobado_crc: number | null;
};
export type Profile = {
  id: string;
  nombre: string | null;
  apellidos: string | null;
  departamento_id: number | null;
};
export type Epic = Item & { sistema_id: number; descripcion: string };
export type Design = Item & { url: string; tipo: string };
export type Criterio = {
  id: number;
  historia_id: number;
  codigo_criterio: string;
  codigo_historia: string;
  enunciado: string;
  orden: number;
  estado: string;
  dado: string | null;
  cuando: string | null;
  entonces: string | null;
};
export type Historia = {
  id: number;
  codigo_historia: string;
  titulo: string;
  como: string;
  quiero: string;
  para: string;
  descripcion: string | null;
  estado: string;
  prioridad: string;
  epica_id: number | null;
  epica: string | null;
  sistema: string | null;
  rol_usuario_id: number;
  estimacion_puntos: number | null;
  notas: string | null;
  actualizada_en: string;
  creada_en: string;
  criterios: {
    id: number;
    codigo: string;
    enunciado: string;
    estado: string;
  }[];
  disenos: Design[];
  dependencias: { id: number; codigo: string; titulo: string }[];
};
export type Member = { usuario_id: string; rol: string };
export type Audit = {
  id: number;
  fecha: string;
  entidad: string;
  operacion: string;
  actor_nombre: string | null;
  rol_actor: string | null;
  clave: Record<string, unknown>;
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
  historia_id: number | null;
};
type Response<T> = PromiseLike<{ data: T | null; error: unknown }>;
export async function read<T>(request: Response<T>): Promise<T> {
  const { data, error } = await request;
  if (error) throw error;
  return data as T;
}
export async function workspace(pid: string) {
  const byProject = (table: string) =>
    db.from(table).select("*").eq("proyecto_id", pid);
  const [project, team, systems, epics, actors, designs, stories, criteria] =
    await Promise.all([
      read<Project>(db.from("proyectos").select("*").eq("id", pid).single()),
      read<Member[]>(byProject("miembros_proyecto")),
      read<Item[]>(byProject("sistemas").order("nombre")),
      read<Epic[]>(byProject("epicas").order("nombre")),
      read<Item[]>(byProject("roles_funcionales").order("nombre")),
      read<Design[]>(byProject("disenos_pantalla").order("nombre")),
      read<Historia[]>(
        byProject("v_ficha_historia").order("id", { ascending: false }),
      ),
      read<Criterio[]>(
        byProject("v_ficha_criterio").order("orden").order("id"),
      ),
    ]);
  const profiles = team.length
    ? await read<Profile[]>(
        db
          .from("perfiles")
          .select("id,nombre,apellidos,departamento_id")
          .in(
            "id",
            team.map((x) => x.usuario_id),
          ),
      )
    : [];
  return {
    project,
    team,
    systems,
    epics,
    actors,
    designs,
    stories,
    criteria,
    profiles,
  };
}
export type Workspace = Awaited<ReturnType<typeof workspace>>;
