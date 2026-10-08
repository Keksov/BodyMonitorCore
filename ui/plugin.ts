import type { ArchivedLogChartData, BrowserMessage, GnauralScheduleData, LogSessionKind, ReplaySpeed, ServerEvent } from '@protocol'
import type { InjectionKey, Plugin, Ref } from 'vue'

import { handleBodyMonitorEvent } from './ws-routes'

export type BodyMonitorConnectionState = 'connecting' | 'connected' | 'disconnected'

export interface BodyMonitorWsService {
  readonly connectionState: Ref<BodyMonitorConnectionState>
  send(message: BrowserMessage): boolean
  // GCY1.4: ровно то, что нужно плагину, чтобы зарегистрировать свой обработчик в ws-транспорте
  // оболочки (структурно — тип транспорта BodyMonitorCore не импортирует: ему хватает одного метода).
  registerHandler(handler: (event: ServerEvent) => boolean | void): () => void
}

export interface BodyMonitorReplayAdapter {
  readonly isReplayMode: boolean
  readonly replaySessionId: number | null
  readonly replaySessionName: string
  readonly replayKind: LogSessionKind | null
  readonly replayStatus: 'playing' | 'paused' | 'stopped' | 'finished' | null
  readonly replaySpeed: ReplaySpeed
  readonly replayCursorTimestampMs: number | null
  readonly replaySessionStartMs: number | null
  readonly replayAudioSchedule: GnauralScheduleData | null
  readonly replayAudioScheduleStartedAtMs: number | null
  readonly replayChartData: ArchivedLogChartData | null
  readonly replayChartLoading: boolean
  readonly replayChartError: string | null
  readonly replayError: string | null
  startReplay(sessionId: number, timestampMs?: number): boolean
  pauseReplay(): boolean
  seekReplay(timestampMs: number): boolean
  setReplaySpeed(speed: ReplaySpeed): boolean
  getSelectedDeviceLabel(capability: string): string | null
  isDeviceOffline(deviceIdentifier: string | null): boolean
}

export const BODY_MONITOR_WS_KEY: InjectionKey<BodyMonitorWsService> = Symbol('body-monitor-ws')
export const BODY_MONITOR_REPLAY_KEY: InjectionKey<BodyMonitorReplayAdapter> = Symbol('body-monitor-replay')

export function createBodyMonitorPlugin(options: {
  readonly ws: BodyMonitorWsService
  readonly replay: BodyMonitorReplayAdapter
}): Plugin {
  return {
    install(app) {
      // GCY1.4: обработчик `bodymonitor_*` модуль регистрирует сам (раньше это делал хост в
      // register-ws-handlers.ts — четвёртым, последним). ПОРЯДОК: транспорт отдаёт событие до первого
      // `true`, и хост ставит этот плагин ПОСЛЕ своего перехватчика реплея — во время реплея события
      // `bodymonitor_*` проигрываемого сеанса должны уйти реплею, а не живым сторам
      // (`MindWaveCore/ui/src/boot/module-plugins.ts`). Повторная установка ничего не меняет: та же
      // функция, а обработчики транспорт хранит множеством.
      options.ws.registerHandler(handleBodyMonitorEvent)
      app.provide(BODY_MONITOR_WS_KEY, options.ws)
      app.provide(BODY_MONITOR_REPLAY_KEY, options.replay)
    },
  }
}