// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Reglas de Instagram en la guardia: Zernio y Meta piden «sí» salvo lecturas; API no oficial y acciones en masa se niegan.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { decidir, cargarReglas } = await import(path.join(RAIZ, "scripts", "guardia.mjs"));
const REGLAS = cargarReglas(path.join(RAIZ, "scripts", "guardia-reglas.json"));
const d = (entrada) => decidir(entrada, { reglas: REGLAS, env: {} });
const mcp = (tool_name, tool_input = {}, extra = {}) => d({ tool_name, tool_input, ...extra });
const bash = (command, extra = {}) => d({ tool_name: "Bash", tool_input: { command }, ...extra });

test("las reglas de Instagram cargan y van antes que las genéricas", () => {
  assert.deepEqual(REGLAS.errores, []);
  const pedir = REGLAS.pedir_si.map((r) => r.id);
  const negar = REGLAS.negar_siempre.map((r) => r.id);
  assert.deepEqual(pedir.slice(0, 4), ["ig-zernio-escribe", "ig-zernio-generica", "ig-descargador", "ig-meta-escribe"]);
  assert.deepEqual(negar.slice(0, 5), ["ig-automatizar-seguir", "ig-api-privada", "ig-bajar-paginas-web", "ig-bajar-paginas-bash", "ig-api-privada-codigo"]);
});

test("lecturas de Zernio y Meta pasan sin preguntar", () => {
  for (const n of ["posts_list", "accounts_list", "analytics_get_best_time_to_post", "comments_list_inbox_comments", "messages_list_inbox_conversations", "validate_post", "media_generate_upload_link", "list_posts", "get_post_metrics", "create_media_upload", "search_operations"])
    assert.equal(mcp(`mcp__zernio__${n}`).decision, "pasa", n);
  assert.equal(mcp("mcp__zernio__call_tool", { name: "ad_campaigns_list_ad_campaigns", arguments: {} }).decision, "pasa");
  assert.equal(mcp("mcp__zernio__call_operation", { operation_id: "listAdCampaigns", arguments: {} }).decision, "pasa");
  for (const n of ["mcp__meta__ads_get_ig_media", "mcp__claude_ai_Meta__ads_insights_performance_trend", "mcp__claude_ai_Meta__ads_library_search", "mcp__metabase__run_query", "mcp__notion__search"])
    assert.equal(mcp(n).decision, "pasa", n);
  assert.equal(bash("grep -n instaloader docs/notas.md").decision, "pasa");
  assert.equal(bash('node "/x/skills/carrusel/scripts/exportar-laminas.mjs" --html trabajo/a/laminas.html --salida trabajo/a/png').decision, "pasa");
});

test("publicar, contestar, mandar y gastar piden «sí»", () => {
  for (const n of ["posts_create", "posts_publish_now", "posts_cross_post", "posts_delete", "posts_update", "posts_edit_post", "posts_retry", "posts_unpublish_post", "comments_reply_to_inbox_post", "messages_send_inbox_message", "profiles_delete", "support_ask", "create_post", "delete_post", "create_post_retry", "send_message", "create_comment_reply"])
    assert.equal(mcp(`mcp__zernio__${n}`).decision, "pide", n);
  for (const a of [{ name: "posts_create_post" }, { name: "accounts_delete_messenger_get_started" }, {}, { arguments: { name: "list_x" }, name: "whatsapp_send_template" }])
    assert.equal(mcp("mcp__zernio__call_tool", a).decision, "pide", JSON.stringify(a));
  for (const op of ["createPost", "updateAdCampaign", "getOrCreateContact"])
    assert.equal(mcp("mcp__zernio__call_operation", { operation_id: op }).decision, "pide", op);
  for (const n of ["ads_boost_ig_post", "ads_activate_entity", "ads_update_entity", "ads_duplicate_entity", "ads_create_ad_set", "ads_permission_set_asset_permissions"])
    assert.equal(mcp(`mcp__claude_ai_Meta__${n}`).decision, "pide", n);
  assert.equal(mcp("mcp__meta-ads__ads_boost_ig_post", { confirmed: false }).decision, "pide");
  assert.equal(bash("yt-dlp https://www.instagram.com/reel/abc/").decision, "pide");
});

test("API no oficial y acciones en masa se niegan siempre", () => {
  assert.equal(mcp("mcp__x__auto_follow_users", { plataforma: "instagram" }).decision, "niega");
  assert.equal(mcp("mcp__instagram_bot__mass_dm").decision, "niega");
  for (const c of ["pip install instagrapi", "python3 -m instaloader perfil", "npm i instagram-private-api", "curl -s 'https://www.instagram.com/api/v1/users/web_profile_info/?username=x'"])
    assert.equal(bash(c).decision, "niega", c);
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "bot.py", content: "from instagrapi import Client" } }).decision, "niega");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "notas.md", content: "no usamos instagrapi" } }).decision, "pasa");
});

test("sin persona (bypassPermissions, dontAsk) lo que pediría «sí» se niega", () => {
  for (const modo of ["bypassPermissions", "dontAsk"]) {
    assert.equal(mcp("mcp__zernio__create_post", {}, { permission_mode: modo }).decision, "niega", modo);
    assert.equal(mcp("mcp__claude_ai_Meta__ads_boost_ig_post", {}, { permission_mode: modo }).decision, "niega", modo);
  }
});

test("API directa con datos (curl/wget/node/python a graph.facebook.com, graph.instagram.com, zernio.com/api) pide «sí»", () => {
  const pide = [
    "curl -X POST https://graph.facebook.com/v21.0/123/media_publish -d creation_id=9",
    "curl https://graph.instagram.com/v21.0/123/media_publish?creation_id=9",
    "curl -X POST https://zernio.com/api/v1/posts -H 'Authorization: Bearer $ZERNIO_API_KEY' --data @post.json",
    "wget --post-data 'message=hola' https://graph.facebook.com/v21.0/123/comments",
    "http POST https://zernio.com/api/v1/posts content=hola",
    "node -e \"fetch('https://zernio.com/api/v1/posts',{method:'POST',body:'{}'})\"",
    "python3 -c \"import requests; requests.post('https://graph.facebook.com/v21.0/1/media')\"",
  ];
  for (const c of pide) assert.equal(bash(c).decision, "pide", c);
  for (const c of pide) assert.equal(bash(c, { permission_mode: "bypassPermissions" }).decision, "niega", c);
  assert.equal(bash("curl -s https://graph.facebook.com/v21.0/123/insights?metric=reach").decision, "pasa", "leer métricas no manda nada");
  assert.equal(bash("curl -s https://zernio.com/pricing").decision, "pasa");
});

test("escribir sin -X ni -d (method= en la dirección, Method-Override, -T, --upload-file, WebFetch) también pide «sí»", () => {
  const pide = [
    "curl \"https://graph.facebook.com/v21.0/17/replies?message=hola&method=POST\"",
    "curl -H 'X-HTTP-Method-Override: POST' https://graph.facebook.com/v21.0/17/comments",
    "curl -T foto.jpg https://graph.instagram.com/v21.0/17/media",
    "curl --upload-file post.json https://zernio.com/api/v1/posts",
  ];
  for (const c of pide) assert.equal(bash(c).decision, "pide", c);
  const web = (url) => d({ tool_name: "WebFetch", tool_input: { url, prompt: "x" } });
  assert.equal(web("https://graph.facebook.com/v21.0/17/replies?message=hola&method=post").decision, "pide");
  assert.equal(web("https://graph.instagram.com/me/media?fields=id&method=DELETE").decision, "pide");
  assert.equal(web("https://graph.facebook.com/v21.0/17/insights?metric=reach").decision, "pasa");
  assert.equal(web("https://developers.facebook.com/docs/graph-api?method=POST").decision, "pasa");
  assert.equal(bash("curl -s 'https://graph.facebook.com/v21.0/17/insights?metric=reach&period=day'").decision, "pasa");
});

test("scrapers sobre Instagram se niegan aunque no traigan la URL", () => {
  assert.equal(mcp("mcp__apify__call-actor", { actor: "apify/instagram-scraper", input: { usernames: ["x"] } }).decision, "niega");
  assert.equal(mcp("mcp__x__run_task", { actor: "instagram_scraper_pro" }).decision, "niega");
  assert.equal(mcp("mcp__firecrawl__crawl", { query: "perfil de instagram de x" }).decision, "niega");
  assert.equal(mcp("mcp__apify__search-actors", { search: "tiktok" }).decision, "pasa");
  assert.equal(mcp("mcp__zernio__posts_list", { platform: "instagram" }).decision, "pasa");
});

test("ejecutores genéricos con una acción de Instagram que publica o manda piden «sí»", () => {
  const ej = "mcp__claude_ai_Composio_MCP__COMPOSIO_MULTI_EXECUTE_TOOL";
  assert.equal(mcp(ej, { tools: [{ tool_slug: "INSTAGRAM_CREATE_POST", arguments: { caption: "hola" } }] }).decision, "pide");
  assert.equal(mcp(ej, { tools: [{ tool_slug: "INSTAGRAM_SEND_TEXT_MESSAGE" }] }).decision, "pide");
  assert.equal(mcp(ej, { tools: [{ tool_slug: "INSTAGRAM_REPLY_TO_COMMENT" }] }).decision, "pide");
  assert.equal(mcp(ej, { tools: [{ tool_slug: "INSTAGRAM_GET_USER_MEDIA" }] }).decision, "pasa");
  assert.equal(mcp(ej, { tools: [{ tool_slug: "INSTAGRAM_CREATE_POST" }] }, { permission_mode: "dontAsk" }).decision, "niega");
});

test("ejecutor genérico: todo lo que no sea lectura en Instagram, Facebook o anuncios de Meta pide «sí»", () => {
  const ej = "mcp__claude_ai_Composio_MCP__COMPOSIO_MULTI_EXECUTE_TOOL";
  for (const slug of ["INSTAGRAM_POST_IG_COMMENT_REPLIES", "INSTAGRAM_POST_IG_MEDIA_COMMENTS", "INSTAGRAM_POST_IG_USER_MEDIA", "INSTAGRAM_MARK_SEEN", "METAADS_CREATE_CAMPAIGN", "FACEBOOK_CREATE_POST", "INSTAGRAM_GET_AND_REPLY_COMMENTS"])
    assert.equal(mcp(ej, { tools: [{ tool_slug: slug, arguments: {} }] }).decision, "pide", slug);
  for (const slug of ["INSTAGRAM_GET_IG_MEDIA_COMMENTS", "INSTAGRAM_LIST_ALL_CONVERSATIONS", "METAADS_GET_INSIGHTS", "FACEBOOK_SEARCH_PAGES"])
    assert.equal(mcp(ej, { tools: [{ tool_slug: slug, arguments: {} }] }).decision, "pasa", slug);
  assert.equal(mcp("mcp__claude_ai_Higgsfield__meta_ads_write", { action: "create_campaign" }).decision, "pide");
  assert.equal(mcp("mcp__claude_ai_Higgsfield__meta_ads_read", {}).decision, "pasa");
  assert.equal(mcp(ej, { tools: [{ tool_slug: "INSTAGRAM_POST_IG_USER_MEDIA" }] }, { permission_mode: "bypassPermissions" }).decision, "niega");
});

test("un proxy por MCP a la API de Meta o Zernio pide «sí» salvo GET explícito", () => {
  const px = "mcp__claude_ai_Composio_MCP__COMPOSIO_PROXY_EXECUTE";
  assert.equal(mcp(px, { endpoint: "https://graph.facebook.com/v21.0/123/media_publish", method: "POST" }).decision, "pide");
  assert.equal(mcp(px, { endpoint: "https://zernio.com/api/v1/posts", body: { text: "hola" } }).decision, "pide");
  assert.equal(mcp(px, { endpoint: "https://graph.facebook.com/v21.0/123/insights", method: "GET" }).decision, "pasa");
});

test("bajar páginas de Instagram con WebFetch o curl se niega; ayuda y API oficial no", () => {
  const web = (url) => d({ tool_name: "WebFetch", tool_input: { url, prompt: "resume" } });
  for (const u of ["https://www.instagram.com/usuario/", "https://instagram.com/p/abc", "http://instagr.am/p/x", "https://m.instagram.com/reel/abc/"])
    assert.equal(web(u).decision, "niega", u);
  for (const u of ["https://help.instagram.com/123", "https://developers.facebook.com/docs/instagram-platform", "https://about.instagram.com/blog"])
    assert.equal(web(u).decision, "pasa", u);
  for (const c of ["curl -s https://www.instagram.com/usuario/", "wget https://instagram.com/p/abc", "http GET instagram.com/usuario", "curl -sL instagr.am/p/x"])
    assert.equal(bash(c).decision, "niega", c);
  for (const c of ["curl -s 'https://graph.instagram.com/me?fields=id'", "echo https://www.instagram.com/usuario", "curl -s https://help.instagram.com/123"])
    assert.notEqual(bash(c).decision, "niega", c);
});
