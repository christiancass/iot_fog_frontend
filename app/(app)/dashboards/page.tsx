"use client";

import type React from "react";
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

type DashboardCreateResponse = { url: string };

type PanelKind = "timeseries" | "histogram" | "table" | "stat_max" | "stat_mean";
type PanelSize = "full" | "medium" | "small";

type PanelDraft = {
  id: string;
  device_id: string;
  variable_id: string;
  variable_name: string;
  kind: PanelKind;
  size: PanelSize;
  range?: string; // rango específico del panel (opcional)
};

type DashboardListItem = {
  uid: string;
  title: string;
  slug: string | null;
  url: string;     // ruta relativa en Grafana (/d/uid/slug)
  fullUrl: string; // URL absoluta construida en el backend
};

type PanelInfo = {
  id: number;
  title: string;
  size?: PanelSize; // viene del backend
};

type DashboardTimeRange =
  | "last_5m"
  | "last_15m"
  | "last_1h"
  | "last_6h"
  | "last_24h"
  | "last_7d";

// Normaliza rangos tipo "1m", "5m", "6h" => siempre con signo negativo: "-1m"
const normalizeRangeForFlux = (value: string): string => {
  const r = value.trim();
  if (!r) return "-6h"; // fallback

  // Coincide con "1m", "-1m", "5m", "-24h", etc.
  const match = r.match(/^(-?)(\d+[smhdw])$/);
  if (match) {
    const [, sign, body] = match;
    // Si ya tiene "-", lo dejamos
    if (sign === "-") return `-${body}`;
    // Si no tiene signo, le ponemos "-"
    return `-${body}`;
  }

  // Si no coincide con el patrón simple, lo devolvemos tal cual
  return r;
};

const getDashboardFromTo = (range: DashboardTimeRange) => {
  switch (range) {
    case "last_5m":
      return { from: "now-5m", to: "now" };
    case "last_15m":
      return { from: "now-15m", to: "now" };
    case "last_1h":
      return { from: "now-1h", to: "now" };
    case "last_6h":
      return { from: "now-6h", to: "now" };
    case "last_24h":
      return { from: "now-24h", to: "now" };
    case "last_7d":
      return { from: "now-7d", to: "now" };
    default:
      return { from: "now-6h", to: "now" };
  }
};

export default function GrafanaPage() {
  const GRAFANA_BASE =
    process.env.NEXT_PUBLIC_GRAFANA_URL || "http://localhost:3000";

  // Valores fijos del origen de datos
  const BUCKET = "measurements";
  const MEASUREMENT = "iot_data";
  const FIELD = "value";

  // Estado base
  const [devices, setDevices] = useState<Device[]>([]);
  const [variables, setVariables] = useState<Variable[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [loadingVars, setLoadingVars] = useState(true);

  // Config del dashboard
  const [title, setTitle] = useState("Dashboard IoT");
  const [range, setRange] = useState("-6h"); // rango general

  // Formulario de panel
  const [deviceForPanel, setDeviceForPanel] = useState<string>("");
  const [variableIdForPanel, setVariableIdForPanel] = useState<string>("");
  const [panelKind, setPanelKind] = useState<PanelKind>("timeseries");
  const [panelSize, setPanelSize] = useState<PanelSize>("full");
  const [panelRange, setPanelRange] = useState<string>(""); // rango específico para el panel

  const [panelsDraft, setPanelsDraft] = useState<PanelDraft[]>([]);
  const [creating, setCreating] = useState(false);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);

  // Dashboards del usuario
  const [myDashboards, setMyDashboards] = useState<DashboardListItem[]>([]);
  const [loadingDashboards, setLoadingDashboards] = useState(false);

  // Dashboard seleccionado y sus paneles
  const [selectedDashboard, setSelectedDashboard] =
    useState<DashboardListItem | null>(null);
  const [loadingPanels, setLoadingPanels] = useState(false);
  const [panelsInfo, setPanelsInfo] = useState<PanelInfo[]>([]);

  // Selector de tiempo global para dashboards ya creados
  const [dashboardTimeRange, setDashboardTimeRange] =
    useState<DashboardTimeRange>("last_6h");

  // Modal de confirmación de borrado de dashboard
  const [confirm, setConfirm] = useState<{
    open: boolean;
    dashboard_uid?: string;
    dashboard_title?: string;
  }>({ open: false });

  // =========================================================
  // Carga inicial
  // =========================================================

  const loadDevices = async () => {
    setLoadingDevices(true);
    try {
      const res: Device[] = await apiGet("/devices");
      const list = (res ?? []).map((d: any) => ({
        device_id: d.device_id,
        name: d.name ?? d.device_id,
      }));
      setDevices(list);
      if (!deviceForPanel && list.length > 0) {
        setDeviceForPanel(list[0].device_id);
      }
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

  const loadMyDashboards = async () => {
    setLoadingDashboards(true);
    try {
      const res: any[] = await apiGet("/grafana/dashboards/my");
      const list: DashboardListItem[] =
        (res ?? []).map((d) => ({
          uid: d.uid,
          title: d.title,
          slug: d.slug ?? null,
          url: d.url,
          fullUrl: d.fullUrl,
        })) ?? [];
      setMyDashboards(list);

      // Si no hay dashboard seleccionado aún y existe alguno, seleccionamos el primero
      if (!selectedDashboard && list.length > 0) {
        await handleSelectDashboard(list[0], false);
      }
    } catch (err: any) {
      showToast("Error cargando dashboards", [err?.message ?? String(err)]);
    } finally {
      setLoadingDashboards(false);
    }
  };

  useEffect(() => {
    loadDevices();
    loadVariables();
    loadMyDashboards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // =========================================================
  // Variables filtradas por dispositivo
  // =========================================================

  const varsForPanelDevice = useMemo(() => {
    if (!deviceForPanel) return [];
    return variables.filter((v) => v.device_id === deviceForPanel);
  }, [variables, deviceForPanel]);

  useEffect(() => {
    if (varsForPanelDevice.length > 0) {
      setVariableIdForPanel((prev) =>
        prev && varsForPanelDevice.some((v) => v.variable_id === prev)
          ? prev
          : varsForPanelDevice[0].variable_id
      );
    } else {
      setVariableIdForPanel("");
    }
  }, [varsForPanelDevice]);

  const handleChangeDeviceForPanel = (deviceId: string) => {
    setDeviceForPanel(deviceId);
    const varsForThisDevice = variables.filter((v) => v.device_id === deviceId);
    if (varsForThisDevice.length > 0) {
      setVariableIdForPanel(varsForThisDevice[0].variable_id);
    } else {
      setVariableIdForPanel("");
    }
  };

  // =========================================================
  // Gestión de paneles draft
  // =========================================================

  const onAddPanel = (e: React.FormEvent) => {
    e.preventDefault();

    if (!deviceForPanel) {
      showToast("Faltan datos", ["Selecciona un dispositivo."]);
      return;
    }
    if (!variableIdForPanel) {
      showToast("Faltan datos", ["Selecciona una variable."]);
      return;
    }

    const variable = variables.find(
      (v) =>
        v.device_id === deviceForPanel && v.variable_id === variableIdForPanel
    );
    if (!variable) {
      showToast("Dato inválido", ["La variable seleccionada no existe."]);
      return;
    }

    const cleanPanelRange = panelRange.trim();

    const newPanel: PanelDraft = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      device_id: deviceForPanel,
      variable_id: variable.variable_id,
      variable_name: variable.variable_name,
      kind: panelKind,
      size: panelSize,
      range: cleanPanelRange || undefined, // si está vacío, que quede undefined
    };

    setPanelsDraft((prev) => [...prev, newPanel]);
    showToast("Panel agregado", [
      `Dispositivo: ${newPanel.device_id}`,
      `Variable: ${newPanel.variable_name}`,
      `Tipo: ${panelKind}`,
      `Tamaño: ${
        newPanel.size === "full"
          ? "Completo"
          : newPanel.size === "medium"
          ? "Medio"
          : "Pequeño"
      }`,
      `Rango: ${newPanel.range || range}`,
    ]);

    setPanelRange("");
  };

  const removePanel = (id: string) => {
    setPanelsDraft((prev) => prev.filter((p) => p.id !== id));
  };

  // =========================================================
  // Crear dashboard en Grafana (gridPos según tamaño)
  // =========================================================

  const onCreateDashboard = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !range.trim()) {
      showToast("Faltan campos", ["Completa título y rango."]);
      return;
    }
    if (panelsDraft.length === 0) {
      showToast("Sin paneles", [
        "Agrega al menos un panel antes de crear el dashboard.",
      ]);
      return;
    }

    const sizeToWidth: Record<PanelSize, number> = {
      full: 24,
      medium: 12,
      small: 8,
    };

    let currentX = 0;
    let currentY = 0;
    const rowHeight = 8;

    const panels = panelsDraft.map((p) => {
      const rawRange = (p.range && p.range.trim()) || range.trim();
      const effectiveRange = normalizeRangeForFlux(rawRange);

      const baseFlux = `from(bucket: "${BUCKET}")
  |> range(start: ${effectiveRange})
  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}")
  |> filter(fn: (r) => r._field == "${FIELD}")
  |> filter(fn: (r) => r.device_id == "${p.device_id}")
  |> filter(fn: (r) => r.variable_id == "${p.variable_id}")`;

      const variableLabel = p.variable_name || p.variable_id;

      let flux = baseFlux;
      let type: string = "timeseries";
      let titlePanel = "";

      switch (p.kind) {
        case "timeseries":
          type = "timeseries";
          titlePanel = `Serie temporal - ${variableLabel}`;
          break;
        case "histogram":
          type = "histogram";
          titlePanel = `Histograma - ${variableLabel}`;
          break;
        case "table":
          type = "table";
          flux = `${baseFlux}
  |> limit(n: 100)`;
          titlePanel = `Últimas 100 lecturas - ${variableLabel}`;
          break;
        case "stat_max":
          type = "stat";
          flux = `${baseFlux}
  |> max()`;
          titlePanel = `Valor máximo - ${variableLabel}`;
          break;
        case "stat_mean":
          type = "stat";
          flux = `${baseFlux}
  |> mean()`;
          titlePanel = `Valor medio - ${variableLabel}`;
          break;
        default:
          type = "timeseries";
          titlePanel = `Serie temporal - ${variableLabel}`;
      }

      const width = sizeToWidth[p.size];

      if (currentX + width > 24) {
        currentX = 0;
        currentY += rowHeight;
      }

      const gridPos = {
        h: rowHeight,
        w: width,
        x: currentX,
        y: currentY,
      };

      currentX += width;

      return {
        type,
        title: titlePanel,
        flux,
        gridPos,
      };
    });

    const first = panelsDraft[0];

    const cfg = {
      title: title.trim(),
      range: range.trim(),
      bucket: BUCKET,
      measurement: MEASUREMENT,
      field: FIELD,
      tagFilters: {
        device_id: first.device_id,
        variable_id: first.variable_id,
      },
      panels,
    };

    setCreating(true);
    setCreatedUrl(null);
    try {
      const res: DashboardCreateResponse = await apiPostJson(
        "/grafana/dashboards/custom",
        cfg
      );
      const relative = res?.url ?? null;
      setCreatedUrl(relative);

      showToast("Dashboard creado", [
        relative ? `URL relativa: ${relative}` : "Se creó el dashboard en Grafana.",
      ]);

      setPanelsDraft([]);
      await loadMyDashboards();
    } catch (err: any) {
      showToast("Error creando dashboard", [err?.message ?? String(err)]);
    } finally {
      setCreating(false);
    }
  };

  // =========================================================
  // Eliminar dashboard (confirmación + borrado)
  // =========================================================

  const askDeleteDashboard = (item: DashboardListItem) => {
    setConfirm({
      open: true,
      dashboard_uid: item.uid,
      dashboard_title: item.title,
    });
  };

  const onDeleteDashboardConfirmed = async () => {
    if (!confirm.dashboard_uid) return;
    const uid = confirm.dashboard_uid;
    const title = confirm.dashboard_title ?? uid;

    // cerramos modal antes de llamar al backend
    setConfirm({ open: false });

    try {
      await apiDelete(`/grafana/dashboards/${encodeURIComponent(uid)}`);

      showToast("Dashboard eliminado", [`Se eliminó: ${title}`]);

      setMyDashboards((prev) => prev.filter((d) => d.uid !== uid));

      if (selectedDashboard?.uid === uid) {
        setSelectedDashboard(null);
        setPanelsInfo([]);
      }
    } catch (err: any) {
      showToast("Error eliminando dashboard", [err?.message ?? String(err)]);
    }
  };

  // =========================================================
  // Seleccionar dashboard y cargar paneles
  // =========================================================

  const handleSelectDashboard = async (
    item: DashboardListItem,
    showToastMsg: boolean = true
  ) => {
    setSelectedDashboard(item);
    setPanelsInfo([]);
    setLoadingPanels(true);

    try {
      const res: PanelInfo[] = await apiGet(
        `/grafana/dashboards/${encodeURIComponent(item.uid)}/panels`
      );
      setPanelsInfo(res ?? []);
      if (showToastMsg) {
        showToast("Paneles cargados", [
          `Dashboard: ${item.title}`,
          `Total de paneles: ${res?.length ?? 0}`,
        ]);
      }
    } catch (err: any) {
      showToast("Error cargando paneles del dashboard", [
        err?.message ?? String(err),
      ]);
    } finally {
      setLoadingPanels(false);
    }
  };

  // =========================================================
  // Render
  // =========================================================

  return (
    <div className="container-page">
      <h1 className="text-2xl font-bold mb-6">
        Grafana – Constructor de dashboards
      </h1>

      {/* ================= CREAR DASHBOARD ================= */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-8">
        <div className="p-6 space-y-4">
          <h2 className="text-lg font-semibold">Configurar dashboard</h2>

          <form onSubmit={onCreateDashboard} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="label">Título del dashboard</label>
                <input
                  className="input mt-1"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Dashboard IoT"
                />
              </div>
              <div>
                <label className="label">Rango general (Flux)</label>
                <input
                  className="input mt-1"
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                  placeholder="-6h"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Ej.: <code>-6h</code>, <code>-24h</code>, <code>-5m</code>, etc. <br />
                  Los paneles que no definan rango propio usarán este valor.
                </p>
              </div>
            </div>

            {/* Form para agregar panel */}
            <div className="mt-4 border-t border-gray-100 pt-4">
              <h3 className="text-md font-semibold mb-3">Agregar panel</h3>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div>
                  <label className="label">Dispositivo</label>
                  <select
                    className="input mt-1"
                    value={deviceForPanel}
                    onChange={(e) => handleChangeDeviceForPanel(e.target.value)}
                    disabled={loadingDevices || devices.length === 0}
                  >
                    <option value="">Seleccione…</option>
                    {devices.map((d) => (
                      <option key={d.device_id} value={d.device_id}>
                        {d.name} — {d.device_id}
                      </option>
                    ))}
                  </select>
                  {devices.length === 0 && !loadingDevices && (
                    <p className="text-xs text-red-500 mt-1">
                      No tienes dispositivos registrados.
                    </p>
                  )}
                </div>

                <div>
                  <label className="label">Variable</label>
                  <select
                    className="input mt-1"
                    value={variableIdForPanel}
                    onChange={(e) => setVariableIdForPanel(e.target.value)}
                    disabled={loadingVars || varsForPanelDevice.length === 0}
                  >
                    <option value="">Seleccione…</option>
                    {varsForPanelDevice.map((v) => (
                      <option key={v.variable_id} value={v.variable_id}>
                        {v.variable_name} — ({v.variable_id})
                      </option>
                    ))}
                  </select>
                  {deviceForPanel &&
                    !loadingVars &&
                    varsForPanelDevice.length === 0 && (
                      <p className="text-xs text-red-500 mt-1">
                        Este dispositivo no tiene variables registradas.
                      </p>
                    )}
                </div>

                <div>
                  <label className="label">Tipo de gráfico</label>
                  <select
                    className="input mt-1"
                    value={panelKind}
                    onChange={(e) =>
                      setPanelKind(e.target.value as PanelKind)
                    }
                  >
                    <option value="timeseries">Serie temporal</option>
                    <option value="histogram">Histograma</option>
                    <option value="table">Tabla (últimas 100 lecturas)</option>
                    <option value="stat_max">Stat: máximo</option>
                    <option value="stat_mean">Stat: promedio</option>
                  </select>
                </div>

                <div>
                  <label className="label">Tamaño del panel</label>
                  <select
                    className="input mt-1"
                    value={panelSize}
                    onChange={(e) =>
                      setPanelSize(e.target.value as PanelSize)
                    }
                  >
                    <option value="full">Completo (1 por fila)</option>
                    <option value="medium">Medio (2 por fila)</option>
                    <option value="small">Pequeño (3 por fila)</option>
                  </select>
                </div>

                <div>
                  <label className="label">Rango del panel</label>
                  <input
                    className="input mt-1"
                    value={panelRange}
                    onChange={(e) => setPanelRange(e.target.value)}
                    placeholder="(opcional, ej. -24h)"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Si se deja vacío, el panel usa el rango general ({range}).
                  </p>
                </div>
              </div>

              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={onAddPanel}
                  disabled={
                    !deviceForPanel ||
                    !variableIdForPanel ||
                    devices.length === 0 ||
                    varsForPanelDevice.length === 0
                  }
                  className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50"
                >
                  Agregar panel
                </button>
              </div>
            </div>

            {/* Lista de paneles agregados */}
            <div className="mt-6">
              <h3 className="text-md font-semibold mb-2">Paneles agregados</h3>
              {panelsDraft.length === 0 ? (
                <p className="text-sm text-gray-500">
                  Aún no has agregado paneles. Agrega al menos uno antes de crear el
                  dashboard.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-600">
                        <th className="pb-2 px-3">Dispositivo</th>
                        <th className="pb-2 px-3">Variable</th>
                        <th className="pb-2 px-3">Tipo</th>
                        <th className="pb-2 px-3">Tamaño</th>
                        <th className="pb-2 px-3">Rango</th>
                        <th className="pb-2 px-3">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {panelsDraft.map((p) => (
                        <tr key={p.id} className="border-t border-gray-100">
                          <td className="py-2 px-3">{p.device_id}</td>
                          <td className="py-2 px-3">
                            {p.variable_name} ({p.variable_id})
                          </td>
                          <td className="py-2 px-3">
                            {p.kind === "timeseries" && "Serie temporal"}
                            {p.kind === "histogram" && "Histograma"}
                            {p.kind === "table" && "Tabla"}
                            {p.kind === "stat_max" && "Stat: máximo"}
                            {p.kind === "stat_mean" && "Stat: promedio"}
                          </td>
                          <td className="py-2 px-3">
                            {p.size === "full" && "Completo"}
                            {p.size === "medium" && "Medio"}
                            {p.size === "small" && "Pequeño"}
                          </td>
                          <td className="py-2 px-3">
                            <code className="text-xs">
                              {p.range || range}
                            </code>
                          </td>
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => removePanel(p.id)}
                              className="inline-flex items-center justify-center rounded-xl px-3 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-500"
                            >
                              Quitar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* VISTA PREVIA DEL LAYOUT (antes de crear) */}
            {panelsDraft.length > 0 && (
              <div className="mt-6">
                <h3 className="text-md font-semibold mb-2">
                  Vista previa del layout del dashboard
                </h3>
                <p className="text-xs text-gray-500 mb-2">
                  Esta es una vista previa aproximada de cómo se distribuirán los
                  paneles (no es la vista real de Grafana).
                </p>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {panelsDraft.map((p) => {
                    const spanClass =
                      p.size === "full"
                        ? "md:col-span-12"
                        : p.size === "medium"
                        ? "md:col-span-6"
                        : "md:col-span-4";
                    return (
                      <div
                        key={p.id}
                        className={`border rounded-xl p-3 bg-slate-50 ${spanClass}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold uppercase text-gray-500">
                            {p.kind === "timeseries" && "Serie temporal"}
                            {p.kind === "histogram" && "Histograma"}
                            {p.kind === "table" && "Tabla"}
                            {p.kind === "stat_max" && "Stat: máximo"}
                            {p.kind === "stat_mean" && "Stat: promedio"}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            {p.size === "full"
                              ? "Completo"
                              : p.size === "medium"
                              ? "Medio"
                              : "Pequeño"}
                          </span>
                        </div>
                        <div className="text-sm font-medium">
                          {p.variable_name} ({p.variable_id})
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          Dispositivo: <code>{p.device_id}</code>
                        </div>
                        <div className="text-[11px] text-gray-400 mt-1">
                          Rango:{" "}
                          <code>{p.range || range}</code>
                        </div>
                        <div className="mt-3 h-16 rounded-md border border-dashed border-gray-300 flex items-center justify-center text-[11px] text-gray-400">
                          Panel simulado
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Valores fijos */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-gray-500 mt-4">
              <div>
                <span className="font-semibold">Bucket:</span> {BUCKET}
              </div>
              <div>
                <span className="font-semibold">Measurement:</span> {MEASUREMENT}
              </div>
              <div>
                <span className="font-semibold">Field:</span> {FIELD}
              </div>
            </div>

            {/* Botón crear dashboard */}
            <div className="flex justify-end mt-4">
              <button
                type="submit"
                disabled={creating || panelsDraft.length === 0}
                className="inline-flex items-center justify-center rounded-xl px-4 py-2 font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50"
              >
                {creating ? "Creando…" : "Crear dashboard"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ================= MIS DASHBOARDS + PANELes ================= */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mt-8">
        <div className="p-6 space-y-4">
          <h2 className="text-lg font-semibold">Mis dashboards</h2>

          {loadingDashboards ? (
            <p className="text-sm text-gray-500">Cargando dashboards…</p>
          ) : myDashboards.length === 0 ? (
            <p className="text-sm text-gray-500">
              Aún no tienes dashboards creados desde esta plataforma.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-600 border-b border-gray-100">
                    <th className="py-2 px-3">Título</th>
                    <th className="py-2 px-3">UID</th>
                    <th className="py-2 px-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {myDashboards.map((d) => (
                    <tr
                      key={d.uid}
                      className={`border-b border-gray-50 ${
                        selectedDashboard?.uid === d.uid
                          ? "bg-indigo-50/40"
                          : ""
                      }`}
                    >
                      <td className="py-2 px-3">{d.title}</td>
                      <td className="py-2 px-3">
                        <code className="text-xs">{d.uid}</code>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectDashboard(d)}
                            className="inline-flex items-center justify-center rounded-xl px-3 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500"
                          >
                            Ver paneles
                          </button>
                          <button
                            type="button"
                            onClick={() => askDeleteDashboard(d)}
                            className="inline-flex items-center justify-center rounded-xl px-3 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-500"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Lista de paneles del dashboard seleccionado con iframes SIEMPRE */}
          {selectedDashboard && (
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-md font-semibold">
                  Paneles de: {selectedDashboard.title}
                </h3>

                {/* Selector de tiempo GLOBAL */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">
                    Rango de tiempo:
                  </span>
                  <select
                    className="input !py-1 !px-2 text-xs"
                    value={dashboardTimeRange}
                    onChange={(e) =>
                      setDashboardTimeRange(
                        e.target.value as DashboardTimeRange
                      )
                    }
                  >
                    <option value="last_5m">Últ. 5 minutos</option>
                    <option value="last_15m">Últ. 15 minutos</option>
                    <option value="last_1h">Últ. 1 hora</option>
                    <option value="last_6h">Últ. 6 horas</option>
                    <option value="last_24h">Últ. 24 horas</option>
                    <option value="last_7d">Últ. 7 días</option>
                  </select>
                </div>
              </div>

              <p className="text-[11px] text-gray-400">
                Este rango se aplica a todos los paneles embebidos de este
                dashboard (via parámetros <code>from</code> y <code>to</code> en la URL de Grafana).
              </p>

              {loadingPanels ? (
                <p className="text-sm text-gray-500">
                  Cargando paneles del dashboard…
                </p>
              ) : panelsInfo.length === 0 ? (
                <p className="text-sm text-gray-500">
                  Este dashboard no tiene paneles registrados.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {panelsInfo.map((p) => {
                    const slug = selectedDashboard.slug || "dashboard";
                    const { from, to } = getDashboardFromTo(dashboardTimeRange);
                    const panelUrl = `${GRAFANA_BASE}/d-solo/${selectedDashboard.uid}/${slug}?orgId=1&panelId=${p.id}&from=${encodeURIComponent(
                      from
                    )}&to=${encodeURIComponent(
                      to
                    )}&refresh=10s&timezone=browser&__feature.dashboardSceneSolo`;

                    const size: PanelSize = p.size ?? "medium";
                    const spanClass =
                      size === "full"
                        ? "md:col-span-12"
                        : size === "medium"
                        ? "md:col-span-6"
                        : "md:col-span-4";

                    return (
                      <div
                        key={p.id}
                        className={`border rounded-xl overflow-hidden bg-white shadow-sm ${spanClass}`}
                      >
                        <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
                          <div className="text-sm font-medium">{p.title}</div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-gray-400">
                              {size === "full"
                                ? "Completo"
                                : size === "medium"
                                ? "Medio"
                                : "Pequeño"}
                            </span>
                            <code className="text-[10px] text-gray-500">
                              panelId={p.id}
                            </code>
                          </div>
                        </div>
                        <iframe
                          src={panelUrl}
                          style={{
                            width: "100%",
                            height: "260px",
                            border: "0",
                          }}
                          loading="lazy"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal de confirmación para eliminar dashboard */}
      {confirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setConfirm({ open: false })}
          />
          {/* modal */}
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold">Eliminar dashboard</h3>
            <p className="mt-2 text-sm text-gray-700">
              ¿Seguro que deseas eliminar{" "}
              <span className="font-medium">
                {confirm.dashboard_title ?? confirm.dashboard_uid}
              </span>{" "}
              de forma permanente?
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => setConfirm({ open: false })}
                className="btn w-full bg-gray-100 hover:bg-gray-200 text-gray-800"
              >
                Cancelar
              </button>
              <button
                onClick={onDeleteDashboardConfirmed}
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
