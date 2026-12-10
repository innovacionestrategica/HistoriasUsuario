import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = process.env;
const base = new URL(env.DEMO_SITE_URL);
if (base.protocol !== "https:")
  throw Error(
    "DEMO_SITE_URL debe ser el origen HTTPS publicado, con la subcarpeta si corresponde.",
  );
base.search = "";
base.hash = "";
if (!base.pathname.endsWith("/")) base.pathname += "/";
const wireframe = new URL("demo/mi-carne.html", base).href;
const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};
const client = () =>
  createClient(
    env.VITE_SUPABASE_URL,
    env.VITE_SUPABASE_PUBLISHABLE_KEY,
    options,
  );
const path = ".credenciales-demo.json";
const roles = [
  ["product_owner", "po", "Alex"],
  ["scrum_master", "scrum", "Luz"],
];
const admin = env.SUPABASE_SECRET_KEY
  ? createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SECRET_KEY, options)
  : null;
async function ok(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
let accounts;
try {
  accounts = JSON.parse(await readFile(path, "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
  if (!admin)
    throw Error(
      "Para la primera preparación configura la clave privada de administración en .env.demo o aporta dos cuentas confirmadas en .credenciales-demo.json.",
    );
  accounts = roles.map(([rol, slug]) => ({
    rol,
    email: slug + ".cpic@demo.example.org",
    password: randomBytes(24).toString("base64url"),
  }));
  await writeFile(path, JSON.stringify(accounts, null, 2), {
    flag: "wx",
    mode: 0o600,
  });
}
async function login(role) {
  const account = accounts.find((x) => x.rol === role);
  if (!account) throw Error("Falta la cuenta " + role);
  const auth = client();
  const credentials = { email: account.email, password: account.password };
  let response = await auth.auth.signInWithPassword(credentials);
  if (response.error && admin) {
    await ok(
      admin.auth.admin.createUser({ ...credentials, email_confirm: true }),
    );
    response = await auth.auth.signInWithPassword(credentials);
  }
  if (response.error)
    throw Error(
      "No se pudo ingresar como " +
        role +
        ". Revisa las credenciales privadas. " +
        response.error.message,
    );
  return { client: auth, id: response.data.user.id };
}
const po = await login("product_owner"),
  sm = await login("scrum_master");
let dept = await ok(
  po.client
    .from("departamentos")
    .select("id")
    .eq("nombre", "Innovación Estratégica")
    .maybeSingle(),
);
if (!dept && admin) {
  dept = await ok(
    admin
      .from("departamentos")
      .insert({ nombre: "Innovación Estratégica" })
      .select("id")
      .single(),
  );
}
if (!dept)
  throw Error("Agrega Innovación Estratégica al catálogo de departamentos.");
for (const [account, name] of [
  [po, "Alex"],
  [sm, "Luz"],
]) {
  const p = await ok(
    account.client
      .from("perfiles")
      .select("nombre,apellidos,departamento_id")
      .eq("id", account.id)
      .single(),
  );
  if (!p.nombre || !p.apellidos || !p.departamento_id)
    await ok(
      account.client
        .from("perfiles")
        .update({ nombre: name, apellidos: "Prueba", departamento_id: dept.id })
        .eq("id", account.id)
        .select("id")
        .single(),
    );
}
const api = po.client;
let p = await ok(
  api.from("proyectos").select("id").eq("codigo", "APP_CFIA").maybeSingle(),
);
if (!p)
  p = {
    id: await ok(
      api.rpc("crear_proyecto", {
        p_codigo: "APP_CFIA",
        p_nombre: "App CFIA · Carné digital",
        p_descripcion:
          "Proyecto de ejemplo para gestionar las historias del carné digital de la App CFIA.",
        p_departamento_id: dept.id,
        p_costo_aprobado_crc: 0,
      }),
    ),
  };
const pid = p.id;
async function ensure(table, filter, fields) {
  const found = await ok(
    api.from(table).select("*").match(filter).limit(1).maybeSingle(),
  );
  if (found) return found;
  return ok(api.from(table).insert(fields).select("*").single());
}
const membership = await ensure(
  "miembros_proyecto",
  { proyecto_id: pid, usuario_id: sm.id },
  { proyecto_id: pid, usuario_id: sm.id, rol: "scrum_master" },
);
if (membership.rol !== "scrum_master")
  throw Error("La cuenta de Scrum Máster tiene otro rol. Revisa Equipo.");
const system = await ensure(
  "sistemas",
  { proyecto_id: pid, nombre: "Servicios móviles" },
  { proyecto_id: pid, nombre: "Servicios móviles" },
);
const epic = await ensure(
  "epicas",
  { proyecto_id: pid, nombre: "Identidad profesional" },
  {
    proyecto_id: pid,
    sistema_id: system.id,
    nombre: "Identidad profesional",
    descripcion:
      "Permitir que una persona colegiada se identifique con el carné digital.",
  },
);
const actor = await ensure(
  "roles_funcionales",
  { proyecto_id: pid, nombre: "Persona colegiada" },
  { proyecto_id: pid, nombre: "Persona colegiada" },
);
async function story(titulo, quiero, para) {
  return ensure(
    "historias_usuario",
    { proyecto_id: pid, titulo },
    {
      proyecto_id: pid,
      titulo,
      quiero,
      para,
      descripcion: "Recorrido de ejemplo con datos ficticios.",
      epica_id: epic.id,
      rol_usuario_id: actor.id,
      prioridad: "alta",
      estado: "lista",
      estimacion_puntos: 3,
    },
  );
}
const previous = await story(
  "Iniciar sesión",
  "acceder a mi cuenta",
  "consultar mis servicios",
);
const main = await story(
  "Consultar mi carné digital",
  "ver mi carné digital",
  "identificarme al solicitar un servicio",
);
const ca = await ensure(
  "criterios_aceptacion",
  { historia_id: main.id, orden: 1 },
  {
    historia_id: main.id,
    orden: 1,
    enunciado: "El carné muestra nombre, número de colegiado y código QR.",
    dado: "La persona colegiada inició sesión",
    cuando: "Abre Mi carné",
    entonces: "Ve el nombre, el número de colegiado y el código QR",
    estado: "pendiente",
  },
);
const design = await ensure(
  "disenos_pantalla",
  { proyecto_id: pid, url: wireframe },
  { proyecto_id: pid, nombre: "Mi carné", url: wireframe, tipo: "wireframe" },
);
const link = { proyecto_id: pid, historia_id: main.id, diseno_id: design.id },
  dependency = {
    proyecto_id: pid,
    historia_id: main.id,
    depende_de_id: previous.id,
  };
await ensure("historia_diseno", link, link);
await ensure("dependencias_historia", dependency, dependency);
console.log(
  "APP_CFIA listo. Historia HU-" +
    main.id +
    ", criterio CA-" +
    ca.id +
    ", historia previa HU-" +
    previous.id +
    ". Las contraseñas están en el archivo privado " +
    path +
    ".",
);
