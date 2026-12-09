"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiCliente } from "@/lib/cliente";
import styles from "../../tienda/tienda.module.css";

export default function AccionesPedido({
  pedidoId,
  ventaId,
  estado,
  saldo,
}: {
  pedidoId: number;
  ventaId: number | null;
  estado: string;
  saldo: number;
}) {
  const router = useRouter();
  const [motivo, setMotivo] = useState("");
  const [mostrarCancelar, setMostrarCancelar] = useState(false);
  const [mostrarQr, setMostrarQr] = useState(false);
  const [importe, setImporte] = useState(saldo > 0 ? String(saldo) : "");
  const [comprobanteUrl, setComprobanteUrl] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const puedeCancelar = !["despachado", "entregado", "retirado", "cancelado"].includes(estado.toLowerCase());

  async function cancelar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    setAviso("");
    try {
      await apiCliente(`pedidos/${pedidoId}/cancelar`, {
        method: "POST",
        body: JSON.stringify({ motivo: motivo.trim() || "Cancelado por el cliente" }),
      });
      setMostrarCancelar(false);
      setAviso("Pedido cancelado correctamente.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cancelar el pedido.");
    } finally {
      setOcupado(false);
    }
  }

  async function enviarQr(e: FormEvent) {
    e.preventDefault();
    if (!ventaId) return;
    setOcupado(true);
    setError("");
    setAviso("");
    try {
      const pago = await apiCliente<{ pagoId?: number }>(`ventas/${ventaId}/pagos`, {
        method: "POST",
        body: JSON.stringify({
          importe: Number(importe),
          medio: "qr",
          estado: "pendiente",
        }),
      });
      if (pago?.pagoId && comprobanteUrl.trim()) {
        await apiCliente(`ventas/${ventaId}/pagos/${pago.pagoId}/comprobante`, {
          method: "POST",
          body: JSON.stringify({ imagenUrl: comprobanteUrl.trim() }),
        });
      }
      setMostrarQr(false);
      setComprobanteUrl("");
      setAviso("Comprobante QR enviado para revisión.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el comprobante QR.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 14, marginTop: 24 }}>
      {error && (
        <p role="alert" className={`${styles.mensaje} ${styles.error}`}>
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className={styles.mensaje}>
          {aviso}
        </p>
      )}

      <div className={styles.cuentaNav} style={{ margin: 0 }}>
        {ventaId !== null && saldo > 0 && (
          <button type="button" className={styles.botonPrincipal} onClick={() => setMostrarQr((v) => !v)}>
            {mostrarQr ? "Cerrar pago QR" : "Enviar comprobante QR"}
          </button>
        )}
        {puedeCancelar && (
          <button type="button" className={styles.botonSecundario} onClick={() => setMostrarCancelar((v) => !v)}>
            {mostrarCancelar ? "No cancelar" : "Cancelar pedido"}
          </button>
        )}
      </div>

      {mostrarQr && ventaId !== null && (
        <form onSubmit={enviarQr} className={styles.resumen} style={{ display: "grid", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>Registrar comprobante QR</h3>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={importe}
            onChange={(e) => setImporte(e.target.value)}
            placeholder="Importe pagado (Bs)"
          />
          <input
            type="url"
            required
            value={comprobanteUrl}
            onChange={(e) => setComprobanteUrl(e.target.value)}
            placeholder="URL de la imagen del comprobante QR"
          />
          <button type="submit" className={styles.botonPrincipal} disabled={ocupado}>
            {ocupado ? "Enviando…" : "Enviar para revisión"}
          </button>
        </form>
      )}

      {mostrarCancelar && (
        <form onSubmit={cancelar} className={styles.resumen} style={{ display: "grid", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>Confirmar cancelación</h3>
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={240}
            placeholder="Motivo de cancelación (opcional)"
          />
          <button type="submit" className={styles.botonSecundario} disabled={ocupado}>
            {ocupado ? "Cancelando…" : "Confirmar cancelación"}
          </button>
        </form>
      )}
    </div>
  );
}
