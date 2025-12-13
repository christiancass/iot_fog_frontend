"use client";

import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPostJson, apiDelete } from "@/lib/apiClient";
import { showToast } from "@/components/Toast";

type Device = { device_id: string; name: string };

type Variable = {
  id?: string;
  variable_id: string;
  device_id: string;
  variable_name: string;
  unit: string;
  description: string;
  sampling_ms: string | number;
};

type AlarmRecord = {
  id?: string;
  rule_id: string;
  username?: string;
  device_id: string;
  variable_id: string;
  operator: ">" | "<" | ">=" | "<=" | "=" | "!=";
  threshold: number;
  window_s?: number | null;
};

const OPERATORS: AlarmRecord["operator"][] = [">", "<", ">=", "<=", "=", "!="];

export default function AlarmsPage() {
  // Datos base
  const [devices, setDevices] = useState<Device[]>([]);
  const [variables, setVariables] = useState<Variable[]>([]);
  const [alarms, setAlarms] = useState<AlarmRecord[]>([]);

  const [loadingDevices, setLoadingDevices] = useState(true);
  const [loadingVars, setLoadingVars] = useState(true);
  const [loadingAlarms, setLoadingAlarms] = useState(true);

  // Filtros
  const [selectedDevice, setSelectedDevice] = useState<string>("");

  // Formulario
  const [deviceForNew, setDeviceForNew] = useState<string>("");
  const [variableNameForNew, setVariableNameForNew] = useState<string>("");
  const [operatorForNew, setOperatorForNew] =
    useState<AlarmRecord["operator"]>(">");
  const [thresholdForNew, setThresholdForNew] = useState<string>("");
  const [windowSForNew, setWindowSForNew] = useState<string>("");

  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Modal de confirmación para eliminar alarma
  const [confirm, setConfirm] = useState<{
    open: boolean;
    ruleId?: string;
    deviceId?: string;
    variableId?: string;
  }>({ open: false });

  // Carga de datos
  const loadDevices = async () => {
    setLoadingDevices(true);
    try {
      const res: Device[] = await apiGet("/devices");
      const list = (res ?? []).map((d: any) => ({
        device_id: d.device_id,
        name: d.name ?? d.device_id,
      }));
      setDevices(list);
      if (!selectedDevice && list.length > 0) setSelectedDevice(list[0].device_id);
      if (!deviceForNew && list.length > 0) setDeviceForNew(list[0].device_id);
    } catch (err: any) {
      showToast("Error cargando dispositivos", [err?.message ?? String(err)]);
    } finally {
      setLoadingDevices(false);
    }
  };

  const loadVariables = async () => {
    setLoadingVars(true);
    try {
      const res: Variable[] = await apiGet("/variables");
      setVariables(res ?? []);
      setTimeout(() => {
        const firstForDevice = (res ?? []).find(
          (v) => v.device_id === (deviceForNew || selectedDevice)
        );
        if (firstForDevice && !variableNameForNew) {
          setVariableNameForNew(firstForDevice.variable_name);
        }
      }, 0);
    } catch (err: any) {
      showToast("Error cargando variables", [err?.message ?? String(err)]);
    } finally {
      setLoadingVars(false);
    }
  };

  const loadAlarms = async () => {
    setLoadingAlarms(true);
    try {
      const res: AlarmRecord[] = await apiGet("/alarms");
      setAlarms(res ?? []);
    } catch (err: any) {
      showToast("Error cargando alarmas", [err?.message ?? String(err)]);
    } finally {
      setLoadingAlarms(false);
    }
  };

  useEffect(() => {
    loadDevices();
    loadVariables();
    loadAlarms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const varsForSelectedNewDevice = useMemo(() => {
    if (!deviceForNew) return [];
    return variables.filter((v) => v.device_id === deviceForNew);
  }, [variables, deviceForNew]);

  useEffect(() => {
    const first = varsForSelectedNewDevice[0];
    if (first) setVariableNameForNew(first.variable_name);
    else setVariableNameForNew("");
  }, [varsForSelectedNewDevice]);

  const filteredAlarms = useMemo(() => {
    if (!selectedDevice) return alarms;
    return alarms.filter((a) => a.device_id === selectedDevice);
  }, [alarms, selectedDevice]);

  // Crear alarma
  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!deviceForNew || !variableNameForNew.trim() || !thresholdForNew.trim()) {
      showToast("Faltan datos", [
        "Debes seleccionar dispositivo, variable y umbral.",
      ]);
      return;
    }

    const thr = Number(thresholdForNew);
    if (Number.isNaN(thr)) {
      showToast("Dato inválido", ["El umbral debe ser numérico."]);
      return;
    }

    const win = windowSForNew.trim()
      ? Number(windowSForNew.trim())
      : undefined;
    if (win !== undefined && (Number.isNaN(win) || win < 0)) {
      showToast("Dato inválido", ["window_s debe ser un entero positivo."]);
      return;
    }

    setCreating(true);
    try {
      const body = {
        device_id: deviceForNew,
        variable_name: variableNameForNew.trim(),
        field: "value", // <- hardcodeado
        operator: operatorForNew,
        threshold: thr,
        window_s: win,
      };
      const res = await apiPostJson("/alarms", body);
      showToast("Alarma creada", [
        `rule_id: ${res?.rule_id ?? "(desconocido)"}`,
        `device: ${body.device_id}`,
        `variable: ${body.variable_name}`,
      ]);
      setOperatorForNew(">");
      setThresholdForNew("");
      setWindowSForNew("");
      await loadAlarms();
      if (!selectedDevice) setSelectedDevice(deviceForNew);
    } catch (err: any) {
      showToast("Error creando alarma", [err?.message ?? String(err)]);
    } finally {
      setCreating(false);
    }
  };

  // Abrir modal de confirmación de borrado
  const askDeleteAlarm = (ruleId: string, deviceId: string, variableId: string) => {
    setConfirm({
      open: true,
      ruleId,
      deviceId,
      variableId,
    });
  };

  // Confirmar y ejecutar borrado
  const onDeleteConfirmed = async () => {
    if (!confirm.ruleId) return;
    const ruleId = confirm.ruleId;

    setDeleting(ruleId);
    setConfirm({ open: false }); // cerramos el modal antes de llamar API

    try {
      await apiDelete(`/alarms/${encodeURIComponent(ruleId)}`);
      showToast("Alarma eliminada", [
        `Regla: ${ruleId}`,
        confirm.deviceId ? `Dispositivo: ${confirm.deviceId}` : "",
        confirm.variableId ? `Variable: ${confirm.variableId}` : "",
      ].filter(Boolean) as string[]);
      await loadAlarms();
    } catch (err: any) {
      showToast("Error eliminando alarma", [err?.message ?? String(err)]);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="container-page">
      <h1 className="text-2xl font-bold mb-4">Alarmas</h1>

      {/* Crear alarma */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-3">Crear alarma</h2>

          <form onSubmit={onCreate} className="grid grid-cols-1 gap-3">
            {/* Fila 1 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="label">Dispositivo</label>
                <select
                  className="input mt-1"
                  value={deviceForNew}
                  onChange={(e) => setDeviceForNew(e.target.value)}
                  disabled={loadingDevices || devices.length === 0}
                >
                  {devices.map((d) => (
                    <option key={d.device_id} value={d.device_id}>
                      {d.name} — {d.device_id}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="label">Variable</label>
                <select
                  className="input mt-1"
                  value={variableNameForNew}
                  onChange={(e) => setVariableNameForNew(e.target.value)}
                  disabled={loadingVars || varsForSelectedNewDevice.length === 0}
                >
                  {varsForSelectedNewDevice.map((v) => (
                    <option key={v.variable_id} value={v.variable_name}>
                      {v.variable_name} — ({v.variable_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Operador</label>
                <select
                  className="input mt-1"
                  value={operatorForNew}
                  onChange={(e) =>
                    setOperatorForNew(e.target.value as AlarmRecord["operator"])
                  }
                >
                  {OPERATORS.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Fila 2 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="label">Umbral</label>
                <input
                  className="input mt-1"
                  type="number"
                  placeholder="Ej. 30.5"
                  value={thresholdForNew}
                  onChange={(e) => setThresholdForNew(e.target.value)}
                />
              </div>

              <div>
                <label className="label">Ventana (s)</label>
                <input
                  className="input mt-1"
                  type="number"
                  min={0}
                  placeholder="Opcional"
                  value={windowSForNew}
                  onChange={(e) => setWindowSForNew(e.target.value)}
                />
              </div>

              <div className="md:col-span-2 flex items-end justify-end">
                <button
                  type="submit"
                  disabled={
                    creating ||
                    devices.length === 0 ||
                    varsForSelectedNewDevice.length === 0
                  }
                  className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 w-full"
                >
                  {creating ? "Creando…" : "Agregar"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Lista */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
        <div className="p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold">Reglas de alarma</h2>

            <div className="max-w-sm w-full">
              <label className="label">Filtrar por dispositivo</label>
              <select
                className="input mt-1"
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                disabled={loadingDevices || devices.length === 0}
              >
                {devices.map((d) => (
                  <option key={d.device_id} value={d.device_id}>
                    {d.name} — {d.device_id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600">
                  <th className="pb-2 px-3">Rule ID</th>
                  <th className="pb-2 px-3">Device</th>
                  <th className="pb-2 px-3">Variable ID</th>
                  <th className="pb-2 px-3">Operador</th>
                  <th className="pb-2 px-3">Umbral</th>
                  <th className="pb-2 px-3">Ventana (s)</th>
                  <th className="pb-2 px-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loadingAlarms ? (
                  <tr>
                    <td className="py-6 text-center text-gray-500" colSpan={7}>
                      Cargando…
                    </td>
                  </tr>
                ) : filteredAlarms.length === 0 ? (
                  <tr>
                    <td className="py-6 text-center text-gray-500" colSpan={7}>
                      No hay reglas para este dispositivo.
                    </td>
                  </tr>
                ) : (
                  filteredAlarms.map((a) => (
                    <tr key={a.rule_id} className="border-t border-gray-100">
                      <td className="py-2 px-3">{a.rule_id}</td>
                      <td className="py-2 px-3">{a.device_id}</td>
                      <td className="py-2 px-3">{a.variable_id}</td>
                      <td className="py-2 px-3">{a.operator}</td>
                      <td className="py-2 px-3">{a.threshold}</td>
                      <td className="py-2 px-3">
                        {a.window_s ?? <span className="text-gray-400">—</span>}
                      </td>
                      <td className="py-2 px-3">
                        <button
                          onClick={() =>
                            askDeleteAlarm(a.rule_id, a.device_id, a.variable_id)
                          }
                          disabled={deleting === a.rule_id}
                          className="inline-flex items-center justify-center rounded-xl px-3 py-2 font-medium text-white bg-red-600 hover:bg-red-500 disabled:opacity-50"
                        >
                          {deleting === a.rule_id ? "Eliminando…" : "Eliminar"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal de confirmación para eliminar alarma */}
      {confirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setConfirm({ open: false })}
          />
          {/* modal */}
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold">Eliminar alarma</h3>
            <p className="mt-2 text-sm text-gray-700">
              ¿Seguro que deseas eliminar la alarma
              {" "}
              <span className="font-mono">{confirm.ruleId}</span>
              {confirm.deviceId || confirm.variableId ? (
                <>
                  {" "}
                  para{" "}
                  <span className="font-medium">
                    {confirm.deviceId && `device ${confirm.deviceId}`}
                    {confirm.deviceId && confirm.variableId && " / "}
                    {confirm.variableId && `variable ${confirm.variableId}`}
                  </span>
                  ?
                </>
              ) : (
                "?"
              )}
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
