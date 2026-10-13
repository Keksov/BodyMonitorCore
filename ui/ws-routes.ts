// GCY1.4 (план gnauralcity, GCY-D29): обработчик событий `bodymonitor_*`, который BodyMonitorCore
// регистрирует в ws-транспорте оболочки (`HostKitCore/ui/ws/ws.ts`). До GCY1.4 он стоял четвёртым,
// последним, в `MindWaveCore/ui/services/register-ws-handlers.ts`; перенесён без изменения
// поведения. Регистрирует его `createBodyMonitorPlugin` (`plugin.ts`), порядок — там же.
import type { BodyMonitorServerEvent } from './protocol'
import { useDeviceStore } from './stores/device'
import { useEegDiagnosticsStore } from './stores/eeg-diagnostics'
import { useSessionStore } from './stores/session'

/**
 * `bodymonitor_*` → сторы сеанса, устройств и ЭЭГ-диагностики. Сторы берутся ВНУТРИ обработчика, в
 * момент события (как и до GCY1.4). Функция одна на модуль — повторная регистрация того же
 * обработчика транспортом — no-op (множество).
 * GCY3.1 (GCY-D23): тип события — СВОЯ часть протокола (`ServerEvent` собирает хост). Это объявление,
 * не проверка: транспорт отдаёт сюда любое входящее, чужие типы проходят `switch` насквозь — `false`.
 */
export function handleBodyMonitorEvent(event: BodyMonitorServerEvent): boolean {
  const session = useSessionStore()
  const device = useDeviceStore()
  const eegDiagnostics = useEegDiagnosticsStore()

  switch (event.type) {
    case 'bodymonitor_status':
      session.handleStatus(event)
      return true
    case 'bodymonitor_started':
      session.handleStarted(event)
      return true
    case 'bodymonitor_scan_command':
      session.handleScanCommand(event)
      return true
    case 'bodymonitor_output':
      session.handleOutput(event)
      eegDiagnostics.handleOutput(event)
      return true
    case 'bodymonitor_exit':
      session.handleExit(event)
      return true
    case 'bodymonitor_error':
      session.handleError(event)
      return true
    case 'bodymonitor_device':
      device.handleDevice(event)
      return true
    case 'bodymonitor_devices':
      device.handleDevices(event)
      return true
    case 'bodymonitor_ping_result':
      device.handlePingResult(event)
      eegDiagnostics.handlePingResult(event)
      return true
    case 'bodymonitor_eeg_diagnostics':
      eegDiagnostics.handleEegDiagnostics(event)
      return true
    case 'bodymonitor_scan_device_status':
      device.handleScanDeviceStatus(event)
      session.handleScanDeviceStatus(event)
      return true
    case 'bodymonitor_stdio_ack':
      session.handleStdioAck(event)
      return true
    case 'bodymonitor_stdio_ready':
      session.handleStdioReady()
      return true
    case 'bodymonitor_server_ready':
      return true
  }

  return false
}
