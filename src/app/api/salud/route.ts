export function GET() {
  return Response.json({ estado: "ok", servicio: "bajo-cero-frontend" }, { headers: { "Cache-Control": "no-store" } });
}
