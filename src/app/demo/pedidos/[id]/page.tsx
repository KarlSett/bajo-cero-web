import Seguimiento from "./seguimiento";

export default async function PaginaPedido({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const [{ id }, { nuevo }] = await Promise.all([params, searchParams]);
  return <Seguimiento id={Number(id)} nuevo={nuevo === "1"} />;
}
