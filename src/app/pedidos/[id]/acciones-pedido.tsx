"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiCliente, detalleCamposError, subirArchivo } from "@/lib/cliente";
import styles from "../../tienda/tienda.module.css";

type PagoQrRespuesta = {
  pagoId?: number;
  qrReferencia?: string;
  glosa?: string;
  estado?: string;
};

export default function AccionesPedido({
  pedidoId,
  ventaId,
  estado,
  saldo,
  abrirQrInicial = false,
}: {
  pedidoId: number;
  ventaId: number | null;
  estado: string;
  saldo: number;
  abrirQrInicial?: boolean;
}) {
  const router = useRouter();
  const [motivo, setMotivo] = useState("");
  const [mostrarCancelar, setMostrarCancelar] = useState(false);
  const [mostrarQr, setMostrarQr] = useState(abrirQrInicial && ventaId !== null && saldo > 0);
  const [importe, setImporte] = useState(saldo > 0 ? String(saldo) : "");
  const [comprobanteUrl, setComprobanteUrl] = useState("");
  const [archivoQr, setArchivoQr] = useState<File | null>(null);
  const [qrGenerado, setQrGenerado] = useState<PagoQrRespuesta | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [erroresCampos, setErroresCampos] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");

  const estadoBajo = estado.toLowerCase();
  const esBorrador = estadoBajo === "borrador";
  const puedeCancelar = !["en_camino", "despachado", "entregado", "retirado", "cancelado"].includes(estadoBajo);

  async function confirmarBorrador() {
    setOcupado(true);
    setError("");
    setErroresCampos([]);
    setAviso("");
    try {
      await apiCliente(`pedidos/${pedidoId}/confirmar`, { method: "POST", body: JSON.stringify({}) });
      setAviso("Pedido confirmado y stock reservado.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo confirmar el pedido.");
      setErroresCampos(detalleCamposError(err));
    } finally {
      setOcupado(false);
    }
  }

  async function cancelar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    setErroresCampos([]);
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
      setErroresCampos(detalleCamposError(err));
    } finally {
      setOcupado(false);
    }
  }

  async function enviarQr(e: FormEvent) {
    e.preventDefault();
    if (!ventaId) return;
    setOcupado(true);
    setError("");
    setErroresCampos([]);
    setAviso("");
    try {
      let imagenUrl = comprobanteUrl.trim() || undefined;
      if (archivoQr) {
        const subido = await subirArchivo(archivoQr, "comprobantes");
        imagenUrl = subido.url;
      }
      const res = await apiCliente<PagoQrRespuesta>(`clientes/yo/ventas/${ventaId}/pagos/qr`, {
        method: "POST",
        body: JSON.stringify({
          ...(importe ? { importe: Number(importe) } : {}),
          ...(imagenUrl ? { imagenUrl } : {}),
        }),
      });
      setQrGenerado(res);
      setArchivoQr(null);
      setComprobanteUrl("");
      setAviso("Pago QR registrado para revisión.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el pago QR.");
      setErroresCampos(detalleCamposError(err));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 14, marginTop: 24 }}>
      {error && (
        <div role="alert" className={`${styles.mensaje} ${styles.error}`}>
          <strong>{error}</strong>
          {erroresCampos.length > 0 && (
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              {erroresCampos.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {aviso && (
        <p role="status" className={styles.mensaje}>
          {aviso}
        </p>
      )}
      {qrGenerado && (
        <div className={styles.resumen}>
          <p style={{ margin: 0 }}>
            <strong>Pago #{qrGenerado.pagoId}</strong> ({qrGenerado.estado ?? "pendiente_revision"})
            {qrGenerado.qrReferencia ? <> · Ref: <code>{qrGenerado.qrReferencia}</code></> : null}
            {qrGenerado.glosa ? <><br /><small>{qrGenerado.glosa}</small></> : null}
          </p>
        </div>
      )}

      <div className={styles.cuentaNav} style={{ margin: 0 }}>
        {esBorrador && (
          <button type="button" className={styles.botonPrincipal} disabled={ocupado} onClick={confirmarBorrador}>
            {ocupado ? "Confirmando…" : "Confirmar pedido"}
          </button>
        )}
        {ventaId !== null && saldo > 0 && (
          <button type="button" className={styles.botonPrincipal} onClick={() => setMostrarQr((v) => !v)}>
            {mostrarQr ? "Cerrar pago QR" : "Pagar / enviar comprobante QR"}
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
          <h3 style={{ margin: 0, fontSize: 16 }}>Registrar pago QR</h3>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={importe}
            onChange={(e) => setImporte(e.target.value)}
            placeholder="Importe pagado en Bs (opcional: usa el saldo)"
          />
          <label style={{ display: "grid", gap: 6 }}>
            <span>Subir comprobante (imagen o PDF, máx. 5 MB)</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={(e) => setArchivoQr(e.target.files?.[0] ?? null)}
            />
          </label>
          <input
            type="url"
            value={comprobanteUrl}
            onChange={(e) => setComprobanteUrl(e.target.value)}
            placeholder="O pega la URL del comprobante (opcional)"
          />
          <button type="submit" className={styles.botonPrincipal} disabled={ocupado}>
            {ocupado ? "Enviando…" : "Enviar pago QR para revisión"}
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
            required
            placeholder="Motivo de cancelación"
          />
          <button type="submit" className={styles.botonSecundario} disabled={ocupado}>
            {ocupado ? "Cancelando…" : "Confirmar cancelación"}
          </button>
        </form>
      )}
    </div>
  );
}
