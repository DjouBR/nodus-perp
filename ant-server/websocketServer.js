import { WebSocketServer, WebSocket } from 'ws'
import { getAntService } from './antService.js'
import {
  resolveAthleteByDeviceId,
  autoCheckin,
  insertHrSeries,
  updateSessionAthleteAggregates,
} from './db.js'

// ────────────────────────────────────────────────────────────────────────────────────────────
// HELPERS DE CÁLCULO
// ────────────────────────────────────────────────────────────────────────────────────────────

function calculateZone(heartRate, maxHeartRate) {
  const pct = (heartRate / maxHeartRate) * 100
  if (pct < 60) return 1
  if (pct < 70) return 2
  if (pct < 80) return 3
  if (pct < 90) return 4
  return 5
}

function calculateCaloriesPerMinute(heartRate, weight) {
  return heartRate * weight * 0.00015
}

// Chave de memória: sessão + atleta. Sem a sessão, uma nova sessão com o mesmo
// atleta herdava as calorias da anterior.
const keyOf = (sessionId, athleteId) => `${sessionId ?? 'none'}|${athleteId}`

// Acrescenta a idade da última leitura real (ms). Usado nos reenvios, para a tela
// não tratar uma leitura antiga como se fosse nova.
const withAge = (d) => ({ ...d, ageMs: Math.max(0, Date.now() - (d.receivedAt || Date.now())) })

// ────────────────────────────────────────────────────────────────────────────────────────────
// THROTTLE DE PERSISTÊNCIA NO BANCO
// ────────────────────────────────────────────────────────────────────────────────────────────

const DB_WRITE_INTERVAL_MS = 5000
const lastDbWrite = new Map()

function shouldWriteToDb(athleteId) {
  const last = lastDbWrite.get(athleteId)
  const now  = Date.now()
  if (!last || now - last >= DB_WRITE_INTERVAL_MS) {
    lastDbWrite.set(athleteId, now)
    return true
  }
  return false
}

// ────────────────────────────────────────────────────────────────────────────────────────────
// SERVIDOR WEBSOCKET
// ────────────────────────────────────────────────────────────────────────────────────────────

export class HeartRateWebSocketServer {
  constructor(server) {
    this.wss = new WebSocketServer({ server, path: '/ws/heartrate' })
    this.clients = new Set()
    this.athleteDataCache = new Map()      // chave: sessão|atleta
    this.calorieAccumulators = new Map()   // chave: sessão|atleta
    this.deviceAthleteCache = new Map()
    this.heardDevices = new Map()          // deviceId -> último sinal ouvido

    this.wss.on('connection', (ws) => {
      console.log('[WebSocket] New client connected')
      this.clients.add(ws)
      this.sendCurrentDataToClient(ws)

      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message.toString())
          this.handleClientMessage(ws, data)
        } catch (error) {
          console.error('[WebSocket] Error parsing message:', error)
        }
      })

      ws.on('close', () => {
        console.log('[WebSocket] Client disconnected')
        this.clients.delete(ws)
      })

      ws.on('error', (error) => {
        console.error('[WebSocket] Client error:', error)
        this.clients.delete(ws)
      })
    })

    const antService = getAntService()
    antService.onHeartRateData((data) => this.handleHeartRateData(data))

    // Sensores ouvidos que ainda não estão cadastrados (fora da lista monitorada):
    // entram só na lista da sala de espera (list_devices). Nada deles é calculado,
    // gravado nem enviado às telas de monitoramento.
    antService.onDeviceHeard((d) => this.noteDevice(d.deviceId, d.heartRate, d.timestamp))

    console.log('[WebSocket] Server initialized on path /ws/heartrate')
  }

  // ────────────────────────────────────────────────────────────────────────────────────────
  // PIPELINE PRINCIPAL
  // ────────────────────────────────────────────────────────────────────────────────────────

  async handleHeartRateData(data) {
    try {
      const now = Date.now()

      // Registra que o dispositivo foi ouvido (para a lista da sala de espera)
      this.noteDevice(data.deviceId, data.heartRate, now)

      const athlete = await this.resolveAthlete(data.deviceId)
      this.noteDevice(data.deviceId, data.heartRate, now, athlete || null, true)
      if (!athlete) return

      const maxHr  = athlete.hr_max  || 190
      const weight = parseFloat(athlete.weight_kg) || 70
      const zone   = calculateZone(data.heartRate, maxHr)
      const key    = keyOf(athlete.session_id, athlete.athlete_id)

      let calories = 0
      const acc = this.calorieAccumulators.get(key)
      if (acc) {
        const timeDiffMin = (now - acc.lastUpdate) / 1000 / 60
        calories = acc.total + calculateCaloriesPerMinute(data.heartRate, weight) * timeDiffMin
      }
      this.calorieAccumulators.set(key, { total: calories, lastUpdate: now })

      /** @type {AthleteRealtimeData} */
      const athleteData = {
        athleteId:   athlete.athlete_id,
        athleteName: athlete.name,
        tenantId:    athlete.tenant_id,
        sessionId:   athlete.session_id ?? null,
        sensorId:    athlete.sensor_id  ?? null,
        deviceId:    data.deviceId,
        heartRate:   data.heartRate,
        calories:    parseFloat(calories.toFixed(2)),
        zone,
        maxHeartRate: maxHr,
        timestamp:   data.timestamp,
        receivedAt:  now,
      }

      this.athleteDataCache.set(key, athleteData)
      this.broadcast({ type: 'heartrate', data: athleteData })

      if (shouldWriteToDb(athlete.athlete_id)) {
        this.persistAndCheckin(athlete, athleteData, zone, calories).catch((err) => {
          console.error('[WebSocket] Error persisting HR data:', err)
        })
      }
    } catch (error) {
      console.error('[WebSocket] Error handling heart rate data:', error)
    }
  }

  // ────────────────────────────────────────────────────────────────────────────────────────
  // PERSISTÊNCIA + CHECK-IN
  // ────────────────────────────────────────────────────────────────────────────────────────

  async persistAndCheckin(athlete, athleteData, zone, calories) {
    const { athlete_id, session_id, sensor_id } = athlete

    if (session_id) {
      try {
        await autoCheckin(session_id, athlete_id)
      } catch (err) {
        console.warn('[WebSocket] autoCheckin error:', err.message)
      }
    }

    await insertHrSeries({
      session_id,
      athlete_id,
      sensor_id:    sensor_id ?? null,
      timestamp:    new Date(athleteData.timestamp),
      hr_bpm:       athleteData.heartRate,
      hr_zone:      zone,
      calories_acc: parseFloat(calories.toFixed(2)),
      block_type:   null,
    })
  }

  // ────────────────────────────────────────────────────────────────────────────────────────
  // DISPOSITIVOS OUVIDOS (para a sala de espera)
  // ────────────────────────────────────────────────────────────────────────────────────────

  noteDevice(deviceId, heartRate, now, athlete, setAthlete = false) {
    const prev = this.heardDevices.get(deviceId) || { athleteId: null, athleteName: null, sessionId: null }
    const next = { ...prev, deviceId, heartRate, lastSeen: now }
    if (setAthlete) {
      next.athleteId   = athlete ? athlete.athlete_id : null
      next.athleteName = athlete ? athlete.name : null
      next.sessionId   = athlete ? (athlete.session_id ?? null) : null
    }
    this.heardDevices.set(deviceId, next)
  }

  getHeardDevices(maxAgeMs = 15000) {
    const now = Date.now()
    const out = []
    this.heardDevices.forEach((d, id) => {
      const age = now - d.lastSeen
      if (age > 60000) this.heardDevices.delete(id)
      else if (age <= maxAgeMs) out.push({ ...d, ageMs: age })
    })
    return out
  }

  // ────────────────────────────────────────────────────────────────────────────────────────
  // CACHE DE RESOLUÇÃO DE ATLETA (TTL 10s)
  // ────────────────────────────────────────────────────────────────────────────────────────

  deviceAthleteCache = new Map()
  static ATHLETE_CACHE_TTL_MS = 10_000

  async resolveAthlete(deviceId) {
    const cached = this.deviceAthleteCache.get(deviceId)
    if (cached && Date.now() - cached.cachedAt < HeartRateWebSocketServer.ATHLETE_CACHE_TTL_MS) {
      return cached.athlete
    }
    const athlete = await resolveAthleteByDeviceId(deviceId)
    if (athlete) {
      this.deviceAthleteCache.set(deviceId, { athlete, cachedAt: Date.now() })
    }
    return athlete
  }

  // ────────────────────────────────────────────────────────────────────────────────────────
  // MENSAGENS DE CLIENTES
  // ────────────────────────────────────────────────────────────────────────────────────────

  handleClientMessage(ws, message) {
    if (message.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }))
      return
    }
    if (message.type === 'request_data') {
      this.sendCurrentDataToClient(ws)
      return
    }
    if (message.type === 'list_devices') {
      ws.send(JSON.stringify({ type: 'devices', data: this.getHeardDevices() }))
      return
    }
    if (message.type === 'reset_calories') {
      if (message.athleteId) {
        this.resetCalories(message.athleteId, message.sessionId)
      } else {
        this.resetAllCalories(message.sessionId)
      }
      return
    }
    if (message.type === 'athlete_removed') {
      this.handleAthleteRemoved(message.sessionId, message.athleteId)
      return
    }
    if (message.type === 'session_ended') {
      this.handleSessionEnded(message.sessionId, message.athleteIds ?? []).catch((err) => {
        console.error('[WebSocket] Error handling session_ended:', err)
      })
      return
    }
    console.log('[WebSocket] Unknown message type:', message.type)
  }

  // Atleta retirado da sessão (Tela 3 ou sala de espera): apaga o que o servidor guardou
  // dele e avisa as telas, que não precisam esperar o próximo ciclo de consulta.
  handleAthleteRemoved(sessionId, athleteId) {
    if (!sessionId || !athleteId) return
    const key = keyOf(sessionId, athleteId)
    this.athleteDataCache.delete(key)
    this.calorieAccumulators.delete(key)
    this.deviceAthleteCache.forEach((v, deviceId) => {
      if (v.athlete?.athlete_id === athleteId) this.deviceAthleteCache.delete(deviceId)
    })
    this.broadcast({ type: 'athlete_removed', sessionId, athleteId })
  }

  async handleSessionEnded(sessionId, athleteIds) {
    if (!sessionId) return

    // 1. Avisa as telas na hora (Tela 2 mostra "Sessão Encerrada" sem esperar consulta)
    this.broadcast({ type: 'session_ended', sessionId })

    // 2. Esquece calorias e leituras desta sessão
    const prefix = `${sessionId}|`
    Array.from(this.calorieAccumulators.keys()).forEach((k) => { if (k.startsWith(prefix)) this.calorieAccumulators.delete(k) })
    Array.from(this.athleteDataCache.keys()).forEach((k) => { if (k.startsWith(prefix)) this.athleteDataCache.delete(k) })
    this.deviceAthleteCache.clear()

    // 3. Agregados no banco
    console.log(`[WebSocket] Session ${sessionId} ended. Updating aggregates for ${athleteIds.length} athletes...`)
    for (const athleteId of athleteIds) {
      try {
        await updateSessionAthleteAggregates(sessionId, athleteId)
      } catch (err) {
        console.error(`[WebSocket] Error updating aggregates for ${athleteId}:`, err.message)
      }
    }
    console.log(`[WebSocket] Aggregates updated and athlete cache cleared.`)
  }

  // ────────────────────────────────────────────────────────────────────────────────────────
  // BROADCAST + HELPERS
  // ────────────────────────────────────────────────────────────────────────────────────────

  sendCurrentDataToClient(ws) {
    const allData = Array.from(this.athleteDataCache.values()).map(withAge)
    ws.send(JSON.stringify({ type: 'initial_data', data: allData }))
  }

  broadcast(message) {
    const messageStr = JSON.stringify(message)
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(messageStr)
      }
    })
  }

  // Zera as calorias de um atleta (em todas as sessões, ou só na sessão indicada)
  resetCalories(athleteId, sessionId) {
    const suffix = `|${athleteId}`
    const matches = (k) => k.endsWith(suffix) && (!sessionId || k.startsWith(`${sessionId}|`))
    const now = Date.now()

    Array.from(this.calorieAccumulators.keys()).forEach((k) => {
      if (matches(k)) this.calorieAccumulators.set(k, { total: 0, lastUpdate: now })
    })
    this.deviceAthleteCache.forEach((v, deviceId) => {
      if (v.athlete?.athlete_id === athleteId) this.deviceAthleteCache.delete(deviceId)
    })
    this.athleteDataCache.forEach((data, k) => {
      if (matches(k)) {
        data.calories = 0
        this.broadcast({ type: 'heartrate', data: withAge(data) })
      }
    })
  }

  // Zera as calorias de todos (ou só as da sessão indicada)
  resetAllCalories(sessionId) {
    const prefix = sessionId ? `${sessionId}|` : null
    Array.from(this.calorieAccumulators.keys()).forEach((k) => {
      if (!prefix || k.startsWith(prefix)) this.calorieAccumulators.delete(k)
    })
    this.deviceAthleteCache.clear()
    this.athleteDataCache.forEach((data, k) => {
      if (!prefix || k.startsWith(prefix)) data.calories = 0
    })
    this.broadcast({
      type: 'reset_all',
      data: Array.from(this.athleteDataCache.values()).map(withAge),
    })
  }

  getCurrentData() {
    return Array.from(this.athleteDataCache.values()).map(withAge)
  }
}

/**
 * @typedef {Object} AthleteRealtimeData
 * @property {string}      athleteId
 * @property {string}      athleteName
 * @property {string}      tenantId
 * @property {string|null} sessionId
 * @property {string|null} sensorId
 * @property {number}      deviceId
 * @property {number}      heartRate
 * @property {number}      calories
 * @property {1|2|3|4|5}  zone
 * @property {number}      maxHeartRate
 * @property {number}      timestamp
 * @property {number}      receivedAt  - ms (Date.now()) em que o servidor recebeu a leitura
 * @property {number}      [ageMs]     - idade da leitura, presente só nos reenvios
 */
