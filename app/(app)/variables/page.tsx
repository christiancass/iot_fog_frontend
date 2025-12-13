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
  topic: string;
  sampling_ms: string | number;
};

export default function VariablesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");
  const [variables, setVariables] = useState<Variable[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [loadingVars, setLoadingVars] = useState(true);

  // Crear variable
  const [deviceForNew, setDeviceForNew] = useState<string>("");
  const [varId, setVarId] = useState("");
  const [varName, setVarName] = useState("");
  const [unit, setUnit] = useState("");
  const [sampling, setSampling] = useState<string>("1000");

  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Modal de confirmación para eliminar variable
  const [confirm, setConfirm] = useState<{
    open: boolean;
    variableId?: string;
    variableName?: string;
  }>({ open: false });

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
    } catch (err: any) {
      showToast("Error cargando variables", [err?.message ?? String(err)]);
    } finally {
      setLoadingVars(false);
    }
  };

  useEffect(() => {
    loadDevices();
    loadVariables();
  }, []);

  const filtered = useMemo(() => {
    if (!selectedDevice) return variables;
    return variables.filter((v) => v.device_id === selectedDevice);
  }, [variables, selectedDevice]);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !deviceForNew ||
      !varId.trim() ||
      !varName.trim() ||
      !unit.trim() ||
      !sampling.trim()
    ) {
      showToast("Faltan datos", [
        "Debes diligenciar: dispositivo, variable_id, nombre, unidad y muestreo.",
      ]);
      return;
    }
    setCreating(true);
    try {
      const body = {
        variable_id: varId.trim(),
        device_id: deviceForNew,
        variable_name: varName.trim(),
        unit: unit.trim(),
        sampling_ms: sampling.trim(),
      };
      const res = await apiPostJson("/variables", body);
      showToast(
        "Variable creada",
        [
          `device: ${body.device_id}`,
          `variable_id: ${body.variable_id}`,
          `variable: ${body.variable_name}`,
          res?.topic ? `topic: ${res.topic}` : "",
        ].filter(Boolean) as string[]
      );

      setVarId("");
      setVarName("");
      setUnit("");
      setSampling("1000");
      await loadVariables();
      if (!selectedDevice) setSelectedDevice(deviceForNew);
    } catch (err: any) {
      showToast("Error creando variable", [err?.message ?? String(err)]);
    } finally {
      setCreating(false);
    }
  };

  // Abrir modal de confirmación
  const askDeleteVariable = (variableId: string, variableName: string) => {
    setConfirm({
      open: true,
      variableId,
      variableName,
    });
  };

  // Confirmar y ejecutar borrado
  const onDeleteConfirmed = async () => {
    if (!confirm.variableId) return;
    const variableId = confirm.variableId;
    const variableName = confirm.variableName ?? confirm.variableId;

    setDeleting(variableId);
    setConfirm({ open: false }); // cerramos modal antes de llamar API

    try {
      await apiDelete(`/variables/${encodeURIComponent(variableId)}`);
      showToast("Variable eliminada", [variableName]);
      await loadVariables();
    } catch (err: any) {
      showToast("Error eliminando variable", [err?.message ?? String(err)]);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="container-page">
      <h1 className="text-2xl font-bold mb-4">Variables</h1>

      {/* Crear variable */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-3">Agregar variable</h2>

          <form onSubmit={onCreate} className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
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

              <div>
                <label className="label">Variable ID</label>
                <input
                  className="input mt-1"
                  placeholder="Ej. 6904520961b9e3433587b248"
                  value={varId}
                  onChange={(e) => setVarId(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Nombre de variable</label>
                <input
                  className="input mt-1"
                  placeholder="Ej. temperatura"
                  value={varName}
                  onChange={(e) => setVarName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Unidad</label>
                <input
                  className="input mt-1"
                  placeholder="Ej. °C"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">Muestreo (ms)</label>
                <input
                  className="input mt-1"
                  type="number"
                  min={1}
                  placeholder="1000"
                  value={sampling}
                  onChange={(e) => setSampling(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating || devices.length === 0}
                className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
              >
                {creating ? "Creando…" : "Agregar"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Lista */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
        <div className="p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold">Lista de variables</h2>

            <div className="max-w-sm w-full">
              <label className="label">Seleccione el dispositivo</label>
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
                  <th className="pb-2 px-3">Variable ID</th>
                  <th className="pb-2 px-3">Variable</th>
                  <th className="pb-2 px-3">Unidad</th>
                  <th className="pb-2 px-3">Topic</th>
                  <th className="pb-2 px-3">Muestreo (ms)</th>
                  <th className="pb-2 px-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loadingVars ? (
                  <tr>
                    <td className="py-6 text-center text-gray-500" colSpan={6}>
                      Cargando…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td className="py-6 text-center text-gray-500" colSpan={6}>
                      No hay variables para este dispositivo.
                    </td>
                  </tr>
                ) : (
                  filtered.map((v) => (
                    <tr key={v.variable_id} className="border-t border-gray-100">
                      <td className="py-2 px-3">{v.variable_id}</td>
                      <td className="py-2 px-3">{v.variable_name}</td>
                      <td className="py-2 px-3">{v.unit}</td>
                      <td className="py-2 px-3">
                        <code className="text-xs break-all">{v.topic}</code>
                      </td>
                      <td className="py-2 px-3">{v.sampling_ms}</td>
                      <td className="py-2 px-3">
                        <button
                          onClick={() =>
                            askDeleteVariable(v.variable_id, v.variable_name)
                          }
                          disabled={deleting === v.variable_id}
                          className="inline-flex items-center justify-center rounded-xl px-3 py-2 font-medium text-white bg-red-600 hover:bg-red-500 disabled:opacity-50"
                        >
                          {deleting === v.variable_id ? "Eliminando…" : "Eliminar"}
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

      {/* Modal de confirmación para eliminar variable */}
      {confirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setConfirm({ open: false })}
          />
          {/* modal */}
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold">Eliminar variable</h3>
            <p className="mt-2 text-sm text-gray-700">
              ¿Seguro que deseas eliminar la variable{" "}
              <span className="font-medium">
                {confirm.variableName ?? confirm.variableId}
              </span>
              ?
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
