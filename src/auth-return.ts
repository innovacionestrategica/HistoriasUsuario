const destinationKey = "historia-retorno";
const protectedRoute = /^#\/(?:perfil|nuevo|p\/[a-f\d-]{36}(?:\/[a-z\d-]+)*)$/i;

export async function getGoogleAccess(projectUrl: string, publishableKey: string) {
  if (!projectUrl || !publishableKey)
    throw new Error("El servicio de acceso no está configurado.");

  const response = await fetch(new URL("/auth/v1/settings", projectUrl), {
    headers: { apikey: publishableKey },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new Error("No se pudo consultar la disponibilidad de Google.");

  const settings = await response.json();
  if (typeof settings.external?.google !== "boolean" ||
      typeof settings.disable_signup !== "boolean")
    throw new Error("No se pudo verificar la configuración de acceso.");
  if (!settings.external.google) return "disabled";
  return settings.disable_signup ? "existing" : "signup";
}

export function rememberDestination(hash: string) {
  if (protectedRoute.test(hash)) sessionStorage.setItem(destinationKey, hash);
  else sessionStorage.removeItem(destinationKey);
}

export function takeDestination() {
  const saved = sessionStorage.getItem(destinationKey) ?? "";
  sessionStorage.removeItem(destinationKey);
  return protectedRoute.test(saved) ? saved : "";
}

const errorFields = ["error", "error_code", "error_description"];

export function googleReturn(url: URL) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  const error = (key: string) => url.searchParams.get(key) || fragment.get(key);
  const failed = errorFields.some((key) => Boolean(error(key)));
  if (!failed && !url.searchParams.has("code")) return null;
  let notice = "";
  if (failed) {
    if (error("error_code") === "signup_disabled") {
      notice =
        "El registro de nuevas cuentas está deshabilitado. Contacta a la administración del gestor.";
    } else if (
      error("error") === "access_denied" ||
      error("error_code") === "access_denied"
    ) {
      notice = "Se canceló el acceso con Google. Puedes volver a intentarlo.";
    } else {
      notice =
        "No se pudo completar el acceso con Google. Vuelve a intentarlo.";
    }
  }
  return { notice };
}

export function clearGoogleReturn(url: URL) {
  for (const key of ["code", "sb_flow_id", ...errorFields])
    url.searchParams.delete(key);
  const fragment = new URLSearchParams(url.hash.slice(1));
  if (errorFields.some((key) => fragment.has(key))) url.hash = "";
  return url;
}
