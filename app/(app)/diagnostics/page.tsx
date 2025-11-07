"use client";

import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPostJson, apiDelete } from "@/lib/apiClient";
import { showToast } from "@/components/Toast";

type Device = {
  id?: string;
  name: string;
  device_id: string;
  username?: string;
  mqtt_username?: string;
};

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);

  // crear dispositivo
  const [name, setName] = useState("");
  const [deviceId, setDeviceId] = useState("");

  // estados de acción
  const [rotating, setRotating] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  // estado UI "Conexión a DB" (solo front, sin persistencia)
  const [dbConn, setDbConn] = useState<Record<string, boolean>>({});

  const loadDevices = async () => {
    setLoading(true);
    try {
      const res: Device[] = await apiGet("/devices");
      setDevices(res ?? []);
      // inicializa toggles en OFF si no hay estado previo
      setDbConn((prev) => {
        const clone: Record<string, boolean> = { ...prev };
        for (const d of res ?? []) {
          if (clone[d.device_id] === undefined) clone[d.device_id] = false;
        }
        return clone;
      });
    } catch (err: any) {
      showToast("Error cargando dispositivos", [err?.message ?? String(err)]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !deviceId.trim()) {
      showToast("Faltan datos", ["Debes diligenciar Nombre y device_id."]);
      return;
    }
    try {
      const body = { name: name.trim(), device_id: deviceId.trim() };
      const res = await apiPostJson<any>("/devices", body);

      // El backend de creación devuelve mqtt_password en claro
      const mqttUser = res.mqtt_username ?? `dev_${body.device_id}`;
      const mqttPass =
        res.mqtt_password ?? res.password ?? res.plain ?? res.plaintext;

      showToast("Dispositivo creado", [
        `name: ${body.name}`,
        `device_id: ${body.device_id}`,
        ...(mqttPass
          ? [
              "Credenciales MQTT:",
              `  mqtt_username: ${mqttUser}`,
              `  mqtt_password: ${mqttPass}`,
            ]
          : []),
      ]);

      setName("");
      setDeviceId("");
      await loadDevices();
    } catch (err: any) {
      showToast("Error creando dispositivo", [err?.message ?? String(err)]);
    }
  };

  const onRotate = async (devId: string) => {
    setRotating(devId);
    try {
      const res = await apiPostJson<any>("/devices/rotate-credentials", {
        device_id: devId,
      });

      const mqttUser = res.mqtt_username ?? res.username ?? `dev_${devId}`;
      const mqttPass =
        res.mqtt_password ?? res.password ?? res.plain ?? res.plaintext;

      if (!mqttPass) {
        showToast("No se recibió la nueva contraseña", [
          "Verifica la respuesta del backend",
        ]);
      } else {
        showToast("Nueva contraseña generada", [
          `mqtt_username: ${mqttUser}`,
          `mqtt_password: ${mqttPass}`,
          "⚠️ Actualiza tus clientes MQTT con estas credenciales.",
        ]);
      }
      await loadDevices();
    } catch (err: any) {
      showToast("Error generando contraseña", [err?.message ?? String(err)]);
    } finally {
      setRotating(null);
    }
  };

  const onDelete = async (devId: string) => {
    setDeleting(devId);
    try {
      await apiDelete(`/devices/${encodeURIComponent(devId)}`);
      showToast("Dispositivo eliminado", [`device_id: ${devId}`]);
      await loadDevices();
    } catch (err: any) {
      showToast("Error eliminando dispositivo", [err?.message ?? String(err)]);
    } finally {
      setDeleting(null);
    }
  };

  const table = useMemo(() => {
    if (loading) {
      return (
        <tr>
          <td className="py-6 text-center text-gray-500" colSpan={5}>
            Cargando…
          </td>
        </tr>
      );
    }
    if (!devices.length) {
      return (
        <tr>
          <td className="py-6 text-center text-gray-500" colSpan={5}>
            No hay dispositivos.
          </td>
        </tr>
      );
    }
    return devices.map((d) => {
      const mqttUser = d.mqtt_username ?? `dev_${d.device_id}`;
      const connected = !!dbConn[d.device_id];

      return (
        <tr key={d.device_id} className="border-t border-gray-100">
          <td className="py-2 px-3">{d.name}</td>
          <td className="py-2 px-3">{d.device_id}</td>
          <td className="py-2 px-3">{mqttUser}</td>
          <td className="py-2 px-3">
            {/* Conexión a DB (solo UI) */}
            <label className="inline-flex items-center gap-2">
              <span className="text-sm text-gray-700">Conexión a DB</span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-blue-600"
                checked={connected}
                onChange={(e) =>
                  setDbConn((prev) => ({
                    ...prev,
                    [d.device_id]: e.target.checked,
                  }))
                }
              />
            </label>
          </td>
          <td className="py-2 px-3">
            {/* Acciones en columnas separadas */}
            <div className="grid grid-cols-2 gap-2 items-center">
              <button
                onClick={() => onRotate(d.device_id)}
                disabled={rotating === d.device_id}
                className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
              >
                {rotating === d.device_id ? "Generando…" : "Generar contraseña"}
              </button>

              <button
                onClick={() => onDelete(d.device_id)}
                disabled={deleting === d.device_id}
                className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-red-600 hover:bg-red-500 disabled:opacity-50"
              >
                {deleting === d.device_id ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </td>
        </tr>
      );
    });
  }, [devices, dbConn, loading, rotating, deleting]);

  return (
    <div className="container-page">
      <h1 className="text-2xl font-bold mb-4">Dispositivos</h1>

      {/* Crear dispositivo */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-3">Agregar dispositivo</h2>
          <form onSubmit={onCreate} className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Nombre de dispositivo</label>
              <input
                className="input mt-1"
                placeholder="Ej. Estación Casa"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="label">device_id</label>
              <input
                className="input mt-1"
                placeholder="Ej. device_001"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-blue-600 hover:bg-blue-500 w-full"
              >
                Agregar
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Tabla dispositivos */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-3">Lista de dispositivos</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600">
                  <th className="pb-2 px-3">Nombre</th>
                  <th className="pb-2 px-3">device_id</th>
                  <th className="pb-2 px-3">mqtt_username</th>
                  <th className="pb-2 px-3">Conexión a DB</th>
                  <th className="pb-2 px-3">Acciones</th>
                </tr>
              </thead>
              <tbody>{table}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
