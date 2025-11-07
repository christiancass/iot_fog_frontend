"use client";

import { useEffect, useState } from "react";
import { apiGet, apiPostJson, apiDelete } from "@/lib/apiClient";

type Device = {
  id: string;
  name: string;
  device_id: string;
  username?: string;
};

type Toast = { open: boolean; title?: string; lines?: string[] };

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [form, setForm] = useState({ name: "", device_id: "" });
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>({ open: false });
  const [connState, setConnState] = useState<Record<string, boolean>>({});

  // estado del modal de confirmación
  const [confirm, setConfirm] = useState<{
    open: boolean;
    device_id?: string;
    device_name?: string;
  }>({ open: false });

  const showToast = (title: string, lines: string[] = []) => {
    setToast({ open: true, title, lines });
    setTimeout(() => setToast({ open: false }), 8000);
  };

  const refresh = async () => {
    const data = await apiGet<Device[]>("/devices");
    setDevices(data);
    const initial: Record<string, boolean> = {};
    data.forEach((d) => (initial[d.device_id] = false));
    setConnState(initial);
  };

  useEffect(() => {
    refresh().catch((e) => showToast("Error cargando dispositivos", [String(e)]));
  }, []);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.device_id.trim()) {
      showToast("Completa ambos campos (nombre y device_id)");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        device_id: form.device_id.trim(),
      };
      const res = await apiPostJson<any>("/devices", payload);
      const mqttUser = res.mqtt_username ?? res.username;
      const mqttPass = res.mqtt_password ?? res.password ?? res.plain ?? res.plaintext;

      showToast("Dispositivo creado", [
        `device_id: ${payload.device_id}`,
        `mqtt_username: ${mqttUser ?? "—"}`,
        `mqtt_password: ${mqttPass ?? "—"}`,
        "⚠️ Guarda esta contraseña, no se mostrará de nuevo.",
      ]);

      setForm({ name: "", device_id: "" });
      await refresh();
    } catch (err: any) {
      showToast("Error creando dispositivo", [err?.message ?? String(err)]);
    } finally {
      setLoading(false);
    }
  };

  const onDeleteConfirmed = async () => {
    if (!confirm.device_id) return;
    const device_id = confirm.device_id;
    setBusyId(device_id);
    setConfirm({ open: false }); // cierra modal antes de llamar API
    try {
      await apiDelete(`/devices/${encodeURIComponent(device_id)}`);
      showToast("Dispositivo eliminado", [`device_id: ${device_id}`]);
      await refresh();
    } catch (err: any) {
      showToast("Error eliminando dispositivo", [err?.message ?? String(err)]);
    } finally {
      setBusyId(null);
    }
  };

  const onRotate = async (device_id: string) => {
    setBusyId(device_id);
    try {
      const res = await apiPostJson<any>(
        `/devices/${encodeURIComponent(device_id)}/rotate-credentials`,
        {}
      );
      const mqttUser = res.mqtt_username ?? res.username;
      const mqttPass = res.mqtt_password ?? res.password ?? res.plain ?? res.plaintext;

      showToast("Nueva contraseña generada", [
        `device_id: ${device_id}`,
        `mqtt_username: ${mqttUser ?? "—"}`,
        `mqtt_password: ${mqttPass ?? "—"}`,
        "⚠️ Actualiza tus clientes MQTT con estas credenciales.",
      ]);
    } catch (err: any) {
      showToast("Error generando nueva contraseña", [err?.message ?? String(err)]);
    } finally {
      setBusyId(null);
    }
  };

  const toggleConnection = (device_id: string) => {
    setConnState((prev) => ({ ...prev, [device_id]: !prev[device_id] }));
    // Futuro: enviar estado al backend
  };

  return (
    <div className="container-page">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Dispositivos</h1>
        <p className="text-sm text-gray-600">
          Crea, consulta y gestiona tus dispositivos IoT.
        </p>
      </div>

      {/* Agregar dispositivo */}
      <div className="card mb-8">
        <div className="card-body">
          <h2 className="text-lg font-medium mb-4">Agregar dispositivo</h2>
          <form
            onSubmit={onCreate}
            className="grid grid-cols-1 lg:grid-cols-[1fr_420px_140px] gap-3"
          >
            <div>
              <label className="label">Nombre de dispositivo</label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                placeholder="Ej: Sensor Bosa 001"
              />
            </div>
            <div>
              <label className="label">device_id</label>
              <input
                className="input"
                value={form.device_id}
                onChange={(e) => setForm((s) => ({ ...s, device_id: e.target.value }))}
                placeholder="Ej: bosa001"
              />
            </div>
            <div className="flex items-end">
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? "Agregando…" : "Agregar"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Tabla */}
      <div className="card">
        <div className="card-body">
          <h2 className="text-lg font-medium mb-4">Tabla de dispositivos</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600">
                  <th className="py-2 pr-4">Nombre</th>
                  <th className="py-2 pr-4">device_id</th>
                  <th className="py-2 pr-4 text-center">Conexión a DB</th>
                  <th className="py-2 pr-4 text-center">Generar contraseña</th>
                  <th className="py-2 pr-4 text-center">Eliminar</th>
                </tr>
              </thead>
              <tbody>
                {devices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-gray-500">
                      No hay dispositivos creados.
                    </td>
                  </tr>
                ) : (
                  devices.map((d) => (
                    <tr key={d.id} className="border-t">
                      <td className="py-2 pr-4">{d.name}</td>
                      <td className="py-2 pr-4 font-mono">{d.device_id}</td>
                      {/* Toggle conexión */}
                      <td className="py-2 pr-4 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            className="sr-only peer"
                            checked={connState[d.device_id] ?? false}
                            onChange={() => toggleConnection(d.device_id)}
                          />
                          <div className="relative w-11 h-6 bg-gray-300 rounded-full transition-all peer-checked:bg-blue-600 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-400">
                            <span className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-5" />
                          </div>
                        </label>
                      </td>
                      {/* Botones en columnas distintas */}
                      <td className="py-2 pr-4 text-center">
                        <button
                          onClick={() => onRotate(d.device_id)}
                          disabled={busyId === d.device_id}
                          className="btn-primary w-full"
                        >
                          {busyId === d.device_id ? "Procesando…" : "Generar contraseña"}
                        </button>
                      </td>
                      <td className="py-2 pr-4 text-center">
                        <button
                          onClick={() =>
                            setConfirm({ open: true, device_id: d.device_id, device_name: d.name })
                          }
                          disabled={busyId === d.device_id}
                          className="btn bg-red-600 text-white hover:bg-red-500 w-full"
                        >
                          {busyId === d.device_id ? "Eliminando…" : "Eliminar"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Nota: La contraseña MQTT se muestra solo al crear o rotar credenciales. Guárdala inmediatamente.
          </p>
        </div>
      </div>

      {/* Toast */}
      {toast.open && (
        <div className="fixed bottom-4 right-4 max-w-md rounded-2xl shadow-lg border border-gray-200 bg-white p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-medium">{toast.title}</p>
              {toast.lines?.length ? (
                <ul className="mt-2 space-y-1 text-sm text-gray-700">
                  {toast.lines.map((ln, i) => (
                    <li key={i} className="break-all">
                      {ln}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <button
              onClick={() => setToast({ open: false })}
              className="text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Modal de confirmación propio */}
      {confirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setConfirm({ open: false })}
          />
          {/* modal */}
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold">Eliminar dispositivo</h3>
            <p className="mt-2 text-sm text-gray-700">
              ¿Seguro que deseas eliminar{" "}
              <span className="font-medium">
                {confirm.device_name ?? confirm.device_id}
              </span>{" "}
              y todos sus recursos?
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => setConfirm({ open: false })}
                className="btn w-full bg-gray-100 hover:bg-gray-200 text-gray-800"
              >
                Cancelar
              </button>
              <button
                onClick={onDeleteConfirmed}
                className="btn w-full bg-red-600 hover:bg-red-500 text-white"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
