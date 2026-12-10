import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  clearGoogleReturn,
  getGoogleAccess,
  googleReturn,
  rememberDestination,
  takeDestination,
} from "../src/auth-return.ts";

test("la portada ofrece registro o ingreso según la configuración del proveedor", async (t) => {
  const request = t.mock.method(globalThis, "fetch");
  for (const [google, disable_signup, expected] of [
    [false, false, "disabled"],
    [true, true, "existing"],
    [true, false, "signup"],
  ]) {
    request.mock.mockImplementationOnce(async (url, options) => {
      assert.equal(url.href, "https://example.supabase.co/auth/v1/settings");
      assert.equal(options.headers.apikey, "public-test-key");
      return Response.json({ external: { google }, disable_signup });
    });
    assert.equal(await getGoogleAccess("https://example.supabase.co", "public-test-key"), expected);
  }
  request.mock.mockImplementationOnce(async () => Response.json({}));
  await assert.rejects(getGoogleAccess("https://example.supabase.co", "public-test-key"), /verificar/);
  request.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  await assert.rejects(getGoogleAccess("https://example.supabase.co", "public-test-key"), /consultar/);
});

test("el registro con Google usa PKCE y vuelve a la raíz del despliegue", async () => {
  const store = new Map();
  const client = createClient(
    "https://example.supabase.co",
    "public-test-key",
    {
      auth: {
        flowType: "pkce",
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storage: {
          getItem: (key) => store.get(key) ?? null,
          setItem: (key, value) => {
            store.set(key, value);
          },
          removeItem: (key) => {
            store.delete(key);
          },
        },
      },
    },
  );
  for (const redirectTo of [
    "https://gestor.example/",
    "https://organizacion.example/HistoriasUsuario/",
  ]) {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    });
    assert.equal(error, null);
    const url = new URL(data.url);
    assert.equal(url.pathname, "/auth/v1/authorize");
    assert.equal(url.searchParams.get("provider"), "google");
    assert.equal(url.searchParams.get("redirect_to"), redirectTo);
    assert.equal(
      url.searchParams.get("code_challenge_method").toLowerCase(),
      "s256",
    );
    assert.match(url.searchParams.get("code_challenge"), /^[A-Za-z0-9_-]{43}$/);
  }
});

test("cancelar o fallar el acceso deja la URL lista para reintentar", () => {
  for (const suffix of [
    "?error=access_denied",
    "#error=access_denied&error_description=cancelled",
  ]) {
    const url = new URL(
      "https://organizacion.example/HistoriasUsuario/" + suffix,
    );
    assert.match(googleReturn(url).notice, /canceló/);
    assert.equal(
      clearGoogleReturn(url).href,
      "https://organizacion.example/HistoriasUsuario/",
    );
  }
  const blocked = new URL(
    "https://gestor.example/?error=access_denied&error_code=signup_disabled",
  );
  assert.match(googleReturn(blocked).notice, /registro de nuevas cuentas/);
  const other = new URL("https://gestor.example/?error=server_error");
  assert.match(googleReturn(other).notice, /No se pudo/);
});

test("el código de retorno se distingue de una ruta normal y se limpia sin perder la subcarpeta", () => {
  const url = new URL(
    "https://organizacion.example/HistoriasUsuario/?idioma=es&code=123&sb_flow_id=456#/perfil",
  );
  assert.deepEqual(googleReturn(url), { notice: "" });
  assert.equal(
    clearGoogleReturn(url).href,
    "https://organizacion.example/HistoriasUsuario/?idioma=es#/perfil",
  );
  assert.equal(googleReturn(url), null);
});

test("se recupera una ficha protegida una sola vez y se descartan destinos externos o viejos", () => {
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  try {
    const route = "#/p/25b5a869-7469-469a-b066-08ee23e4c8a5/hu/1";
    rememberDestination(route);
    assert.equal(takeDestination(), route);
    assert.equal(takeDestination(), "");
    rememberDestination(route);
    rememberDestination("");
    assert.equal(takeDestination(), "");
    rememberDestination("#//externo.example");
    assert.equal(takeDestination(), "");
  } finally {
    delete globalThis.sessionStorage;
  }
});
