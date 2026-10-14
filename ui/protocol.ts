// gnauralcity GCY3.1 (GCY-D23): протокол BodyMonitorCore — ws-команды `bodymonitor_*`, события
// сервера `bodymonitor_*`, разборщики JSON-строк CLI BodyMonitor и гард входящих команд. Перенесено из
// прежнего общего `SharedPasCore/ts/protocol.ts` без изменения кода. Правки при переносе: импорты;
// из `BodyMonitorBrowserMessage` и `BodyMonitorServerEvent` ушли члены реплея (`replay_*` —
// протокол хоста MindWave, `MindWaveCore/server/protocol.ts`); ветки `bodymonitor_*` прежнего
// `isBrowserMessage` стали своим гардом `isValidBodyMonitorBrowserMessage`; мёртвый
// `isBodyMonitorBrowserMessage` (вызывающих не было ни одного) удалён (GCY-D35) — после разреза он
// сужал бы уже чужое объединение. События датчиков и форма графика — общие,
// `SharedPasCore/ts/sensor-events.ts`.
//
// GCY3.7 (GCY-D23, GCY-D25, GCY-D35): (1) сюда, к модулю, который их шлёт (игровые панели
// `AlphaRelaxationGamePanel.vue`, `SleepDrowseGamePanel.vue`), перенесены из протокола GnauralCore команды
// ЭЭГ-режимов со звуком — `audio_alpha_relaxation_start/stop`, `audio_sleep_drowse_start/stop`. Провод
// прежний (те же строки `type`, та же проверка формы); обслуживает их хост MindWave, а не серверный модуль
// GnauralCore. (2) Удалены мёртвые `bodymonitor_request_alpha_relaxation_*`/`_sleep_drowse_*`: клиента
// у них не было ни в одном репо, и вместе с ними ушла ветка хоста; такое сообщение теперь — неизвестный
// тип (`invalid-message`), дельта объявлена в `MindWaveCore/server/browser-message-guards.test.ts`.
//
// Сервер BodyMonitorCore и хост берут этот файл через `BodyMonitorCore/server/protocol.ts`.

import { isNonNegativeNumber, isNumber, isRecord, parseJsonLine } from '../../SharedPasCore/ts/json-line'

export interface DeviceInfo {
  readonly index: number
  readonly mac: string
  readonly name: string
  readonly type: string
  readonly comPort?: string
  readonly capabilities: readonly string[]
}

/** Maps GATT service names (from device_type) to capability ids */
const gattServiceToCapability: Record<string, string> = {
  "Heart Rate": "ecg",
  "Blood Pressure": "blood_pressure",
}

function deriveCapabilities(deviceType: string, comPort?: string): readonly string[] {
  const caps: string[] = []
  if (comPort) caps.push("eeg")
  for (const service of deviceType.split("+")) {
    const cap = gattServiceToCapability[service]
    if (cap !== undefined && !caps.includes(cap)) caps.push(cap)
  }
  return caps
}

export type BodyMonitorState = "idle" | "starting" | "running" | "stopping"

export interface BodyMonitorStdioConfigureRequest {
  readonly type: "bodymonitor_stdio_configure"
  readonly params: readonly string[]
}

export interface BodyMonitorStdioStartRequest {
  readonly type: "bodymonitor_stdio_start"
}

export interface BodyMonitorStdioStopRequest {
  readonly type: "bodymonitor_stdio_stop"
}

export interface BodyMonitorStdioSetParamRequest {
  readonly type: "bodymonitor_stdio_setparam"
  readonly key: string
  readonly value: string
}

export interface BodyMonitorStdioQuitRequest {
  readonly type: "bodymonitor_stdio_quit"
}

export interface BodyMonitorServerListDevicesRequest {
  readonly type: "bodymonitor_server_list_devices"
}

export interface BodyMonitorServerPingDeviceRequest {
  readonly type: "bodymonitor_server_ping_device"
  readonly mac: string
}

export interface BodyMonitorServerDiagnoseEegRequest {
  readonly type: "bodymonitor_server_diagnose_eeg"
  readonly mac: string
}

// GCY3.7 (GCY-D23): ЭЭГ-режимы со звуком — перенесены из `GnauralCore/ui/protocol/audio.ts` без изменения
// (имена интерфейсов и строки `type` прежние).
export interface AudioAlphaRelaxationStartRequest {
  readonly type: "audio_alpha_relaxation_start"
  readonly durationMin: number
}

export interface AudioAlphaRelaxationStopRequest {
  readonly type: "audio_alpha_relaxation_stop"
}

export interface AudioSleepDrowseStartRequest {
  readonly type: "audio_sleep_drowse_start"
  readonly durationMin: number
}

export interface AudioSleepDrowseStopRequest {
  readonly type: "audio_sleep_drowse_stop"
}

/** Команды ЭЭГ-режимов со звуком: шлют игровые панели BodyMonitor, обслуживает хост (MindWave). */
export type BodyMonitorAudioModeBrowserMessage =
  | AudioAlphaRelaxationStartRequest
  | AudioAlphaRelaxationStopRequest
  | AudioSleepDrowseStartRequest
  | AudioSleepDrowseStopRequest

export type BodyMonitorBrowserMessage =
  | BodyMonitorServerListDevicesRequest
  | BodyMonitorServerPingDeviceRequest
  | BodyMonitorServerDiagnoseEegRequest
  | BodyMonitorAudioModeBrowserMessage
  | BodyMonitorStdioConfigureRequest
  | BodyMonitorStdioStartRequest
  | BodyMonitorStdioStopRequest
  | BodyMonitorStdioSetParamRequest
  | BodyMonitorStdioQuitRequest

export interface BodyMonitorStatusEvent {
  readonly type: "bodymonitor_status"
  readonly state: BodyMonitorState
  readonly sessionState?: BodyMonitorState
  readonly runId?: string
  readonly commandLine?: string
}

export interface BodyMonitorStartedEvent {
  readonly type: "bodymonitor_started"
  readonly runId: string
  readonly params: readonly string[]
  readonly commandLine: string
}

export interface BodyMonitorScanCommandEvent {
  readonly type: "bodymonitor_scan_command"
  readonly runId: string
  readonly cmd: "list_devices"
  readonly commandLine: string
}

export interface BodyMonitorOutputEvent {
  readonly type: "bodymonitor_output"
  readonly runId: string
  readonly stream: "stdout" | "stderr"
  readonly line: string
  readonly parsedJson?: unknown
}

export interface BodyMonitorDeviceEvent {
  readonly type: "bodymonitor_device"
  readonly runId: string
  readonly device: DeviceInfo
}

export interface BodyMonitorDevicesEvent {
  readonly type: "bodymonitor_devices"
  readonly runId: string
  readonly devices: readonly DeviceInfo[]
}

export interface BodyMonitorPingResultEvent {
  readonly type: "bodymonitor_ping_result"
  readonly mac: string
  readonly ok: boolean
  readonly identifier?: string
  readonly message?: string
  readonly elapsedMs?: number
}

export type BodyMonitorScanDeviceStage =
  | "queued"
  | "probing"
  | "complete"
  | "failed"
  | "not_connectable"
  | "cancelled"

export interface BodyMonitorScanDeviceStatusEvent {
  readonly type: "bodymonitor_scan_device_status"
  readonly runId: string
  readonly mac: string
  readonly stage: BodyMonitorScanDeviceStage
  readonly index: number
  readonly totalCount: number
  readonly completedCount: number
  readonly message?: string
}

export interface BodyMonitorErrorEvent {
  readonly type: "bodymonitor_error"
  readonly message: string
  readonly runId?: string
}

export interface EegDiagnosticsBleInfo {
  readonly ok: boolean
  readonly identifier?: string
  readonly elapsedMs?: number
  readonly message?: string
}

export interface EegDiagnosticsComInfo {
  readonly found: boolean
  readonly port?: string
  readonly description?: string
  readonly pnpDeviceId?: string
}

export interface BodyMonitorEegDiagnosticsEvent {
  readonly type: "bodymonitor_eeg_diagnostics"
  readonly mac: string
  readonly updatedAtMs: number
  readonly ble?: EegDiagnosticsBleInfo
  readonly com?: EegDiagnosticsComInfo
  readonly overallKey: "ok" | "ble_missing" | "com_missing" | "checking" | "error"
  readonly message?: string
  readonly errorCode?: number
  readonly errorStage?: string
}

export interface BodyMonitorExitEvent {
  readonly type: "bodymonitor_exit"
  readonly runId: string
  readonly exitCode: number
}

export interface BodyMonitorStdioAckEvent {
  readonly type: "bodymonitor_stdio_ack"
  readonly cmd: string
  readonly ok: boolean
  readonly error?: string
}

export interface BodyMonitorStdioReadyEvent {
  readonly type: "bodymonitor_stdio_ready"
}

export interface BodyMonitorServerReadyEvent {
  readonly type: "bodymonitor_server_ready"
}

export type BodyMonitorServerEvent =
  | BodyMonitorStatusEvent
  | BodyMonitorStartedEvent
  | BodyMonitorScanCommandEvent
  | BodyMonitorOutputEvent
  | BodyMonitorDeviceEvent
  | BodyMonitorDevicesEvent
  | BodyMonitorPingResultEvent
  | BodyMonitorScanDeviceStatusEvent
  | BodyMonitorEegDiagnosticsEvent
  | BodyMonitorErrorEvent
  | BodyMonitorExitEvent
  | BodyMonitorStdioAckEvent
  | BodyMonitorStdioReadyEvent
  | BodyMonitorServerReadyEvent

const isStringArray = (value: unknown): value is readonly string[] => {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

/**
 * BodyMonitor-часть прежнего общего `isBrowserMessage`: его ветки `bodymonitor_*` без изменения (кроме
 * удалённых мёртвых `bodymonitor_request_*`, GCY3.7) плюс ЭЭГ-режимы со звуком
 * (`isValidBodyMonitorAudioModeMessage`), `false` на всё прочее. Хост собирает свой `isBrowserMessage`
 * из гардов владельцев (MindWave — `MindWaveCore/server/protocol.ts`); что вердикты не изменились, запирает
 * `MindWaveCore/server/browser-message-guards.test.ts`.
 */
export const isValidBodyMonitorBrowserMessage = (value: unknown): value is BodyMonitorBrowserMessage => {
  if (!isRecord(value)) {
    return false
  }

  if (value.type === "bodymonitor_stdio_configure") {
    return isStringArray(value.params)
  }

  if (value.type === "bodymonitor_stdio_start") {
    return true
  }

  if (value.type === "bodymonitor_stdio_stop") {
    return true
  }

  if (value.type === "bodymonitor_stdio_setparam") {
    return typeof value.key === "string" && typeof value.value === "string"
  }

  if (value.type === "bodymonitor_stdio_quit") {
    return true
  }

  if (value.type === "bodymonitor_server_list_devices") {
    return true
  }

  if (value.type === "bodymonitor_server_ping_device") {
    return typeof value.mac === "string" && value.mac.trim() !== ""
  }

  if (value.type === "bodymonitor_server_diagnose_eeg") {
    return typeof value.mac === "string" && value.mac.trim() !== ""
  }

  // GCY3.7: ЭЭГ-режимы со звуком (перенесены из GnauralCore) — своим гардом ниже; на прочее он отвечает
  // `false`, как прежнее последнее `return false`.
  return isValidBodyMonitorAudioModeMessage(value)
}

/**
 * GCY3.7 (GCY-D23): ветки ЭЭГ-режимов прежнего `isValidAudioBrowserMessage` (GnauralCore) без изменения,
 * `false` на всё прочее. Хост (MindWave) по нему узнаёт команды, которые обслуживает сам, —
 * серверный модуль GnauralCore их не заявляет.
 */
export const isValidBodyMonitorAudioModeMessage = (value: unknown): value is BodyMonitorAudioModeBrowserMessage => {
  if (!isRecord(value)) {
    return false
  }

  if (value.type === "audio_alpha_relaxation_start") {
    return typeof value.durationMin === "number" && Number.isInteger(value.durationMin) && value.durationMin > 0
  }

  if (value.type === "audio_alpha_relaxation_stop") {
    return true
  }

  if (value.type === "audio_sleep_drowse_start") {
    return typeof value.durationMin === "number" && Number.isInteger(value.durationMin) && value.durationMin > 0
  }

  if (value.type === "audio_sleep_drowse_stop") {
    return true
  }

  return false
}

const normalizeMacAddress = (value: string): string | null => {
  const normalized = value.trim().toLowerCase()
  return normalized === "" ? null : normalized
}

export const parseDeviceInfoFromJson = (value: unknown): DeviceInfo | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "ble_device" || value.level !== "info") {
    return null
  }

  if (
    typeof value.index !== "number" ||
    typeof value.mac !== "string" ||
    typeof value.identifier !== "string" ||
    typeof value.device_type !== "string"
  ) {
    return null
  }

  const comPort = typeof value.com_port === "string" && value.com_port !== ""
    ? value.com_port
    : undefined
  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  return {
    index: value.index,
    mac,
    name: value.identifier,
    type: value.device_type,
    ...(comPort !== undefined ? { comPort } : {}),
    capabilities: deriveCapabilities(value.device_type, comPort),
  }
}

export const parseDeviceInfo = (line: string): DeviceInfo | null => {
  return parseDeviceInfoFromJson(parseJsonLine(line))
}

export const parseBlePingResultFromJson = (value: unknown): BodyMonitorPingResultEvent | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "ble_ping" || typeof value.ok !== "boolean" || typeof value.mac !== "string") {
    return null
  }

  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  return {
    type: "bodymonitor_ping_result",
    mac,
    ok: value.ok,
    identifier: typeof value.identifier === "string" ? value.identifier : undefined,
    message: typeof value.message === "string" ? value.message : undefined,
    elapsedMs: isNonNegativeNumber(value.elapsed_ms) ? value.elapsed_ms : undefined,
  }
}

const scanDeviceStages = new Set<BodyMonitorScanDeviceStage>([
  "queued",
  "probing",
  "complete",
  "failed",
  "not_connectable",
  "cancelled",
])

export const parseBleScanDeviceStatusFromJson = (value: unknown): Omit<BodyMonitorScanDeviceStatusEvent, "runId"> | null => {
  if (!isRecord(value)) {
    return null
  }

  if (
    value.event !== "ble_scan_device" ||
    typeof value.mac !== "string" ||
    typeof value.stage !== "string" ||
    !isNumber(value.index) ||
    !isNumber(value.total) ||
    !isNumber(value.completed)
  ) {
    return null
  }

  const stage = value.stage as BodyMonitorScanDeviceStage
  if (!scanDeviceStages.has(stage)) {
    return null
  }

  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  return {
    type: "bodymonitor_scan_device_status",
    mac,
    stage,
    index: Math.trunc(value.index),
    totalCount: Math.max(0, Math.trunc(value.total)),
    completedCount: Math.max(0, Math.trunc(value.completed)),
    message: typeof value.message === "string" ? value.message : undefined,
  }
}

export const parseStdioAck = (value: unknown): BodyMonitorStdioAckEvent | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "stdio_ack" || typeof value.cmd !== "string" || typeof value.ok !== "boolean") {
    return null
  }

  return {
    type: "bodymonitor_stdio_ack",
    cmd: value.cmd,
    ok: value.ok,
    error: typeof value.error === "string" ? value.error : undefined
  }
}

export const isStdioReadyLine = (value: unknown): boolean => {
  return isRecord(value) && value.event === "stdio_ready"
}

export const isServerReadyLine = (value: unknown): boolean => {
  return isRecord(value) && value.event === "server_ready"
}

const EEG_DIAGNOSTICS_OVERALL_KEYS = new Set<BodyMonitorEegDiagnosticsEvent["overallKey"]>([
  "ok", "ble_missing", "com_missing", "checking", "error",
])

export const parseEegDiagnosticsFromJson = (value: unknown): BodyMonitorEegDiagnosticsEvent | null => {
  if (!isRecord(value)) {
    return null
  }

  if (value.event !== "eeg_diagnostics" || typeof value.mac !== "string") {
    return null
  }

  const mac = normalizeMacAddress(value.mac)
  if (mac === null) {
    return null
  }

  const overallKey = typeof value.overall_key === "string" && EEG_DIAGNOSTICS_OVERALL_KEYS.has(
    value.overall_key as BodyMonitorEegDiagnosticsEvent["overallKey"]
  )
    ? (value.overall_key as BodyMonitorEegDiagnosticsEvent["overallKey"])
    : "error"

  const ble: EegDiagnosticsBleInfo | undefined = isRecord(value.ble)
    ? {
        ok: typeof value.ble.ok === "boolean" ? value.ble.ok : false,
        identifier: typeof value.ble.identifier === "string" ? value.ble.identifier : undefined,
        elapsedMs: isNonNegativeNumber(value.ble.elapsed_ms) ? value.ble.elapsed_ms : undefined,
        message: typeof value.ble.message === "string" ? value.ble.message : undefined,
      }
    : undefined

  const com: EegDiagnosticsComInfo | undefined = isRecord(value.com)
    ? {
        found: typeof value.com.found === "boolean" ? value.com.found : false,
        port: typeof value.com.port === "string" ? value.com.port : undefined,
        description: typeof value.com.description === "string" ? value.com.description : undefined,
        pnpDeviceId: typeof value.com.pnp_device_id === "string" ? value.com.pnp_device_id : undefined,
      }
    : undefined

  return {
    type: "bodymonitor_eeg_diagnostics",
    mac,
    updatedAtMs: isNonNegativeNumber(value.updated_at_ms) ? value.updated_at_ms : Date.now(),
    ...(ble !== undefined ? { ble } : {}),
    ...(com !== undefined ? { com } : {}),
    overallKey,
    message: typeof value.message === "string" ? value.message : undefined,
    errorCode: typeof value.error_code === "number" ? value.error_code : undefined,
    errorStage: typeof value.error_stage === "string" ? value.error_stage : undefined,
  }
}
