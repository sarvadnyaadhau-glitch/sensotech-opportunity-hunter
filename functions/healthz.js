export async function onRequest() {
  return new Response(JSON.stringify({
    ok: true,
    service: "sensotech-opportunity-hunter-cloudflare"
  }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
