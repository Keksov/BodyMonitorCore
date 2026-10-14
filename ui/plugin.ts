import type { AudioBrowserMessage, GnauralScheduleData } from '../../GnauralCore/ui/protocol'
import type { LogChartDataSnapshot } from '../../SharedPasCore/ts/sensor-events'
import type { InjectionKey, Plugin, Ref } from 'vue'

import type { BodyMonitorBrowserMessage, BodyMonitorServerEvent } from './protocol'
import { handleBodyMonitorEvent } from './ws-routes'

export type BodyMonitorConnectionState = 'connecting' | 'connected' | 'disconnected'

// GCY3.1 (GCY-D23, GCY-D1): типы ws-сервиса — части протокола владельцев, а не объединения хоста
// (`BrowserMessage`/`ServerEvent` собирает хост). Модуль шлёт свои `bodymonitor_*` и команды ЭЭГ-режимов
// со звуком (`audio_alpha_relaxation_*`, `audio_sleep_drowse_*` — игровые панели; с GCY3.7 это тоже свой
// протокол, `BodyMonitorAudioModeBrowserMessage` в `./protocol.ts`, обслуживает их хост), а обрабатывает
// только `bodymonitor_*`. Аудио-команды GnauralCore в типе `send` оставлены (BodyMonitorCore → GnauralCore
// разрешено, GCY-D20); через этот сервис их сейчас не шлёт никто.
export interface BodyMonitorWsService {
  readonly connectionState: Ref<BodyMonitorConnectionState>
  send(message: BodyMonitorBrowserMessage | AudioBrowserMessage): boolean
  // GCY1.4: ровно то, что нужно плагину, чтобы зарегистрировать свой обработчик в ws-транспорте
  // оболочки (структурно — тип транспорта BodyMonitorCore не импортирует: ему хватает одного метода).
  registerHandler(handler: (event: BodyMonitorServerEvent) => boolean | void): () => void
}

// GCY3.1 (GCY-D23, GCY-D1): типы контракта адаптера реплея объявляет BodyMonitorCore — владелец
// контракта. Реплей и архив сеансов — хоста MindWave (`MindWaveCore/server/protocol.ts`), и модуль его
// протокол не импортирует (модули не импортируют хосты). Хост реализует контракт своими типами
// (`MindWaveCore/ui/src/boot/module-plugins.ts`: стор реплея присваивается адаптеру) — их совместимость
// проверяет компилятор: расширь хост, например, набор скоростей, и присваивание покраснеет.
// Расписание — из протокола GnauralCore (BodyMonitorCore → GnauralCore разрешено, GCY-D20);
// данные графика — общая форма `LogChartDataSnapshot` (архивный вариант хоста её расширяет).
/** Скорость реплея: значения `REPLAY_SPEED_OPTIONS` хоста. */
export type BodyMonitorReplaySpeed = 1 | 2 | 4 | 10
/** Вид проигрываемого сеанса BodyMonitor: сканирование или мониторинг. */
export type BodyMonitorReplayKind = 'scan' | 'monitor'

export interface BodyMonitorReplayAdapter {
  readonly isReplayMode: boolean
  readonly replaySessionId: number | null
  readonly replaySessionName: string
  readonly replayKind: BodyMonitorReplayKind | null
  readonly replayStatus: 'playing' | 'paused' | 'stopped' | 'finished' | null
  readonly replaySpeed: BodyMonitorReplaySpeed
  readonly replayCursorTimestampMs: number | null
  readonly replaySessionStartMs: number | null
  readonly replayAudioSchedule: GnauralScheduleData | null
  readonly replayAudioScheduleStartedAtMs: number | null
  readonly replayChartData: LogChartDataSnapshot | null
  readonly replayChartLoading: boolean
  readonly replayChartError: string | null
  readonly replayError: string | null
  startReplay(sessionId: number, timestampMs?: number): boolean
  pauseReplay(): boolean
  seekReplay(timestampMs: number): boolean
  setReplaySpeed(speed: BodyMonitorReplaySpeed): boolean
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